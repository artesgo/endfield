import { Component, signal } from '@angular/core';
import {
  EfAlert,
  EfBadge,
  EfButton,
  EfCheckbox,
  EfChip,
  EfColumn,
  EfDialog,
  EfDivider,
  EfEmpty,
  EfInput,
  EfOption,
  EfPanel,
  EfProgress,
  EfRow,
  EfSearch,
  EfSelect,
  EfSmartDropdown,
  EfSmartResult,
  EfSkeleton,
  EfStat,
  EfStepper,
  EfSwitch,
  EfTab,
  EfTable,
  EfTableCellEdit,
  EfTabs,
  EfTooltip,
} from '../index';

@Component({
  selector: 'ef-kit-showcase',
  imports: [
    EfAlert,
    EfBadge,
    EfButton,
    EfCheckbox,
    EfChip,
    EfDialog,
    EfDivider,
    EfEmpty,
    EfInput,
    EfPanel,
    EfProgress,
    EfSearch,
    EfSelect,
    EfSmartDropdown,
    EfSkeleton,
    EfStat,
    EfStepper,
    EfSwitch,
    EfTable,
    EfTabs,
    EfTooltip,
  ],
  templateUrl: './showcase.html',
  styleUrl: './showcase.css',
})
export class KitShowcase {
  readonly secondaryOptions: EfOption[] = [
    { value: 'attack boost', label: 'Attack boost' },
    { value: 'hp boost', label: 'HP boost' },
    { value: 'critical rate boost', label: 'Critical rate boost' },
    { value: 'arts dmg boost', label: 'Arts dmg boost' },
  ];

  readonly searchOptions = ['Thermite Cutter', 'Sundering Blade', 'Long Spring', 'Twilight Staff'];

  readonly smartCatalog: EfSmartResult[] = [
    { key: 'W-041', value: 'Thermite Cutter', metadata: '6 star | AGI | attack boost' },
    { key: 'W-012', value: 'Sundering Blade', metadata: '6 star | STR | hp boost' },
    { key: 'W-088', value: 'Long Spring', metadata: '5 star | INT | arts dmg boost' },
    { key: 'W-103', value: 'Twilight Staff', metadata: '5 star | WILL | critical rate boost' },
    { key: 'W-127', value: 'Steel Fortress', metadata: '4 star | DEF | physical resistance' },
    { key: 'W-154', value: 'Solar Flare', metadata: '5 star | INT | arts dmg boost | climate zone' },
  ];

  readonly columns: EfColumn[] = [
    { key: 'star', label: 'Stars', align: 'center' },
    { key: 'name', label: 'Weapon' },
    { key: 'primary', label: 'Primary' },
    { key: 'secondary', label: 'Secondary' },
  ];

  readonly rows: EfRow[] = [
    { star: 6, name: 'Thermite Cutter', primary: 'AGI', secondary: 'attack boost' },
    { star: 6, name: 'Sundering Blade', primary: 'STR', secondary: 'hp boost' },
    { star: 5, name: 'Long Spring', primary: 'INT', secondary: 'arts dmg boost' },
    { star: 5, name: 'Twilight Staff', primary: 'WILL', secondary: 'critical rate boost' },
  ];

  readonly tabs: EfTab[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'loadout', label: 'Loadout' },
    { id: 'logs', label: 'Logs', disabled: true },
  ];

  readonly search = signal('thermite');
  readonly weapon = signal('');
  readonly secondary = signal('attack boost');
  readonly notify = signal(true);
  readonly hideFives = signal(false);
  readonly owned = signal(2);
  readonly activeTab = signal('overview');
  readonly dialogOpen = signal(false);
  readonly alertClosed = signal(false);
  readonly progress = signal(64);
  readonly selectedRow = signal('');
  readonly panelTilt = signal(false);
  readonly chipAssault = signal(true);
  readonly chipFlow = signal(false);
  readonly chipTwilight = signal(false);
  readonly smartResults = signal<EfSmartResult[]>([]);
  readonly smartQuery = signal('');
  readonly smartChoice = signal('');

  readonly virtualColumns: EfColumn[] = [
    { key: 'id', label: 'ID', align: 'center' },
    { key: 'name', label: 'Name', editable: true },
    { key: 'value', label: 'Value', align: 'right', editable: true, inputType: 'number' },
    { key: 'note', label: 'Note', editable: true },
  ];
  readonly virtualRows = signal<EfRow[]>(this.makeVirtualRows(5000));
  readonly lastEdit = signal('');

  private makeVirtualRows(n: number): EfRow[] {
    const out: EfRow[] = [];
    for (let i = 0; i < n; i++) {
      out.push({ id: i + 1, name: `Item ${i + 1}`, value: i % 100, note: '' });
    }
    return out;
  }

  streamSmartResults() {
    const from = this.smartResults().length;
    this.smartResults.update((results) => [...results, ...this.smartCatalog.slice(from, from + 2)]);
  }

  onVirtualCellEdit(e: EfTableCellEdit) {
    this.virtualRows.update((rows) => {
      const next = rows.slice();
      const row = next[e.rowIndex];
      if (row) row[e.key] = e.value as never;
      return next;
    });
    this.lastEdit.set(`row ${e.rowIndex + 1}, ${e.key} = ${String(e.value)}`);
  }
}
