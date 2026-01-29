# Data Comparison Tool

An Electron desktop application built with Angular 21 and DuckDB for comparing data from multiple sources.

## Features

- **Multiple Data Sources**: Load data from CSV files, Snowflake databases, Azure Synapse, and AWS Athena
- **OKTA Authentication**: Secure AWS Athena access via OKTA federation
- **In-Memory Processing**: Uses DuckDB for fast in-memory data comparison
- **Visual Comparison**: Material Design interface for easy data comparison
- **Flexible Configuration**: Define key columns and comparison columns dynamically

## Technology Stack

- **Electron**: Desktop application framework
- **Angular 21**: Frontend framework with standalone components
- **Angular Material**: UI component library
- **DuckDB**: In-memory analytical database
- **TypeScript**: Type-safe development

## Prerequisites

- Node.js 18+ 
- npm or yarn

## Installation

```bash
npm install
```

## Development

Run the Angular development server:
```bash
npm start
```

Build and run the Electron app:
```bash
npm run electron:dev
```

## Building for Production

Build the Angular app and package the Electron app:
```bash
npm run package
```

## Project Structure

```
compare-tool/
├── electron/                 # Electron main process
│   ├── main.ts              # Main process entry point
│   ├── preload.ts           # Preload script for IPC
│   └── services/
│       └── duckdb.service.ts # DuckDB integration
├── src/                     # Angular application
│   ├── app/
│   │   ├── components/      # Angular components
│   │   └── services/        # Angular services
│   ├── index.html
│   ├── main.ts
│   └── styles.scss
├── shared/                  # Shared types
│   └── types.ts
└── package.json
```

## Usage

### Load Data Sources

1. Select a data source type (CSV, Snowflake, or Synapse)
2. Configure the connection details
3. Load the data into DuckDB

### Compare Data

1. Select two loaded data sources (left and right)
2. Specify key columns for joining (comma-separated)
3. Specify columns to compare (comma-separated)
4. Click "Compare Data" to see differences

Code couleur :
🟡 Jaune : Cellules différentes entre left et right
🔴 Rouge : Ligne manquante dans left
🔵 Bleu : Ligne manquante dans right

## Data Source Configuration

### CSV
- File path to the CSV file

### Snowflake
- Account
- Username/Password
- Database, Schema, Warehouse
- SQL Query

### Azure Synapse
- Server
- Database
- **Authentication Type**:
  - **SQL Authentication**: Username/Password
  - **Microsoft Entra ID (Azure AD)**: Authentification interactive par navigateur (support MFA automatique)
- SQL Query

**Note**: L'authentification Microsoft Entra ID ouvre automatiquement un navigateur pour vous connecter avec votre compte Office 365. Aucune configuration d'application Azure AD n'est nécessaire.

### AWS Athena with OKTA
- AWS Region
- Database
- Workgroup (optional, defaults to 'primary')
- S3 Output Location
- SQL Query
- OKTA Domain
- OKTA Client ID
- OKTA Username/Password

**Note**: AWS Athena integration requires proper OKTA AWS Federation setup in your OKTA organization.

## License

MIT
