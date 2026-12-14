import { Component, input, output } from '@angular/core';
import { EfColumn, EfRow } from '../kit.types';

@Component({
  selector: 'ef-table',
  templateUrl: './table.html',
  styleUrl: './table.css',
})
export class EfTable {
  columns = input<EfColumn[]>([]);
  rows = input<EfRow[]>([]);
  emptyMessage = input('No records');
  rowClick = output<EfRow>();

  cellValue(row: EfRow, key: string) {
    const value = row[key];
    return value === null || value === undefined ? '' : String(value);
  }

  onRowClick(row: EfRow) {
    this.rowClick.emit(row);
  }
}
