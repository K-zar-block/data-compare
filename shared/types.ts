export interface DataSource {
  id: string;
  name: string;
  type: 'csv' | 'snowflake' | 'synapse' | 'athena';
  tableName?: string;
  rowCount?: number;
  columns?: string[];
}

export interface CSVConfig {
  filePath: string;
}

export interface SnowflakeConfig {
  account: string;
  username: string;
  password: string;
  database: string;
  schema: string;
  warehouse: string;
  query: string;
}

export interface SynapseConfig {
  server: string;
  database: string;
  authenticationType: 'sql' | 'azure-ad';
  // SQL Authentication
  username?: string;
  password?: string;
  // Azure AD Authentication (Interactive Browser)
  azureAdEmail?: string;
  query: string;
}

export interface AthenaConfig {
  region: string;
  database: string;
  workgroup?: string;
  outputLocation: string;
  query: string;
  awsProfile?: string; // AWS profile configured by okta-aws-cli
}

export interface ComparisonConfig {
  leftTable: string;
  rightTable: string;
  keyColumns: string[];
  compareColumns: string[];
}

export interface ComparisonResult {
  differences: any[];
  matchCount: number;
  differenceCount: number;
  missingInLeft: number;
  missingInRight: number;
}

export interface ElectronAPI {
  loadCSV: (filePath: string) => Promise<any>;
  loadSnowflake: (config: SnowflakeConfig) => Promise<any>;
  loadSynapse: (config: SynapseConfig) => Promise<any>;
  loadAthena: (config: AthenaConfig) => Promise<any>;
  compareData: (comparison: ComparisonConfig) => Promise<any>;
  executeQuery: (query: string) => Promise<any>;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}
