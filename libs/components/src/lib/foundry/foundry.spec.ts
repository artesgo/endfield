import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  BUFFER_CAP,
  beltPath,
  Building,
  FoundrySim,
  MAP_H,
  MAP_W,
  MINER_RATE,
  PUMP_RATE,
} from './foundry-sim';
import { drawFoundry, Foundry, LabelGroups } from './foundry';

/** A canvas 2d context stub that counts every drawing call. */
function stubCtx(): CanvasRenderingContext2D & { calls: number } {
  const state = { calls: 0 };
  return new Proxy(state, {
    get: (target, prop) => {
      if (prop in target) return target[prop];
      return () => {
        target.calls++;
      };
    },
    set: () => true,
  }) as CanvasRenderingContext2D & { calls: number };
}

/** A canvas stub that records the centre (x, y) of every arc — i.e. every drawn item. */
function arcCtx(): CanvasRenderingContext2D & { arcs: Array<[number, number]> } {
  const arcs: Array<[number, number]> = [];
  const state = { calls: 0, arcs };
  return new Proxy(state, {
    get: (target, prop) => {
      if (prop in target) return target[prop];
      return (...args: number[]) => {
        target.calls++;
        if (prop === 'arc') arcs.push([args[0], args[1]]);
      };
    },
    set: () => true,
  }) as CanvasRenderingContext2D & { arcs: Array<[number, number]> };
}

/** A canvas stub that records the sequence of drawing method names, in order. */
function orderCtx(): CanvasRenderingContext2D & { order: string[] } {
  const order: string[] = [];
  const state = { calls: 0, order };
  return new Proxy(state, {
    get: (target, prop) => {
      if (prop in target) return target[prop];
      return () => {
        target.calls++;
        order.push(String(prop));
      };
    },
    set: () => true,
  }) as CanvasRenderingContext2D & { order: string[] };
}

/** A canvas stub that records the arguments of every fillRect and strokeRect call. */
function rectCtx(): CanvasRenderingContext2D & { rects: number[][]; strokes: number[][] } {
  const rects: number[][] = [];
  const strokes: number[][] = [];
  const state = { calls: 0, rects, strokes };
  return new Proxy(state, {
    get: (target, prop) => {
      if (prop in target) return target[prop];
      return (...args: number[]) => {
        target.calls++;
        if (prop === 'fillRect') rects.push(args);
        if (prop === 'strokeRect') strokes.push(args);
      };
    },
    set: () => true,
  }) as CanvasRenderingContext2D & { rects: number[][]; strokes: number[][] };
}

function smallSim(w = 6, h = 6): FoundrySim {
  const sim = new FoundrySim(w, h, 1);
  sim.terrain.fill('empty');
  return sim;
}

describe('FoundrySim', () => {
  it('generates a map with every resource type', () => {
    const sim = new FoundrySim(MAP_W, MAP_H, 7);
    const kinds = new Set(sim.terrain);
    expect(kinds.has('iron')).toBe(true);
    expect(kinds.has('copper')).toBe(true);
    expect(kinds.has('titanium')).toBe(true);
    expect(kinds.has('water')).toBe(true);
    expect(kinds.has('gas')).toBe(true);
  });

  it('reports ore and fluid at a cell', () => {
    const sim = smallSim();
    sim.terrain[sim.index(1, 1)] = 'copper';
    sim.terrain[sim.index(2, 1)] = 'water';
    expect(sim.oreAt(sim.index(1, 1))).toBe('copper');
    expect(sim.oreAt(sim.index(2, 1))).toBeNull();
    expect(sim.fluidAt(sim.index(2, 1))).toBe('water');
    expect(sim.fluidAt(sim.index(1, 1))).toBeNull();
  });

  it('cycles a gate belt throughput in steps of 6 from 0 to 60', () => {
    const sim = smallSim();
    const gate = sim.index(1, 1);
    expect(sim.place(gate, 'gate')).toBe(true);
    expect(sim.beltKind[gate]).toBe('gate');
    expect(sim.gateRate[gate]).toBe(60);
    expect(sim.cycleGateRate(gate)).toBe(true);
    expect(sim.gateRate[gate]).toBe(0);
    expect(sim.cycleGateRate(gate)).toBe(true);
    expect(sim.gateRate[gate]).toBe(6);
    for (let k = 0; k < 9; k++) sim.cycleGateRate(gate); // 6 → 60
    expect(sim.gateRate[gate]).toBe(60);
    sim.cycleGateRate(gate);
    expect(sim.gateRate[gate]).toBe(0);
    expect(sim.cycleGateRate(sim.index(0, 0))).toBe(false); // a plain cell is not a gate
  });

  it('holds items on a closed gate and releases them at the set rate', () => {
    const sim = smallSim();
    const gate = sim.index(1, 1);
    const out = sim.index(2, 1);
    sim.place(gate, 'gate');
    sim.place(out, 'belt', 0);
    sim.gateRate[gate] = 0;
    sim.items[gate] = 'iron';
    sim.itemDir[gate] = 0;
    for (let t = 0; t < 5; t++) sim.advance();
    expect(sim.items[gate]).toBe('iron'); // rate 0 banks no passes
    sim.gateRate[gate] = 6; // 6 items/min at 150 ticks/min → one pass every 25 ticks
    for (let t = 0; t < 24; t++) sim.advance();
    expect(sim.items[gate]).toBe('iron');
    sim.advance();
    expect(sim.items[gate]).toBeNull();
    expect(sim.items[out]).toBe('iron');
  });

  it('treats an empty cell as a 1x1 footprint with a plain output belt', () => {
    const sim = smallSim();
    const target = sim.index(2, 0);
    sim.beltDir[target] = 0; // east, away from the empty cell at (1, 0)
    const privateSim = sim as unknown as {
      footprintOf: (i: number) => number[];
      isOutputBelt: (i: number, t: number) => boolean;
    };

    expect(privateSim.footprintOf(sim.index(1, 0))).toEqual([sim.index(1, 0)]);
    expect(privateSim.isOutputBelt(sim.index(1, 0), target)).toBe(true);
  });

  it('only places a miner on an ore deposit', () => {
    const sim = smallSim();
    sim.terrain[sim.index(0, 0)] = 'iron';
    expect(sim.canPlace(sim.index(0, 0), 'miner')).toBe(true);
    expect(sim.canPlace(sim.index(1, 1), 'miner')).toBe(false);
    expect(sim.place(sim.index(1, 1), 'miner')).toBe(false);
    expect(sim.place(sim.index(0, 0), 'miner')).toBe(true);
    expect(sim.buildings[sim.index(0, 0)]?.ore).toBe('iron');
  });

  it('places pumps only on the matching fluid tile', () => {
    const sim = smallSim();
    sim.terrain[sim.index(0, 0)] = 'water';
    sim.terrain[sim.index(1, 0)] = 'gas';
    expect(sim.place(sim.index(0, 0), 'water-pump')).toBe(true);
    expect(sim.place(sim.index(1, 0), 'water-pump')).toBe(false);
    expect(sim.place(sim.index(1, 0), 'gas-pump')).toBe(true);
    expect(sim.buildings[sim.index(0, 0)]?.fluid).toBe('water');
    expect(sim.buildings[sim.index(1, 0)]?.fluid).toBe('gas');
  });

  it('mines ore onto an adjacent belt every miner rate ticks', () => {
    const sim = smallSim();
    sim.terrain[sim.index(0, 0)] = 'iron';
    sim.place(sim.index(0, 0), 'miner');
    sim.beltDir[sim.index(1, 0)] = 0;

    for (let t = 0; t < MINER_RATE; t++) sim.advance();

    expect(sim.items[sim.index(1, 0)]).toBe('iron');
    expect(sim.produced['iron']).toBe(1);
  });

  it('a miner with no output belt stays blocked', () => {
    const sim = smallSim();
    sim.terrain[sim.index(0, 0)] = 'iron';
    sim.place(sim.index(0, 0), 'miner');

    for (let t = 0; t < MINER_RATE + 2; t++) sim.advance();

    expect(sim.produced['iron']).toBeUndefined();
    expect(sim.status(sim.index(0, 0))).toBe('blocked');
  });

  it('a miner stays blocked when the cross tile slot it would emit to is occupied', () => {
    const sim = smallSim();
    sim.terrain[sim.index(0, 0)] = 'iron';
    sim.place(sim.index(0, 0), 'miner');
    // Cross tile east of the miner, facing east. The miner emits east into slot 0.
    sim.place(sim.index(1, 0), 'cross', 0);
    // Occupy slot 0 of the cross so the miner's emit fails.
    sim.items[sim.index(1, 0)] = 'copper';
    sim.itemDir[sim.index(1, 0)] = 0;

    for (let t = 0; t < MINER_RATE + 2; t++) sim.advance();

    // The miner cannot emit because slot 0 is occupied.
    expect(sim.produced['iron']).toBeUndefined();
    expect(sim.status(sim.index(0, 0))).toBe('blocked');
    // The cross still holds its original item.
    expect(sim.items[sim.index(1, 0)]).toBe('copper');
  });

  it('pumps water and gas on their rate', () => {
    const sim = smallSim();
    sim.terrain[sim.index(0, 0)] = 'water';
    sim.terrain[sim.index(2, 0)] = 'gas';
    sim.place(sim.index(0, 0), 'water-pump');
    sim.place(sim.index(2, 0), 'gas-pump');
    sim.beltDir[sim.index(1, 0)] = 0;
    sim.beltDir[sim.index(3, 0)] = 0;

    for (let t = 0; t < PUMP_RATE; t++) sim.advance();

    expect(sim.items[sim.index(1, 0)]).toBe('water');
    expect(sim.items[sim.index(3, 0)]).toBe('gas');
  });

  it('moves a belt item one cell per tick in its direction', () => {
    const sim = smallSim();
    sim.beltDir[sim.index(0, 0)] = 0;
    sim.beltDir[sim.index(1, 0)] = 0;
    sim.items[sim.index(0, 0)] = 'copper';

    sim.advance();

    expect(sim.items[sim.index(0, 0)]).toBeNull();
    expect(sim.items[sim.index(1, 0)]).toBe('copper');
  });

  it('blocks a belt item at the map edge', () => {
    const sim = smallSim(2, 2);
    sim.beltDir[sim.index(1, 0)] = 0; // points east, off the map
    sim.items[sim.index(1, 0)] = 'iron';

    sim.advance();

    expect(sim.items[sim.index(1, 0)]).toBe('iron');
  });

  it('feeds a belt item into a building that accepts it', () => {
    const sim = smallSim();
    sim.place(sim.index(1, 0), 'smelter');
    sim.beltDir[sim.index(0, 0)] = 0;
    sim.items[sim.index(0, 0)] = 'iron';

    sim.advance();

    expect(sim.items[sim.index(0, 0)]).toBeNull();
    expect(sim.buildings[sim.index(1, 0)]?.buffer['iron']).toBe(1);
  });

  it('refuses an item a building does not accept', () => {
    const sim = smallSim();
    sim.place(sim.index(1, 0), 'assembler');
    sim.beltDir[sim.index(0, 0)] = 0;
    sim.items[sim.index(0, 0)] = 'iron';

    sim.advance();

    expect(sim.items[sim.index(0, 0)]).toBe('iron');
    expect(sim.buildings[sim.index(1, 0)]?.buffer['iron']).toBeUndefined();
  });

  it('reports whether a belt item will travel to the next cell', () => {
    const sim = smallSim();
    sim.beltDir[sim.index(0, 0)] = 0;
    sim.beltDir[sim.index(1, 0)] = 0;
    sim.items[sim.index(0, 0)] = 'iron';
    expect(sim.willMove(sim.index(0, 0))).toBe(true); // free belt ahead

    sim.items[sim.index(1, 0)] = 'copper';
    expect(sim.willMove(sim.index(0, 0))).toBe(false); // belt ahead occupied

    expect(sim.willMove(sim.index(2, 2))).toBe(false); // no item at all
  });

  it('reports a belt feeding an accepting building as moving, a rejecting one as not', () => {
    const accepts = smallSim();
    accepts.place(accepts.index(1, 0), 'smelter');
    accepts.beltDir[accepts.index(0, 0)] = 0;
    accepts.items[accepts.index(0, 0)] = 'iron';
    expect(accepts.willMove(accepts.index(0, 0))).toBe(true);

    const rejects = smallSim();
    rejects.place(rejects.index(1, 0), 'assembler');
    rejects.beltDir[rejects.index(0, 0)] = 0;
    rejects.items[rejects.index(0, 0)] = 'iron';
    expect(rejects.willMove(rejects.index(0, 0))).toBe(false);
  });

  it('reports a belt pointing off the map as not moving', () => {
    const sim = smallSim(2, 2);
    sim.beltDir[sim.index(1, 0)] = 0; // east, off the map
    sim.items[sim.index(1, 0)] = 'iron';
    expect(sim.willMove(sim.index(1, 0))).toBe(false);
  });

  it('predicts which splitter output an item will take, rotating with the tick', () => {
    const sim = smallSim();
    const splitter = sim.index(2, 2);
    sim.place(splitter, 'splitter', 0); // faces east; outputs east, south, north
    sim.beltDir[sim.index(3, 2)] = 0; // east, free
    sim.beltDir[sim.index(2, 3)] = 1; // south, free
    sim.beltDir[sim.index(2, 1)] = 3; // north, free
    sim.items[splitter] = 'iron';
    sim.itemDir[splitter] = 0;

    sim.tick = 0;
    expect(sim.nextDirAt(splitter, 0)).toBe(1); // rotation start (0+1)%3 → south
    sim.tick = 1;
    expect(sim.nextDirAt(splitter, 0)).toBe(3); // start 2 → north
    sim.tick = 2;
    expect(sim.nextDirAt(splitter, 0)).toBe(0); // start 0 → east
  });

  it('falls back to the next free splitter output when the rotated one is blocked', () => {
    const sim = smallSim();
    const splitter = sim.index(2, 2);
    sim.place(splitter, 'splitter', 0); // outputs east, south, north
    sim.beltDir[sim.index(2, 3)] = 1; // south — the rotated-first output, but occupied
    sim.beltDir[sim.index(2, 1)] = 3; // north, free
    sim.items[splitter] = 'iron';
    sim.itemDir[splitter] = 0;
    sim.items[sim.index(2, 3)] = 'copper'; // blocks the south output

    sim.tick = 0;
    // start (0+1)%3 = 1 → south occupied, next is north → free.
    expect(sim.nextDirAt(splitter, 0)).toBe(3);
  });

  it('routes a belt line as a straight run along a row', () => {
    const cells = beltPath(0, 3, 6); // (0,0) → (3,0)
    expect(cells.map((c) => c.i)).toEqual([0, 1, 2, 3]);
    expect(cells.every((c) => c.dir === 0)).toBe(true); // all east
  });

  it('routes a belt line vertically', () => {
    const cells = beltPath(0, 6, 6); // (0,0) → (0,1)
    expect(cells.map((c) => c.i)).toEqual([0, 6]);
    expect(cells.every((c) => c.dir === 1)).toBe(true); // all south
  });

  it('routes a belt line as an L-shaped path with a turning corner', () => {
    const cells = beltPath(0, 8, 6); // (0,0) → (2,1)
    expect(cells.map((c) => c.i)).toEqual([0, 1, 2, 8]);
    expect(cells.map((c) => c.dir)).toEqual([0, 0, 1, 1]); // east, east, south, south
  });

  it('routes a single-cell belt line', () => {
    const cells = beltPath(4, 4, 6);
    expect(cells).toHaveLength(1);
    expect(cells[0].i).toBe(4);
  });

  it('routes a belt line westward', () => {
    const cells = beltPath(3, 0, 6); // (3,0) → (0,0)
    expect(cells.map((c) => c.i)).toEqual([3, 2, 1, 0]);
    expect(cells.every((c) => c.dir === 2)).toBe(true); // all west
  });

  it('routes a belt line northward', () => {
    const cells = beltPath(6, 0, 6); // (0,1) → (0,0)
    expect(cells.map((c) => c.i)).toEqual([6, 0]);
    expect(cells.every((c) => c.dir === 3)).toBe(true); // all north
  });

  it('caps a building buffer', () => {
    const sim = smallSim();
    const smelter = sim.buildings[sim.index(1, 0)] = {
      kind: 'smelter',
      buffer: { iron: BUFFER_CAP },
      progress: 0,
      timer: 0,
    };
    sim.beltDir[sim.index(0, 0)] = 0;
    sim.items[sim.index(0, 0)] = 'iron';

    sim.advance();

    expect(smelter.buffer['iron']).toBe(BUFFER_CAP);
    expect(sim.items[sim.index(0, 0)]).toBe('iron');
  });

  it('smelts ore plus water into an ingot', () => {
    const sim = smallSim();
    sim.place(sim.index(1, 0), 'smelter');
    sim.beltDir[sim.index(2, 0)] = 0;
    const smelter = sim.buildings[sim.index(1, 0)]!;
    smelter.buffer = { iron: 1, water: 1 };

    for (let t = 0; t < 5; t++) sim.advance();

    expect(sim.produced['iron-ingot']).toBe(1);
    expect(sim.items[sim.index(2, 0)]).toBe('iron-ingot');
    expect(smelter.buffer['iron']).toBe(0);
    expect(smelter.buffer['water']).toBe(0);
  });

  it('fabricates components from iron and copper ingots', () => {
    const sim = smallSim();
    sim.place(sim.index(1, 0), 'fabricator');
    sim.beltDir[sim.index(2, 0)] = 0;
    const fab = sim.buildings[sim.index(1, 0)]!;
    fab.buffer = { 'iron-ingot': 1, 'copper-ingot': 1 };

    for (let t = 0; t < 4; t++) sim.advance();

    expect(sim.produced['component']).toBe(1);
    expect(sim.items[sim.index(2, 0)]).toBe('component');
  });

  it('smelts alloys from iron, titanium ingots and gas', () => {
    const sim = smallSim();
    sim.place(sim.index(1, 0), 'foundry');
    sim.beltDir[sim.index(4, 0)] = 0; // east, beside the 3x2 footprint's east edge
    const foundry = sim.buildings[sim.index(1, 0)]!;
    foundry.buffer = { 'iron-ingot': 1, 'titanium-ingot': 1, gas: 1 };

    for (let t = 0; t < 6; t++) sim.advance();

    expect(sim.produced['alloy']).toBe(1);
    expect(sim.items[sim.index(4, 0)]).toBe('alloy');
  });

  it('assembles advanced components from a component and an alloy', () => {
    const sim = smallSim();
    sim.place(sim.index(1, 0), 'assembler');
    sim.beltDir[sim.index(4, 0)] = 0; // east, beside the 3x3 footprint's east edge
    const asm = sim.buildings[sim.index(1, 0)]!;
    asm.buffer = { component: 1, alloy: 1 };

    for (let t = 0; t < 7; t++) sim.advance();

    expect(sim.produced['advanced-component']).toBe(1);
    expect(sim.items[sim.index(4, 0)]).toBe('advanced-component');
  });

  it('a machine with no output space is blocked and keeps its inputs', () => {
    const sim = smallSim();
    sim.place(sim.index(1, 0), 'smelter');
    const smelter = sim.buildings[sim.index(1, 0)]!;
    smelter.buffer = { iron: 1, water: 1 };

    for (let t = 0; t < 6; t++) sim.advance();

    expect(sim.status(sim.index(1, 0))).toBe('blocked');
    expect(smelter.buffer['iron']).toBe(1);
    expect(sim.produced['iron-ingot']).toBeUndefined();
  });

  it('never outputs onto a belt that feeds the machine back', () => {
    const sim = smallSim();
    sim.place(sim.index(1, 0), 'smelter');
    sim.beltDir[sim.index(0, 0)] = 0; // east, straight into the smelter — an input belt
    const smelter = sim.buildings[sim.index(1, 0)]!;
    smelter.buffer = { iron: 1, water: 1 };

    for (let t = 0; t < 6; t++) sim.advance();

    // The only belt feeds the smelter, so the ingot has nowhere legal to go.
    expect(sim.items[sim.index(0, 0)]).toBeNull();
    expect(sim.produced['iron-ingot']).toBeUndefined();
    expect(sim.status(sim.index(1, 0))).toBe('blocked');
  });

  it('outputs onto a belt pointing away, not the input belt beside it', () => {
    const sim = smallSim();
    sim.place(sim.index(1, 0), 'fabricator');
    sim.beltDir[sim.index(2, 0)] = 2; // west, feeds the fabricator — an input belt
    sim.beltDir[sim.index(0, 0)] = 2; // west, carries the component away — an output belt
    const fab = sim.buildings[sim.index(1, 0)]!;
    fab.buffer = { 'iron-ingot': 1, 'copper-ingot': 1 };

    for (let t = 0; t < 4; t++) sim.advance();

    expect(sim.items[sim.index(0, 0)]).toBe('component');
    expect(sim.items[sim.index(2, 0)]).toBeNull();
  });

  it('outputs onto a belt beside any edge of a multi-tile building', () => {
    const sim = smallSim();
    sim.place(sim.index(1, 0), 'smelter'); // 2x2 at (1,0)..(2,1)
    sim.beltDir[sim.index(3, 0)] = 0; // east, beside the footprint's east edge
    const smelter = sim.buildings[sim.index(1, 0)]!;
    smelter.buffer = { iron: 1, water: 1 };

    for (let t = 0; t < 5; t++) sim.advance();

    expect(sim.produced['iron-ingot']).toBe(1);
    expect(sim.items[sim.index(3, 0)]).toBe('iron-ingot');
  });

  it('never outputs onto a belt that feeds any tile of a multi-tile building', () => {
    const sim = smallSim();
    sim.place(sim.index(1, 0), 'smelter'); // 2x2 at (1,0)..(2,1)
    sim.beltDir[sim.index(3, 0)] = 2; // west, feeds the non-origin footprint tile (2,0)
    const smelter = sim.buildings[sim.index(1, 0)]!;
    smelter.buffer = { iron: 1, water: 1 };

    for (let t = 0; t < 6; t++) sim.advance();

    expect(sim.produced['iron-ingot']).toBeUndefined();
    expect(sim.items[sim.index(3, 0)]).toBeNull();
    expect(sim.status(sim.index(1, 0))).toBe('blocked');
  });

  it('reports starved, running and null statuses', () => {
    const sim = smallSim();
    expect(sim.status(sim.index(0, 0))).toBeNull();

    sim.place(sim.index(1, 0), 'smelter');
    expect(sim.status(sim.index(1, 0))).toBe('starved');

    const smelter = sim.buildings[sim.index(1, 0)]!;
    smelter.buffer = { iron: 1, water: 1 };
    sim.beltDir[sim.index(2, 0)] = 0;
    expect(sim.status(sim.index(1, 0))).toBe('running');
  });

  it('reports pump status as running then blocked without a belt', () => {
    const sim = smallSim();
    sim.terrain[sim.index(0, 0)] = 'water';
    sim.place(sim.index(0, 0), 'water-pump');

    expect(sim.status(sim.index(0, 0))).toBe('running');

    for (let t = 0; t < PUMP_RATE; t++) sim.advance();

    expect(sim.status(sim.index(0, 0))).toBe('blocked');
  });

  it('removes buildings and belts', () => {
    const sim = smallSim();
    sim.place(sim.index(0, 0), 'smelter');
    sim.beltDir[sim.index(1, 0)] = 0;
    sim.items[sim.index(1, 0)] = 'iron';

    expect(sim.remove(sim.index(0, 0))).toBe(true);
    expect(sim.buildings[sim.index(0, 0)]).toBeNull();
    expect(sim.remove(sim.index(1, 0))).toBe(true);
    expect(sim.beltDir[sim.index(1, 0)]).toBeNull();
    expect(sim.items[sim.index(1, 0)]).toBeNull();
    expect(sim.remove(sim.index(2, 2))).toBe(false);
  });

  it('rotates an existing belt when placed again', () => {
    const sim = smallSim();
    sim.place(sim.index(0, 0), 'belt', 0);
    sim.place(sim.index(0, 0), 'belt', 2);
    expect(sim.beltDir[sim.index(0, 0)]).toBe(2);
  });

  it('auto-creates a cross when a perpendicular belt intersects', () => {
    const sim = smallSim();
    // Place a horizontal belt (east)
    sim.place(sim.index(1, 1), 'belt', 0);
    expect(sim.beltKind[sim.index(1, 1)]).toBeNull(); // regular belt

    // Place a vertical belt (south) at the same cell → should auto-create a cross
    sim.place(sim.index(1, 1), 'belt', 1);
    expect(sim.beltKind[sim.index(1, 1)]).toBe('cross');
    expect(sim.beltDir[sim.index(1, 1)]).toBe(1);
  });

  it('auto-creates a cross when placing a horizontal belt over a vertical one', () => {
    const sim = smallSim();
    // Place a vertical belt (south)
    sim.place(sim.index(1, 1), 'belt', 1);
    expect(sim.beltKind[sim.index(1, 1)]).toBeNull(); // regular belt

    // Place a horizontal belt (east) at the same cell → should auto-create a cross
    sim.place(sim.index(1, 1), 'belt', 0);
    expect(sim.beltKind[sim.index(1, 1)]).toBe('cross');
    expect(sim.beltDir[sim.index(1, 1)]).toBe(0);
  });

  it('rejects placement for the non-building tools', () => {
    const sim = smallSim();
    expect(sim.canPlace(sim.index(0, 0), 'select')).toBe(false);
    expect(sim.canPlace(sim.index(0, 0), 'demolish')).toBe(false);
  });

  it('accepts only the inputs each machine recipe needs', () => {
    const sim = smallSim();
    const fabricator: Building = { kind: 'fabricator', buffer: {}, progress: 0, timer: 0 };
    expect(sim.accepts(fabricator, 'iron-ingot')).toBe(true);
    expect(sim.accepts(fabricator, 'copper-ingot')).toBe(true);
    expect(sim.accepts(fabricator, 'alloy')).toBe(false);

    const foundry: Building = { kind: 'foundry', buffer: {}, progress: 0, timer: 0 };
    expect(sim.accepts(foundry, 'titanium-ingot')).toBe(true);
    expect(sim.accepts(foundry, 'gas')).toBe(true);
    expect(sim.accepts(foundry, 'component')).toBe(false);

    const miner: Building = { kind: 'miner', buffer: {}, progress: 0, timer: 0 };
    expect(sim.accepts(miner, 'iron')).toBe(false);
  });

  it('counts items delivered to an export depot toward the export demand', () => {
    const sim = smallSim();
    sim.place(sim.index(1, 0), 'export-depot');
    sim.beltDir[sim.index(0, 0)] = 0;
    sim.items[sim.index(0, 0)] = 'iron-ingot';

    sim.advance();

    expect(sim.items[sim.index(0, 0)]).toBeNull();
    expect(sim.exported['iron-ingot']).toBe(1);
  });

  it('the export depot accepts any item and never jams a belt', () => {
    const sim = smallSim();
    sim.place(sim.index(1, 0), 'export-depot');
    sim.beltDir[sim.index(0, 0)] = 0;
    sim.items[sim.index(0, 0)] = 'component'; // not in the demand, still accepted
    expect(sim.willMove(sim.index(0, 0))).toBe(true);

    sim.advance();

    expect(sim.exported['component']).toBe(1);
    expect(sim.status(sim.index(1, 0))).toBe('running');
  });

  it('places a splitter and branches its item to one of three outputs', () => {
    const sim = smallSim(6, 6);
    sim.place(sim.index(1, 0), 'splitter', 0); // east; outputs east + south + north
    expect(sim.beltKind[sim.index(1, 0)]).toBe('splitter');
    sim.beltDir[sim.index(2, 0)] = 0;
    sim.beltDir[sim.index(1, 1)] = 1;
    sim.items[sim.index(1, 0)] = 'iron';

    sim.advance(); // tick 1 → start 1 → the south output is tried first

    expect(sim.items[sim.index(1, 0)]).toBeNull();
    expect(sim.items[sim.index(1, 1)]).toBe('iron');
  });

  it('a splitter reaches its third output (the left side)', () => {
    const sim = smallSim(6, 6);
    const s = sim.index(2, 2);
    sim.place(s, 'splitter', 0); // east; outputs east(0), south(1), north(3)
    sim.beltDir[sim.index(2, 1)] = 3; // a belt north of the splitter carries items north
    sim.items[sim.index(2, 2)] = 'iron';

    sim.advance(); // tick 1 → start 1 → south is tried first (no belt), then north

    expect(sim.items[s]).toBeNull();
    expect(sim.items[sim.index(2, 1)]).toBe('iron');
  });

  it('a splitter alternates its output between ticks', () => {
    const sim = smallSim(6, 6);
    sim.place(sim.index(1, 0), 'splitter', 0);
    sim.beltDir[sim.index(2, 0)] = 0;
    sim.beltDir[sim.index(1, 1)] = 1;

    sim.advance(); // tick 1, no item yet
    sim.items[sim.index(1, 0)] = 'iron';
    sim.advance(); // tick 2 → start 0 → the east output is tried first

    expect(sim.items[sim.index(2, 0)]).toBe('iron');
  });

  it('a splitter rotates through all three outputs on consecutive ticks', () => {
    const sim = smallSim(6, 6);
    const s = sim.index(2, 2);
    sim.place(s, 'splitter', 0); // east; outputs east(0), south(1), north(3)
    // All three outputs have belts, so the splitter can always move.
    sim.beltDir[sim.index(3, 2)] = 0; // east
    sim.beltDir[sim.index(2, 3)] = 1; // south
    sim.beltDir[sim.index(2, 1)] = 3; // north

    // Tick 1: start = 1 % 3 = 1 → tries south first
    sim.items[s] = 'iron';
    sim.advance();
    expect(sim.items[sim.index(2, 3)]).toBe('iron'); // went south

    // Tick 2: start = 2 % 3 = 2 → tries north first
    sim.items[s] = 'copper';
    sim.advance();
    expect(sim.items[sim.index(2, 1)]).toBe('copper'); // went north

    // Tick 3: start = 3 % 3 = 0 → tries east first
    sim.items[s] = 'water';
    sim.advance();
    expect(sim.items[sim.index(3, 2)]).toBe('water'); // went east
  });

  it('a splitter falls back to other outputs when the preferred one is blocked', () => {
    const sim = smallSim(6, 6);
    const s = sim.index(2, 2);
    sim.place(s, 'splitter', 0); // east; outputs east(0), south(1), north(3)
    // Only south and north have belts; east is blocked.
    sim.beltDir[sim.index(2, 3)] = 1; // south
    sim.beltDir[sim.index(2, 1)] = 3; // north

    // Tick 1: start = 1 % 3 = 1 → tries south first (available)
    sim.items[s] = 'iron';
    sim.advance();
    expect(sim.items[sim.index(2, 3)]).toBe('iron'); // went south

    // Clear the south belt so it's available again
    sim.items[sim.index(2, 3)] = null;

    // Tick 2: start = 2 % 3 = 2 → tries north first (available)
    sim.items[s] = 'copper';
    sim.advance();
    expect(sim.items[sim.index(2, 1)]).toBe('copper'); // went north

    // Clear the north belt so it's available again
    sim.items[sim.index(2, 1)] = null;

    // Tick 3: start = 3 % 3 = 0 → tries east first (blocked), falls back to south
    sim.items[s] = 'water';
    sim.advance();
    expect(sim.items[sim.index(2, 3)]).toBe('water'); // fell back to south
  });

  it('a splitter reports movement when either output is open', () => {
    const sim = smallSim(6, 6);
    sim.place(sim.index(1, 0), 'splitter', 0);
    sim.beltDir[sim.index(2, 0)] = 0; // east open; no south belt
    sim.items[sim.index(1, 0)] = 'iron';
    expect(sim.willMove(sim.index(1, 0))).toBe(true);
  });

  it('a merger receives from a feeding belt and carries it to its output', () => {
    const sim = smallSim(6, 6);
    sim.place(sim.index(2, 1), 'merger', 0); // outputs east
    expect(sim.beltKind[sim.index(2, 1)]).toBe('merger');
    sim.beltDir[sim.index(1, 1)] = 0; // feeds east into the merger
    sim.beltDir[sim.index(3, 1)] = 0; // carries the merger's output east
    sim.items[sim.index(1, 1)] = 'iron';

    sim.advance(); // iron enters the merger
    expect(sim.items[sim.index(2, 1)]).toBe('iron');
    sim.advance(); // iron leaves to the output belt
    expect(sim.items[sim.index(3, 1)]).toBe('iron');
  });

  it('a cross tile is placed and moves its item along its belt', () => {
    const sim = smallSim(6, 6);
    sim.place(sim.index(1, 1), 'cross', 0);
    expect(sim.beltKind[sim.index(1, 1)]).toBe('cross');
    sim.beltDir[sim.index(2, 1)] = 0;
    sim.items[sim.index(1, 1)] = 'iron';

    sim.advance();

    expect(sim.items[sim.index(2, 1)]).toBe('iron');
  });

  it('a cross tile passes a perpendicular item straight through in its own direction', () => {
    const sim = smallSim(6, 6);
    const cross = sim.index(2, 2);
    sim.place(cross, 'cross', 0); // faces east, so south is perpendicular to it
    sim.beltDir[sim.index(2, 1)] = 1; // belt north of the cross feeds it southward
    sim.beltDir[sim.index(2, 3)] = 1; // belt south of the cross carries the output onward
    sim.items[sim.index(2, 1)] = 'iron';

    sim.advance(); // item enters the cross heading south — the crossing line (slot 1)
    expect(sim.items2[cross]).toBe('iron');
    expect(sim.itemDir2[cross]).toBe(1);

    sim.advance(); // the cross lets it continue south, not turn east
    expect(sim.items2[cross]).toBeNull();
    expect(sim.items[sim.index(2, 3)]).toBe('iron');
  });

  it('a cross tile holds an item on each belt line at once', () => {
    const sim = smallSim(6, 6);
    const cross = sim.index(2, 2);
    sim.place(cross, 'cross', 0); // faces east; south is the crossing line
    // Main line: a belt west feeds an item east into the cross.
    sim.beltDir[sim.index(1, 2)] = 0;
    sim.beltDir[sim.index(3, 2)] = 0;
    sim.items[sim.index(1, 2)] = 'iron';
    // Crossing line: a belt north feeds an item south into the cross.
    sim.beltDir[sim.index(2, 1)] = 1;
    sim.beltDir[sim.index(2, 3)] = 1;
    sim.items[sim.index(2, 1)] = 'copper';

    sim.advance(); // both items enter the cross, one per belt line

    // The parallel item rests on the belt's own line (slot 0)...
    expect(sim.items[cross]).toBe('iron');
    expect(sim.itemDir[cross]).toBe(0);
    // ...and the perpendicular item on the crossing line (slot 1).
    expect(sim.items2[cross]).toBe('copper');
    expect(sim.itemDir2[cross]).toBe(1);
  });

  it('a backed-up cross item does not block the crossing belt', () => {
    const sim = smallSim(6, 6);
    const cross = sim.index(2, 2);
    sim.place(cross, 'cross', 0); // faces east
    // Main line backed up: the belt east of the cross is occupied, so its item cannot move.
    sim.beltDir[sim.index(3, 2)] = 0;
    sim.items[sim.index(3, 2)] = 'copper'; // belt east full
    sim.items[cross] = 'iron'; // main item resting on the cross, heading east
    sim.itemDir[cross] = 0;
    // Crossing line free: a belt north feeds south, a belt south carries it onward.
    sim.beltDir[sim.index(2, 1)] = 1;
    sim.beltDir[sim.index(2, 3)] = 1;
    sim.items[sim.index(2, 1)] = 'iron';

    sim.advance(); // the crossing item enters the cross even though the main item is stuck

    expect(sim.items[cross]).toBe('iron'); // main item still stuck on the cross
    expect(sim.items2[cross]).toBe('iron'); // crossing item occupies the cross too

    sim.advance(); // the crossing item continues south; the main item stays stuck

    expect(sim.items2[cross]).toBeNull();
    expect(sim.items[sim.index(2, 3)]).toBe('iron');
    expect(sim.items[cross]).toBe('iron'); // the backed-up item never moved
  });

  it('a cross tile also passes an item parallel to its belt direction', () => {
    const sim = smallSim(6, 6);
    const cross = sim.index(2, 2);
    sim.place(cross, 'cross', 0); // faces east
    sim.beltDir[sim.index(1, 2)] = 0; // belt west of the cross feeds it eastward
    sim.beltDir[sim.index(3, 2)] = 0; // belt east of the cross carries the output onward
    sim.items[sim.index(1, 2)] = 'copper';

    sim.advance(); // item enters the cross heading east
    sim.advance(); // the cross lets it continue east
    expect(sim.items[cross]).toBeNull();
    expect(sim.items[sim.index(3, 2)]).toBe('copper');
  });

  it('demolishing a logistics tile clears its kind', () => {
    const sim = smallSim(6, 6);
    sim.place(sim.index(1, 0), 'splitter', 0);
    sim.remove(sim.index(1, 0));
    expect(sim.beltKind[sim.index(1, 0)]).toBeNull();
    expect(sim.beltDir[sim.index(1, 0)]).toBeNull();
  });

  it('refuses to place on a cell that already holds a building', () => {
    const sim = smallSim(6, 6);
    const i = sim.index(1, 0);
    sim.place(i, 'smelter');
    expect(sim.canPlace(i, 'belt')).toBe(false);
    expect(sim.place(i, 'belt')).toBe(false);
  });

  it('willMove is false for a cell with no belt', () => {
    const sim = smallSim(6, 6);
    sim.items[sim.index(1, 1)] = 'iron'; // item resting on a beltless cell
    expect(sim.willMove(sim.index(1, 1))).toBe(false);
  });

  it('places large machines across their whole footprint', () => {
    const sim = smallSim(8, 8);
    const origin = sim.index(2, 2);
    expect(sim.place(origin, 'assembler')).toBe(true); // 3x3

    const building = sim.buildings[origin];
    expect(building?.w).toBe(3);
    expect(building?.h).toBe(3);
    for (let dy = 0; dy < 3; dy++) {
      for (let dx = 0; dx < 3; dx++) {
        expect(sim.buildings[sim.index(2 + dx, 2 + dy)]).toBe(building);
      }
    }
    expect(sim.buildingList()).toEqual([{ i: origin, b: building }]);
  });

  it('refuses a footprint that overlaps a building, a belt or the map edge', () => {
    const sim = smallSim(8, 8);
    sim.place(sim.index(1, 1), 'smelter'); // 2x2 at (1,1)..(2,2)
    expect(sim.canPlace(sim.index(2, 2), 'fabricator')).toBe(false);
    expect(sim.place(sim.index(2, 2), 'fabricator')).toBe(false);

    sim.beltDir[sim.index(5, 1)] = 0;
    expect(sim.canPlace(sim.index(4, 1), 'fabricator')).toBe(false); // footprint covers the belt

    expect(sim.canPlace(sim.index(7, 7), 'smelter')).toBe(false); // leaves the map
  });

  it('removes every tile of a multi-tile building', () => {
    const sim = smallSim(8, 8);
    sim.place(sim.index(2, 2), 'assembler');
    expect(sim.remove(sim.index(3, 3))).toBe(true); // clicked a non-origin tile
    expect(sim.buildings[sim.index(2, 2)]).toBeNull();
    expect(sim.buildings[sim.index(4, 4)]).toBeNull();
  });

  it('runs a multi-tile machine once per tick, not once per tile', () => {
    const sim = smallSim(8, 8);
    const origin = sim.index(1, 1);
    sim.place(origin, 'assembler');
    sim.beltDir[sim.index(0, 1)] = 2; // output belt west of the origin
    sim.buildings[origin]!.buffer = { component: 1, alloy: 1 };

    for (let t = 0; t < 7; t++) sim.advance();

    expect(sim.produced['advanced-component']).toBe(1);
  });

  it('records every shipment for the inventory', () => {
    const sim = smallSim();
    sim.place(sim.index(1, 0), 'export-depot');
    sim.beltDir[sim.index(0, 0)] = 0;
    sim.items[sim.index(0, 0)] = 'copper-ingot';

    sim.advance();

    expect(sim.shipments).toEqual([{ tick: 1, kind: 'copper-ingot' }]);
  });

  it('treats logistics and utility tools as single tiles', () => {
    const sim = smallSim();
    expect(sim.footprint(sim.index(0, 0), 'belt')).toBeNull();
    expect(sim.footprint(sim.index(0, 0), 'select')).toBeNull();
  });

  it('lists a hand-built building by its own cell when it has no origin', () => {
    const sim = smallSim();
    const building: Building = { kind: 'miner', buffer: {}, progress: 0, timer: 0 };
    sim.buildings[sim.index(2, 2)] = building;
    expect(sim.buildingList()).toEqual([{ i: sim.index(2, 2), b: building }]);
  });

  it('smelts copper ore and consumes the matching input', () => {
    const sim = smallSim(6, 6);
    sim.place(sim.index(1, 0), 'smelter');
    sim.beltDir[sim.index(0, 0)] = 2;
    sim.buildings[sim.index(1, 0)]!.buffer = { copper: 1, water: 1 };

    for (let t = 0; t < 5; t++) sim.advance();

    expect(sim.produced['copper-ingot']).toBe(1);
    expect(sim.buildings[sim.index(1, 0)]!.buffer['copper']).toBe(0);
  });

  it('caps the shipment log so the inventory cannot grow forever', () => {
    const sim = smallSim();
    sim.place(sim.index(1, 0), 'export-depot');
    sim.beltDir[sim.index(0, 0)] = 0;

    for (let n = 0; n < 501; n++) {
      sim.items[sim.index(0, 0)] = 'iron-ingot';
      sim.advance();
    }

    expect(sim.shipments).toHaveLength(500);
  });
});

describe('drawFoundry', () => {
  const labels: LabelGroups = { ores: true, fluids: true, ingots: true, parts: true };

  function richSim(): FoundrySim {
    const sim = smallSim(4, 4);
    sim.terrain[sim.index(0, 0)] = 'iron';
    sim.terrain[sim.index(1, 0)] = 'water';
    sim.terrain[sim.index(2, 0)] = 'gas';
    sim.terrain[sim.index(3, 0)] = 'copper';
    sim.terrain[sim.index(0, 1)] = 'titanium';
    sim.place(sim.index(0, 0), 'miner');
    sim.place(sim.index(1, 0), 'water-pump');
    sim.place(sim.index(2, 0), 'gas-pump');
    sim.place(sim.index(3, 1), 'smelter');
    sim.beltDir[sim.index(0, 2)] = 0;
    sim.items[sim.index(0, 2)] = 'iron';
    sim.beltDir[sim.index(1, 2)] = 1;
    sim.items[sim.index(1, 2)] = 'advanced-component';
    sim.beltDir[sim.index(2, 2)] = 0;
    sim.items[sim.index(2, 2)] = 'water';
    sim.beltDir[sim.index(3, 2)] = 0;
    sim.items[sim.index(3, 2)] = 'iron-ingot';
    return sim;
  }

  it('draws terrain, belts, buildings, items, selection and hover ghost', () => {
    const sim = richSim();
    const ctx = stubCtx();
    drawFoundry(ctx, sim, {
      panX: 0,
      panY: 0,
      tile: 28,
      viewW: 200,
      viewH: 200,
      hover: sim.index(2, 2),
      tool: 'belt',
      beltDir: 0,
      selected: sim.index(3, 1),
      labels,
    });
    expect(ctx.calls).toBeGreaterThan(0);
  });

  it('draws a building ghost and a demolish/select hover', () => {
    const sim = richSim();
    const ctx = stubCtx();
    drawFoundry(ctx, sim, {
      panX: 0,
      panY: 0,
      tile: 28,
      viewW: 200,
      viewH: 200,
      hover: sim.index(2, 3),
      tool: 'smelter',
      beltDir: 0,
      selected: null,
      labels,
    });
    drawFoundry(ctx, sim, {
      panX: 0,
      panY: 0,
      tile: 28,
      viewW: 200,
      viewH: 200,
      hover: sim.index(3, 1),
      tool: 'demolish',
      beltDir: 0,
      selected: null,
      labels,
    });
    drawFoundry(ctx, sim, {
      panX: 0,
      panY: 0,
      tile: 28,
      viewW: 200,
      viewH: 200,
      hover: sim.index(0, 0),
      tool: 'select',
      beltDir: 0,
      selected: null,
      labels,
    });
    expect(ctx.calls).toBeGreaterThan(0);
  });

  it('places the placement ghost on the hovered footprint so it overlaps the outline', () => {
    const sim = smallSim(6, 6);
    const tile = 28;
    const hx = 2;
    const hy = 2;
    const ctx = rectCtx();
    drawFoundry(ctx, sim, {
      panX: 0,
      panY: 0,
      tile,
      viewW: 200,
      viewH: 200,
      hover: sim.index(hx, hy),
      tool: 'smelter',
      beltDir: 0,
      selected: null,
      labels,
    });
    // The ghost fills the whole 2×2 placement target, starting on the hovered cell —
    // it overlaps the outline instead of sitting one tile diagonally off it.
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      expect(ctx.rects).toContainEqual([(hx + dx) * tile + 2, (hy + dy) * tile + 2, tile - 4, tile - 4]);
    }
  });

  it('outlines the whole multi-tile footprint under the placement cursor', () => {
    const sim = smallSim(8, 8);
    const tile = 28;
    const ctx = rectCtx();
    drawFoundry(ctx, sim, {
      panX: 0,
      panY: 0,
      tile,
      viewW: 200,
      viewH: 200,
      hover: sim.index(2, 2),
      tool: 'smelter',
      beltDir: 0,
      selected: null,
      labels,
    });

    // A smelter is 2×2, so the green/red hover outline spans both tiles.
    expect(ctx.strokes).toContainEqual([2 * tile + 1, 2 * tile + 1, 2 * tile - 2, 2 * tile - 2]);
  });

  it('honours disabled labels and an invalid placement ghost', () => {
    const sim = richSim();
    const ctx = stubCtx();
    drawFoundry(ctx, sim, {
      panX: 0,
      panY: 0,
      tile: 28,
      viewW: 200,
      viewH: 200,
      hover: sim.index(3, 3),
      tool: 'miner',
      beltDir: 0,
      selected: null,
      labels: { ores: false, fluids: false, ingots: false, parts: false },
    });
    expect(ctx.calls).toBeGreaterThan(0);
  });

  it('glides an item along its belt as the tick progresses', () => {
    const sim = smallSim(4, 4);
    sim.beltDir[sim.index(0, 0)] = 0; // east
    sim.beltDir[sim.index(1, 0)] = 0; // east, free ahead → the item will travel
    sim.items[sim.index(0, 0)] = 'iron';
    const base = {
      panX: 0,
      panY: 0,
      tile: 28,
      viewW: 200,
      viewH: 200,
      hover: null,
      tool: 'select' as const,
      beltDir: 0 as const,
      selected: null,
      labels,
    };

    const rest = arcCtx();
    drawFoundry(rest, sim, { ...base, progress: 0 });
    expect(rest.arcs[0]).toEqual([14, 14]); // resting at the cell centre

    const half = arcCtx();
    drawFoundry(half, sim, { ...base, progress: 0.5 });
    expect(half.arcs[0]).toEqual([28, 14]); // glided half a tile east

    const full = arcCtx();
    drawFoundry(full, sim, { ...base, progress: 1 });
    expect(full.arcs[0]).toEqual([42, 14]); // glided a full tile east
  });

  it('draws both items on a cross tile, each gliding along its own belt line', () => {
    const sim = smallSim(4, 4);
    const cross = sim.index(1, 1);
    sim.place(cross, 'cross', 0); // faces east; south is the crossing line
    // Slot 0: parallel item heading east, with a free belt ahead.
    sim.beltDir[sim.index(2, 1)] = 0;
    sim.items[cross] = 'iron';
    sim.itemDir[cross] = 0;
    // Slot 1: perpendicular item heading south, with a free belt ahead.
    sim.beltDir[sim.index(1, 2)] = 1;
    sim.items2[cross] = 'copper';
    sim.itemDir2[cross] = 1;

    const ctx = arcCtx();
    drawFoundry(ctx, sim, {
      panX: 0,
      panY: 0,
      tile: 28,
      viewW: 200,
      viewH: 200,
      hover: null,
      tool: 'select',
      beltDir: 0,
      selected: null,
      labels,
      progress: 0.5,
    });

    // Both items are drawn (2 arcs).
    expect(ctx.arcs.length).toBe(2);
    // Slot 0 glides east: cell centre (1*28+14, 1*28+14) = (42, 42), offset +14 east → (56, 42).
    // Slot 1 glides south: cell centre (42, 42), offset +14 south → (42, 56).
    const positions = ctx.arcs.map(([x, y]) => `${x},${y}`).sort();
    expect(positions).toEqual(['42,56', '56,42']);
  });

  it('glides an item on a splitter toward the output it will actually take', () => {
    const sim = smallSim(6, 6);
    const splitter = sim.index(2, 2);
    sim.place(splitter, 'splitter', 0); // faces east; outputs east, south, north
    sim.beltDir[sim.index(2, 3)] = 1; // south, free
    sim.items[splitter] = 'iron';
    sim.itemDir[splitter] = 0;
    // At tick 0 the rotation starts at (0+1)%3 → south, not the belt's east facing.

    const ctx = arcCtx();
    drawFoundry(ctx, sim, {
      panX: 0,
      panY: 0,
      tile: 28,
      viewW: 200,
      viewH: 200,
      hover: null,
      tool: 'select',
      beltDir: 0,
      selected: null,
      labels,
      progress: 0.5,
    });

    // Cell centre (2*28+14, 2*28+14) = (70, 70), glided half a tile south → (70, 84).
    expect(ctx.arcs[0]).toEqual([70, 84]);
  });

  it('holds a blocked item at the cell centre while the tick progresses', () => {
    const sim = smallSim(4, 4);
    sim.beltDir[sim.index(0, 0)] = 0;
    sim.beltDir[sim.index(1, 0)] = 0;
    sim.items[sim.index(0, 0)] = 'iron';
    sim.items[sim.index(1, 0)] = 'copper'; // ahead occupied → the iron is blocked

    const ctx = arcCtx();
    drawFoundry(ctx, sim, {
      panX: 0,
      panY: 0,
      tile: 28,
      viewW: 200,
      viewH: 200,
      hover: null,
      tool: 'select',
      beltDir: 0,
      selected: null,
      labels,
      progress: 1,
    });

    // Neither item glides: both stay at their own cell centres.
    expect(ctx.arcs).toEqual([
      [14, 14],
      [42, 14],
    ]);
  });

  it('draws items after belts so a gliding item is never hidden by the cell it enters', () => {
    // Regression: belts to the right/below are drawn after the cell an item comes from,
    // so items must be painted in a later pass or they get covered (right/down looked broken).
    const sim = smallSim(4, 4);
    sim.beltDir[sim.index(0, 0)] = 0; // east
    sim.beltDir[sim.index(1, 0)] = 0;
    sim.items[sim.index(0, 0)] = 'iron';

    const ctx = orderCtx();
    drawFoundry(ctx, sim, {
      panX: 0,
      panY: 0,
      tile: 28,
      viewW: 200,
      viewH: 200,
      hover: null,
      tool: 'select',
      beltDir: 0,
      selected: null,
      labels,
      progress: 0.5,
    });

    // Every item arc (pass 2) comes after every terrain/belt/building fillRect (pass 1).
    const firstArc = ctx.order.indexOf('arc');
    const lastFill = ctx.order.lastIndexOf('fillRect');
    expect(firstArc).toBeGreaterThan(-1);
    expect(firstArc).toBeGreaterThan(lastFill);
  });

  it('draws the belt line preview ghost', () => {
    const sim = smallSim(4, 4);
    const base = {
      panX: 0,
      panY: 0,
      tile: 28,
      viewW: 200,
      viewH: 200,
      hover: null,
      tool: 'belt' as const,
      beltDir: 0 as const,
      selected: null,
      labels,
    };
    const plain = stubCtx();
    drawFoundry(plain, sim, base);
    const ghost = stubCtx();
    drawFoundry(ghost, sim, { ...base, beltPreview: beltPath(0, 3, 4) });
    // The preview paints extra belt tiles, so it records more drawing calls.
    expect(ghost.calls).toBeGreaterThan(plain.calls);
  });

  it('draws distinct visuals for splitter, merger and cross belts', () => {
    const sim = smallSim(6, 6);
    sim.place(sim.index(1, 0), 'splitter', 0);
    sim.place(sim.index(2, 0), 'merger', 0);
    sim.place(sim.index(3, 0), 'cross', 0);
    const ctx = stubCtx();
    drawFoundry(ctx, sim, {
      panX: 0,
      panY: 0,
      tile: 28,
      viewW: 200,
      viewH: 200,
      hover: null,
      tool: 'select' as const,
      beltDir: 0 as const,
      selected: null,
      labels,
    });
    // Each special tile paints extra marks beyond a plain belt's single arrow.
    expect(ctx.calls).toBeGreaterThan(0);
  });

  it('draws the splitter as one input arrow and three output arrows', () => {
    const base = {
      panX: 0,
      panY: 0,
      tile: 28,
      viewW: 200,
      viewH: 200,
      hover: null,
      tool: 'select' as const,
      beltDir: 0 as const,
      selected: null,
      labels,
    };
    const fills = (ctx: { order: string[] }) => ctx.order.filter((m) => m === 'fill').length;

    const splitterSim = smallSim(6, 6);
    splitterSim.place(splitterSim.index(1, 1), 'splitter', 0);
    const splitterCtx = orderCtx();
    drawFoundry(splitterCtx, splitterSim, base);

    const plainSim = smallSim(6, 6);
    plainSim.place(plainSim.index(1, 1), 'belt', 0);
    const plainCtx = orderCtx();
    drawFoundry(plainCtx, plainSim, base);

    // A plain belt paints one arrow; the splitter paints four (1 input + 3 outputs).
    expect(fills(plainCtx)).toBe(1);
    expect(fills(splitterCtx)).toBe(4);
  });
});

describe('Foundry', () => {
  let component: Foundry;
  let fixture: ComponentFixture<Foundry>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Foundry] }).compileComponents();
    fixture = TestBed.createComponent(Foundry);
    component = fixture.componentInstance;
  });

  it('renders the full-screen board with a floating HUD', () => {
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('h1')?.textContent).toContain('Foundry');
    expect(element.querySelector('canvas')).not.toBeNull();
    // Build menu, outputs and log stay hidden until opened from the HUD.
    expect(element.querySelector('.build-menu')).toBeNull();
    expect(element.querySelector('.outputs-panel')).toBeNull();
    expect(element.querySelector('.log-panel')).toBeNull();
    expect(element.querySelectorAll('ef-stat')).toHaveLength(0);
  });

  it('opens the build menu, outputs and log from the HUD toggles', () => {
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    component.toggleBuildMenu();
    fixture.detectChanges();
    expect(element.querySelector('.build-menu')).not.toBeNull();
    expect(element.querySelectorAll('ef-panel').length).toBeGreaterThan(0);

    component.toggleStats();
    fixture.detectChanges();
    expect(element.querySelector('.outputs-panel')).not.toBeNull();
    expect(element.querySelectorAll('ef-stat')).toHaveLength(4);

    component.toggleLog();
    fixture.detectChanges();
    expect(element.querySelector('.log-panel')).not.toBeNull();

    // Toggling again closes them.
    component.toggleBuildMenu();
    fixture.detectChanges();
    expect(element.querySelector('.build-menu')).toBeNull();
  });

  it('keeps the belt and demolish tools on screen at all times', () => {
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    // The tools bar is visible even while the build menu is closed.
    const bar = element.querySelector('.tools-bar');
    expect(bar).not.toBeNull();
    const texts = Array.from(bar!.querySelectorAll('ef-button')).map((b) => b.textContent?.trim() ?? '');
    expect(texts.some((t) => t.startsWith('Belt'))).toBe(true);
    expect(texts.some((t) => t === 'Demolish')).toBe(true);
  });

  it('shows the construction tabs as icons carrying a tooltip with the tab name', () => {
    component.toggleBuildMenu();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const icons = element.querySelectorAll('.tab-icons ef-button');
    expect(icons).toHaveLength(3);
    const tooltips = Array.from(icons).map((b) => b.getAttribute('data-tooltip'));
    expect(tooltips).toEqual(['Extraction', 'Refining', 'Fabrication']);
  });

  it('opens the map labels panel from the HUD and explains the feature', () => {
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.labels-panel')).toBeNull();

    component.toggleLabels();
    fixture.detectChanges();
    const panel = element.querySelector('.labels-panel');
    expect(panel).not.toBeNull();
    expect(panel?.textContent).toContain('letter');
    expect(panel?.querySelectorAll('ef-chip')).toHaveLength(4);
  });

  it('opens a detail modal for the selected building with inputs and outputs', () => {
    const smelterIndex = component.sim.index(1, 0);
    component.sim.place(smelterIndex, 'smelter');
    component.setTool('select');
    component.onCellClick(smelterIndex);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(component.inspectOpen()).toBe(true);
    expect(element.querySelector('.io-grid')).not.toBeNull();
    expect(element.querySelector('.dialog .title')?.textContent).toContain('Smelter');
    expect(element.textContent).toContain('Ore (any)');
    expect(element.textContent).toContain('Water');
    expect(element.textContent).toContain('Ingot (from ore)');
  });

  it('closes the detail modal when empty ground is clicked', () => {
    const smelterIndex = component.sim.index(1, 0);
    component.sim.place(smelterIndex, 'smelter');
    component.setTool('select');
    component.onCellClick(smelterIndex);
    const emptyIndex = component.sim.terrain.findIndex((t) => t === 'empty');

    component.onCellClick(emptyIndex);

    expect(component.inspectOpen()).toBe(false);
    expect(component.selected()).toBeNull();
  });

  it('draws the map once a 2d context is available', () => {
    fixture.detectChanges();
    const canvas = fixture.nativeElement.querySelector('canvas') as HTMLCanvasElement;
    const ctx = stubCtx();
    canvas.getContext = () => ctx;

    component.setTool('belt');

    expect(ctx.calls).toBeGreaterThan(0);
  });

  it('places a miner on an ore deposit and selects it', () => {
    const oreIndex = component.sim.terrain.findIndex((t) => t === 'iron');
    component.setTool('miner');
    component.onCellClick(oreIndex);

    expect(component.sim.buildings[oreIndex]).not.toBeNull();
    expect(component.selected()).toBe(oreIndex);
    expect(component.selectedInfo()?.label).toBe('Miner');
  });

  it('refuses to place a miner on empty ground', () => {
    const emptyIndex = component.sim.terrain.findIndex((t) => t === 'empty');
    component.setTool('miner');
    component.onCellClick(emptyIndex);

    expect(component.sim.buildings[emptyIndex]).toBeNull();
    expect(component.selected()).toBeNull();
  });

  it('selects and demolishes with the tool buttons', () => {
    const oreIndex = component.sim.terrain.findIndex((t) => t === 'iron');
    component.setTool('miner');
    component.onCellClick(oreIndex);

    component.setTool('select');
    component.onCellClick(oreIndex);
    expect(component.selected()).toBe(oreIndex);

    component.setTool('demolish');
    component.onCellClick(oreIndex);
    expect(component.sim.buildings[oreIndex]).toBeNull();
    expect(component.selected()).toBeNull();
  });

  it('advances the tick and logs starvation', () => {
    component.advance();
    expect(component.tick()).toBe(1);

    const oreIndex = component.sim.terrain.findIndex((t) => t === 'iron');
    component.setTool('smelter');
    component.onCellClick(oreIndex);
    component.advance();

    expect(component.logs()[0].event).toContain('starved');
  });

  it('logs an advanced component when one is fabricated', () => {
    const asmIndex = component.sim.index(1, 0);
    component.sim.place(asmIndex, 'assembler');
    component.sim.beltDir[component.sim.index(4, 0)] = 0; // east, beside the 3x3 footprint's east edge
    component.sim.buildings[asmIndex]!.buffer = { component: 1, alloy: 1 };

    for (let t = 0; t < 7; t++) component.advance();

    expect(component.logs().some((l) => l.event.includes('Advanced component'))).toBe(true);
    expect(component.advancedCount()).toBe(1);
  });

  it('tracks the export counter as items reach the depot', () => {
    const depotIndex = component.sim.index(1, 0);
    component.sim.place(depotIndex, 'export-depot');
    component.sim.beltDir[component.sim.index(0, 0)] = 0;
    component.sim.items[component.sim.index(0, 0)] = 'iron-ingot';

    component.advance();

    expect(component.exported()['iron-ingot']).toBe(1);
    expect(component.exportDone()).toBe(1);
    expect(component.exportRows().find((r) => r.kind === 'iron-ingot')?.remaining).toBe(19);
  });

  it('shows the export counter in the HUD and opens the demand panel', () => {
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Export');

    component.toggleExport();
    fixture.detectChanges();
    expect(element.querySelector('.export-panel')).not.toBeNull();
    expect(element.querySelector('.export-panel')?.textContent).toContain('Iron Ingot');
  });

  it('pauses and resumes the shift', () => {
    component.toggleRunning();
    expect(component.running()).toBe(false);
    component.advance();
    expect(component.tick()).toBe(0);

    component.toggleRunning();
    expect(component.running()).toBe(true);
  });

  it('rotates the belt direction through all four headings', () => {
    component.rotateBelt();
    expect(component.beltDir()).toBe(1);
    component.rotateBelt();
    expect(component.beltDir()).toBe(2);
    component.rotateBelt();
    expect(component.beltDir()).toBe(3);
    component.rotateBelt();
    expect(component.beltDir()).toBe(0);
  });

  it('toggles map label groups', () => {
    component.toggleLabel('ores', false);
    expect(component.labels().ores).toBe(false);
    expect(component.labels().fluids).toBe(true);
  });

  it('handles map input events', () => {
    fixture.detectChanges();
    const canvas = fixture.nativeElement.querySelector('canvas') as HTMLCanvasElement;

    // hover: a valid cell tracks the pointer, then a cell outside the map, then leave
    canvas.dispatchEvent(new MouseEvent('mousemove', { clientX: 30, clientY: 5 }));
    expect(component.pointerInside()).toBe(true);
    expect(component.mouseX()).toBe(30);
    canvas.dispatchEvent(new MouseEvent('mousemove', { clientX: 99999, clientY: 99999 }));
    canvas.dispatchEvent(new MouseEvent('mouseleave'));
    expect(component.pointerInside()).toBe(false);
    expect(component.hover()).toBeNull();

    // click: a valid cell, then an out-of-bounds cell, then the suppressed context menu
    canvas.dispatchEvent(new MouseEvent('click', { clientX: 30, clientY: 5 }));
    canvas.dispatchEvent(new MouseEvent('click', { clientX: 99999, clientY: 99999 }));
    canvas.dispatchEvent(new MouseEvent('contextmenu'));

    // keys: build menu (lower + upper), rotate (lower + upper), escape, an unhandled key
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'b' }));
    expect(component.buildMenuOpen()).toBe(true);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'B' }));
    expect(component.buildMenuOpen()).toBe(false);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'r' }));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'R' }));
    expect(component.beltDir()).toBe(2);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(component.tool()).toBe('select');
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'x' }));
  });

  it('glides the 2D map smoothly while WASD is held', () => {
    fixture.detectChanges();
    component.offsetX.set(100);
    component.offsetY.set(100);
    component.tileSize.set(28);
    // Drive one "second" of held movement per call: speed is 12 tiles/s, frame-rate independent.
    const glide = () => (component as unknown as { applyHeldKeys(dt: number): void }).applyHeldKeys(1);
    const step = 28 * 12;

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
    glide();
    expect(component.offsetX()).toBe(100 + step);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'w' }));
    glide();
    expect(component.offsetX()).toBe(100 + 2 * step); // still held: keeps gliding
    expect(component.offsetY()).toBe(100 + step);

    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'a' }));
    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'w' }));
    glide();
    expect(component.offsetX()).toBe(100 + 2 * step); // released: movement stops
    expect(component.offsetY()).toBe(100 + step);
  });

  it('routes held WASD to the 3D scene and ignores typing targets', () => {
    fixture.detectChanges();
    const pan = vi.fn();
    (component as unknown as { scene: { pan: (f: number, r: number) => void; sync: () => void; dispose: () => void } }).scene = {
      pan,
      sync: () => undefined,
      dispose: () => undefined,
    };
    component.view3d.set(true);
    // dt of 1 keeps the expected pan arguments clean: pan gets (forward × dt, right × dt).
    const glide = () => (component as unknown as { applyHeldKeys(dt: number): void }).applyHeldKeys(1);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'w' }));
    glide();
    expect(pan).toHaveBeenLastCalledWith(1, 0);

    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'w' }));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
    glide();
    expect(pan).toHaveBeenLastCalledWith(0, -1);

    const input = document.createElement('input');
    document.body.appendChild(input);
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'w', bubbles: true }));
    glide();
    expect(pan).toHaveBeenLastCalledWith(0, -1); // 'w' typed in a field did not pan
    expect(pan).toHaveBeenCalledTimes(3);
    input.remove();

    const area = document.createElement('textarea');
    document.body.appendChild(area);
    area.dispatchEvent(new KeyboardEvent('keydown', { key: 'd', bubbles: true }));
    glide();
    expect(pan).toHaveBeenLastCalledWith(0, -1);
    expect(pan).toHaveBeenCalledTimes(4);
    area.remove();
  });

  it('lays a belt line from a start click to an end click', () => {
    const a = component.sim.index(1, 1);
    const b = component.sim.index(4, 1);
    component.setTool('belt');

    component.onCellClick(a); // start — nothing placed yet, the anchor is set
    expect(component.sim.beltDir[a]).toBeNull();
    expect(component.beltAnchor()).toBe(a);

    component.onCellClick(b); // end — the line is laid, anchor cleared
    expect(component.beltAnchor()).toBeNull();
    expect(component.sim.beltDir[a]).not.toBeNull();
    expect(component.sim.beltDir[b]).not.toBeNull();
    expect(component.selected()).toBeNull();
  });

  it('places a single belt when the start and end clicks are the same cell', () => {
    const a = component.sim.index(2, 2);
    component.setTool('belt');
    component.onCellClick(a);
    component.onCellClick(a);

    expect(component.sim.beltDir[a]).not.toBeNull();
    expect(component.beltAnchor()).toBeNull();
    expect(component.selected()).toBeNull();
  });

  it('cancels a pending belt line when the tool changes', () => {
    component.setTool('belt');
    component.onCellClick(component.sim.index(1, 1));
    expect(component.beltAnchor()).not.toBeNull();

    component.setTool('select');
    expect(component.beltAnchor()).toBeNull();
  });

  it('places logistics tiles on click without selecting them', () => {
    const a = component.sim.index(2, 2);
    const b = component.sim.index(3, 2);
    const c = component.sim.index(4, 2);
    component.setTool('splitter');
    component.onCellClick(a);
    component.setTool('merger');
    component.onCellClick(b);
    component.setTool('cross');
    component.onCellClick(c);

    expect(component.sim.beltKind[a]).toBe('splitter');
    expect(component.sim.beltKind[b]).toBe('merger');
    expect(component.sim.beltKind[c]).toBe('cross');
    expect(component.selected()).toBeNull();
  });

  it('summarises a selected machine buffer', () => {
    const smelterIndex = component.sim.index(1, 0);
    component.sim.place(smelterIndex, 'smelter');
    component.sim.buildings[smelterIndex]!.buffer = { iron: 2, water: 1 };
    component.setTool('select');
    component.onCellClick(smelterIndex);

    const info = component.selectedInfo();
    expect(info?.buffer).toContain('iron');
    expect(info?.buffer).toContain('water');
  });

  it('returns null when the selected cell holds no building', () => {
    component.selected.set(component.sim.index(5, 5));
    expect(component.selectedInfo()).toBeNull();
  });

  it('does not repeat an identical starvation log', () => {
    const smelterIndex = component.sim.index(1, 0);
    component.sim.place(smelterIndex, 'smelter');
    component.advance(); // starved → logged
    component.sim.buildings[smelterIndex]!.buffer = { iron: 1, water: 1 };
    component.sim.beltDir[component.sim.index(2, 0)] = 0;
    component.advance(); // running
    component.sim.buildings[smelterIndex]!.buffer = {};
    component.advance(); // starved again → same message, deduplicated

    expect(component.logs().filter((l) => l.event.includes('starved'))).toHaveLength(1);
  });

  it('logs starvation only once while a machine stays starved', () => {
    const smelterIndex = component.sim.index(1, 0);
    component.sim.place(smelterIndex, 'smelter');
    component.advance();
    component.advance(); // still starved, prev === 'starved' → no new log

    expect(component.logs().filter((l) => l.event.includes('starved'))).toHaveLength(1);
  });

  it('demolish ignores empty cells and buildings that are not selected', () => {
    const a = component.sim.index(1, 0);
    const b = component.sim.index(2, 0);
    component.sim.place(a, 'smelter');
    component.sim.place(b, 'smelter');
    component.setTool('select');
    component.onCellClick(a);

    component.setTool('demolish');
    component.onCellClick(component.sim.index(5, 5)); // empty cell → nothing removed
    expect(component.selected()).toBe(a);

    component.onCellClick(b); // demolish b, but a is selected → selection kept
    expect(component.sim.buildings[b]).toBeNull();
    expect(component.selected()).toBe(a);
  });

  it('drag-bulldozes every building the pointer crosses in demolish mode', () => {
    fixture.detectChanges();
    const canvas = fixture.nativeElement.querySelector('canvas') as HTMLCanvasElement;
    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
      left: 0, top: 0, right: 1000, bottom: 800, width: 1000, height: 800, x: 0, y: 0, toJSON: () => ({}),
    } as DOMRect);
    component.offsetX.set(0);
    component.offsetY.set(0);
    component.tileSize.set(28);

    const a = component.sim.index(1, 1);
    const b = component.sim.index(2, 1);
    const c = component.sim.index(3, 1);
    component.sim.place(a, 'smelter');
    component.sim.place(b, 'smelter');
    component.sim.place(c, 'smelter');
    component.setTool('demolish');

    const at = (x: number, y: number) => ({ clientX: x * 28 + 14, clientY: y * 28 + 14, bubbles: true });
    canvas.dispatchEvent(new MouseEvent('mousedown', at(1, 1)));
    canvas.dispatchEvent(new MouseEvent('mousemove', at(2, 1)));
    canvas.dispatchEvent(new MouseEvent('mousemove', at(3, 1)));
    canvas.dispatchEvent(new MouseEvent('mouseup', at(3, 1)));

    expect(component.sim.buildings[a]).toBeNull();
    expect(component.sim.buildings[b]).toBeNull();
    expect(component.sim.buildings[c]).toBeNull();
  });

  it('computes the cell under a pointer event', () => {
    fixture.detectChanges();
    const event = { clientX: 30, clientY: 5 } as MouseEvent;
    expect(component.cellFromEvent(event)).toBe(component.sim.index(1, 0));

    const outside = { clientX: -100, clientY: -100 } as MouseEvent;
    expect(component.cellFromEvent(outside)).toBe(-1);
  });

  it('uses a fixed tile size so the map can be scrolled', () => {
    fixture.detectChanges();
    const canvas = fixture.nativeElement.querySelector('canvas') as HTMLCanvasElement;
    const host = canvas.parentElement as HTMLElement;
    Object.defineProperty(host, 'clientWidth', { value: 1200, configurable: true });
    Object.defineProperty(host, 'clientHeight', { value: 800, configurable: true });

    component.layout();

    // Fixed tile size (TILE = 28), map is 200×150 so it's much larger than the viewport.
    expect(component.tileSize()).toBe(28);
    expect(component.viewW()).toBe(1200);
    expect(component.viewH()).toBe(800);
    // Map is centered initially: (1200 - 200*28) / 2 = (1200 - 5600) / 2 = -2200
    expect(component.offsetX()).toBe(Math.floor((1200 - 200 * 28) / 2));
    expect(component.offsetY()).toBe(Math.floor((800 - 150 * 28) / 2));
  });

  it('centres the map when the viewport is larger than the map', () => {
    fixture.detectChanges();
    const canvas = fixture.nativeElement.querySelector('canvas') as HTMLCanvasElement;
    const host = canvas.parentElement as HTMLElement;
    Object.defineProperty(host, 'clientWidth', { value: 6000, configurable: true });
    Object.defineProperty(host, 'clientHeight', { value: 4500, configurable: true });

    component.layout();

    // Fixed tile size, map is 200×150 = 5600×4200, centered in 6000×4500 viewport.
    expect(component.tileSize()).toBe(28);
    expect(component.offsetX()).toBe(Math.floor((6000 - 200 * 28) / 2));
    expect(component.offsetY()).toBe(Math.floor((4500 - 150 * 28) / 2));
  });

  it('draws the selected tool cursor once the pointer is over the map', () => {
    fixture.detectChanges();
    const canvas = fixture.nativeElement.querySelector('canvas') as HTMLCanvasElement;
    const ctx = stubCtx();
    canvas.getContext = () => ctx;

    canvas.dispatchEvent(new MouseEvent('mousemove', { clientX: 30, clientY: 5 }));

    expect(component.pointerInside()).toBe(true);
    // render() reached drawFoundry, so the stub recorded drawing calls.
    expect(ctx.calls).toBeGreaterThan(0);
  });

  it('refits the map when the window resizes', () => {
    fixture.detectChanges();
    const canvas = fixture.nativeElement.querySelector('canvas') as HTMLCanvasElement;
    const host = canvas.parentElement as HTMLElement;
    Object.defineProperty(host, 'clientWidth', { value: 1200, configurable: true });
    Object.defineProperty(host, 'clientHeight', { value: 800, configurable: true });

    window.dispatchEvent(new Event('resize'));

    // The resize handler re-ran layout(): fixed 28px tiles.
    expect(component.tileSize()).toBe(28);
  });

  it('drives the glide animation with requestAnimationFrame and cancels it on destroy', () => {
    // Angular's own scheduler also uses rAF, so we assert the mechanism engages
    // (frames scheduled, frame cancelled on teardown) rather than exact counts.
    const g = globalThis as Record<string, unknown>;
    let scheduled = 0;
    let cancelled = 0;
    g.requestAnimationFrame = (): number => {
      scheduled++;
      return scheduled;
    };
    g.cancelAnimationFrame = (): void => {
      cancelled++;
    };

    fixture.detectChanges(); // the glide loop starts and schedules frames
    expect(scheduled).toBeGreaterThan(0);

    fixture.destroy(); // teardown cancels the pending frame
    expect(cancelled).toBeGreaterThan(0);

    delete g.requestAnimationFrame;
    delete g.cancelAnimationFrame;
  });

  it('reports production and consumption rates per minute', () => {
    component.sim.terrain.fill('empty');
    component.sim.terrain[component.sim.index(0, 0)] = 'iron';
    component.sim.terrain[component.sim.index(0, 2)] = 'water';
    component.sim.place(component.sim.index(0, 0), 'miner');
    component.sim.place(component.sim.index(1, 0), 'smelter');
    component.sim.place(component.sim.index(3, 0), 'fabricator');
    component.sim.place(component.sim.index(0, 2), 'water-pump');

    const rows = component.resourceRows();
    const row = (name: string) => rows.find((r) => r.resource === name);

    expect(row('Iron')).toMatchObject({ produced: '50.0', consumed: '0.0', net: '+50.0' });
    expect(row('Ingot (any)')?.produced).toBe('37.5');
    expect(row('Iron Ingot')?.consumed).toBe('50.0');
    expect(row('Water')).toMatchObject({ produced: '75.0', consumed: '37.5' });
    expect(row('Component')?.produced).toBe('50.0');
    expect(row('Ore (any)')?.consumed).toBe('37.5');
  });

  it('lists shipped items in the inventory with their last shipment tick', () => {
    const depot = component.sim.index(1, 0);
    component.sim.place(depot, 'export-depot');
    component.sim.beltDir[component.sim.index(0, 0)] = 0;
    component.sim.items[component.sim.index(0, 0)] = 'iron-ingot';

    component.advance();

    expect(component.inventoryRows()).toEqual([{ item: 'Iron Ingot', qty: 1, last: 'T0001' }]);
  });

  it('opens the resources and inventory panels from the HUD', () => {
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.resources-panel')).toBeNull();
    expect(element.querySelector('.inventory-panel')).toBeNull();

    component.toggleResources();
    component.toggleInventory();
    fixture.detectChanges();

    expect(element.querySelector('.resources-panel')?.textContent).toContain('Production & consumption');
    expect(element.querySelector('.inventory-panel')?.textContent).toContain('Exported inventory');
  });

  it('shows an exported item with no shipment record as last shipped at T0000', () => {
    component.sim.exported['alloy'] = 2;
    component.advance();

    expect(component.inventoryRows()).toContainEqual({ item: 'Alloy', qty: 2, last: 'T0000' });
  });

  it('keeps the 2D map when WebGL is unavailable', async () => {
    fixture.detectChanges();
    await component.toggleView();

    expect(component.view3d()).toBe(false); // jsdom has no WebGL, so the toggle reverts
    expect(component['scene']).toBeNull();

    const maps = fixture.nativeElement.querySelectorAll('canvas') as NodeListOf<HTMLCanvasElement>;
    expect(maps[0].className).not.toContain('off'); // the top-down map stays visible
  });
});