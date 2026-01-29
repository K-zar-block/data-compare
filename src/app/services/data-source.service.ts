import { Injectable, signal } from '@angular/core';
import { DataSource } from '../../../shared/types';

@Injectable({
  providedIn: 'root'
})
export class DataSourceService {
  private dataSources = signal<DataSource[]>([]);

  getDataSources = this.dataSources.asReadonly();

  addDataSource(source: DataSource) {
    this.dataSources.update(sources => [...sources, source]);
  }

  removeDataSource(id: string) {
    this.dataSources.update(sources => sources.filter(s => s.id !== id));
  }

  getDataSourceById(id: string): DataSource | undefined {
    return this.dataSources().find(s => s.id === id);
  }

  getAllAvailableColumns(): string[] {
    const allColumns = new Set<string>();
    this.dataSources().forEach(source => {
      if (source.columns) {
        source.columns.forEach(col => allColumns.add(col));
      }
    });
    return Array.from(allColumns).sort();
  }
}
