import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Factory } from './factory';

describe('Factory', () => {
  let component: Factory;
  let fixture: ComponentFixture<Factory>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Factory] }).compileComponents();

    fixture = TestBed.createComponent(Factory);
    component = fixture.componentInstance;
  });

  it('smelts ore into ingots on every tick', () => {
    component.advance();

    expect(component.shift()).toBe(1);
    expect(component.ore()).toBe(59);
    expect(component.ingots()).toBe(2);
  });

  it('does not advance while the shift is halted', () => {
    component.toggleShift();
    component.advance();

    expect(component.running()).toBe(false);
    expect(component.shift()).toBe(0);
    expect(component.ore()).toBe(60);
  });

  it('stalls production when the grid is overloaded', () => {
    component.lines.set([
      { id: 1, recipe: 'smelt', level: 5, active: true },
      { id: 2, recipe: 'smelt', level: 5, active: true },
      { id: 3, recipe: 'smelt', level: 5, active: true },
    ]);

    expect(component.draw()).toBeGreaterThan(component.capacity());

    component.advance();

    expect(component.ore()).toBe(60);
    expect(component.logs()[0].event).toContain('Grid overload');
  });

  it('fabricates plates from ingots', () => {
    component.ingots.set(9);
    component.lines.set([{ id: 1, recipe: 'fabricate', level: 1, active: true }]);

    component.advance();

    expect(component.ingots()).toBe(6);
    expect(component.plates()).toBe(1);
  });

  it('leaves a line idle without feedstock and logs the shortage', () => {
    component.ore.set(0);

    component.advance();

    expect(component.ingots()).toBe(0);
    expect(component.logs()[0].event).toContain('starved');
  });

  it('does not repeat an identical log entry on consecutive ticks', () => {
    component.ore.set(0);

    component.advance();
    component.advance();

    expect(component.logs()).toHaveLength(1);
  });

  it('skips offline lines when producing and drawing power', () => {
    component.toggleLine(1, false);

    component.advance();

    expect(component.ore()).toBe(60);
    expect(component.draw()).toBe(0);
    expect(component.lineDraw(component.lines()[0])).toBe(0);
  });

  it('logs an online toggle and reports a fed fabricator as running', () => {
    component.toggleLine(1, true);
    component.ingots.set(50);
    component.lines.set([{ id: 1, recipe: 'fabricate', level: 1, active: true }]);

    expect(component.logs()[0].event).toContain('online');
    expect(component.lineState(component.lines()[0])).toBe('running');
  });

  it('ignores changes to a line that does not exist', () => {
    component.upgrade(99);
    component.setRecipe(99, 'smelt');

    expect(component.lines()).toHaveLength(1);
  });

  it('sells stock for credits at the published prices', () => {
    component.ingots.set(3);
    component.plates.set(1);

    component.sellStock();

    expect(component.credits()).toBe(900 + 3 * 6 + 30);
    expect(component.ingots()).toBe(0);
    expect(component.plates()).toBe(0);
  });

  it('ignores a sale with an empty stockpile', () => {
    component.sellStock();

    expect(component.credits()).toBe(900);
    expect(component.logs()).toHaveLength(0);
  });

  it('resumes a halted shift', () => {
    component.toggleShift();
    component.toggleShift();

    expect(component.running()).toBe(true);
    expect(component.logs()[0].event).toContain('resumed');
  });

  it('auto-sells output during a tick when enabled', () => {
    component.autoSell.set(true);

    component.advance();

    expect(component.credits()).toBe(900 + 2 * 6);
    expect(component.ingots()).toBe(0);
  });

  it('buys ore and refuses when the budget is short', () => {
    component.buyOre();
    expect(component.credits()).toBe(800);
    expect(component.ore()).toBe(85);

    component.credits.set(0);
    component.buyOre();

    expect(component.ore()).toBe(85);
    expect(component.logs()[0].event).toContain('refused');
  });

  it('commissions lines up to what the budget allows', () => {
    expect(component.canBuildLine()).toBe(true);

    component.buildLine();

    expect(component.lines()).toHaveLength(2);
    expect(component.credits()).toBe(450);
    expect(component.buildOpen()).toBe(false);
  });

  it('refuses a commission the budget cannot cover', () => {
    component.credits.set(100);

    component.buildLine();

    expect(component.lines()).toHaveLength(1);
    expect(component.logs()[0].event).toContain('Commission refused');
  });

  it('refuses a commission once every bay is occupied', () => {
    component.credits.set(100_000);
    component.lines.set([1, 2, 3, 4, 5, 6].map((id) => ({ id, recipe: 'smelt' as const, level: 1, active: true })));

    component.buildLine();

    expect(component.lines()).toHaveLength(6);
  });

  it('refuses a generator the budget cannot cover', () => {
    component.credits.set(0);

    expect(component.canInstallGenerator()).toBe(false);

    component.installGenerator();

    expect(component.generators()).toBe(1);
  });

  it('installs generators and refuses past the grid limit', () => {
    component.credits.set(5000);

    component.installGenerator();
    component.installGenerator();
    component.installGenerator();

    expect(component.generators()).toBe(3);
    expect(component.capacity()).toBe(160);
    expect(component.canInstallGenerator()).toBe(false);
  });

  it('upgrades a line and caps it at level five', () => {
    component.upgrade(1);

    expect(component.lines()[0].level).toBe(2);
    expect(component.credits()).toBe(900 - 200);

    component.credits.set(100_000);
    for (let i = 0; i < 8; i++) {
      component.upgrade(1);
    }

    expect(component.lines()[0].level).toBe(5);
  });

  it('rejects an upgrade the budget cannot cover', () => {
    component.credits.set(0);

    component.upgrade(1);

    expect(component.lines()[0].level).toBe(1);
    expect(component.logs()[0].event).toContain('Upgrade refused');
  });

  it('changes the recipe and clamps the level control', () => {
    component.setRecipe(1, 'fabricate');
    component.setLevel(1, 99);
    expect(component.lines()[0]).toMatchObject({ recipe: 'fabricate', level: 5 });

    component.setLevel(1, -3);
    expect(component.lines()[0].level).toBe(1);
  });

  it('reports running, starved, stalled and idle line states', () => {
    expect(component.lineState(component.lines()[0])).toBe('running');

    component.ore.set(0);
    expect(component.lineState(component.lines()[0])).toBe('starved');

    component.ore.set(60);
    component.toggleLine(1, false);
    expect(component.lineState(component.lines()[0])).toBe('idle');

    component.lines.set([
      { id: 1, recipe: 'smelt', level: 5, active: true },
      { id: 2, recipe: 'smelt', level: 5, active: true },
      { id: 3, recipe: 'smelt', level: 5, active: true },
    ]);
    expect(component.lineState(component.lines()[0])).toBe('stalled');
  });

  it('renders the board from the kit', () => {
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('h1')?.textContent).toContain('Factory Operations');
    expect(element.querySelectorAll('ef-panel')).toHaveLength(3);
    expect(element.querySelectorAll('ef-stat')).toHaveLength(4);
    expect(element.querySelectorAll('ef-progress')).toHaveLength(1);
    expect(element.querySelectorAll('article.line')).toHaveLength(1);
  });

  it('commissions a line through the dialog', () => {
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const trigger = Array.from(element.querySelectorAll('ef-button button')).find((button) =>
      button.textContent?.includes('Commission line'),
    ) as HTMLButtonElement | undefined;

    trigger?.click();
    fixture.detectChanges();

    expect(element.querySelector('ef-dialog .dialog')).not.toBeNull();

    const confirm = Array.from(element.querySelectorAll('ef-dialog ef-button button')).find(
      (button) => button.textContent?.trim() === 'Commission',
    ) as HTMLButtonElement | undefined;

    confirm?.click();
    fixture.detectChanges();

    expect(component.lines()).toHaveLength(2);
    expect(element.querySelectorAll('article.line')).toHaveLength(2);
    expect(element.querySelector('ef-dialog .dialog')).toBeNull();
  });
});
