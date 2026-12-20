import { CdkFixedSizeVirtualScroll, CdkVirtualForOf, CdkVirtualScrollViewport } from '@angular/cdk/scrolling';
import { Component, input, output } from '@angular/core';
import { EfColumn, EfRow } from '../kit.types';

export interface EfTableCellEdit {
  row: EfRow;
  rowIndex: number;
  key: string;
  value: string | number;
}

@Component({
  selector: 'ef-table',
  imports: [CdkVirtualScrollViewport, CdkFixedSizeVirtualScroll, CdkVirtualForOf],
  templateUrl: './table.html',
  styleUrl: './table.css',
})
export class EfTable {
  columns = input<EfColumn[]>([]);
  rows = input<EfRow[]>([]);
  emptyMessage = input('No records');
  /** Height of the virtual scroll viewport (default 360px). */
  height = input('360px');
  /** Row height in px for virtual scrolling (default 44). */
  rowHeight = input(44);
  rowClick = output<EfRow>();
  cellEdit = output<EfTableCellEdit>();

  cellValue(row: EfRow, key: string): string {
    const value = row[key];
    return value === null || value === undefined ? '' : String(value);
  }

  onRowClick(row: EfRow) {
    this.rowClick.emit(row);
  }

  onCellInput(row: EfRow, rowIndex: number, column: EfColumn, event: Event) {
    const target = event.target as HTMLInputElement;
    const raw = target.value;
    const value = column.inputType === 'number' ? (raw === '' ? '' : Number(raw)) : raw;
    this.cellEdit.emit({ row, rowIndex, key: column.key, value });
  }
}
