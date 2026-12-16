/**
 * Pure simulation for the Foundry top-down factory game.
 * No Angular, no DOM — fully unit-testable.
 */

export type Dir = 0 | 1 | 2 | 3; // East, South, West, North
export type OreType = 'iron' | 'copper' | 'titanium';
export type Fluid = 'water' | 'gas';
export type Terrain = 'empty' | OreType | Fluid;
export type ItemKind =
  | OreType
  | Fluid
  | `${OreType}-ingot`
  | 'component'
  | 'alloy'
  | 'advanced-component';
export type BuildingKind =
  | 'miner'
  | 'water-pump'
  | 'gas-pump'
  | 'smelter'
  | 'fabricator'
  | 'foundry'
  | 'assembler'
  | 'export-depot';
export type MachineKind = 'smelter' | 'fabricator' | 'foundry' | 'assembler';
/** Special belt tiles. `null` beltKind means a plain straight belt. */
export type BeltKind = 'splitter' | 'merger' | 'cross' | 'gate';
export type Tool = 'select' | 'demolish' | 'belt' | BeltKind | BuildingKind;
export type MachineStatus = 'running' | 'starved' | 'blocked';

export interface Building {
  kind: BuildingKind;
  ore?: OreType;
  fluid?: Fluid;
  buffer: Partial<Record<ItemKind, number>>;
  progress: number;
  timer: number;
}

export const TILE = 28;
export const MAP_W = 200;
export const MAP_H = 150;
export const BUFFER_CAP = 4;
export const MINER_RATE = 3;
export const PUMP_RATE = 2;

/** Gate throughput, in items per minute, adjustable in steps of 6 from 0 to 60. */
export const GATE_STEP = 6;
export const GATE_MAX = 60;
/** Ticks per minute — foundry.ts drives one tick every TICK_MS (400) ms. */
const TICKS_PER_MIN = 60000 / 400;

export const ORES: readonly OreType[] = ['iron', 'copper', 'titanium'];

/** Materials the colony must ship out, and how many of each are required. */
export const EXPORT_DEMAND: Record<'iron-ingot' | 'copper-ingot' | 'component' | 'alloy', number> = {
  'iron-ingot': 20,
  'copper-ingot': 15,
  component: 10,
  alloy: 5,
};

export const MACHINE_SPECS: Record<
  MachineKind,
  { inputs: Partial<Record<ItemKind, number>>; ore?: boolean; output?: ItemKind; duration: number }
> = {
  smelter: { inputs: { water: 1 }, ore: true, duration: 4 },
  fabricator: { inputs: { 'iron-ingot': 1, 'copper-ingot': 1 }, output: 'component', duration: 3 },
  foundry: {
    inputs: { 'iron-ingot': 1, 'titanium-ingot': 1, gas: 1 },
    output: 'alloy',
    duration: 5,
  },
  assembler: { inputs: { component: 1, alloy: 1 }, output: 'advanced-component', duration: 6 },
};

export const BUILDING_LABEL: Record<BuildingKind, string> = {
  miner: 'Miner',
  'water-pump': 'Water pump',
  'gas-pump': 'Gas pump',
  smelter: 'Smelter',
  fabricator: 'Fabricator',
  foundry: 'Alloy foundry',
  assembler: 'Assembler',
  'export-depot': 'Export depot',
};

const DIR_STEPS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];

export const DIR_NAMES = ['East', 'South', 'West', 'North'] as const;

export interface BeltCell {
  i: number;
  dir: Dir;
}

/** Cells and directions of a belt line from `from` to `to`, routed as an L-shaped path. */
export function beltPath(from: number, to: number, width: number): BeltCell[] {
  const x0 = from % width;
  const y0 = Math.floor(from / width);
  const x1 = to % width;
  const y1 = Math.floor(to / width);
  const at = (x: number, y: number): number => y * width + x;
  const hDir: Dir = x1 >= x0 ? 0 : 2; // east or west
  const vDir: Dir = y1 >= y0 ? 1 : 3; // south or north
  const cells: BeltCell[] = [];
  for (let x = x0; x !== x1; x += x1 > x0 ? 1 : -1) cells.push({ i: at(x, y0), dir: hDir });
  for (let y = y0; y !== y1; y += y1 > y0 ? 1 : -1) cells.push({ i: at(x1, y), dir: vDir });
  cells.push({ i: at(x1, y1), dir: y0 !== y1 ? vDir : hDir });
  return cells;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class FoundrySim {
  readonly width: number;
  readonly height: number;
  readonly terrain: Terrain[];
  readonly beltDir: (Dir | null)[];
  readonly beltKind: (BeltKind | null)[];
  readonly items: (ItemKind | null)[];
  /** Direction each item is travelling. Only the cross tile reads it, to let a
   *  perpendicular item continue straight through instead of turning. */
  readonly itemDir: (Dir | null)[];
  /** Second item slot, used only by cross tiles so both belt lines can carry an
   *  item at once — a backed-up belt does not block the crossing belt. */
  readonly items2: (ItemKind | null)[];
  readonly itemDir2: (Dir | null)[];
  /** Adjustable throughput of gate belts, in items per minute (0..60, step 6). */
  readonly gateRate: number[];
  /** Passes a gate belt has banked; an item leaves a gate once this reaches 1. */
  readonly gateCredit: number[];
  readonly buildings: (Building | null)[];
  readonly produced: Partial<Record<ItemKind, number>> = {};
  /** Items delivered to export depots, per kind — drives the export counter. */
  readonly exported: Partial<Record<ItemKind, number>> = {};
  tick = 0;

  constructor(width = MAP_W, height = MAP_H, seed = 20261213) {
    this.width = width;
    this.height = height;
    const n = width * height;
    this.terrain = new Array<Terrain>(n).fill('empty');
    this.beltDir = new Array<Dir | null>(n).fill(null);
    this.beltKind = new Array<BeltKind | null>(n).fill(null);
    this.items = new Array<ItemKind | null>(n).fill(null);
    this.itemDir = new Array<Dir | null>(n).fill(null);
    this.items2 = new Array<ItemKind | null>(n).fill(null);
    this.itemDir2 = new Array<Dir | null>(n).fill(null);
    this.gateRate = new Array<number>(n).fill(GATE_MAX);
    this.gateCredit = new Array<number>(n).fill(0);
    this.buildings = new Array<Building | null>(n).fill(null);
    this.generate(seed);
  }

  index(x: number, y: number): number {
    return y * this.width + x;
  }

  inBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  neighbor(i: number, dir: Dir): number {
    const x = i % this.width;
    const y = Math.floor(i / this.width);
    const [dx, dy] = DIR_STEPS[dir];
    const nx = x + dx;
    const ny = y + dy;
    return this.inBounds(nx, ny) ? this.index(nx, ny) : -1;
  }

  oreAt(i: number): OreType | null {
    const t = this.terrain[i];
    return t === 'iron' || t === 'copper' || t === 'titanium' ? t : null;
  }

  fluidAt(i: number): Fluid | null {
    const t = this.terrain[i];
    return t === 'water' || t === 'gas' ? t : null;
  }

  private generate(seed: number): void {
    const rand = mulberry32(seed);
    const blob = (terrain: Terrain, count: number, radius: number): void => {
      for (let c = 0; c < count; c++) {
        const cx = 2 + Math.floor(rand() * (this.width - 4));
        const cy = 2 + Math.floor(rand() * (this.height - 4));
        for (let dy = -radius; dy <= radius; dy++) {
          for (let dx = -radius; dx <= radius; dx++) {
            if (dx * dx + dy * dy > radius * radius + rand()) continue;
            const x = cx + dx;
            const y = cy + dy;
            if (this.inBounds(x, y)) this.terrain[this.index(x, y)] = terrain;
          }
        }
      }
    };
    blob('water', 1, 3);
    blob('gas', 2, 1);
    blob('iron', 3, 3);
    blob('copper', 2, 2);
    blob('titanium', 1, 2);
  }

  canPlace(i: number, tool: Tool): boolean {
    if (this.buildings[i]) return false;
    switch (tool) {
      case 'belt':
      case 'splitter':
      case 'merger':
      case 'cross':
      case 'gate':
        return true;
      case 'miner':
        return this.oreAt(i) !== null;
      case 'water-pump':
        return this.terrain[i] === 'water';
      case 'gas-pump':
        return this.terrain[i] === 'gas';
      case 'smelter':
      case 'fabricator':
      case 'foundry':
      case 'assembler':
      case 'export-depot':
        return true;
      default:
        return false;
    }
  }

  place(i: number, tool: Tool, dir: Dir = 0): boolean {
    if (this.buildings[i]) return false;
    if (tool === 'belt' || tool === 'splitter' || tool === 'merger' || tool === 'cross' || tool === 'gate') {
      // Auto-cross: if a perpendicular belt already exists here, create a cross tile instead.
      if (tool === 'belt' && this.beltDir[i] !== null && this.beltKind[i] === null) {
        const existing = this.beltDir[i] as Dir;
        const isPerpendicular = (existing === 0 || existing === 2) !== (dir === 0 || dir === 2);
        if (isPerpendicular) {
          this.beltDir[i] = dir;
          this.beltKind[i] = 'cross';
          return true;
        }
      }
      this.beltDir[i] = dir;
      this.beltKind[i] = tool === 'belt' ? null : tool;
      if (tool === 'gate') {
        this.gateRate[i] = GATE_MAX;
        this.gateCredit[i] = 0;
      }
      return true;
    }
    if (!this.canPlace(i, tool)) return false;
    // canPlace only returns true for building kinds here (belt handled above).
    const building: Building = { kind: tool as BuildingKind, buffer: {}, progress: 0, timer: 0 };
    if (tool === 'miner') building.ore = this.oreAt(i) ?? undefined;
    if (tool === 'water-pump') building.fluid = 'water';
    if (tool === 'gas-pump') building.fluid = 'gas';
    this.buildings[i] = building;
    return true;
  }

  /** Step a gate belt's throughput through 0, 6, …, 60, wrapping 60 back to 0. */
  cycleGateRate(i: number): boolean {
    if (this.beltKind[i] !== 'gate') return false;
    this.gateRate[i] = this.gateRate[i] + GATE_STEP > GATE_MAX ? 0 : this.gateRate[i] + GATE_STEP;
    return true;
  }

  remove(i: number): boolean {
    if (this.buildings[i]) {
      this.buildings[i] = null;
      return true;
    }
    if (this.beltDir[i] !== null) {
      this.beltDir[i] = null;
      this.beltKind[i] = null;
      this.items[i] = null;
      this.itemDir[i] = null;
      this.items2[i] = null;
      this.itemDir2[i] = null;
      return true;
    }
    return false;
  }

  accepts(b: Building, kind: ItemKind): boolean {
    switch (b.kind) {
      case 'smelter':
        return kind === 'water' || ORES.includes(kind as OreType);
      case 'fabricator':
        return kind === 'iron-ingot' || kind === 'copper-ingot';
      case 'foundry':
        return kind === 'iron-ingot' || kind === 'titanium-ingot' || kind === 'gas';
      case 'assembler':
        return kind === 'component' || kind === 'alloy';
      default:
        return false;
    }
  }

  private hasInputs(b: Building): boolean {
    const spec = MACHINE_SPECS[b.kind as MachineKind];
    const fixed = Object.entries(spec.inputs).every(
      ([kind, need]) => (b.buffer[kind as ItemKind] ?? 0) >= (need as number),
    );
    if (!fixed) return false;
    if (!spec.ore) return true;
    return ORES.some((ore) => (b.buffer[ore] ?? 0) >= 1);
  }

  private consumeInputs(b: Building): void {
    const spec = MACHINE_SPECS[b.kind as MachineKind];
    for (const [kind, need] of Object.entries(spec.inputs)) {
      b.buffer[kind as ItemKind] = (b.buffer[kind as ItemKind] as number) - (need as number);
    }
    if (spec.ore) {
      const ore = ORES.find((o) => (b.buffer[o] ?? 0) >= 1) as OreType;
      b.buffer[ore] = (b.buffer[ore] as number) - 1;
    }
  }

  private outputOf(b: Building): ItemKind {
    if (b.kind === 'smelter') {
      const ore = ORES.find((o) => (b.buffer[o] ?? 0) >= 1) as OreType;
      return `${ore}-ingot`;
    }
    return MACHINE_SPECS[b.kind as MachineKind].output as ItemKind;
  }

  /** A belt carries a product away from machine `i` only when it does not feed `i` back. */
  private isOutputBelt(i: number, t: number): boolean {
    const dir = this.beltDir[t];
    return dir !== null && this.neighbor(t, dir) !== i;
  }

  private hasOutputSpace(i: number): boolean {
    for (let d = 0; d < 4; d++) {
      const t = this.neighbor(i, d as Dir);
      if (t >= 0 && this.items[t] === null && this.isOutputBelt(i, t)) return true;
    }
    return false;
  }

  /** Which of a cross tile's two item slots an item travelling in `dir` occupies: the belt's
   *  own line (parallel to it) or the crossing line (perpendicular). Non-cross cells use slot 0. */
  private slotFor(i: number, dir: Dir): number {
    if (this.beltKind[i] !== 'cross') return 0;
    const belt = this.beltDir[i] as Dir;
    return dir === belt || dir === ((belt + 2) % 4) ? 0 : 1;
  }

  private itemKindAt(i: number, slot: number): ItemKind | null {
    return slot === 0 ? this.items[i] : this.items2[i];
  }

  private itemDirAt(i: number, slot: number): Dir | null {
    return slot === 0 ? this.itemDir[i] : this.itemDir2[i];
  }

  private setItemAt(i: number, slot: number, kind: ItemKind, dir: Dir): void {
    if (slot === 0) {
      this.items[i] = kind;
      this.itemDir[i] = dir;
    } else {
      this.items2[i] = kind;
      this.itemDir2[i] = dir;
    }
  }

  private clearItemAt(i: number, slot: number): void {
    if (slot === 0) {
      this.items[i] = null;
      this.itemDir[i] = null;
    } else {
      this.items2[i] = null;
      this.itemDir2[i] = null;
    }
  }

  private emit(i: number, kind: ItemKind): boolean {
    for (let d = 0; d < 4; d++) {
      const t = this.neighbor(i, d as Dir);
      if (t < 0 || !this.isOutputBelt(i, t)) continue;
      const slot = this.slotFor(t, d as Dir);
      if (this.itemKindAt(t, slot) === null) {
        this.setItemAt(t, slot, kind, d as Dir);
        this.produced[kind] = (this.produced[kind] ?? 0) + 1;
        return true;
      }
    }
    return false;
  }

  /** One simulation tick: machines produce, then belts move items. */
  advance(): void {
    this.tick++;
    for (let i = 0; i < this.buildings.length; i++) {
      const b = this.buildings[i];
      if (!b) continue;
      if (b.kind === 'export-depot') continue; // ships items, never processes them
      if (b.kind === 'miner' || b.kind === 'water-pump' || b.kind === 'gas-pump') {
        const rate = b.kind === 'miner' ? MINER_RATE : PUMP_RATE;
        b.timer++;
        if (b.timer >= rate) {
          const kind: ItemKind = b.kind === 'miner' ? (b.ore as ItemKind) : (b.fluid as ItemKind);
          if (this.emit(i, kind)) b.timer = 0;
          else b.timer = rate;
        }
      } else {
        const spec = MACHINE_SPECS[b.kind as MachineKind];
        if (!this.hasInputs(b)) continue;
        if (b.progress < spec.duration) {
          b.progress++;
          continue;
        }
        const kind = this.outputOf(b);
        if (this.emit(i, kind)) {
          this.consumeInputs(b);
          b.progress = 0;
        }
      }
    }
    // Gates bank passes towards their rate limit; an item only leaves when one is banked.
    for (let i = 0; i < this.items.length; i++) {
      if (this.beltKind[i] === 'gate') this.gateCredit[i] += this.gateRate[i] / TICKS_PER_MIN;
    }
    this.moveItems();
  }

  /** Output directions of the belt at `i`. A splitter feeds three directions (straight and both
   *  sides); a cross feeds the direction its item is already travelling (so perpendicular items
   *  pass straight through); everything else feeds one. */
  private outputsOf(i: number, itemDir?: Dir | null): Dir[] {
    const dir = this.beltDir[i] as Dir;
    if (this.beltKind[i] === 'splitter') {
      return [dir, ((dir + 1) % 4) as Dir, ((dir + 3) % 4) as Dir];
    }
    if (this.beltKind[i] === 'cross') return [itemDir ?? dir];
    return [dir];
  }

  private moveItems(): void {
    // Tracks (cell, slot) pairs that already received an item this tick, so nothing moves twice.
    const received = new Set<number>();
    for (let i = 0; i < this.items.length; i++) {
      for (let slot = 0; slot < 2; slot++) {
        const kind = this.itemKindAt(i, slot);
        if (!kind || received.has(i * 2 + slot)) continue;
        if (this.beltKind[i] === 'gate' && this.gateCredit[i] < 1) continue;
        const outputs = this.outputsOf(i, this.itemDirAt(i, slot));
        // Splitters alternate which output they feed first, so the flow is shared between them.
        const start = outputs.length > 1 ? this.tick % outputs.length : 0;
        let moved = false;
        for (let k = 0; k < outputs.length && !moved; k++) {
          const dir = outputs[(start + k) % outputs.length];
          const t = this.neighbor(i, dir);
          if (t < 0) continue;
          const target = this.buildings[t];
          if (target) {
            if (target.kind === 'export-depot') {
              this.exported[kind] = (this.exported[kind] ?? 0) + 1;
              this.clearItemAt(i, slot);
              moved = true;
            } else if (this.accepts(target, kind) && (target.buffer[kind] ?? 0) < BUFFER_CAP) {
              target.buffer[kind] = (target.buffer[kind] ?? 0) + 1;
              this.clearItemAt(i, slot);
              moved = true;
            }
            continue;
          }
          if (this.beltDir[t] !== null) {
            const destSlot = this.slotFor(t, dir);
            const destKey = t * 2 + destSlot;
            if (this.itemKindAt(t, destSlot) === null && !received.has(destKey)) {
              this.setItemAt(t, destSlot, kind, dir);
              this.clearItemAt(i, slot);
              received.add(destKey);
              moved = true;
            }
          }
        }
        if (moved && this.beltKind[i] === 'gate') this.gateCredit[i] -= 1;
      }
    }
  }

  /** True when the item in slot `slot` of cell `i` will travel to its next cell on the upcoming
   *  tick. Cross tiles have two independent slots, so each is checked on its own. */
  willMoveAt(i: number, slot: number): boolean {
    const kind = this.itemKindAt(i, slot);
    if (!kind) return false;
    if (this.beltDir[i] === null) return false;
    if (this.beltKind[i] === 'gate' && this.gateCredit[i] < 1) return false;
    for (const d of this.outputsOf(i, this.itemDirAt(i, slot))) {
      const t = this.neighbor(i, d);
      if (t < 0) continue;
      const target = this.buildings[t];
      if (target) {
        if (target.kind === 'export-depot') return true;
        if (this.accepts(target, kind) && (target.buffer[kind] ?? 0) < BUFFER_CAP) return true;
        continue;
      }
      if (this.beltDir[t] !== null && this.itemKindAt(t, this.slotFor(t, d)) === null) return true;
    }
    return false;
  }

  /** True when any item resting on cell `i` will travel on the upcoming tick. */
  willMove(i: number): boolean {
    return this.willMoveAt(i, 0) || this.willMoveAt(i, 1);
  }

  status(i: number): MachineStatus | null {
    const b = this.buildings[i];
    if (!b) return null;
    if (b.kind === 'export-depot') return 'running'; // always ready to receive exports
    if (b.kind === 'miner' || b.kind === 'water-pump' || b.kind === 'gas-pump') {
      const rate = b.kind === 'miner' ? MINER_RATE : PUMP_RATE;
      return b.timer >= rate && !this.hasOutputSpace(i) ? 'blocked' : 'running';
    }
    if (!this.hasInputs(b)) return 'starved';
    const spec = MACHINE_SPECS[b.kind as MachineKind];
    if (b.progress >= spec.duration && !this.hasOutputSpace(i)) return 'blocked';
    return 'running';
  }
}