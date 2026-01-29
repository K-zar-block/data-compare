import { InteractiveBrowserCredential } from '@azure/identity';
import * as sql from 'mssql';

export class AzureEntraService {
  async getAccessTokenInteractive(loginHint?: string): Promise<string> {
    try {
      // Use interactive browser authentication with Azure CLI public client ID
      const credential = new InteractiveBrowserCredential({
        clientId: '04b07795-8ddb-461a-bbee-02f9e1bf7b46', // Microsoft Azure CLI official public client ID
        loginHint: loginHint, // Pre-fill with user's email
        redirectUri: 'http://localhost'
      });

      // Try to get token with the more specific scope for Azure SQL Database
      const tokenResponse = await credential.getToken('https://database.windows.net//.default');
      
      if (tokenResponse && tokenResponse.token) {
        console.log('Access token obtained successfully');
        console.log('Token expires at:', tokenResponse.expiresOnTimestamp);
        return tokenResponse.token;
      }

      throw new Error('Failed to obtain access token');
    } catch (error) {
      console.error('Authentication error:', error);
      throw new Error(`Interactive authentication failed: ${error}`);
    }
  }

  async executeSynapseQuery(config: {
    server: string;
    database: string;
    accessToken: string;
    query: string;
  }): Promise<any[]> {
    console.log('Connecting to Synapse with Azure AD token (using mssql)...');
    console.log('Server:', config.server);
    console.log('Database:', config.database);

    try {
      const sqlConfig: sql.config = {
        server: config.server,
        database: config.database,
        authentication: {
          type: 'azure-active-directory-access-token',
          options: {
            token: config.accessToken
          }
        },
        options: {
          encrypt: true,
          trustServerCertificate: false
        },
        connectionTimeout: 60000,
        requestTimeout: 60000
      };

      console.log('Creating connection pool...');
      const pool = await sql.connect(sqlConfig);
      console.log('Connected successfully');

      console.log('Executing query...');
      const result = await pool.request().query(config.query);
      console.log('Query executed. Rows returned:', result.recordset.length);

      await pool.close();
      console.log('Connection closed');

      return result.recordset;
    } catch (error) {
      console.error('Synapse query error:', error);
      throw error;
    }
  }

  async executeSynapseQueryWithSqlAuth(config: {
    server: string;
    database: string;
    username: string;
    password: string;
    query: string;
  }): Promise<any[]> {
    console.log('Connecting to Synapse with SQL Auth (using mssql)...');

    try {
      const sqlConfig: sql.config = {
        user: config.username,
        password: config.password,
        server: config.server,
        database: config.database,
        options: {
          encrypt: true,
          trustServerCertificate: false
        },
        connectionTimeout: 60000,
        requestTimeout: 60000
      };

      console.log('Creating connection pool...');
      const pool = await sql.connect(sqlConfig);
      console.log('Connected successfully');

      console.log('Executing query...');
      const result = await pool.request().query(config.query);
      console.log('Query executed. Rows returned:', result.recordset.length);

      await pool.close();
      console.log('Connection closed');

      return result.recordset;
    } catch (error) {
      console.error('Synapse query error:', error);
      throw error;
    }
  }
}
