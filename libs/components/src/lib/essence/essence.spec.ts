import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Essence } from './essence';

// shortcut: methods are tested directly; the hide/add/subtract click bindings are not exercised. Add a DOM test if that wiring changes.
const WEAPON_NAME = 'Thermite Cutter';

describe('Essence', () => {
  let component: Essence;
  let fixture: ComponentFixture<Essence>;
  let router: Router;

  const shownWeapons = () => component.weaponMap().flatMap((map) => map.weapons);

  beforeEach(async () => {
    localStorage.clear();

    await TestBed.configureTestingModule({
      imports: [Essence],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Essence);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('only renders maps that contain a matching weapon', () => {
    fixture.detectChanges();

    const mapsWithWeapons = component.weaponMap().filter((map) => map.weapons.length > 0);

    expect(mapsWithWeapons.length).toBeGreaterThan(0);
    expect(fixture.nativeElement.querySelectorAll('table')).toHaveLength(mapsWithWeapons.length);
  });

  it('filters weapons by secondary', () => {
    component.selectedSecondary.set('attack boost');
    fixture.detectChanges();

    const weapons = shownWeapons();

    expect(weapons.length).toBeGreaterThan(0);
    expect(weapons.every((weapon) => weapon.secondary === 'attack boost')).toBe(true);
  });

  it('filters weapons by skill', () => {
    component.selectedSkill.set('flow');
    fixture.detectChanges();

    const weapons = shownWeapons();

    expect(weapons.length).toBeGreaterThan(0);
    expect(weapons.every((weapon) => weapon.skill === 'flow')).toBe(true);
  });

  it('combines secondary and skill filters', () => {
    component.selectedSecondary.set('attack boost');
    component.selectedSkill.set('flow');
    fixture.detectChanges();

    const weapons = shownWeapons();

    expect(weapons.length).toBeGreaterThan(0);
    expect(weapons.every((weapon) => weapon.secondary === 'attack boost' && weapon.skill === 'flow')).toBe(true);
  });

  it('filters weapon names case-insensitively', () => {
    component.searchTerm.set('THERMITE');
    fixture.detectChanges();

    const weapons = shownWeapons();

    expect(weapons.length).toBeGreaterThan(0);
    expect(weapons.every((weapon) => weapon.name.toLowerCase().includes('thermite'))).toBe(true);
  });

  it('updates the search term from the search input', () => {
    fixture.detectChanges();

    const input = fixture.nativeElement.querySelector('input[type="text"]') as HTMLInputElement;

    input.value = 'thermite';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(component.searchTerm()).toBe('thermite');
    expect(shownWeapons().every((weapon) => weapon.name.toLowerCase().includes('thermite'))).toBe(true);
  });

  it('shows no tables when nothing matches', () => {
    component.searchTerm.set('no-such-weapon');
    fixture.detectChanges();

    expect(shownWeapons()).toHaveLength(0);
    expect(fixture.nativeElement.querySelectorAll('table')).toHaveLength(0);
  });

  it('lists every weapon in a single table with the maps it drops from', () => {
    component.showAll.set(true);
    fixture.detectChanges();

    const rows = component.allWeapons();

    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((weapon) => weapon.maps.length > 0)).toBe(true);
    expect(fixture.nativeElement.querySelectorAll('table')).toHaveLength(1);
  });

  it('keeps the single table search and locks working', () => {
    component.showAll.set(true);
    component.searchTerm.set('thermite');
    fixture.detectChanges();

    const rows = component.allWeapons();

    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((weapon) => weapon.name.toLowerCase().includes('thermite'))).toBe(true);
  });

  it('offers every weapon name in the search typeahead', () => {
    fixture.detectChanges();

    const options = fixture.nativeElement.querySelectorAll('datalist#weapon-names option') as NodeListOf<HTMLOptionElement>;

    expect(options).toHaveLength(component.weapons().length);
    expect(Array.from(options).some((option) => option.value === WEAPON_NAME)).toBe(true);
  });

  it('removes five star weapons when hidden', () => {    const visibleBefore = shownWeapons().length;

    component.hideFives.set(true);

    const visibleAfter = shownWeapons().length;

    expect(visibleAfter).toBeLessThan(visibleBefore);
    expect(visibleAfter).toBeGreaterThan(0);
    expect(shownWeapons().every((weapon) => weapon.star === 6)).toBe(true);
  });

  it('hides owned weapons and reacts to claim changes', () => {
    component.add(WEAPON_NAME);

    component.hideClaimed.set(true);

    expect(shownWeapons().some((weapon) => weapon.name === WEAPON_NAME)).toBe(false);
    expect(shownWeapons().every((weapon) => component.storageCount(weapon.name) === 0)).toBe(true);

    component.subtract(WEAPON_NAME);

    expect(shownWeapons().some((weapon) => weapon.name === WEAPON_NAME)).toBe(true);
  });

  it('increments and decrements owned weapons', () => {
    component.add(WEAPON_NAME);
    expect(localStorage.getItem(WEAPON_NAME)).toBe('1');

    component.add(WEAPON_NAME);
    expect(localStorage.getItem(WEAPON_NAME)).toBe('2');

    component.subtract(WEAPON_NAME);
    expect(localStorage.getItem(WEAPON_NAME)).toBe('1');
  });

  it('never decrements an owned weapon below zero', () => {
    localStorage.setItem(WEAPON_NAME, '0');

    component.subtract(WEAPON_NAME);

    expect(localStorage.getItem(WEAPON_NAME)).toBe('0');
  });

  it('reads previously stored ownership counts', () => {
    localStorage.setItem(WEAPON_NAME, '3');

    expect(component.storageCount(WEAPON_NAME)).toBe(3);
  });

  it('treats unavailable storage as empty', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage blocked');
    });

    expect(component.storageCount(WEAPON_NAME)).toBe(0);
  });

  it('does not throw when storage writes are blocked', () => {
    localStorage.setItem(WEAPON_NAME, '1');

    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('storage blocked');
    });

    expect(() => component.add(WEAPON_NAME)).not.toThrow();
    expect(() => component.subtract(WEAPON_NAME)).not.toThrow();
  });

  it('marks the primary selection as complete at three picks', () => {
    expect(component.atLimit()).toBe(false);

    component.selectedPrimaries.set(['agi', 'str', 'int']);

    expect(component.atLimit()).toBe(true);
  });

  it('navigates with the router', () => {
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    component.navigate('/ui/essence');

    expect(navigate).toHaveBeenCalledWith(['/ui/essence']);
  });
});
