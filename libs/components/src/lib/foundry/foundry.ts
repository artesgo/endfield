import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
  ViewChild,
} from '@angular/core';
import {
  EfAlert,
  EfBadge,
  EfButton,
  EfChip,
  EfColumn,
  EfDialog,
  EfPanel,
  EfProgress,
  EfStat,
  EfSwitch,
  EfTable,
  EfTone,
  EfTooltip,
} from '../ui-kit';
import {
  BUILDING_LABEL,
  BeltCell,
  beltPath,
  BeltKind,
  DIR_NAMES,
  EXPORT_DEMAND,
  FoundrySim,
  GATE_MAX,
  ItemKind,
  MachineKind,
  MachineStatus,
  MAP_H,
  MAP_W,
  MACHINE_SPECS,
  TILE,
  Tool,
} from './foundry-sim';

export interface LabelGroups {
  ores: boolean;
  fluids: boolean;
  ingots: boolean;
  parts: boolean;
}

export interface FoundryView {
  panX: number;
  panY: number;
  tile: number;
  viewW: number;
  viewH: number;
  hover: number | null;
  tool: Tool;
  beltDir: 0 | 1 | 2 | 3;
  selected: number | null;
  labels: LabelGroups;
  /** 0..1 progress through the current tick; items glide along belts by this fraction. */
  progress?: number;
  /** Semi-transparent ghost of the belt line being drawn (start click → hover). */
  beltPreview?: BeltCell[] | null;
}

/** How long one production tick lasts, in milliseconds — the glide animation's period. */
export const TICK_MS = 400;

type FoundryLog = { tick: string; event: string };

const TERRAIN_FILL: Record<string, string> = {
  empty: '#141a22',
  iron: '#39434f',
  copper: '#4a3a28',
  titanium: '#37314e',
  water: '#12324a',
  gas: '#153a2e',
};

const TERRAIN_DOT: Record<string, string> = {
  empty: '#1c2530',
  iron: '#7d8b99',
  copper: '#c97f3d',
  titanium: '#9a86e8',
  water: '#2a6a8f',
  gas: '#3fa87e',
};

const BUILDING_FILL: Record<string, string> = {
  miner: '#d9a441',
  'water-pump': '#3fa9d9',
  'gas-pump': '#3fa87e',
  smelter: '#e0653a',
  fabricator: '#59d2e8',
  foundry: '#b06ae8',
  assembler: '#5ad97a',
  'export-depot': '#f0c04a',
};

const BUILDING_LETTER: Record<string, string> = {
  miner: 'M',
  'water-pump': 'W',
  'gas-pump': 'G',
  smelter: 'S',
  fabricator: 'F',
  foundry: 'Y',
  assembler: 'A',
  'export-depot': 'E',
};

const ITEM_FILL: Record<ItemKind, string> = {
  iron: '#8fa3b8',
  copper: '#d98a4a',
  titanium: '#a98ff0',
  water: '#4aa8e0',
  gas: '#4ad9a8',
  'iron-ingot': '#c3d2e0',
  'copper-ingot': '#f0b27a',
  'titanium-ingot': '#cbb8ff',
  component: '#7ae4f2',
  alloy: '#e07af2',
  'advanced-component': '#7af29a',
};

const ITEM_LETTER: Record<ItemKind, string> = {
  iron: 'Fe',
  copper: 'Cu',
  titanium: 'Ti',
  water: 'H2O',
  gas: 'G',
  'iron-ingot': 'Fe',
  'copper-ingot': 'Cu',
  'titanium-ingot': 'Ti',
  component: 'C',
  alloy: 'A',
  'advanced-component': 'X',
};

const STATUS_TONE: Record<MachineStatus, EfTone> = {
  running: 'ok',
  starved: 'amber',
  blocked: 'danger',
};

const DIR_STEPS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];

function labelGroup(kind: ItemKind): keyof LabelGroups {
  if (kind === 'iron' || kind === 'copper' || kind === 'titanium') return 'ores';
  if (kind === 'water' || kind === 'gas') return 'fluids';
  if (kind.endsWith('-ingot')) return 'ingots';
  return 'parts';
}

/** Human-readable name for an item kind, e.g. "iron-ingot" → "Iron Ingot". */
function itemLabel(kind: ItemKind): string {
  return kind
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function drawTerrainDetail(
  ctx: CanvasRenderingContext2D,
  terrain: string,
  px: number,
  py: number,
  tile: number,
): void {
  ctx.fillStyle = TERRAIN_DOT[terrain];
  if (terrain === 'iron' || terrain === 'copper' || terrain === 'titanium') {
    ctx.fillRect(px + tile * 0.25, py + tile * 0.3, 3, 3);
    ctx.fillRect(px + tile * 0.6, py + tile * 0.55, 3, 3);
    ctx.fillRect(px + tile * 0.4, py + tile * 0.75, 3, 3);
  } else if (terrain === 'water') {
    ctx.fillRect(px + tile * 0.2, py + tile * 0.4, tile * 0.6, 2);
    ctx.fillRect(px + tile * 0.3, py + tile * 0.65, tile * 0.5, 2);
  } else if (terrain === 'gas') {
    ctx.fillRect(px + tile * 0.3, py + tile * 0.3, 3, 3);
    ctx.fillRect(px + tile * 0.6, py + tile * 0.6, 3, 3);
  }
}

/** Fills a triangular arrow centred on (cx, cy) pointing in `dir`. */
function drawArrow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  dir: 0 | 1 | 2 | 3,
  len: number,
  half: number,
  color: string,
): void {
  const [dx, dy] = DIR_STEPS[dir];
  const [pxx, pyy] = [-dy, dx];
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx + dx * len, cy + dy * len);
  ctx.lineTo(cx - dx * len * 0.5 + pxx * half, cy - dy * len * 0.5 + pyy * half);
  ctx.lineTo(cx - dx * len * 0.5 - pxx * half, cy - dy * len * 0.5 - pyy * half);
  ctx.closePath();
  ctx.fill();
}

function drawBelt(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  tile: number,
  dir: 0 | 1 | 2 | 3,
  kind: BeltKind | null = null,
  rate = GATE_MAX,
): void {
  ctx.fillStyle = '#232c38';
  ctx.fillRect(px, py, tile, tile);
  const cx = px + tile / 2;
  const cy = py + tile / 2;

  if (kind === 'splitter') {
    // One input arrow pointing in from the back, and three output arrows (straight + both sides).
    const inDir = ((dir + 2) % 4) as 0 | 1 | 2 | 3;
    const [ix, iy] = DIR_STEPS[inDir];
    const [ipxx, ipyy] = [-iy, ix];
    const base = tile * 0.34;
    const halfW = tile * 0.13;
    ctx.fillStyle = '#6ee7f0';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + ix * base + ipxx * halfW, cy + iy * base + ipyy * halfW);
    ctx.lineTo(cx + ix * base - ipxx * halfW, cy + iy * base - ipyy * halfW);
    ctx.closePath();
    ctx.fill();
    drawArrow(ctx, cx, cy, dir, 7, 4, '#f0c04a');
    drawArrow(ctx, cx, cy, ((dir + 1) % 4) as 0 | 1 | 2 | 3, 7, 4, '#f0c04a');
    drawArrow(ctx, cx, cy, ((dir + 3) % 4) as 0 | 1 | 2 | 3, 7, 4, '#f0c04a');
  } else {
    drawArrow(ctx, cx, cy, dir, 8, 6, '#6ee7f0');
    if (kind === 'gate') {
      // The throughput limit is printed on the tile so the setting is visible at a glance.
      ctx.fillStyle = rate === 0 ? '#e0653a' : '#f0c04a';
      ctx.font = `bold ${Math.floor(tile * 0.26)}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(rate), cx, cy + tile * 0.32);
    }
    if (kind === 'merger') {
      // Input markers on the two perpendicular edges feed this belt.
      const [dx, dy] = DIR_STEPS[dir];
      const [pxx, pyy] = [-dy, dx];
      const m = tile * 0.16;
      ctx.fillStyle = '#5ad97a';
      ctx.fillRect(cx - pxx * tile * 0.32 - m / 2, cy - pyy * tile * 0.32 - m / 2, m, m);
      ctx.fillRect(cx + pxx * tile * 0.32 - m / 2, cy + pyy * tile * 0.32 - m / 2, m, m);
    } else if (kind === 'cross') {
      // A perpendicular line through the cell marks the crossing.
      const [dx, dy] = DIR_STEPS[dir];
      const [pxx, pyy] = [-dy, dx];
      ctx.strokeStyle = '#f0c04a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - pxx * tile * 0.42, cy - pyy * tile * 0.42);
      ctx.lineTo(cx + pxx * tile * 0.42, cy + pyy * tile * 0.42);
      ctx.stroke();
      ctx.lineWidth = 1;
    }
  }
}

function drawBuilding(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  tile: number,
  kind: string,
): void {
  ctx.fillStyle = BUILDING_FILL[kind];
  ctx.fillRect(px + 2, py + 2, tile - 4, tile - 4);
  ctx.fillStyle = '#0b0f14';
  ctx.font = `bold ${Math.floor(tile * 0.5)}px monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(BUILDING_LETTER[kind], px + tile / 2, py + tile / 2 + 1);
}

function drawItem(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  tile: number,
  kind: ItemKind,
  labels: LabelGroups,
): void {
  const cx = px + tile / 2;
  const cy = py + tile / 2;
  ctx.fillStyle = ITEM_FILL[kind];
  ctx.beginPath();
  ctx.arc(cx, cy, tile * 0.22, 0, Math.PI * 2);
  ctx.fill();
  if (labels[labelGroup(kind)]) {
    ctx.fillStyle = '#0b0f14';
    ctx.font = `bold ${Math.floor(tile * 0.3)}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ITEM_LETTER[kind], cx, cy + 1);
  }
}

/** Pixel offset that glides the item in slot `slot` of cell `i` along its belt by the tick's progress. */
function itemOffset(sim: FoundrySim, i: number, tile: number, progress: number, slot: number): [number, number] {
  if (progress <= 0 || !sim.willMoveAt(i, slot)) return [0, 0];
  // A cross glides along the direction its item is travelling, not the belt's facing.
  const itemDir = slot === 0 ? sim.itemDir[i] : sim.itemDir2[i];
  const dir = sim.beltKind[i] === 'cross' ? (itemDir ?? sim.beltDir[i]) : sim.beltDir[i];
  if (dir === null) return [0, 0];
  const [dx, dy] = DIR_STEPS[dir];
  return [dx * tile * progress, dy * tile * progress];
}

/** Draws the whole visible map. Exported so tests can drive it with a stub context. */
export function drawFoundry(
  ctx: CanvasRenderingContext2D,
  sim: FoundrySim,
  view: FoundryView,
): void {
  const { panX, panY, tile, viewW, viewH } = view;
  ctx.clearRect(0, 0, viewW, viewH);
  ctx.fillStyle = '#0b0f14';
  ctx.fillRect(0, 0, viewW, viewH);

  const x0 = Math.max(0, Math.floor(-panX / tile));
  const y0 = Math.max(0, Math.floor(-panY / tile));
  const x1 = Math.min(sim.width - 1, Math.ceil((viewW - panX) / tile));
  const y1 = Math.min(sim.height - 1, Math.ceil((viewH - panY) / tile));

  // Pass 1: terrain, belts, buildings and the grid.
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const i = sim.index(x, y);
      const px = panX + x * tile;
      const py = panY + y * tile;
      ctx.fillStyle = TERRAIN_FILL[sim.terrain[i]];
      ctx.fillRect(px, py, tile, tile);
      drawTerrainDetail(ctx, sim.terrain[i], px, py, tile);
      const dir = sim.beltDir[i];
      if (dir !== null) drawBelt(ctx, px, py, tile, dir, sim.beltKind[i], sim.gateRate[i]);
      const b = sim.buildings[i];
      if (b) drawBuilding(ctx, px, py, tile, b.kind);
      ctx.strokeStyle = 'rgba(255,255,255,0.04)';
      ctx.strokeRect(px + 0.5, py + 0.5, tile - 1, tile - 1);
    }
  }

  // Pass 2: items last, so a gliding item is never hidden by the cell it moves into.
  // Belts to the right/below are drawn after the cell an item comes from, so drawing
  // items in a separate pass keeps them on top for every direction. A cross tile can
  // hold two items (one per belt line), so both slots are drawn.
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const i = sim.index(x, y);
      const px = panX + x * tile;
      const py = panY + y * tile;
      for (let slot = 0; slot < 2; slot++) {
        const item = slot === 0 ? sim.items[i] : sim.items2[i];
        if (!item) continue;
        const [ox, oy] = itemOffset(sim, i, tile, view.progress ?? 0, slot);
        drawItem(ctx, px + ox, py + oy, tile, item, view.labels);
      }
    }
  }

  // Ghost of the belt line being drawn from the start click to the hover cell.
  if (view.beltPreview) {
    ctx.globalAlpha = 0.55;
    for (const cell of view.beltPreview) {
      const x = cell.i % sim.width;
      const y = Math.floor(cell.i / sim.width);
      drawBelt(ctx, panX + x * tile, panY + y * tile, tile, cell.dir);
    }
    ctx.globalAlpha = 1;
  }

  if (view.selected !== null && sim.buildings[view.selected]) {
    const x = view.selected % sim.width;
    const y = Math.floor(view.selected / sim.width);
    ctx.strokeStyle = '#59d2e8';
    ctx.lineWidth = 2;
    ctx.strokeRect(panX + x * tile + 1, panY + y * tile + 1, tile - 2, tile - 2);
    ctx.lineWidth = 1;
  }

  if (view.hover !== null) {
    const x = view.hover % sim.width;
    const y = Math.floor(view.hover / sim.width);
    const px = panX + x * tile;
    const py = panY + y * tile;
    const placing = view.tool !== 'select' && view.tool !== 'demolish';
    const ok = placing
      ? sim.canPlace(view.hover, view.tool)
      : view.tool === 'demolish'
        ? Boolean(sim.buildings[view.hover] || sim.beltDir[view.hover] !== null)
        : Boolean(sim.buildings[view.hover]);
    ctx.strokeStyle = ok ? '#7af29a' : '#e0653a';
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 1, py + 1, tile - 2, tile - 2);
    ctx.lineWidth = 1;
    if (placing && ok) {
      ctx.globalAlpha = 0.5;
      // The ghost sits one tile diagonally off the cursor so the hovered tile
      // stays visible; the outline above still marks the placement target.
      const gx = px + tile;
      const gy = py + tile;
      if (
        view.tool === 'belt' ||
        view.tool === 'splitter' ||
        view.tool === 'merger' ||
        view.tool === 'cross' ||
        view.tool === 'gate'
      ) {
        drawBelt(ctx, gx, gy, tile, view.beltDir, view.tool === 'belt' ? null : view.tool);
      } else {
        drawBuilding(ctx, gx, gy, tile, view.tool);
      }
      ctx.globalAlpha = 1;
    }
  }
}

@Component({
  selector: 'ef-foundry',
  imports: [
    EfAlert,
    EfBadge,
    EfButton,
    EfChip,
    EfDialog,
    EfPanel,
    EfProgress,
    EfStat,
    EfSwitch,
    EfTable,
    EfTooltip,
  ],
  templateUrl: './foundry.html',
  styleUrl: './foundry.css',
})
export class Foundry {
  private readonly destroyRef = inject(DestroyRef);
  readonly sim = new FoundrySim();
  private readonly statuses = new Map<number, MachineStatus>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private toastTimer: ReturnType<typeof setTimeout> | null = null;
  private rafId: number | null = null;
  private lastTickAt = 0;

  @ViewChild('mapCanvas', { static: true }) canvasEl!: { nativeElement: HTMLCanvasElement };

  readonly running = signal(true);
  readonly tick = signal(0);
  readonly tool = signal<Tool>('select');
  readonly beltDir = signal<0 | 1 | 2 | 3>(0);
  /** Start cell of a belt line being drawn; null when no line is in progress. */
  readonly beltAnchor = signal<number | null>(null);
  readonly selected = signal<number | null>(null);
  readonly hover = signal<number | null>(null);
  readonly buildTab = signal('extraction');
  readonly helpOpen = signal(false);
  readonly buildMenuOpen = signal(false);
  readonly statsOpen = signal(false);
  readonly logOpen = signal(false);
  readonly labelsOpen = signal(false);
  readonly controlsVisible = signal(true);
  readonly labels = signal<LabelGroups>({ ores: true, fluids: true, ingots: true, parts: true });
  readonly produced = signal<Partial<Record<ItemKind, number>>>({});
  readonly exported = signal<Partial<Record<ItemKind, number>>>({});
  readonly exportOpen = signal(false);
  readonly logs = signal<FoundryLog[]>([]);

  // Viewport geometry: the map is scrolled with drag-to-pan.
  readonly viewW = signal(0);
  readonly viewH = signal(0);
  readonly tileSize = signal(TILE);
  readonly offsetX = signal(0);
  readonly offsetY = signal(0);
  readonly mouseX = signal(0);
  readonly mouseY = signal(0);
  readonly pointerInside = signal(false);
  // Drag-to-pan state
  private isDragging = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragStartOffsetX = 0;
  private dragStartOffsetY = 0;

  readonly mapWidth = MAP_W;
  readonly mapHeight = MAP_H;
  readonly dirNames = DIR_NAMES;

  readonly buildTabs = [
    { id: 'extraction', label: 'Extraction', icon: '⛏' },
    { id: 'refining', label: 'Refining', icon: '⚗' },
    { id: 'fabrication', label: 'Fabrication', icon: '⚙' },
  ];

  readonly logColumns: EfColumn[] = [
    { key: 'tick', label: 'Tick' },
    { key: 'event', label: 'Event' },
  ];

  readonly advancedCount = computed(() => this.produced()['advanced-component'] ?? 0);
  readonly alloyCount = computed(() => this.produced()['alloy'] ?? 0);
  readonly componentCount = computed(() => this.produced()['component'] ?? 0);
  readonly ingotCount = computed(() => {
    const p = this.produced();
    return (p['iron-ingot'] ?? 0) + (p['copper-ingot'] ?? 0) + (p['titanium-ingot'] ?? 0);
  });

  /** Per-material export progress: how many are required, delivered and still owed. */
  readonly exportRows = computed(() =>
    Object.entries(EXPORT_DEMAND).map(([kind, need]) => {
      const done = this.exported()[kind as ItemKind] ?? 0;
      return { kind, label: itemLabel(kind as ItemKind), required: need, done, remaining: Math.max(0, need - done) };
    }),
  );
  readonly exportRequired = computed(() =>
    Object.values(EXPORT_DEMAND).reduce((sum, n) => sum + n, 0),
  );
  readonly exportDone = computed(() =>
    Object.entries(EXPORT_DEMAND).reduce(
      (sum, [kind, need]) => sum + Math.min(this.exported()[kind as ItemKind] ?? 0, need),
      0,
    ),
  );

  constructor() {
    afterNextRender(() => {
      const canvas = this.canvasEl.nativeElement;
      this.layout();
      this.attachInput(canvas);
      this.timer = setInterval(() => this.advance(), 400);
      this.destroyRef.onDestroy(() => {
        if (this.timer) clearInterval(this.timer);
      });

      // The controls banner floats and fades away on its own after a while.
      this.toastTimer = setTimeout(() => this.controlsVisible.set(false), 10_000);
      this.destroyRef.onDestroy(() => {
        if (this.toastTimer) clearTimeout(this.toastTimer);
      });

      // Keep the map fitted to the viewport as the window resizes.
      const onResize = (): void => {
        this.layout();
        this.render();
      };
      window.addEventListener('resize', onResize);
      this.destroyRef.onDestroy(() => window.removeEventListener('resize', onResize));

      // Glide items along belts between ticks. requestAnimationFrame is absent under
      // jsdom, so the loop renders once there; tests drive interpolation directly.
      this.lastTickAt = performance.now();
      this.frame();
      this.destroyRef.onDestroy(() => {
        if (this.rafId !== null && typeof cancelAnimationFrame !== 'undefined') {
          cancelAnimationFrame(this.rafId);
        }
      });
    });
  }

  /** Renders continuously so items glide; schedules the next frame when rAF exists. */
  private frame = (): void => {
    this.render();
    if (typeof requestAnimationFrame !== 'undefined') {
      this.rafId = requestAnimationFrame(this.frame);
    }
  };

  /** Layout the canvas with a fixed tile size so the map can be scrolled. */
  layout(): void {
    const canvas = this.canvasEl.nativeElement;
    const host = canvas.parentElement;
    const availW = host?.clientWidth ?? 0;
    const availH = host?.clientHeight ?? 0;
    if (availW === 0 || availH === 0) return;
    const dpr = window.devicePixelRatio || 1;
    const tile = TILE; // fixed tile size, not scaled to fit
    this.viewW.set(availW);
    this.viewH.set(availH);
    this.tileSize.set(tile);
    // Center the view on the map initially
    this.offsetX.set(Math.floor((availW - MAP_W * tile) / 2));
    this.offsetY.set(Math.floor((availH - MAP_H * tile) / 2));
    canvas.width = Math.floor(availW * dpr);
    canvas.height = Math.floor(availH * dpr);
    canvas.style.width = `${availW}px`;
    canvas.style.height = `${availH}px`;
    canvas.getContext('2d')?.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /** One production tick. Public so tests can drive the sim without timers. */
  advance(): void {
    if (!this.running()) return;
    const before = this.sim.produced['advanced-component'] ?? 0;
    this.sim.advance();
    this.lastTickAt = performance.now();
    this.tick.update((t) => t + 1);
    this.produced.set({ ...this.sim.produced });
    this.exported.set({ ...this.sim.exported });

    if ((this.sim.produced['advanced-component'] ?? 0) > before) {
      this.log('Advanced component fabricated.');
    }
    for (let i = 0; i < this.sim.buildings.length; i++) {
      const s = this.sim.status(i);
      if (!s) {
        this.statuses.delete(i);
        continue;
      }
      const prev = this.statuses.get(i);
      this.statuses.set(i, s);
      if (s === 'starved' && prev !== 'starved') {
        const b = this.sim.buildings[i]!;
        this.log(`${BUILDING_LABEL[b.kind]} at ${this.coord(i)} starved — feed it.`);
      }
    }
    this.render();
  }

  toggleRunning(): void {
    this.running.update((value) => !value);
    this.log(this.running() ? 'Shift resumed.' : 'Shift halted.');
  }

  setTool(tool: Tool): void {
    this.tool.set(tool);
    this.beltAnchor.set(null); // a pending belt line does not survive a tool change
    this.render();
  }

  rotateBelt(): void {
    this.beltDir.update((d) => (((d + 1) % 4) as 0 | 1 | 2 | 3));
    this.render();
  }

  toggleLabel(group: keyof LabelGroups, value: boolean): void {
    this.labels.update((labels) => ({ ...labels, [group]: value }));
    this.render();
  }

  onCellClick(i: number): void {
    const tool = this.tool();
    if (tool === 'select') {
      // Select cycles a gate belt's throughput; otherwise it inspects buildings.
      if (!this.sim.cycleGateRate(i)) this.selected.set(this.sim.buildings[i] ? i : null);
    } else if (tool === 'demolish') {
      if (this.sim.remove(i) && this.selected() === i) this.selected.set(null);
    } else if (tool === 'belt') {
      this.placeBeltLine(i);
    } else if (tool === 'splitter' || tool === 'merger' || tool === 'cross' || tool === 'gate') {
      this.sim.place(i, tool, this.beltDir()); // a single logistics tile, not selected
    } else if (this.sim.place(i, tool, this.beltDir())) {
      this.selected.set(i);
    }
    this.render();
  }

  /** First belt click sets the start of the line; the second click lays the belts between them. */
  private placeBeltLine(i: number): void {
    const anchor = this.beltAnchor();
    if (anchor === null) {
      this.beltAnchor.set(i);
      return;
    }
    this.beltAnchor.set(null);
    if (anchor === i) {
      this.sim.place(i, 'belt', this.beltDir()); // clicked the same cell: a single belt
    } else {
      for (const cell of beltPath(anchor, i, this.sim.width)) {
        this.sim.place(cell.i, 'belt', cell.dir);
      }
    }
  }

  onCellHover(i: number | null): void {
    this.hover.set(i);
    this.render();
  }

  toggleBuildMenu(): void {
    this.buildMenuOpen.update((open) => !open);
  }

  toggleStats(): void {
    this.statsOpen.update((open) => !open);
  }

  toggleExport(): void {
    this.exportOpen.update((open) => !open);
  }

  toggleLog(): void {
    this.logOpen.update((open) => !open);
  }

  toggleLabels(): void {
    this.labelsOpen.update((open) => !open);
  }

  cellFromEvent(event: MouseEvent): number {
    const rect = this.canvasEl.nativeElement.getBoundingClientRect();
    const x = Math.floor((event.clientX - rect.left - this.offsetX()) / this.tileSize());
    const y = Math.floor((event.clientY - rect.top - this.offsetY()) / this.tileSize());
    if (!this.sim.inBounds(x, y)) return -1;
    return this.sim.index(x, y);
  }

  private attachInput(canvas: HTMLCanvasElement): void {
    canvas.addEventListener('click', (event) => {
      const i = this.cellFromEvent(event as MouseEvent);
      if (i >= 0) this.onCellClick(i);
    });
    canvas.addEventListener('mousedown', (event) => {
      const e = event as MouseEvent;
      if (e.button === 0) {
        // Start dragging
        this.isDragging = true;
        this.dragStartX = e.clientX;
        this.dragStartY = e.clientY;
        this.dragStartOffsetX = this.offsetX();
        this.dragStartOffsetY = this.offsetY();
      }
    });
    canvas.addEventListener('mousemove', (event) => {
      const e = event as MouseEvent;
      const rect = canvas.getBoundingClientRect();
      this.mouseX.set(e.clientX - rect.left);
      this.mouseY.set(e.clientY - rect.top);
      this.pointerInside.set(true);
      if (this.isDragging) {
        // Pan the map
        const dx = e.clientX - this.dragStartX;
        const dy = e.clientY - this.dragStartY;
        this.offsetX.set(this.dragStartOffsetX + dx);
        this.offsetY.set(this.dragStartOffsetY + dy);
        this.render();
      } else {
        const i = this.cellFromEvent(e);
        this.onCellHover(i >= 0 ? i : null);
      }
    });
    canvas.addEventListener('mouseup', () => {
      this.isDragging = false;
    });
    canvas.addEventListener('mouseleave', () => {
      this.pointerInside.set(false);
      this.isDragging = false;
      this.onCellHover(null);
    });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());

    const onKey = (event: KeyboardEvent): void => {
      const key = event.key;
      if (key === 'b' || key === 'B') {
        this.toggleBuildMenu();
        return;
      }
      if (key === 'r' || key === 'R') {
        this.rotateBelt();
        return;
      }
      if (key === 'Escape') {
        this.setTool('select');
      }
    };
    window.addEventListener('keydown', onKey);
    this.destroyRef.onDestroy(() => window.removeEventListener('keydown', onKey));
  }

  private render(): void {
    if (!this.canvasEl) return;
    const ctx = this.canvasEl.nativeElement.getContext('2d');
    if (!ctx) return;
    const progress = this.running()
      ? Math.min(1, Math.max(0, (performance.now() - this.lastTickAt) / TICK_MS))
      : 0;
    const anchor = this.beltAnchor();
    const beltPreview =
      this.tool() === 'belt' && anchor !== null
        ? beltPath(anchor, this.hover() ?? anchor, this.sim.width)
        : null;
    drawFoundry(ctx, this.sim, {
      panX: this.offsetX(),
      panY: this.offsetY(),
      tile: this.tileSize(),
      viewW: this.viewW(),
      viewH: this.viewH(),
      hover: this.hover(),
      tool: this.tool(),
      beltDir: this.beltDir(),
      selected: this.selected(),
      labels: this.labels(),
      progress,
      beltPreview,
    });
  }

  coord(i: number): string {
    const x = i % this.sim.width;
    const y = Math.floor(i / this.sim.width);
    return `(${x}, ${y})`;
  }

  selectedInfo(): {
    label: string;
    status: MachineStatus;
    tone: EfTone;
    ore?: string;
    fluid?: string;
    progress: number;
    duration: number;
    buffer: string;
    coord: string;
  } | null {
    const i = this.selected();
    if (i === null) return null;
    const b = this.sim.buildings[i];
    if (!b) return null;
    const status = this.sim.status(i) as MachineStatus;
    const spec = MACHINE_SPECS[b.kind as MachineKind];
    const buffer =
      Object.entries(b.buffer)
        .filter(([, n]) => (n as number) > 0)
        .map(([k, n]) => `${n} ${k}`)
        .join(', ') || 'empty';
    return {
      label: BUILDING_LABEL[b.kind],
      status,
      tone: STATUS_TONE[status],
      ore: b.ore,
      fluid: b.fluid,
      progress: b.progress,
      duration: spec?.duration ?? 0,
      buffer,
      coord: this.coord(i),
    };
  }

  private log(event: string): void {
    this.logs.update((logs) => {
      if (logs[0]?.event === event) return logs;
      return [
        { tick: `T${this.tick().toString().padStart(4, '0')}`, event },
        ...logs,
      ].slice(0, 12);
    });
  }
}