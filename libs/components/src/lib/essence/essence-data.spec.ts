import { essenceMaps } from './maps';
import { weapons } from './weapons';

// shortcut: option membership is checked by the IWeapon/IMap types; add runtime checks if data moves to JSON or untrusted input.
describe('essence data', () => {
  describe('weapons', () => {
    it('has unique names', () => {
      const names = weapons.map((weapon) => weapon.name);

      expect(new Set(names).size).toBe(names.length);
    });

    it('only contains farmable star ratings', () => {
      for (const weapon of weapons) {
        expect([5, 6]).toContain(weapon.star);
      }
    });

    it('contains both five and six star weapons', () => {
      expect(weapons.some((weapon) => weapon.star === 5)).toBe(true);
      expect(weapons.some((weapon) => weapon.star === 6)).toBe(true);
    });

    it('places every weapon on at least one map', () => {
      const unreachable = weapons
        .filter(
          (weapon) =>
            !essenceMaps.some(
              (map) => map.map.secondaries.includes(weapon.secondary) && map.map.skills.includes(weapon.skill),
            ),
        )
        .map((weapon) => weapon.name);

      expect(unreachable).toEqual([]);
    });
  });

  describe('maps', () => {
    it('has unique names', () => {
      const names = essenceMaps.map((map) => map.name);

      expect(new Set(names).size).toBe(names.length);
    });

    it('has an image for every map', () => {
      for (const map of essenceMaps) {
        expect(map.img.trim()).not.toBe('');
      }
    });

    it('does not repeat options within a map', () => {
      for (const map of essenceMaps) {
        expect(new Set(map.map.primaries).size).toBe(map.map.primaries.length);
        expect(new Set(map.map.secondaries).size).toBe(map.map.secondaries.length);
        expect(new Set(map.map.skills).size).toBe(map.map.skills.length);
      }
    });
  });
});
