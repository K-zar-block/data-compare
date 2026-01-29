import * as duckdb from 'duckdb';
import { AthenaService } from './athena.service';
import { AzureEntraService } from './azure-entra.service';

export class DuckDBService {
  private db: duckdb.Database | null = null;
  private connection: duckdb.Connection | null = null;
  private athenaService: AthenaService;
  private azureEntraService: AzureEntraService;

  constructor() {
    this.athenaService = new AthenaService();
    this.azureEntraService = new AzureEntraService();
  }

  // Normalize column names: lowercase and replace spaces/special chars with underscore
  private normalizeColumnName(colName: string): string {
    return colName
      .toLowerCase()
      .replace(/\s+/g, '_')
      .replace(/[^a-z0-9_]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '');
  }

  async initialize(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.db = new duckdb.Database(':memory:', (err) => {
        if (err) {
          reject(err);
          return;
        }
        this.connection = this.db!.connect();
        resolve();
      });
    });
  }

  async loadCSV(filePath: string): Promise<any> {
    const tableName = `csv_${Date.now()}`;
    // First load the CSV into a temporary table
    const tempTable = `temp_${tableName}`;
    const query = `CREATE TABLE ${tempTable} AS SELECT * FROM read_csv_auto('${filePath.replace(/\\/g, '\\\\')}')`;
    
    return new Promise((resolve, reject) => {
      this.connection!.run(query, (err) => {
        if (err) {
          console.error('Failed to load CSV:', err);
          reject(err);
          return;
        }
        
        // Get columns from temp table
        const columnsQuery = `PRAGMA table_info(${tempTable})`;
        this.connection!.all(columnsQuery, (err, columnsResult: any) => {
          if (err) {
            console.error('Failed to get columns:', err);
            reject(err);
            return;
          }
          
          const originalColumns = columnsResult.map((col: any) => col.name);
          const normalizedColumns = originalColumns.map((col: any) => this.normalizeColumnName(col));
          
          // Create final table with empty strings converted to NULL
          // Cast to VARCHAR first to handle all types (including TIMESTAMP)
          const selectClauses = originalColumns.map((col: any, idx: number) => 
            `CASE WHEN TRIM(CAST("${col}" AS VARCHAR)) = '' THEN NULL ELSE CAST("${col}" AS VARCHAR) END AS "${normalizedColumns[idx]}"`
          ).join(', ');
          
          const createFinalQuery = `CREATE TABLE ${tableName} AS SELECT ${selectClauses} FROM ${tempTable}`;
          
          this.connection!.run(createFinalQuery, (err) => {
            if (err) {
              console.error('Failed to create final table:', err);
              reject(err);
              return;
            }
            
            // Drop temp table
            this.connection!.run(`DROP TABLE ${tempTable}`, () => {});
            
            // Count rows in the created table
            const countQuery = `SELECT COUNT(*) as count FROM ${tableName}`;
            this.connection!.all(countQuery, (err, result: any) => {
              if (err) {
                console.error('Failed to count rows:', err);
                reject(err);
                return;
              }
              const rowCount = result[0]?.count || 0;
              console.log(`CSV loaded: ${rowCount} rows into table ${tableName}`);
              console.log('Columns:', normalizedColumns);
              resolve({ tableName, rowCount, columns: normalizedColumns });
            });
          });
        });
      });
    });
  }

  async loadFromSnowflake(config: {
    account: string;
    username: string;
    password: string;
    database: string;
    schema: string;
    warehouse: string;
    query: string;
  }): Promise<any> {
    // Install and load Snowflake extension
    const installQuery = `INSTALL snowflake; LOAD snowflake;`;
    
    return new Promise((resolve, reject) => {
      this.connection!.exec(installQuery, (err) => {
        if (err) {
          reject(err);
          return;
        }

        const tableName = `snowflake_${Date.now()}`;
        const attachQuery = `
          ATTACH 'host=${config.account}.snowflakecomputing.com user=${config.username} password=${config.password} database=${config.database} schema=${config.schema} warehouse=${config.warehouse}' AS snowflake_db (TYPE snowflake);
          CREATE TABLE ${tableName} AS ${config.query};
        `;

        this.connection!.all(attachQuery, (err, result) => {
          if (err) {
            reject(err);
            return;
          }
          resolve({ tableName, rowCount: result?.length || 0 });
        });
      });
    });
  }

  async loadFromSynapse(config: {
    server: string;
    database: string;
    authenticationType: 'sql' | 'azure-ad';
    username?: string;
    password?: string;
    azureAdEmail?: string;
    query: string;
  }): Promise<any> {
    try {
      let data: any[];

      if (config.authenticationType === 'azure-ad') {
        // Azure AD Interactive Browser Authentication
        const accessToken = await this.azureEntraService.getAccessTokenInteractive(config.azureAdEmail);

        data = await this.azureEntraService.executeSynapseQuery({
          server: config.server,
          database: config.database,
          accessToken,
          query: config.query
        });
      } else {
        // SQL Authentication
        if (!config.username || !config.password) {
          throw new Error('SQL authentication requires username and password');
        }

        data = await this.azureEntraService.executeSynapseQueryWithSqlAuth({
          server: config.server,
          database: config.database,
          username: config.username,
          password: config.password,
          query: config.query
        });
      }

      // Load data into DuckDB
      const tableName = `synapse_${Date.now()}`;
      
      if (data.length === 0) {
        return { tableName, rowCount: 0 };
      }

      console.log(`Loading ${data.length} rows into DuckDB table ${tableName}...`);

      // Create table structure from first row with normalized column names
      return new Promise((resolve, reject) => {
        const originalColumns = Object.keys(data[0]);
        const normalizedColumns = originalColumns.map(col => this.normalizeColumnName(col));
        
        console.log('Synapse column mapping:');
        originalColumns.forEach((orig, idx) => {
          console.log(`  ${orig} -> ${normalizedColumns[idx]}`);
        });

        const columnDefs = normalizedColumns.map(col => `"${col}" VARCHAR`).join(', ');
        const createTableQuery = `CREATE TABLE ${tableName} (${columnDefs})`;
        
        this.connection!.run(createTableQuery, (err) => {
          if (err) {
            console.error('Failed to create table:', err);
            reject(err);
            return;
          }

          console.log('Table created, inserting data...');

          // Insert data in batches
          const batchSize = 100;
          let inserted = 0;

          const insertBatch = (startIdx: number) => {
            if (startIdx >= data.length) {
              console.log(`Successfully inserted ${inserted} rows`);
              resolve({ tableName, rowCount: data.length, columns: normalizedColumns });
              return;
            }

            const batch = data.slice(startIdx, startIdx + batchSize);
            const values = batch.map(row => {
              const vals = originalColumns.map(col => {
                const val = row[col];
                if (val === null || val === undefined) return 'NULL';
                if (typeof val === 'string') return `'${val.replace(/'/g, "''")}'`;
                return String(val);
              });
              return `(${vals.join(', ')})`;
            }).join(', ');

            const insertQuery = `INSERT INTO ${tableName} VALUES ${values}`;
            
            this.connection!.run(insertQuery, (err) => {
              if (err) {
                console.error('Failed to insert batch:', err);
                reject(err);
                return;
              }
              inserted += batch.length;
              insertBatch(startIdx + batchSize);
            });
          };

          insertBatch(0);
        });
      });
    } catch (error) {
      throw new Error(`Failed to load from Synapse: ${error}`);
    }
  }

  async loadFromAthena(config: {
    region: string;
    database: string;
    workgroup?: string;
    outputLocation: string;
    query: string;
    awsProfile?: string;
  }): Promise<any> {
    try {
      console.log('Loading data from Athena...');

      // Execute Athena query using AWS profile configured by okta-aws-cli
      const data = await this.athenaService.executeAthenaQuery({
        region: config.region,
        database: config.database,
        query: config.query,
        outputLocation: config.outputLocation,
        workgroup: config.workgroup,
        awsProfile: config.awsProfile
      });

      // Load data into DuckDB
      const tableName = `athena_${Date.now()}`;
      
      if (data.length === 0) {
        return { tableName, rowCount: 0 };
      }

      console.log(`Loading ${data.length} rows into DuckDB table ${tableName}...`);

      // Create table structure from first row with normalized column names
      return new Promise((resolve, reject) => {
        const originalColumns = Object.keys(data[0]);
        const normalizedColumns = originalColumns.map(col => this.normalizeColumnName(col));
        
        console.log('Athena column mapping:');
        originalColumns.forEach((orig, idx) => {
          console.log(`  ${orig} -> ${normalizedColumns[idx]}`);
        });

        const columnDefs = normalizedColumns.map(col => `"${col}" VARCHAR`).join(', ');
        const createTableQuery = `CREATE TABLE ${tableName} (${columnDefs})`;
        
        this.connection!.run(createTableQuery, (err) => {
          if (err) {
            console.error('Failed to create table:', err);
            reject(err);
            return;
          }

          console.log('Table created, inserting data...');

          // Insert data in batches
          const batchSize = 100;
          let inserted = 0;

          const insertBatch = (startIdx: number) => {
            if (startIdx >= data.length) {
              console.log(`Successfully inserted ${inserted} rows`);
              resolve({ tableName, rowCount: data.length, columns: normalizedColumns });
              return;
            }

            const batch = data.slice(startIdx, startIdx + batchSize);
            const values = batch.map(row => {
              const vals = originalColumns.map(col => {
                const val = row[col];
                if (val === null || val === undefined) return 'NULL';
                if (typeof val === 'string') return `'${val.replace(/'/g, "''")}'`;
                return String(val);
              });
              return `(${vals.join(', ')})`;
            }).join(', ');

            const insertQuery = `INSERT INTO ${tableName} VALUES ${values}`;
            
            this.connection!.run(insertQuery, (err) => {
              if (err) {
                console.error('Failed to insert batch:', err);
                reject(err);
                return;
              }
              inserted += batch.length;
              insertBatch(startIdx + batchSize);
            });
          };

          insertBatch(0);
        });
      });
    } catch (error) {
      throw new Error(`Failed to load from Athena: ${error}`);
    }
  }

  async compareData(comparison: {
    leftTable: string;
    rightTable: string;
    keyColumns: string[];
    compareColumns: string[];
    excludeColumns?: string[];
  }): Promise<any> {
    const excludeColumns = comparison.excludeColumns || [];
    
    // If compareColumns is "*", get all columns from both tables and use common ones
    let compareColumns = comparison.compareColumns;
    if (compareColumns.length === 1 && compareColumns[0] === '*') {
      // Get columns from left table
      const leftColumnsQuery = `SELECT column_name FROM information_schema.columns WHERE table_name = '${comparison.leftTable}'`;
      const leftColumns: any[] = await this.executeQuery(leftColumnsQuery);
      const leftColumnNames = leftColumns.map((row: any) => row.column_name);
      
      // Get columns from right table
      const rightColumnsQuery = `SELECT column_name FROM information_schema.columns WHERE table_name = '${comparison.rightTable}'`;
      const rightColumns: any[] = await this.executeQuery(rightColumnsQuery);
      const rightColumnNames = rightColumns.map((row: any) => row.column_name);
      
      // Find common columns (intersection) excluding key columns and excluded columns
      const commonColumns = leftColumnNames.filter(col => 
        rightColumnNames.includes(col) && 
        !comparison.keyColumns.includes(col) &&
        !excludeColumns.includes(col)
      );
      
      compareColumns = commonColumns;
      console.log(`Left table columns:`, leftColumnNames);
      console.log(`Right table columns:`, rightColumnNames);
      console.log(`Excluded columns:`, excludeColumns);
      console.log(`Common columns for comparison (${compareColumns.length} columns):`, compareColumns);
    } else {
      // Remove excluded columns from explicit compare columns
      compareColumns = compareColumns.filter(col => !excludeColumns.includes(col));
    }

    if (compareColumns.length === 0) {
      throw new Error('No common columns to compare. Please specify columns manually or ensure tables have matching columns beyond key columns.');
    }

    // Get all keys from both tables (UNION)
    const keysQuery = `
      SELECT DISTINCT ${comparison.keyColumns.map(col => `"${col}"`).join(', ')}
      FROM (
        SELECT ${comparison.keyColumns.map(col => `"${col}"`).join(', ')} FROM ${comparison.leftTable}
        UNION
        SELECT ${comparison.keyColumns.map(col => `"${col}"`).join(', ')} FROM ${comparison.rightTable}
      )
      ORDER BY ${comparison.keyColumns.map(col => `"${col}"`).join(', ')}
    `;
    
    const keys: any[] = await this.executeQuery(keysQuery);
    console.log(`Found ${keys.length} unique keys for comparison`);

    // For each key, get left and right data
    const results: any[] = [];
    
    for (const key of keys) {
      const keyConditions = comparison.keyColumns.map(col => `"${col}" = '${key[col]}'`).join(' AND ');
      
      // Get left row
      const leftQuery = `SELECT ${[...comparison.keyColumns, ...compareColumns].map(col => `"${col}"`).join(', ')} FROM ${comparison.leftTable} WHERE ${keyConditions}`;
      const leftRows: any[] = await this.executeQuery(leftQuery);
      const leftRow = leftRows[0] || null;
      
      // Get right row
      const rightQuery = `SELECT ${[...comparison.keyColumns, ...compareColumns].map(col => `"${col}"`).join(', ')} FROM ${comparison.rightTable} WHERE ${keyConditions}`;
      const rightRows: any[] = await this.executeQuery(rightQuery);
      const rightRow = rightRows[0] || null;
      
      // Check differences
      let hasDifference = false;
      const differences: any = {};
      
      if (!leftRow || !rightRow) {
        hasDifference = true;
      } else {
        for (const col of compareColumns) {
          const leftVal = leftRow[col];
          const rightVal = rightRow[col];
          
          // Normalize NULL values: treat null, undefined, empty string, and "NULL" as equivalent
          const isLeftNull = leftVal === null || leftVal === undefined || leftVal === '' || leftVal === 'NULL';
          const isRightNull = rightVal === null || rightVal === undefined || rightVal === '' || rightVal === 'NULL';
          
          // Debug log for first few comparisons
          if (results.length < 3 && (isLeftNull || isRightNull)) {
            console.log(`Comparing column '${col}':`, { leftVal, rightVal, isLeftNull, isRightNull });
          }
          
          // If both are NULL (in any form), they are equal
          if (isLeftNull && isRightNull) {
            continue;
          }
          
          // If one is NULL and the other is not, it's a difference
          if (isLeftNull !== isRightNull) {
            hasDifference = true;
            differences[col] = true;
            continue;
          }
          
          // Both are non-NULL, compare values
          if (leftVal !== rightVal) {
            hasDifference = true;
            differences[col] = true;
          }
        }
      }
      
      if (hasDifference) {
        results.push({
          key,
          leftRow,
          rightRow,
          differences,
          status: !leftRow ? 'MISSING_IN_LEFT' : !rightRow ? 'MISSING_IN_RIGHT' : 'DIFFERENT'
        });
      }
    }
    
    console.log(`Comparison complete: ${results.length} differences found`);
    return results;
  }

  async executeQuery(query: string): Promise<any> {
    return new Promise((resolve, reject) => {
      this.connection!.all(query, (err, result) => {
        if (err) {
          reject(err);
          return;
        }
        resolve(result);
      });
    });
  }

  close(): void {
    if (this.connection) {
      this.connection.close();
    }
    if (this.db) {
      this.db.close();
    }
  }
}
