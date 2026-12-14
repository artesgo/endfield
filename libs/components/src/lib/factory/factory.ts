import { afterNextRender, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import {
  EfAlert,
  EfBadge,
  EfButton,
  EfColumn,
  EfDialog,
  EfDivider,
  EfPanel,
  EfProgress,
  EfSelect,
  EfStat,
  EfStepper,
  EfSwitch,
  EfTable,
  EfTone,
} from '../ui-kit';

type Recipe = 'smelt' | 'fabricate';

type LineState = 'running' | 'starved' | 'stalled' | 'idle';

// Type alias (not interface) so log rows satisfy the kit's EfRow index signature.
type FactoryLog = { shift: string; event: string };

type FactoryLine = { id: number; recipe: Recipe; level: number; active: boolean };

const DRAW: Record<Recipe, number> = { smelt: 6, fabricate: 8 };
const ORE_IN: Record<Recipe, number> = { smelt: 1, fabricate: 0 };
const INGOT_IN: Record<Recipe, number> = { smelt: 0, fabricate: 3 };
const INGOT_OUT: Record<Recipe, number> = { smelt: 2, fabricate: 0 };
const PLATE_OUT: Record<Recipe, number> = { smelt: 0, fabricate: 1 };

const INGOT_PRICE = 6;
const PLATE_PRICE = 30;
const ORE_BATCH = 25;
const ORE_COST = 100;
const LINE_COST = 450;
const GENERATOR_COST = 600;
const MAX_LINES = 6;
const MAX_LEVEL = 5;
const MAX_GENERATORS = 3;

const STATE_TONE: Record<LineState, EfTone> = {
  running: 'originium',
  starved: 'amber',
  stalled: 'danger',
  idle: 'neutral',
};

@Component({
  selector: 'ef-factory',
  imports: [
    EfAlert,
    EfBadge,
    EfButton,
    EfDialog,
    EfDivider,
    EfPanel,
    EfProgress,
    EfSelect,
    EfStat,
    EfStepper,
    EfSwitch,
    EfTable,
  ],
  templateUrl: './factory.html',
  styleUrl: './factory.css',
})
export class Factory {
  private readonly destroyRef = inject(DestroyRef);

  readonly running = signal(true);
  readonly autoSell = signal(false);
  readonly credits = signal(900);
  readonly ore = signal(60);
  readonly ingots = signal(0);
  readonly plates = signal(0);
  readonly generators = signal(1);
  readonly lines = signal<FactoryLine[]>([{ id: 1, recipe: 'smelt', level: 1, active: true }]);
  readonly shift = signal(0);
  readonly logs = signal<FactoryLog[]>([]);
  readonly buildOpen = signal(false);
  readonly gridAlertClosed = signal(false);
  readonly feedAlertClosed = signal(false);

  readonly maxLevel = MAX_LEVEL;
  readonly maxLines = MAX_LINES;
  readonly oreBatch = ORE_BATCH;
  readonly oreCost = ORE_COST;
  readonly lineCost = LINE_COST;
  readonly generatorCost = GENERATOR_COST;

  readonly recipeOptions = [
    { value: 'smelt', label: 'Smelt ore → ingots' },
    { value: 'fabricate', label: 'Fabricate ingots → plates' },
  ];

  readonly logColumns: EfColumn[] = [
    { key: 'shift', label: 'Shift' },
    { key: 'event', label: 'Event' },
  ];

  readonly capacity = computed(() => 40 + 40 * this.generators());
  readonly draw = computed(() =>
    this.lines()
      .filter((line) => line.active)
      .reduce((sum, line) => sum + DRAW[line.recipe] * line.level, 0),
  );
  readonly overload = computed(() => this.draw() > this.capacity());
  readonly starving = computed(() => this.lines().some((line) => this.lineState(line) === 'starved'));
  readonly stockValue = computed(() => this.ingots() * INGOT_PRICE + this.plates() * PLATE_PRICE);
  readonly canBuildLine = computed(() => this.lines().length < MAX_LINES && this.credits() >= LINE_COST);
  readonly canInstallGenerator = computed(
    () => this.generators() < MAX_GENERATORS && this.credits() >= GENERATOR_COST,
  );

  constructor() {
    afterNextRender(() => {
      const id = setInterval(() => this.advance(), 1000);
      this.destroyRef.onDestroy(() => clearInterval(id));
    });
  }

  /** One production tick. Public so tests can drive the sim without timers. */
  advance() {
    if (!this.running()) {
      return;
    }
    this.shift.update((n) => n + 1);

    if (this.overload()) {
      this.log('Grid overload — production halted.');
      return;
    }

    for (const line of this.lines()) {
      if (line.active && !this.produce(line)) {
        this.log(`Line ${this.lineCode(line.id)} starved — input short.`);
      }
    }

    if (this.autoSell()) {
      this.sellStock(true);
    }
  }

  toggleShift() {
    this.running.update((value) => !value);
    this.log(this.running() ? 'Shift resumed.' : 'Shift halted.');
  }

  sellStock(silent = false) {
    const revenue = this.stockValue();
    if (!revenue) {
      return;
    }
    this.credits.update((credits) => credits + revenue);
    this.ingots.set(0);
    this.plates.set(0);
    if (!silent) {
      this.log(`Sold stock for ${revenue} credits.`);
    }
  }

  buyOre() {
    if (this.credits() < ORE_COST) {
      this.log('Purchase refused — not enough credits.');
      return;
    }
    this.credits.update((credits) => credits - ORE_COST);
    this.ore.update((ore) => ore + ORE_BATCH);
    this.log(`Bought ${ORE_BATCH} ore for ${ORE_COST} credits.`);
  }

  installGenerator() {
    if (!this.canInstallGenerator()) {
      this.log('Generator refused — budget or grid limit.');
      return;
    }
    this.credits.update((credits) => credits - GENERATOR_COST);
    this.generators.update((count) => count + 1);
    this.log('Generator online — grid capacity increased.');
  }

  buildLine() {
    if (!this.canBuildLine()) {
      this.log('Commission refused — budget or bay limit.');
      return;
    }
    const id = Math.max(...this.lines().map((line) => line.id)) + 1;
    this.credits.update((credits) => credits - LINE_COST);
    this.lines.update((lines) => [...lines, { id, recipe: 'smelt', level: 1, active: true }]);
    this.buildOpen.set(false);
    this.log(`Line ${this.lineCode(id)} commissioned.`);
  }

  upgrade(id: number) {
    const line = this.lines().find((item) => item.id === id);
    if (!line || line.level >= MAX_LEVEL) {
      return;
    }
    const cost = this.upgradeCost(line);
    if (this.credits() < cost) {
      this.log(`Upgrade refused — ${cost} credits required.`);
      return;
    }
    this.credits.update((credits) => credits - cost);
    this.setLevel(id, line.level + 1);
    this.log(`Line ${this.lineCode(id)} upgraded to level ${line.level + 1}.`);
  }

  setRecipe(id: number, recipe: string) {
    this.patchLine(id, { recipe: recipe as Recipe });
  }

  setLevel(id: number, level: number) {
    this.patchLine(id, { level: Math.min(MAX_LEVEL, Math.max(1, level)) });
  }

  toggleLine(id: number, active: boolean) {
    this.patchLine(id, { active });
    this.log(`Line ${this.lineCode(id)} ${active ? 'online' : 'offline'}.`);
  }

  lineCode(id: number) {
    return id.toString().padStart(2, '0');
  }

  lineDraw(line: FactoryLine) {
    return line.active ? DRAW[line.recipe] * line.level : 0;
  }

  lineState(line: FactoryLine): LineState {
    if (!line.active) {
      return 'idle';
    }
    if (this.overload()) {
      return 'stalled';
    }
    const starved =
      line.recipe === 'smelt' ? this.ore() < line.level : this.ingots() < INGOT_IN.fabricate * line.level;
    return starved ? 'starved' : 'running';
  }

  stateTone(state: LineState) {
    return STATE_TONE[state];
  }

  upgradeCost(line: FactoryLine) {
    return 200 * line.level;
  }

  private produce(line: FactoryLine) {
    const ore = ORE_IN[line.recipe] * line.level;
    const ingots = INGOT_IN[line.recipe] * line.level;
    if (this.ore() < ore || this.ingots() < ingots) {
      return false;
    }
    this.ore.update((value) => value - ore);
    this.ingots.update((value) => value - ingots + INGOT_OUT[line.recipe] * line.level);
    this.plates.update((value) => value + PLATE_OUT[line.recipe] * line.level);
    return true;
  }

  private patchLine(id: number, patch: Partial<FactoryLine>) {
    this.lines.update((lines) => lines.map((line) => (line.id === id ? { ...line, ...patch } : line)));
  }

  private log(event: string) {
    this.logs.update((logs) => {
      if (logs[0]?.event === event) {
        return logs;
      }
      return [{ shift: `S${this.shift().toString().padStart(4, '0')}`, event }, ...logs].slice(0, 12);
    });
  }
}
