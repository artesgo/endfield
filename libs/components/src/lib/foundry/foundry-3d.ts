/**
 * Three.js colony view for the Foundry: draws the same simulation grid as the 2D map
 * (terrain, belts, items, buildings) with one procedural 3D asset per building kind.
 * three is imported lazily so it lands in its own chunk and never blocks the 2D map.
 */
import type * as THREE from 'three';
import { ITEM_COLORS, TERRAIN_COLORS, buildingAsset } from './foundry-assets';
import { BeltCell, Dir, FoundrySim, Tool } from './foundry-sim';

type ThreeModule = typeof import('three');

const DIR_STEPS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];

/** Cone yaw per belt direction; cones point +Z after rotateX(PI/2). */
const CONE_YAW: ReadonlyArray<number> = [Math.PI / 2, 0, -Math.PI / 2, Math.PI];

const MAX_ITEMS = 4096;

export interface SceneView {
  /** 0..1 progress through the current tick, used to glide items along belts. */
  progress: number;
  hover: number | null;
  selected: number | null;
  tool: Tool;
  beltDir: Dir;
  /** Ghost of the belt line being drawn (start click → hover); null when no line is in progress. */
  beltPreview?: BeltCell[] | null;
}

interface SceneHooks {
  cell(i: number): void;
  hover(i: number | null): void;
}

export class FoundryScene {
  private THREE: ThreeModule | null = null;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private raycaster: THREE.Raycaster | null = null;
  private ground: THREE.Mesh | null = null;
  private buildingLayer = new Map<string, THREE.Group>();
  private staticLayers: THREE.Object3D[] = [];
  private belts: THREE.InstancedMesh | null = null;
  private beltArrows: THREE.InstancedMesh | null = null;
  private beltGhost: THREE.InstancedMesh | null = null;
  /** Ghost preview for the single-tile logistics tools: tinted tile + direction cones. */
  private ghostBox: THREE.InstancedMesh | null = null;
  private ghostArrows: THREE.InstancedMesh | null = null;
  private cursorGrid: THREE.Object3D | null = null;
  private items: THREE.InstancedMesh | null = null;
  private hoverBox: THREE.LineSegments | null = null;
  private hoverKey = '';
  private selectedBox: THREE.LineSegments | null = null;
  private builtVersion = -1;
  private target = { x: 0, z: 0 };
  private yaw = Math.PI * 0.25;
  private pitch = 0.85;
  private distance = 90;
  private sizeW = 1;
  private sizeH = 1;
  private pointerDown: { x: number; y: number } | null = null;
  private dragged = false;
  private lastTool: Tool = 'select';

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly sim: FoundrySim,
    private readonly hooks: SceneHooks,
  ) {}

  /** Builds the scene. Resolves to false when the browser cannot give us WebGL. */
  async init(width: number, height: number): Promise<boolean> {
    if (typeof WebGLRenderingContext === 'undefined') return false;
    const THREE = await import('three');
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
    } catch {
      return false; // WebGL exists but the browser refused a context (blocklisted GPU, etc.)
    }
    this.THREE = THREE;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer = renderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0b0f14');
    scene.add(new THREE.HemisphereLight('#cfe8ff', '#1b2430', 1.4));
    const sun = new THREE.DirectionalLight('#ffffff', 1.6);
    sun.position.set(-40, 80, 30);
    scene.add(sun);
    this.scene = scene;

    // Frame whatever the player has already built; an empty colony opens on the map centre.
    const structures = this.structureCells();
    this.frameStructures(structures);
    this.camera = new THREE.PerspectiveCamera(45, width / Math.max(1, height), 0.1, 2000);

    // Ground runs past the map so its far edge never shows up as a horizon line.
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(this.sim.width * 3, this.sim.height * 3),
      new THREE.MeshStandardMaterial({ color: '#131a22', roughness: 1 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(this.sim.width / 2, 0, this.sim.height / 2);
    scene.add(ground);
    this.ground = ground;

    const grid = new THREE.GridHelper(this.sim.width, this.sim.width, '#1c2733', '#151d26');
    grid.position.set(this.sim.width / 2, 0.01, this.sim.height / 2);
    scene.add(grid);
    this.staticLayers.push(grid);

    this.belts = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.92, 0.08, 0.92),
      new THREE.MeshStandardMaterial({ roughness: 0.8, vertexColors: true }),
      this.sim.width * this.sim.height,
    );
    this.belts.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.belts.count = 0;
    this.belts.frustumCulled = false; // instances span the whole map, not the origin bbox
    scene.add(this.belts);

    // Small cones point in each belt's travel direction so flow reads at a glance. White base:
    // per-instance colours tint it, and a splitter needs four cones (one input + three outputs).
    const arrow = new THREE.ConeGeometry(0.16, 0.28, 4);
    arrow.rotateX(Math.PI / 2);
    this.beltArrows = new THREE.InstancedMesh(
      arrow,
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.45, metalness: 0.25 }),
      this.sim.width * this.sim.height * 4,
    );
    this.beltArrows.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.beltArrows.count = 0;
    this.beltArrows.frustumCulled = false;
    scene.add(this.beltArrows);

    this.items = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.36, 0.36, 0.36),
      new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.25 }),
      MAX_ITEMS,
    );
    this.items.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.items.count = 0;
    this.items.frustumCulled = false;
    scene.add(this.items);

    // Ghost of the belt line being drawn, matching the 2D map's translucent preview.
    this.beltGhost = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.92, 0.08, 0.92),
      new THREE.MeshStandardMaterial({ color: '#7af29a', transparent: true, opacity: 0.5, roughness: 0.8 }),
      this.sim.width * this.sim.height,
    );
    this.beltGhost.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.beltGhost.count = 0;
    this.beltGhost.frustumCulled = false;
    scene.add(this.beltGhost);

    // Ghost preview for splitter/merger/cross: translucent tile tinted like the placed
    // kind, plus its in/out cones. White base materials so instanceColor tints true.
    this.ghostBox = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.92, 0.08, 0.92),
      new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, roughness: 0.8 }),
      1,
    );
    this.ghostBox.count = 0;
    this.ghostBox.frustumCulled = false;
    scene.add(this.ghostBox);

    const ghostArrow = new THREE.ConeGeometry(0.16, 0.28, 4);
    ghostArrow.rotateX(Math.PI / 2);
    this.ghostArrows = new THREE.InstancedMesh(
      ghostArrow,
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.6,
        roughness: 0.45,
        metalness: 0.25,
      }),
      4,
    );
    this.ghostArrows.count = 0;
    this.ghostArrows.frustumCulled = false;
    scene.add(this.ghostArrows);

    // Bright grid patch that follows the cursor while a build tool is active, so the
    // cells a click would fill read clearly against the dark ground.
    this.cursorGrid = new THREE.GridHelper(9, 9, '#4d6a85', '#3c5468');
    this.cursorGrid.position.y = 0.05;
    this.cursorGrid.visible = false;
    scene.add(this.cursorGrid);

    this.raycaster = new THREE.Raycaster();
    this.attachInput();
    this.resize(width, height);
    this.buildStatic();
    return true;
  }

  resize(width: number, height: number): void {
    if (!this.renderer || !this.camera) return;
    this.sizeW = Math.max(1, width);
    this.sizeH = Math.max(1, height);
    this.renderer.setSize(this.sizeW, this.sizeH, false);
    this.camera.aspect = this.sizeW / this.sizeH;
    this.camera.updateProjectionMatrix();
  }

  /** Draws one frame from live simulation state. */
  sync(view: SceneView): void {
    const THREE = this.THREE;
    if (!THREE || !this.renderer || !this.scene || !this.camera) return;
    this.lastTool = view.tool;
    if (this.builtVersion !== this.sim.structureVersion) {
      // Rebuild the static meshes only — the camera stays where the player put it.
      this.buildStatic();
    }
    this.syncItems(view.progress);
    this.syncPreview(view);
    this.syncHighlight(view, THREE);
    this.updateCamera();
    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    this.renderer?.dispose();
    this.scene?.traverse((object) => {
      const mesh = object as THREE.Mesh;
      mesh.geometry?.dispose();
      const material = mesh.material;
      if (Array.isArray(material)) material.forEach((m) => m.dispose());
      else material?.dispose();
    });
    this.scene = null;
    this.renderer = null;
    this.THREE = null;
  }

  /** Move the camera target in screen-relative directions (WASD). `forward`/`right` are already
   *  scaled by the frame's real duration, so the glide is constant in wall-clock time. */
  pan(forward: number, right: number): void {
    const speed = this.distance * 0.9; // world units per second; zoomed-out views cover more ground
    const s = Math.sin(this.yaw);
    const c = Math.cos(this.yaw);
    this.target.x += (-s * forward + c * right) * speed;
    this.target.z += (-c * forward - s * right) * speed;
  }

  /** Origin cells of buildings plus belt tiles — the things the 3D view actually draws. */
  private structureCells(): number[] {
    const cells = this.sim.buildingList().map(({ i }) => i);
    for (let i = 0; i < this.sim.beltDir.length; i++) if (this.sim.beltDir[i] !== null) cells.push(i);
    return cells;
  }

  /** Frame the built structures once at startup, so the camera opens on the colony. */
  private frameStructures(cells: number[]): void {
    if (!cells.length) {
      this.target = { x: this.sim.width / 2, z: this.sim.height / 2 };
      return;
    }
    const target = {
      x: cells.reduce((sum, i) => sum + (i % this.sim.width), 0) / cells.length + 0.5,
      z: cells.reduce((sum, i) => sum + Math.floor(i / this.sim.width), 0) / cells.length + 0.5,
    };
    const span = cells.reduce(
      (far, i) =>
        Math.max(
          far,
          Math.abs((i % this.sim.width) - target.x),
          Math.abs(Math.floor(i / this.sim.width) - target.z),
        ),
      0,
    );
    this.target = target;
    this.distance = Math.min(160, Math.max(18, span * 3 + 16));
  }

  private updateCamera(): void {
    const camera = this.camera;
    if (!camera) return;
    const horizontal = Math.cos(this.pitch) * this.distance;
    camera.position.set(
      this.target.x + horizontal * Math.sin(this.yaw),
      Math.sin(this.pitch) * this.distance,
      this.target.z + horizontal * Math.cos(this.yaw),
    );
    camera.lookAt(this.target.x, 0, this.target.z);
  }

  private buildStatic(): void {
    const THREE = this.THREE;
    const scene = this.scene;
    if (!THREE || !scene) return;

    for (const group of this.buildingLayer.values()) {
      scene.remove(group);
      this.disposeGroup(group);
    }
    this.buildingLayer.clear();
    for (const layer of this.staticLayers) {
      scene.remove(layer);
      this.disposeGroup(layer as THREE.Group);
    }
    this.staticLayers = [];

    for (const { i, b } of this.sim.buildingList()) {
      const x = i % this.sim.width;
      const y = Math.floor(i / this.sim.width);
      const asset = buildingAsset(THREE, b.kind, b.w ?? 1, b.h ?? 1);
      asset.position.set(x + (b.w ?? 1) / 2, 0, y + (b.h ?? 1) / 2);
      asset.userData['cell'] = i;
      scene.add(asset);
      this.buildingLayer.set(`${i}`, asset);
    }

    // Terrain patches: one instanced mesh per resource, only for cells that carry one.
    const groups = new Map<string, number[]>();
    for (let i = 0; i < this.sim.terrain.length; i++) {
      const terrain = this.sim.terrain[i];
      if (terrain === 'empty') continue;
      const list = groups.get(terrain) ?? [];
      list.push(i);
      groups.set(terrain, list);
    }
    for (const [terrain, cells] of groups) {
      const mesh = new THREE.InstancedMesh(
        new THREE.BoxGeometry(0.8, 0.1, 0.8),
        new THREE.MeshStandardMaterial({ color: TERRAIN_COLORS[terrain], roughness: 0.9 }),
        cells.length,
      );
      const matrix = new THREE.Matrix4();
      cells.forEach((cell, n) => {
        matrix.makeTranslation((cell % this.sim.width) + 0.5, 0.06, Math.floor(cell / this.sim.width) + 0.5);
        mesh.setMatrixAt(n, matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.frustumCulled = false;
      mesh.userData['terrain'] = terrain;
      scene.add(mesh);
      this.staticLayers.push(mesh);
    }

    // Belts: one instance per belt tile, coloured by kind through vertex colours.
    const beltCells: number[] = [];
    for (let i = 0; i < this.sim.beltDir.length; i++) if (this.sim.beltDir[i] !== null) beltCells.push(i);
    const belts = this.belts;
    const arrows = this.beltArrows;
    if (belts) {
      belts.count = beltCells.length;
      const matrix = new THREE.Matrix4();
      const rotation = new THREE.Matrix4();
      const position = new THREE.Matrix4();
      const color = new THREE.Color();
      let arrowAt = 0;
      beltCells.forEach((cell, n) => {
        const x = (cell % this.sim.width) + 0.5;
        const z = Math.floor(cell / this.sim.width) + 0.5;
        // Sit above terrain patches (terrain tops out at y=0.11) to avoid z-fighting.
        matrix.makeTranslation(x, 0.18, z);
        belts.setMatrixAt(n, matrix);
        const kind = this.sim.beltKind[cell];
        color.set(kind === 'splitter' || kind === 'cross' ? '#f0c04a' : kind === 'merger' ? '#5ad97a' : '#7a93ad');
        belts.setColorAt(n, color);

        if (arrows) {
          const dir = this.sim.beltDir[cell] ?? 0;
          // Cones mirror the 2D map's arrows: cyan marks flow in, gold/green marks flow out.
          const put = (ox: number, oz: number, yaw: number, hex: string): void => {
            position.makeTranslation(x + ox, 0.3, z + oz);
            rotation.makeRotationY(yaw);
            arrows.setMatrixAt(arrowAt, position.multiply(rotation));
            arrows.setColorAt(arrowAt, color.set(hex));
            arrowAt++;
          };
          if (kind) this.logisticsCones(kind, dir, x, z, put);
          else put(0, 0, CONE_YAW[dir], '#d6e2ef');
        }
      });
      if (arrows) arrows.count = arrowAt;
      belts.instanceMatrix.needsUpdate = true;
      if (belts.instanceColor) belts.instanceColor.needsUpdate = true;
      if (arrows) {
        arrows.instanceMatrix.needsUpdate = true;
        if (arrows.instanceColor) arrows.instanceColor.needsUpdate = true;
      }
    }

    this.builtVersion = this.sim.structureVersion;
  }

  /** Cone layout for one logistics tile: cyan = flow in, gold/green = flow out.
   *  Shared by placed tiles and the ghost preview so the two never drift apart. */
  private logisticsCones(
    kind: 'splitter' | 'merger' | 'cross',
    dir: Dir,
    x: number,
    z: number,
    put: (ox: number, oz: number, yaw: number, hex: string) => void,
  ): void {
    const [sx, sz] = DIR_STEPS[dir];
    const [p1x, p1z] = DIR_STEPS[(dir + 1) % 4];
    const [p3x, p3z] = DIR_STEPS[(dir + 3) % 4];
    if (kind === 'splitter') {
      put(-sx * 0.55, -sz * 0.55, CONE_YAW[dir], '#6ee7f0'); // input from behind
      put(sx * 0.25, sz * 0.25, CONE_YAW[dir], '#f0c04a'); // straight output
      put(p1x * 0.25, p1z * 0.25, CONE_YAW[(dir + 1) % 4], '#f0c04a'); // both side outputs
      put(p3x * 0.25, p3z * 0.25, CONE_YAW[(dir + 3) % 4], '#f0c04a');
    } else if (kind === 'merger') {
      put(sx * 0.25, sz * 0.25, CONE_YAW[dir], '#6ee7f0'); // output
      put(p1x * 0.55, p1z * 0.55, CONE_YAW[(dir + 3) % 4], '#5ad97a'); // inputs from the sides
      put(p3x * 0.55, p3z * 0.55, CONE_YAW[(dir + 1) % 4], '#5ad97a');
    } else {
      put(0, 0, CONE_YAW[dir], '#d6e2ef');
    }
  }

  /** Transient build aids: the ghost belt line and the grid patch under the cursor. */
  private syncPreview(view: SceneView): void {
    const ghost = this.beltGhost;
    if (ghost) {
      const cells = view.beltPreview;
      if (cells && cells.length) {
        const matrix = new this.THREE!.Matrix4();
        cells.forEach((cell, n) => {
          const x = (cell.i % this.sim.width) + 0.5;
          const z = Math.floor(cell.i / this.sim.width) + 0.5;
          matrix.makeTranslation(x, 0.2, z); // above real belts (y=0.18) so both stay visible
          ghost.setMatrixAt(n, matrix);
        });
        ghost.count = cells.length;
        ghost.instanceMatrix.needsUpdate = true;
      } else {
        ghost.count = 0;
      }
    }

    // Ghost preview for splitter/merger/cross: a translucent tile tinted like the
    // placed kind, with the same in/out cones, so the direction reads before clicking.
    const THREE = this.THREE;
    const box = this.ghostBox;
    const arrows = this.ghostArrows;
    if (THREE && box && arrows) {
      const tool = view.tool;
      const hover = view.hover;
      if (
        hover !== null &&
        (tool === 'splitter' || tool === 'merger' || tool === 'cross') &&
        this.sim.canPlace(hover, tool)
      ) {
        const x = (hover % this.sim.width) + 0.5;
        const z = Math.floor(hover / this.sim.width) + 0.5;
        const matrix = new THREE.Matrix4();
        matrix.makeTranslation(x, 0.2, z); // above real belts (y=0.18) so both stay visible
        box.setMatrixAt(0, matrix);
        box.setColorAt(0, new THREE.Color(tool === 'merger' ? '#5ad97a' : '#f0c04a'));
        box.count = 1;
        box.instanceMatrix.needsUpdate = true;
        if (box.instanceColor) box.instanceColor.needsUpdate = true;

        let n = 0;
        const put = (ox: number, oz: number, yaw: number, hex: string): void => {
          const position = new THREE.Matrix4();
          const rotation = new THREE.Matrix4();
          position.makeTranslation(x + ox, 0.32, z + oz); // just above the ghost tile
          rotation.makeRotationY(yaw);
          arrows.setMatrixAt(n, position.multiply(rotation));
          arrows.setColorAt(n, new THREE.Color(hex));
          n++;
        };
        this.logisticsCones(tool, view.beltDir, x, z, put);
        arrows.count = n;
        arrows.instanceMatrix.needsUpdate = true;
        if (arrows.instanceColor) arrows.instanceColor.needsUpdate = true;
      } else {
        box.count = 0;
        arrows.count = 0;
      }
    }

    const grid = this.cursorGrid;
    if (grid) {
      const placing = view.tool !== 'select' && view.tool !== 'demolish';
      if (placing && view.hover !== null) {
        grid.position.set((view.hover % this.sim.width) + 0.5, 0.05, Math.floor(view.hover / this.sim.width) + 0.5);
        grid.visible = true;
      } else {
        grid.visible = false;
      }
    }
  }

  private syncItems(progress: number): void {
    const THREE = this.THREE;
    const items = this.items;
    if (!THREE || !items) return;
    const matrix = new THREE.Matrix4();
    const color = new THREE.Color();
    let n = 0;
    for (let i = 0; i < this.sim.items.length && n < MAX_ITEMS; i++) {
      for (let slot = 0; slot < 2 && n < MAX_ITEMS; slot++) {
        const kind = slot === 0 ? this.sim.items[i] : this.sim.items2[i];
        if (!kind) continue;
        const [ox, oy] = this.glide(i, slot, progress);
        matrix.makeTranslation(
          (i % this.sim.width) + 0.5 + ox,
          0.42,
          Math.floor(i / this.sim.width) + 0.5 + oy,
        );
        items.setMatrixAt(n, matrix);
        items.setColorAt(n, color.set(ITEM_COLORS[kind]));
        n++;
      }
    }
    items.count = n;
    items.instanceMatrix.needsUpdate = true;
    if (items.instanceColor) items.instanceColor.needsUpdate = true;
  }

  /** Same glide as the 2D map: an item that will move next tick shifts toward its target cell,
   *  following the splitter's rotated output rather than the belt's facing. */
  private glide(i: number, slot: number, progress: number): [number, number] {
    if (progress <= 0) return [0, 0];
    const dir = this.sim.nextDirAt(i, slot);
    if (dir === null) return [0, 0];
    const [dx, dy] = DIR_STEPS[dir];
    return [dx * progress, dy * progress];
  }

  private syncHighlight(view: SceneView, THREE: ThreeModule): void {
    const scene = this.scene;
    if (!scene) return;

    const cells = view.hover !== null ? this.toolFootprint(view.hover, view.tool) : null;
    if (!cells) {
      if (this.hoverBox) this.hoverBox.visible = false;
    } else {
      const key = `${cells.w}x${cells.h}`;
      if (key !== this.hoverKey || !this.hoverBox) {
        if (this.hoverBox) {
          scene.remove(this.hoverBox);
          this.hoverBox.geometry.dispose();
          (this.hoverBox.material as THREE.Material).dispose();
        }
        this.hoverBox = this.outline(THREE, cells.w, cells.h, '#7af29a');
        scene.add(this.hoverBox);
        this.hoverKey = key;
      }
      const x = view.hover! % this.sim.width;
      const y = Math.floor(view.hover! / this.sim.width);
      this.hoverBox.position.set(x + cells.w / 2, 0.02, y + cells.h / 2);
      this.hoverBox.visible = true;
    }

    const selectedBuilding = view.selected !== null ? this.sim.buildings[view.selected] : null;
    if (!selectedBuilding) {
      if (this.selectedBox) this.selectedBox.visible = false;
      return;
    }
    if (!this.selectedBox) {
      this.selectedBox = this.outline(THREE, 1, 1, '#59d2e8');
      scene.add(this.selectedBox);
    }
    const origin = selectedBuilding.origin ?? view.selected!;
    const w = selectedBuilding.w ?? 1;
    const h = selectedBuilding.h ?? 1;
    this.selectedBox.scale.set(w, 1, h);
    this.selectedBox.position.set((origin % this.sim.width) + w / 2, 0.02, Math.floor(origin / this.sim.width) + h / 2);
    this.selectedBox.visible = true;
  }

  private toolFootprint(i: number, tool: Tool): { w: number; h: number } | null {
    if (tool === 'select' || tool === 'demolish') {
      const b = this.sim.buildings[i];
      return b ? { w: b.w ?? 1, h: b.h ?? 1 } : null;
    }
    const cells = this.sim.footprint(i, tool);
    if (!cells) return null;
    if (tool === 'belt' || tool === 'splitter' || tool === 'merger' || tool === 'cross') return { w: 1, h: 1 };
    const last = cells[cells.length - 1];
    return {
      w: (last % this.sim.width) - (i % this.sim.width) + 1,
      h: Math.floor(last / this.sim.width) - Math.floor(i / this.sim.width) + 1,
    };
  }

  private outline(THREE: ThreeModule, w: number, h: number, color: string): THREE.LineSegments {
    const geometry = new THREE.EdgesGeometry(new THREE.BoxGeometry(w, 1.2, h));
    const lines = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color }));
    lines.position.y = 0.3;
    return lines;
  }

  private disposeGroup(group: THREE.Group): void {
    group.traverse((object) => {
      const mesh = object as THREE.Mesh;
      mesh.geometry?.dispose();
      const material = mesh.material;
      if (Array.isArray(material)) material.forEach((m) => m.dispose());
      else material?.dispose();
    });
  }

  private attachInput(): void {
    const canvas = this.canvas;
    canvas.addEventListener('pointerdown', (event) => {
      this.pointerDown = { x: event.clientX, y: event.clientY };
      this.dragged = false;
      // Demolish drags over an area instead of orbiting the camera.
      if (this.lastTool === 'demolish') {
        const cell = this.pick(event);
        if (cell !== null) this.hooks.cell(cell);
      }
    });
    canvas.addEventListener('pointermove', (event) => {
      if (this.pointerDown) {
        const distance = Math.hypot(event.clientX - this.pointerDown.x, event.clientY - this.pointerDown.y);
        if (distance > 4) this.dragged = true;
        if (this.lastTool === 'demolish') {
          const cell = this.pick(event);
          if (cell !== null) {
            this.hooks.hover(cell);
            this.hooks.cell(cell); // bulldoze every tile the drag crosses
          }
          return;
        }
        if (this.dragged) {
          this.yaw -= event.movementX * 0.005;
          this.pitch = Math.min(1.35, Math.max(0.15, this.pitch + event.movementY * 0.005));
          return;
        }
      }
      this.hooks.hover(this.pick(event));
    });
    const end = (event: PointerEvent): void => {
      const wasDragging = this.dragged;
      const wasDemolish = this.lastTool === 'demolish';
      this.pointerDown = null;
      this.dragged = false;
      if (!wasDragging && !wasDemolish) {
        const cell = this.pick(event);
        if (cell !== null) this.hooks.cell(cell); // same grid/click logic as 2D
      }
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointerleave', () => {
      this.pointerDown = null;
      this.dragged = false;
      this.hooks.hover(null);
    });
    canvas.addEventListener(
      'wheel',
      (event) => {
        event.preventDefault();
        this.distance = Math.min(320, Math.max(12, this.distance + event.deltaY * 0.08));
      },
      { passive: false },
    );
  }

  private pick(event: PointerEvent): number | null {
    if (!this.raycaster || !this.camera || !this.ground) return null;
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new this.THREE!.Vector2(
      ((event.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
      -((event.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1,
    );
    this.raycaster.setFromCamera(ndc, this.camera);

    // Buildings first, so clicking a roof selects that building instead of the ground behind it.
    const roof = this.raycaster.intersectObjects([...this.buildingLayer.values()], true)[0];
    if (roof) {
      let object: THREE.Object3D | null = roof.object;
      while (object && object.userData['cell'] === undefined) object = object.parent;
      if (object) return object.userData['cell'] as number;
    }

    const hit = this.raycaster.intersectObject(this.ground, false)[0];
    if (!hit) return null;
    const x = Math.floor(hit.point.x);
    const y = Math.floor(hit.point.z);
    return this.sim.inBounds(x, y) ? this.sim.index(x, y) : null;
  }
}
