# Data Comparison Tool - Copilot Instructions

This is an Electron application with Angular 21 for comparing data from multiple sources.

## Project Structure
- `electron/` - Electron main process and DuckDB integration
- `src/` - Angular 21 application (renderer process)
- `shared/` - Shared types and interfaces

## Technology Stack
- Electron for desktop application
- Angular 21 with Angular Material for UI
- DuckDB for in-memory data comparison
- TypeScript throughout

## Data Sources Supported
- CSV files
- Snowflake databases
- Azure Synapse queries (SQL Auth or Microsoft Entra ID/Azure AD with MFA)
- AWS Athena with OKTA authentication

## Development Guidelines
- Use TypeScript strict mode
- Follow Angular style guide
- Keep Electron main and renderer processes separated
- Use IPC for communication between processes
