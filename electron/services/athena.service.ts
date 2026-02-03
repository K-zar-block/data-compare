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
      await new Promise(resolve => setTimeout(resolve, 10000));

      const statusCommand = new GetQueryExecutionCommand({
        QueryExecutionId: queryExecutionId
      });

      const statusResponse = await client.send(statusCommand);
      queryStatus = statusResponse.QueryExecution?.Status?.State || 'FAILED';

      if (queryStatus === 'FAILED' || queryStatus === 'CANCELLED') {
        throw new Error(`Query ${queryStatus}: ${statusResponse.QueryExecution?.Status?.StateChangeReason}`);
      }
    }

    // Get query results with pagination
    let allRows: any[] = [];
    let nextToken: string | undefined;
    let headers: string[] = [];

    do {
      const resultsCommand = new GetQueryResultsCommand({
        QueryExecutionId: queryExecutionId,
        NextToken: nextToken,
        MaxResults: 1000
      });

      const resultsResponse = await client.send(resultsCommand);
      const rows = resultsResponse.ResultSet?.Rows || [];

      // Get headers from first page only
      if (!nextToken && rows.length > 0) {
        headers = rows[0].Data?.map(col => col.VarCharValue || '') || [];
      }

      // Skip header row on subsequent pages
      const rowsToAdd = nextToken ? rows : rows.slice(1);
      allRows = allRows.concat(rowsToAdd);

      nextToken = resultsResponse.NextToken;
    } while (nextToken);

    if (allRows.length === 0) {
      return [];
    }

    const data = allRows.map(row => {
      const obj: any = {};
      row.Data?.forEach((col: any, idx: number) => {
        obj[headers[idx]] = col.VarCharValue;
      });
      return obj;
    });

    return data;
  }
}
