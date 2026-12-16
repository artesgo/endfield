import * as THREE from 'three';
import { BUILDING_COLORS, ITEM_COLORS, buildingAsset } from './foundry-assets';
import { BuildingKind } from './foundry-sim';

describe('buildingAsset', () => {
  it('builds a distinct, footprint-sized asset for every building kind', () => {
    for (const kind of Object.keys(BUILDING_COLORS) as BuildingKind[]) {
      const group = buildingAsset(THREE, kind, 3, 2);

      expect(group.userData.kind).toBe(kind);
      expect(group.children.length).toBeGreaterThan(1); // base plus at least one crown piece

      const size = new THREE.Box3().setFromObject(group).getSize(new THREE.Vector3());
      expect(size.x).toBeCloseTo(2.7, 5); // base is 90% of the 3-tile footprint
      expect(size.z).toBeCloseTo(1.8, 5);
    }
  });

  it('gives every item a colour for the instanced item mesh', () => {
    expect(Object.values(ITEM_COLORS).every((color) => /^#[0-9a-f]{6}$/i.test(color))).toBe(true);
  });
});
