import { AthenaClient, StartQueryExecutionCommand, GetQueryExecutionCommand, GetQueryResultsCommand } from '@aws-sdk/client-athena';
import { fromIni } from '@aws-sdk/credential-providers';

export class AthenaService {

  async executeAthenaQuery(config: {
    region: string;
    database: string;
    query: string;
    outputLocation: string;
    workgroup?: string;
    awsProfile?: string;
  }): Promise<any[]> {
    console.log('Executing Athena query...');
    console.log('Region:', config.region);
    console.log('Database:', config.database);
    console.log('AWS Profile:', config.awsProfile || 'default');

    const client = new AthenaClient({
      region: config.region,
      credentials: config.awsProfile ? fromIni({ profile: config.awsProfile }) : fromIni()
    });

    // Start query execution
    const startCommand = new StartQueryExecutionCommand({
      QueryString: config.query,
      QueryExecutionContext: {
        Database: config.database
      },
      ResultConfiguration: {
        OutputLocation: config.outputLocation
      },
      WorkGroup: config.workgroup || 'primary'
    });

    const startResponse = await client.send(startCommand);
    const queryExecutionId = startResponse.QueryExecutionId!;

    // Wait for query to complete
    let queryStatus = 'RUNNING';
    while (queryStatus === 'RUNNING' || queryStatus === 'QUEUED') {
      await new Promise(resolve => setTimeout(resolve, 1000));

      const statusCommand = new GetQueryExecutionCommand({
        QueryExecutionId: queryExecutionId
      });

      const statusResponse = await client.send(statusCommand);
      queryStatus = statusResponse.QueryExecution?.Status?.State || 'FAILED';

      if (queryStatus === 'FAILED' || queryStatus === 'CANCELLED') {
        throw new Error(`Query ${queryStatus}: ${statusResponse.QueryExecution?.Status?.StateChangeReason}`);
      }
    }

    // Get query results
    const resultsCommand = new GetQueryResultsCommand({
      QueryExecutionId: queryExecutionId
    });

    const resultsResponse = await client.send(resultsCommand);
    const rows = resultsResponse.ResultSet?.Rows || [];

    if (rows.length === 0) {
      return [];
    }

    // Parse results
    const headers = rows[0].Data?.map(col => col.VarCharValue || '') || [];
    const data = rows.slice(1).map(row => {
      const obj: any = {};
      row.Data?.forEach((col, idx) => {
        obj[headers[idx]] = col.VarCharValue;
      });
      return obj;
    });

    return data;
  }
}
