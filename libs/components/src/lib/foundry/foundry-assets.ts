/**
 * Procedural three.js assets for the Foundry colony view — one distinct low-poly model per
 * building kind, shared with the scene builder. Kept separate from the renderer so it can be
 * unit-tested without WebGL. `THREE` is passed in so three loads lazily in the app.
 */
import type * as THREE from 'three';
import { BuildingKind, ItemKind } from './foundry-sim';

type ThreeModule = typeof import('three');

export const BUILDING_COLORS: Record<BuildingKind, string> = {
  miner: '#d9a441',
  'water-pump': '#3fa9d9',
  'gas-pump': '#3fa87e',
  smelter: '#e0653a',
  fabricator: '#59d2e8',
  foundry: '#b06ae8',
  assembler: '#5ad97a',
  'export-depot': '#f0c04a',
};

export const ITEM_COLORS: Record<ItemKind, string> = {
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

export const TERRAIN_COLORS: Record<string, string> = {
  iron: '#39434f',
  copper: '#4a3a28',
  titanium: '#37314e',
  water: '#12324a',
  gas: '#153a2e',
};

/**
 * Procedural low-poly asset for one building kind, sized to its `w`×`h` footprint.
 * Each kind gets a distinct crown so the colony reads at a glance from above.
 */
export function buildingAsset(THREE: ThreeModule, kind: BuildingKind, w = 1, h = 1): THREE.Group {
  const group = new THREE.Group();
  group.userData['kind'] = kind;
  const color = new THREE.Color(BUILDING_COLORS[kind]);
  const baseMaterial = new THREE.MeshStandardMaterial({ color, roughness: 0.65, metalness: 0.3 });
  const accentMaterial = new THREE.MeshStandardMaterial({
    color: color.clone().offsetHSL(0, 0, 0.18),
    roughness: 0.5,
    metalness: 0.4,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.9, h * 0.9), baseMaterial);
  base.position.y = 0.45;
  group.add(base);
  const top = 0.9;

  const add = (mesh: THREE.Mesh, x = 0, y = 0, z = 0): void => {
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    group.add(mesh);
  };

  switch (kind) {
    case 'miner':
      add(new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.9, 6), accentMaterial), 0, top + 0.45, 0);
      break;
    case 'water-pump':
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.8, 8), accentMaterial), 0, top + 0.4, 0);
      break;
    case 'gas-pump':
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.6, 8), accentMaterial), 0, top + 0.3, 0);
      add(new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), accentMaterial), 0, top + 0.75, 0);
      break;
    case 'smelter':
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.1, 8), accentMaterial), w * 0.28, top + 0.55, 0);
      break;
    case 'fabricator':
      add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 0.4), accentMaterial), -w * 0.2, top + 0.25, 0);
      add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.8, 0.3), accentMaterial), w * 0.22, top + 0.4, 0);
      break;
    case 'foundry':
      add(new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.12, 8, 12), accentMaterial), 0, top + 0.4, 0);
      break;
    case 'assembler':
      add(new THREE.Mesh(new THREE.OctahedronGeometry(0.42), accentMaterial), 0, top + 0.45, 0);
      break;
    case 'export-depot':
      for (let n = 0; n < 3; n++) {
        add(
          new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), accentMaterial),
          (n - 1) * w * 0.28,
          top + 0.3,
          0,
        );
      }
      break;
  }
  return group;
}
