import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  loadCSV: (filePath: string) => ipcRenderer.invoke('load-csv', filePath),
  loadSnowflake: (config: any) => ipcRenderer.invoke('load-snowflake', config),
  loadSynapse: (config: any) => ipcRenderer.invoke('load-synapse', config),
  loadAthena: (config: any) => ipcRenderer.invoke('load-athena', config),
  compareData: (comparison: any) => ipcRenderer.invoke('compare-data', comparison),
  executeQuery: (query: string) => ipcRenderer.invoke('execute-query', query)
});
