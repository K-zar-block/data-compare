import { Component, signal, ViewEncapsulation, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatTableModule } from '@angular/material/table';
import { MatIconModule } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatChipsModule } from '@angular/material/chips';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ElectronService } from '../../services/electron.service';
import { DataSourceService } from '../../services/data-source.service';
import { DataSource } from '../../../../shared/types';

@Component({
  selector: 'app-comparison',
  imports: [
    CommonModule,
    FormsModule,
    MatCardModule,
    MatButtonModule,
    MatSelectModule,
    MatFormFieldModule,
    MatInputModule,
    MatTableModule,
    MatIconModule,
    MatTabsModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    MatAutocompleteModule,
    MatChipsModule,
    MatCheckboxModule,
    MatTooltipModule
  ],
  templateUrl: './comparison.component.html',
  styleUrls: ['./comparison.component.scss'],
  encapsulation: ViewEncapsulation.None
})
export class ComparisonComponent {
  loading = signal(false);
  
  // Data source configuration
  selectedSourceType = signal<'csv' | 'snowflake' | 'synapse' | 'athena'>('csv');
  csvFilePath = signal('');
  
  // Snowflake config
  snowflakeConfig = signal({
    account: '',
    username: '',
    password: '',
    database: '',
    schema: '',
    warehouse: '',
    query: ''
  });
  
  // Synapse config
  synapseConfig = signal({
    server: '',
    database: '',
    authenticationType: 'sql' as 'sql' | 'azure-ad',
    username: '',
    password: '',
    azureAdEmail: '',
    query: ''
  });

  // Athena config
  athenaConfig = signal({
    region: 'eu-west-1',
    database: '',
    workgroup: 'primary',
    outputLocation: '',
    query: '',
    awsProfile: 'dbt_4041_dev'
  });
  
  // Comparison config
  leftDataSource = signal<string>('');
  rightDataSource = signal<string>('');
  selectedKeyColumns = signal<string[]>([]);
  keyColumns = signal<string>(''); // Keep for backwards compatibility with compareData
  compareColumns = signal<string>('*'); // Always compare all columns except excluded ones
  selectedExcludeColumns = signal<string[]>([]);
  excludeColumns = signal<string>('');
  
  // Available columns for exclusion (all columns except keys)
  availableExcludeColumns = computed(() => {
    const leftId = this.leftDataSource();
    const rightId = this.rightDataSource();
    
    if (!leftId || !rightId) {
      return [];
    }
    
    const leftSource = this.dataSourceService.getDataSourceById(leftId);
    const rightSource = this.dataSourceService.getDataSourceById(rightId);
    
    if (!leftSource?.columns || !rightSource?.columns) {
      return [];
    }
    
    // Find common columns between both sources, excluding key columns
    const leftCols = new Set(leftSource.columns.map(c => c.toLowerCase().replace(/\s+/g, '_')));
    const rightCols = rightSource.columns.map(c => c.toLowerCase().replace(/\s+/g, '_'));
    const keyColsSet = new Set(this.selectedKeyColumns());
    
    return rightCols.filter(col => leftCols.has(col) && !keyColsSet.has(col)).sort();
  });
  
  // Available columns from selected data sources
  availableKeyColumns = computed(() => {
    const leftId = this.leftDataSource();
    const rightId = this.rightDataSource();
    
    if (!leftId || !rightId) {
      return [];
    }
    
    const leftSource = this.dataSourceService.getDataSourceById(leftId);
    const rightSource = this.dataSourceService.getDataSourceById(rightId);
    
    if (!leftSource?.columns || !rightSource?.columns) {
      return [];
    }
    
    // Find common columns between both sources
    const leftCols = new Set(leftSource.columns.map(c => c.toLowerCase().replace(/\s+/g, '_')));
    const rightCols = rightSource.columns.map(c => c.toLowerCase().replace(/\s+/g, '_'));
    
    return rightCols.filter(col => leftCols.has(col)).sort();
  });
  
  // Results
  comparisonResults = signal<any[]>([]);
  leftTableData = signal<any[]>([]);
  rightTableData = signal<any[]>([]);
  displayedColumns = signal<string[]>([]);
  keyColumnsList = signal<string[]>([]);
  
  // Navigation through differences
  currentDifferenceIndex = signal<number>(-1);
  allDifferences = signal<{rowIndex: number, column: string}[]>([]);
  currentHighlightedCell = signal<{rowIndex: number, column: string} | null>(null);

  // Autocomplete for key columns
  filteredColumns = computed(() => {
    const input = this.keyColumns().toLowerCase();
    const availableColumns = this.dataSourceService.getAllAvailableColumns();
    
    console.log('Available columns:', availableColumns);
    console.log('Key columns input:', input);
    
    // Get the last partial column name being typed (after last comma)
    const lastCommaIndex = input.lastIndexOf(',');
    const currentInput = lastCommaIndex >= 0 ? input.substring(lastCommaIndex + 1).trim() : input.trim();
    
    if (!currentInput) {
      return availableColumns;
    }
    
    const filtered = availableColumns.filter(col => 
      col.toLowerCase().includes(currentInput)
    );
    
    console.log('Filtered columns:', filtered);
    return filtered;
  });

  // Autocomplete for compare columns
  filteredCompareColumns = computed(() => {
    const input = this.compareColumns().toLowerCase();
    
    // Don't show suggestions if user typed "*"
    if (input.trim() === '*') {
      return [];
    }
    
    const availableColumns = this.dataSourceService.getAllAvailableColumns();
    
    // Get the last partial column name being typed (after last comma)
    const lastCommaIndex = input.lastIndexOf(',');
    const currentInput = lastCommaIndex >= 0 ? input.substring(lastCommaIndex + 1).trim() : input.trim();
    
    if (!currentInput) {
      return availableColumns;
    }
    
    return availableColumns.filter(col => 
      col.toLowerCase().includes(currentInput)
    );
  });

  // Autocomplete for exclude columns
  filteredExcludeColumns = computed(() => {
    const input = this.excludeColumns().toLowerCase();
    const availableColumns = this.dataSourceService.getAllAvailableColumns();
    
    // Get the last partial column name being typed (after last comma)
    const lastCommaIndex = input.lastIndexOf(',');
    const currentInput = lastCommaIndex >= 0 ? input.substring(lastCommaIndex + 1).trim() : input.trim();
    
    if (!currentInput) {
      return availableColumns;
    }
    
    return availableColumns.filter(col => 
      col.toLowerCase().includes(currentInput)
    );
  });

  constructor(
    private electronService: ElectronService,
    private dataSourceService: DataSourceService,
    private snackBar: MatSnackBar
  ) {}

  get dataSources() {
    return this.dataSourceService.getDataSources();
  }

  loadCSV() {
    this.loading.set(true);
    const filePath = this.csvFilePath();
    
    this.electronService.loadCSV(filePath).subscribe({
      next: (result) => {
        console.log('CSV result:', result);
        const source: DataSource = {
          id: result.tableName,
          name: `CSV: ${filePath.split('\\').pop()}`,
          type: 'csv',
          tableName: result.tableName,
          rowCount: result.rowCount,
          columns: result.columns
        };
        console.log('Adding data source with columns:', source.columns);
        this.dataSourceService.addDataSource(source);
        this.snackBar.open('CSV loaded successfully', 'Close', { duration: 3000 });
        this.loading.set(false);
      },
      error: (error) => {
        this.snackBar.open(`Error loading CSV: ${error.message}`, 'Close', { duration: 5000 });
        this.loading.set(false);
      }
    });
  }

  loadSnowflake() {
    this.loading.set(true);
    
    this.electronService.loadSnowflake(this.snowflakeConfig()).subscribe({
      next: (result) => {
        const source: DataSource = {
          id: result.tableName,
          name: `Snowflake: ${this.snowflakeConfig().database}`,
          type: 'snowflake',
          tableName: result.tableName,
          rowCount: result.rowCount
        };
        this.dataSourceService.addDataSource(source);
        this.snackBar.open('Snowflake data loaded successfully', 'Close', { duration: 3000 });
        this.loading.set(false);
      },
      error: (error) => {
        this.snackBar.open(`Error loading Snowflake: ${error.message}`, 'Close', { duration: 5000 });
        this.loading.set(false);
      }
    });
  }

  loadSynapse() {
    this.loading.set(true);
    
    this.electronService.loadSynapse(this.synapseConfig()).subscribe({
      next: (result) => {
        const source: DataSource = {
          id: result.tableName,
          name: `Synapse: ${this.synapseConfig().database}`,
          type: 'synapse',
          tableName: result.tableName,
          rowCount: result.rowCount,
          columns: result.columns
        };
        this.dataSourceService.addDataSource(source);
        this.snackBar.open('Synapse data loaded successfully', 'Close', { duration: 3000 });
        this.loading.set(false);
      },
      error: (error) => {
        this.snackBar.open(`Error loading Synapse: ${error.message}`, 'Close', { duration: 5000 });
        this.loading.set(false);
      }
    });
  }

  loadAthena() {
    this.loading.set(true);
    
    this.electronService.loadAthena(this.athenaConfig()).subscribe({
      next: (result) => {
        const source: DataSource = {
          id: result.tableName,
          name: `Athena: ${this.athenaConfig().database}`,
          type: 'athena',
          tableName: result.tableName,
          rowCount: result.rowCount,
          columns: result.columns
        };
        this.dataSourceService.addDataSource(source);
        this.snackBar.open('Athena data loaded successfully', 'Close', { duration: 3000 });
        this.loading.set(false);
      },
      error: (error) => {
        this.snackBar.open(`Error loading Athena: ${error.message}`, 'Close', { duration: 5000 });
        this.loading.set(false);
      }
    });
  }

  compareData() {
    if (!this.leftDataSource() || !this.rightDataSource()) {
      this.snackBar.open('Please select both data sources', 'Close', { duration: 3000 });
      return;
    }

    this.loading.set(true);
    
    const leftSource = this.dataSourceService.getDataSourceById(this.leftDataSource());
    const rightSource = this.dataSourceService.getDataSourceById(this.rightDataSource());
    
    const excludeColsList = this.excludeColumns() 
      ? this.excludeColumns().split(',').map(c => c.trim()).filter(c => c.length > 0)
      : [];
    
    const config = {
      leftTable: leftSource!.tableName!,
      rightTable: rightSource!.tableName!,
      keyColumns: this.keyColumns().split(',').map(c => c.trim()),
      compareColumns: this.compareColumns().split(',').map(c => c.trim()),
      excludeColumns: excludeColsList
    };

    this.keyColumnsList.set(config.keyColumns);

    this.electronService.compareData(config).subscribe({
      next: (results) => {
        this.comparisonResults.set(results);
        
        // Extract left and right data
        const leftData = results.map((r: any) => r.leftRow || {});
        const rightData = results.map((r: any) => r.rightRow || {});
        
        this.leftTableData.set(leftData);
        this.rightTableData.set(rightData);
        
        // Get column names from first result and reorder: keys first, then other columns
        if (results.length > 0 && (results[0].leftRow || results[0].rightRow)) {
          const sampleRow = results[0].leftRow || results[0].rightRow;
          const allColumns = Object.keys(sampleRow);
          
          // Separate key columns and other columns, excluding the excluded columns
          const keyColumns = config.keyColumns.filter(col => allColumns.includes(col));
          const otherColumns = allColumns.filter(col => 
            !config.keyColumns.includes(col) && !excludeColsList.includes(col)
          );
          
          // Put key columns first
          const orderedColumns = [...keyColumns, ...otherColumns];
          this.displayedColumns.set(orderedColumns);
        }
        
        // Build list of all differences for navigation
        this.buildDifferencesList();
        
        this.snackBar.open(`Comparison complete: ${results.length} differences found`, 'Close', { duration: 3000 });
        this.loading.set(false);
      },
      error: (error) => {
        this.snackBar.open(`Error comparing data: ${error.message}`, 'Close', { duration: 5000 });
        this.loading.set(false);
      }
    });
  }
  
  buildDifferencesList() {
    const differences: {rowIndex: number, column: string}[] = [];
    const results = this.comparisonResults();
    const columns = this.displayedColumns();
    
    results.forEach((result, rowIndex) => {
      if (result.differences) {
        columns.forEach(column => {
          if (result.differences[column]) {
            differences.push({ rowIndex, column });
          }
        });
      }
    });
    
    this.allDifferences.set(differences);
    this.currentDifferenceIndex.set(-1);
    this.currentHighlightedCell.set(null);
  }
  
  goToNextDifference() {
    const diffs = this.allDifferences();
    if (diffs.length === 0) {
      this.snackBar.open('No differences to navigate', 'Close', { duration: 2000 });
      return;
    }
    
    const currentIndex = this.currentDifferenceIndex();
    const nextIndex = (currentIndex + 1) % diffs.length;
    
    this.currentDifferenceIndex.set(nextIndex);
    const diff = diffs[nextIndex];
    this.currentHighlightedCell.set(diff);
    
    this.scrollToCell(diff.rowIndex, diff.column);
    
    this.snackBar.open(`Difference ${nextIndex + 1} of ${diffs.length}`, 'Close', { duration: 1500 });
  }
  
  goToPreviousDifference() {
    const diffs = this.allDifferences();
    if (diffs.length === 0) {
      this.snackBar.open('No differences to navigate', 'Close', { duration: 2000 });
      return;
    }
    
    const currentIndex = this.currentDifferenceIndex();
    const prevIndex = currentIndex <= 0 ? diffs.length - 1 : currentIndex - 1;
    
    this.currentDifferenceIndex.set(prevIndex);
    const diff = diffs[prevIndex];
    this.currentHighlightedCell.set(diff);
    
    this.scrollToCell(diff.rowIndex, diff.column);
    
    this.snackBar.open(`Difference ${prevIndex + 1} of ${diffs.length}`, 'Close', { duration: 1500 });
  }
  
  scrollToCell(rowIndex: number, column: string) {
    // Scroll both left and right tables
    setTimeout(() => {
      const leftContainer = document.querySelector('.left-table-container');
      const rightContainer = document.querySelector('.right-table-container');
      
      if (leftContainer && rightContainer) {
        // Find the cell position
        const leftTable = leftContainer.querySelector('table');
        const rightTable = rightContainer.querySelector('table');
        
        if (leftTable && rightTable) {
          const rows = leftTable.querySelectorAll('tbody tr');
          const row = rows[rowIndex];
          
          if (row) {
            // Scroll to row
            const rowTop = (row as HTMLElement).offsetTop;
            leftContainer.scrollTop = rowTop - 100;
            rightContainer.scrollTop = rowTop - 100;
            
            // Scroll to column if not a key column
            const columnIndex = this.displayedColumns().indexOf(column);
            if (columnIndex > -1 && !this.isKeyColumn(column)) {
              const cells = row.querySelectorAll('td');
              const cell = cells[columnIndex];
              if (cell) {
                const cellLeft = (cell as HTMLElement).offsetLeft;
                leftContainer.scrollLeft = cellLeft - 200;
                rightContainer.scrollLeft = cellLeft - 200;
              }
            }
          }
        }
      }
    }, 100);
  }

  // Synchronize scroll between left and right tables
  onLeftScroll(event: Event) {
    const leftElement = event.target as HTMLElement;
    const rightElement = document.querySelector('.right-table-container') as HTMLElement;
    if (rightElement) {
      rightElement.scrollLeft = leftElement.scrollLeft;
      rightElement.scrollTop = leftElement.scrollTop;
    }
  }

  onRightScroll(event: Event) {
    const rightElement = event.target as HTMLElement;
    const leftElement = document.querySelector('.left-table-container') as HTMLElement;
    if (leftElement) {
      leftElement.scrollLeft = rightElement.scrollLeft;
      leftElement.scrollTop = rightElement.scrollTop;
    }
  }

  // Check if column is a key column
  isKeyColumn(column: string): boolean {
    return this.keyColumnsList().includes(column);
  }

  // Get the left position for sticky key columns
  getKeyColumnLeft(column: string): number {
    const keyColumns = this.keyColumnsList();
    const columnIndex = this.displayedColumns().indexOf(column);
    
    if (columnIndex === -1 || !this.isKeyColumn(column)) {
      return 0;
    }
    
    // Calculate cumulative width of previous key columns
    let left = 0;
    for (let i = 0; i < columnIndex; i++) {
      const col = this.displayedColumns()[i];
      if (this.isKeyColumn(col)) {
        // Assume each column is approximately 150px wide (can be adjusted)
        left += 150;
      }
    }
    
    return left;
  }

  // Get cell class based on differences
  getCellClass(rowIndex: number, column: string): string {
    const result = this.comparisonResults()[rowIndex];
    if (!result) return '';
    
    const highlighted = this.currentHighlightedCell();
    const isHighlighted = highlighted && highlighted.rowIndex === rowIndex && highlighted.column === column;
    
    let classes = '';
    
    if (result.status === 'MISSING_IN_LEFT') classes = 'missing-left';
    else if (result.status === 'MISSING_IN_RIGHT') classes = 'missing-right';
    else if (result.differences && result.differences[column]) classes = 'different';
    
    if (isHighlighted) classes += ' highlighted';
    
    return classes;
  }

  removeDataSource(id: string) {
    this.dataSourceService.removeDataSource(id);
  }

  selectColumn(column: string) {
    const currentValue = this.keyColumns();
    const lastCommaIndex = currentValue.lastIndexOf(',');
    
    let newValue: string;
    if (lastCommaIndex >= 0) {
      // Replace the text after the last comma
      newValue = currentValue.substring(0, lastCommaIndex + 1) + ' ' + column;
    } else {
      // Replace the entire input
      newValue = column;
    }
    
    this.keyColumns.set(newValue);
  }

  selectCompareColumn(column: string) {
    const currentValue = this.compareColumns();
    const lastCommaIndex = currentValue.lastIndexOf(',');
    
    let newValue: string;
    if (lastCommaIndex >= 0) {
      // Replace the text after the last comma
      newValue = currentValue.substring(0, lastCommaIndex + 1) + ' ' + column;
    } else {
      // Replace the entire input
      newValue = column;
    }
    
    this.compareColumns.set(newValue);
  }

  selectExcludeColumn(column: string) {
    const currentValue = this.excludeColumns();
    const lastCommaIndex = currentValue.lastIndexOf(',');
    
    let newValue: string;
    if (lastCommaIndex >= 0) {
      // Replace the text after the last comma
      newValue = currentValue.substring(0, lastCommaIndex + 1) + ' ' + column;
    } else {
      // Replace the entire input
      newValue = column;
    }
    
    this.excludeColumns.set(newValue);
  }

  toggleKeyColumn(column: string, checked: boolean) {
    const current = this.selectedKeyColumns();
    let updated: string[];
    
    if (checked) {
      // Add column if not already present
      if (!current.includes(column)) {
        updated = [...current, column];
      } else {
        updated = current;
      }
    } else {
      // Remove column
      updated = current.filter(c => c !== column);
    }
    
    this.selectedKeyColumns.set(updated);
    // Update the string version for backwards compatibility
    this.keyColumns.set(updated.join(', '));
  }

  isKeyColumnSelected(column: string): boolean {
    return this.selectedKeyColumns().includes(column);
  }
  
  toggleExcludeColumn(column: string, checked: boolean) {
    const current = this.selectedExcludeColumns();
    let updated: string[];
    
    if (checked) {
      // Add column if not already present
      if (!current.includes(column)) {
        updated = [...current, column];
      } else {
        updated = current;
      }
    } else {
      // Remove column
      updated = current.filter(c => c !== column);
    }
    
    this.selectedExcludeColumns.set(updated);
    this.excludeColumns.set(updated.join(', '));
  }
  
  isExcludeColumnSelected(column: string): boolean {
    return this.selectedExcludeColumns().includes(column);
  }
}
