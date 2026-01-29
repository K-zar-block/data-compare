import { Injectable } from '@angular/core';
import { Observable, from } from 'rxjs';
import { DataSource, SnowflakeConfig, SynapseConfig, AthenaConfig, ComparisonConfig } from '../../../shared/types';

@Injectable({
  providedIn: 'root'
})
export class ElectronService {
  private get electronAPI() {
    return window.electronAPI;
  }

  loadCSV(filePath: string): Observable<any> {
    return from(this.electronAPI.loadCSV(filePath));
  }

  loadSnowflake(config: SnowflakeConfig): Observable<any> {
    return from(this.electronAPI.loadSnowflake(config));
  }

  loadSynapse(config: SynapseConfig): Observable<any> {
    return from(this.electronAPI.loadSynapse(config));
  }

  loadAthena(config: AthenaConfig): Observable<any> {
    return from(this.electronAPI.loadAthena(config));
  }

  compareData(config: ComparisonConfig): Observable<any> {
    return from(this.electronAPI.compareData(config));
  }

  executeQuery(query: string): Observable<any> {
    return from(this.electronAPI.executeQuery(query));
  }
}
