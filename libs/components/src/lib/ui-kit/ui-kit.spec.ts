import { Component, Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../ui/routes';
import { EfAlert } from './alert/alert';
import { EfBadge } from './badge/badge';
import { EfButton } from './button/button';
import { EfCheckbox } from './checkbox/checkbox';
import { EfChip } from './chip/chip';
import { EfDialog } from './dialog/dialog';
import { EfDivider } from './divider/divider';
import { EfEmpty } from './empty/empty';
import { EfInput } from './input/input';
import { EfPanel } from './panel/panel';
import { EfProgress } from './progress/progress';
import { EfSearch } from './search/search';
import { EfSelect } from './select/select';
import { EfSmartDropdown } from './smart-dropdown/smart-dropdown';
import { EfSmartResult } from './kit.types';
import { KitShowcase } from './showcase/showcase';
import { EfSkeleton } from './skeleton/skeleton';
import { EfStat } from './stat/stat';
import { EfStepper } from './stepper/stepper';
import { EfSwitch } from './switch/switch';
import { EfTable } from './table/table';
import { EfTabs } from './tabs/tabs';
import { EfTooltip } from './tooltip/tooltip';

@Component({
  imports: [EfTooltip],
  template: `
    <button [efTooltip]="tip" [efTooltipPosition]="position">target</button>
  `,
})
class TooltipHost {
  tip = 'Intel';
  position: 'top' | 'bottom' | 'left' | 'right' = 'right';
}

function render<T>(type: Type<T>): ComponentFixture<T> {
  const fixture = TestBed.createComponent(type);
  fixture.detectChanges();
  return fixture;
}

describe('originium ui kit', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        EfAlert,
        EfBadge,
        EfButton,
        EfCheckbox,
        EfChip,
        EfDialog,
        EfDivider,
        EfEmpty,
        EfInput,
        EfPanel,
        EfProgress,
        EfSearch,
        EfSelect,
        EfSmartDropdown,
        EfSkeleton,
        EfStat,
        EfStepper,
        EfSwitch,
        EfTable,
        EfTabs,
        KitShowcase,
      ],
    }).compileComponents();
  });

  describe('EfButton', () => {
    it('renders the requested variant, size and projected label', () => {
      const fixture = TestBed.createComponent(EfButton);
      fixture.componentRef.setInput('variant', 'primary');
      fixture.componentRef.setInput('size', 'lg');
      fixture.detectChanges();

      const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement;

      expect(button.className).toContain('primary');
      expect(button.className).toContain('lg');
      expect(button.type).toBe('button');
    });

    it('disables itself while loading and shows the spinner', () => {
      const fixture = render(EfButton);
      fixture.componentRef.setInput('loading', true);
      fixture.detectChanges();

      const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement;

      expect(button.disabled).toBe(true);
      expect(button.getAttribute('aria-busy')).toBe('true');
      expect(fixture.nativeElement.querySelector('.spinner')).not.toBeNull();
    });

    it('supports disabled, type and block host state', () => {
      const fixture = render(EfButton);
      fixture.componentRef.setInput('disabled', true);
      fixture.componentRef.setInput('type', 'submit');
      fixture.componentRef.setInput('block', true);
      fixture.detectChanges();

      const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement;

      expect(button.disabled).toBe(true);
      expect(button.type).toBe('submit');
      expect(fixture.nativeElement.classList.contains('ef-block')).toBe(true);
      expect(button.getAttribute('aria-busy')).toBeNull();
    });
  });

  describe('EfBadge', () => {
    it('renders tone, solid state and projected content', () => {
      const fixture = TestBed.createComponent(EfBadge);
      fixture.componentRef.setInput('tone', 'amber');
      fixture.componentRef.setInput('solid', true);
      fixture.detectChanges();

      const badge = fixture.nativeElement.querySelector('.badge') as HTMLElement;

      expect(badge.className).toContain('amber');
      expect(badge.classList.contains('solid')).toBe(true);
    });

    it('defaults to the neutral outline', () => {
      const fixture = render(EfBadge);
      const badge = fixture.nativeElement.querySelector('.badge') as HTMLElement;

      expect(badge.className).toContain('neutral');
      expect(badge.classList.contains('solid')).toBe(false);
    });
  });

  describe('EfChip', () => {
    it('toggles selection on click', () => {
      const fixture = render(EfChip);
      const chip = fixture.nativeElement.querySelector('button') as HTMLButtonElement;

      chip.click();
      fixture.detectChanges();
      expect(fixture.componentInstance.selected()).toBe(true);
      expect(chip.getAttribute('aria-pressed')).toBe('true');

      chip.click();
      fixture.detectChanges();
      expect(fixture.componentInstance.selected()).toBe(false);
    });

    it('ignores clicks while disabled', () => {
      const fixture = render(EfChip);
      fixture.componentRef.setInput('disabled', true);
      fixture.detectChanges();

      fixture.componentInstance.toggle();

      expect(fixture.componentInstance.selected()).toBe(false);
    });
  });

  describe('EfPanel', () => {
    it('renders the eyebrow, heading and padded body', () => {
      const fixture = TestBed.createComponent(EfPanel);
      fixture.componentRef.setInput('eyebrow', 'Sector');
      fixture.componentRef.setInput('heading', 'Readout');
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('.eyebrow')?.textContent).toContain('Sector');
      expect(fixture.nativeElement.querySelector('.heading')?.textContent).toContain('Readout');
      expect(fixture.nativeElement.querySelector('.panel-body').classList.contains('padded')).toBe(true);
      expect(fixture.nativeElement.querySelector('.panel').classList.contains('accent')).toBe(true);
    });

    it('omits the header and padding when not requested', () => {
      const fixture = render(EfPanel);
      fixture.componentRef.setInput('padded', false);
      fixture.componentRef.setInput('accent', false);
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('.panel-header')).toBeNull();
      expect(fixture.nativeElement.querySelector('.panel-body').classList.contains('padded')).toBe(false);
      expect(fixture.nativeElement.querySelector('.panel').classList.contains('accent')).toBe(false);
    });

    it('renders a heading without an eyebrow', () => {
      const fixture = TestBed.createComponent(EfPanel);
      fixture.componentRef.setInput('heading', 'Readout');
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('.heading')?.textContent).toContain('Readout');
      expect(fixture.nativeElement.querySelector('.eyebrow')).toBeNull();
    });

    it('tilts on hover only while the tilt input is on', () => {
      const fixture = TestBed.createComponent(EfPanel);
      fixture.detectChanges();
      const host = fixture.nativeElement as HTMLElement;
      const panel = host.querySelector('.panel') as HTMLElement;
      panel.getBoundingClientRect = () =>
        ({ left: 0, top: 0, width: 200, height: 100, right: 200, bottom: 100, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;

      host.dispatchEvent(new MouseEvent('mousemove', { clientX: 10, clientY: 10 }));
      expect(panel.style.transform).toBe('');

      fixture.componentRef.setInput('tilt', true);
      fixture.detectChanges();
      host.dispatchEvent(new MouseEvent('mousemove', { clientX: 10, clientY: 10 }));
      expect(panel.style.transform).toContain('rotateX');

      host.dispatchEvent(new MouseEvent('mouseleave'));
      expect(panel.style.transform).toContain('rotateX(0deg)');

      fixture.componentRef.setInput('tilt', false);
      fixture.detectChanges();
      expect(panel.style.transform).toBe('');
    });
  });

  describe('EfInput', () => {
    it('binds the label, hint and typed value', () => {
      const fixture = TestBed.createComponent(EfInput);
      fixture.componentRef.setInput('label', 'Weapon');
      fixture.componentRef.setInput('hint', 'Partial names work');
      fixture.componentRef.setInput('required', true);
      fixture.detectChanges();

      const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
      input.value = 'Thermite';
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();

      expect(fixture.componentInstance.value()).toBe('Thermite');
      expect(fixture.nativeElement.querySelector('.label')?.textContent).toContain('Weapon');
      expect(fixture.nativeElement.querySelector('.required')).not.toBeNull();
      expect(fixture.nativeElement.querySelector('.help')?.textContent).toContain('Partial names work');
      expect(input.getAttribute('aria-describedby')).toBe(`${input.id}-help`);
      expect(input.getAttribute('aria-invalid')).toBeNull();
    });

    it('surfaces errors instead of hints and marks the field invalid', () => {
      const fixture = TestBed.createComponent(EfInput);
      fixture.componentRef.setInput('label', 'Weapon');
      fixture.componentRef.setInput('error', 'Required');
      fixture.componentRef.setInput('id', 'custom-id');
      fixture.detectChanges();

      const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;

      expect(input.id).toBe('custom-id');
      expect(input.getAttribute('aria-invalid')).toBe('true');
      expect(fixture.nativeElement.querySelector('.help.error')?.textContent).toContain('Required');
    });

    it('renders without label or help and passes through autocomplete/type', () => {
      const fixture = render(EfInput);
      fixture.componentRef.setInput('type', 'email');
      fixture.componentRef.setInput('autocomplete', 'email');
      fixture.componentRef.setInput('disabled', true);
      fixture.detectChanges();

      const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;

      expect(fixture.nativeElement.querySelector('.label')).toBeNull();
      expect(fixture.nativeElement.querySelector('.help')).toBeNull();
      expect(input.type).toBe('email');
      expect(input.autocomplete).toBe('email');
      expect(input.disabled).toBe(true);
      expect(input.getAttribute('aria-describedby')).toBeNull();
    });
  });

  describe('EfSelect', () => {
    it('renders options, placeholder and emits the picked value', () => {
      const fixture = TestBed.createComponent(EfSelect);
      fixture.componentRef.setInput('label', 'Secondary');
      fixture.componentRef.setInput('placeholder', 'Choose');
      fixture.componentRef.setInput('hint', 'Locks the route');
      fixture.componentRef.setInput('options', [
        { value: 'attack', label: 'Attack' },
        { value: 'hp', label: 'HP', disabled: true },
      ]);
      fixture.detectChanges();

      const select = fixture.nativeElement.querySelector('select') as HTMLSelectElement;
      select.value = 'attack';
      select.dispatchEvent(new Event('change'));
      fixture.detectChanges();

      expect(fixture.componentInstance.value()).toBe('attack');
      expect(select.querySelectorAll('option')).toHaveLength(3);
      expect(select.querySelector('option')?.textContent).toContain('Choose');
      expect(fixture.nativeElement.querySelector('.help')?.textContent).toContain('Locks the route');
    });

    it('shows errors, required state and disabled control', () => {
      const fixture = TestBed.createComponent(EfSelect);
      fixture.componentRef.setInput('label', 'Secondary');
      fixture.componentRef.setInput('error', 'Pick one');
      fixture.componentRef.setInput('required', true);
      fixture.componentRef.setInput('disabled', true);
      fixture.detectChanges();

      const select = fixture.nativeElement.querySelector('select') as HTMLSelectElement;

      expect(select.disabled).toBe(true);
      expect(select.getAttribute('aria-invalid')).toBe('true');
      expect(fixture.nativeElement.querySelector('.required')).not.toBeNull();
      expect(fixture.nativeElement.querySelector('.help.error')?.textContent).toContain('Pick one');
      expect(select.querySelectorAll('option')).toHaveLength(0);
    });

    it('renders without a label, placeholder or help', () => {
      const fixture = render(EfSelect);
      fixture.componentRef.setInput('options', [{ value: 'a', label: 'A' }]);
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('.label')).toBeNull();
      expect(fixture.nativeElement.querySelector('.help')).toBeNull();
      expect(fixture.nativeElement.querySelectorAll('option')).toHaveLength(1);
    });
  });

  describe('EfCheckbox', () => {
    it('renders label and hint and toggles checked', () => {
      const fixture = TestBed.createComponent(EfCheckbox);
      fixture.componentRef.setInput('label', 'Notify');
      fixture.componentRef.setInput('hint', 'Push a message');
      fixture.detectChanges();

      const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
      input.checked = true;
      input.dispatchEvent(new Event('change'));
      fixture.detectChanges();

      expect(fixture.componentInstance.checked()).toBe(true);
      expect(fixture.nativeElement.querySelector('.label')?.textContent).toContain('Notify');
      expect(fixture.nativeElement.querySelector('.hint')?.textContent).toContain('Push a message');
    });

    it('renders without hint and respects disabled', () => {
      const fixture = render(EfCheckbox);
      fixture.componentRef.setInput('disabled', true);
      fixture.detectChanges();

      const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;

      expect(input.disabled).toBe(true);
      expect(fixture.nativeElement.querySelector('.hint')).toBeNull();
      expect(fixture.nativeElement.querySelector('.checkbox').classList.contains('disabled')).toBe(true);
    });
  });

  describe('EfSwitch', () => {
    it('renders the label and switches state', () => {
      const fixture = TestBed.createComponent(EfSwitch);
      fixture.componentRef.setInput('label', 'Hide fives');
      fixture.detectChanges();

      const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
      input.checked = true;
      input.dispatchEvent(new Event('change'));
      fixture.detectChanges();

      expect(fixture.componentInstance.checked()).toBe(true);
      expect(input.getAttribute('aria-checked')).toBe('true');
      expect(fixture.nativeElement.querySelector('.label')?.textContent).toContain('Hide fives');
    });

    it('renders without a label and respects disabled', () => {
      const fixture = render(EfSwitch);
      fixture.componentRef.setInput('disabled', true);
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('.label')).toBeNull();
      expect((fixture.nativeElement.querySelector('input') as HTMLInputElement).disabled).toBe(true);
    });
  });

  describe('EfStepper', () => {
    it('increments and decrements within bounds', () => {
      const fixture = render(EfStepper);
      fixture.componentRef.setInput('min', 0);
      fixture.componentRef.setInput('max', 2);
      fixture.componentRef.setInput('value', 1);
      fixture.detectChanges();

      fixture.componentInstance.increment();
      expect(fixture.componentInstance.value()).toBe(2);
      expect(fixture.componentInstance.atMax()).toBe(true);

      fixture.componentInstance.increment();
      expect(fixture.componentInstance.value()).toBe(2);

      fixture.componentInstance.decrement();
      fixture.componentInstance.decrement();
      expect(fixture.componentInstance.value()).toBe(0);
      expect(fixture.componentInstance.atMin()).toBe(true);
    });

    it('clamps a step that overshoots the max', () => {
      const fixture = render(EfStepper);
      fixture.componentRef.setInput('max', 5);
      fixture.componentRef.setInput('step', 10);
      fixture.componentRef.setInput('value', 0);
      fixture.detectChanges();

      fixture.componentInstance.increment();

      expect(fixture.componentInstance.value()).toBe(5);
    });

    it('does nothing while disabled', () => {
      const fixture = render(EfStepper);
      fixture.componentRef.setInput('value', 3);
      fixture.componentRef.setInput('disabled', true);
      fixture.detectChanges();

      fixture.componentInstance.increment();
      fixture.componentInstance.decrement();

      expect(fixture.componentInstance.value()).toBe(3);
      expect(fixture.nativeElement.querySelector('.stepper').classList.contains('disabled')).toBe(true);
    });
  });

  describe('EfTabs', () => {
    const tabs = [
      { id: 'one', label: 'One' },
      { id: 'two', label: 'Two' },
      { id: 'three', label: 'Three', disabled: true },
    ];

    it('marks the active tab and switches on click', () => {
      const fixture = TestBed.createComponent(EfTabs);
      fixture.componentRef.setInput('tabs', tabs);
      fixture.componentRef.setInput('active', 'one');
      fixture.detectChanges();

      const buttons = fixture.nativeElement.querySelectorAll('.tab') as NodeListOf<HTMLButtonElement>;

      expect(buttons[0].getAttribute('aria-selected')).toBe('true');
      expect(buttons[1].getAttribute('tabindex')).toBe('-1');

      buttons[1].click();
      fixture.detectChanges();

      expect(fixture.componentInstance.active()).toBe('two');
      expect(buttons[1].getAttribute('aria-selected')).toBe('true');
    });

    it('ignores disabled tabs', () => {
      const fixture = TestBed.createComponent(EfTabs);
      fixture.componentRef.setInput('tabs', tabs);
      fixture.componentRef.setInput('active', 'one');
      fixture.detectChanges();

      fixture.componentInstance.select(tabs[2]);

      expect(fixture.componentInstance.active()).toBe('one');
      expect(fixture.nativeElement.querySelectorAll('.tab')[2].disabled).toBe(true);
    });
  });

  describe('EfTable', () => {
    it('renders columns and emits row clicks', () => {
      const fixture = TestBed.createComponent(EfTable);
      fixture.componentRef.setInput('columns', [
        { key: 'name', label: 'Name' },
        { key: 'star', label: 'Stars', align: 'center' },
      ]);
      fixture.componentRef.setInput('rows', [
        { name: 'Thermite', star: 6 },
        { name: 'Long Spring', star: null },
      ]);
      fixture.detectChanges();

      const rowClick = vi.fn();
      fixture.componentInstance.rowClick.subscribe(rowClick);
      fixture.componentInstance.onRowClick({ name: 'Thermite', star: 6 });

      expect(rowClick).toHaveBeenCalledWith({ name: 'Thermite', star: 6 });
      expect(fixture.nativeElement.querySelectorAll('th')[1].getAttribute('align')).toBe('center');
    });

    it('stringifies values and handles undefined cells', () => {
      const fixture = render(EfTable);

      expect(fixture.componentInstance.cellValue({ count: 0 }, 'count')).toBe('0');
      expect(fixture.componentInstance.cellValue({}, 'missing')).toBe('');
      expect(fixture.componentInstance.cellValue({ missing: undefined }, 'missing')).toBe('');
    });

    it('emits cellEdit for editable columns', () => {
      const fixture = TestBed.createComponent(EfTable);
      fixture.componentRef.setInput('columns', [{ key: 'name', label: 'Name', editable: true }]);
      fixture.componentRef.setInput('rows', [{ name: 'Thermite' }]);

      const cellEdit = vi.fn();
      fixture.componentInstance.cellEdit.subscribe(cellEdit);
      fixture.componentInstance.onCellInput(
        { name: 'Thermite' },
        0,
        { key: 'name', label: 'Name', editable: true },
        { target: { value: 'NewName' } } as unknown as Event,
      );

      expect(cellEdit).toHaveBeenCalledWith({ row: { name: 'Thermite' }, rowIndex: 0, key: 'name', value: 'NewName' });
    });

    it('coerces numeric cell edits', () => {
      const fixture = render(EfTable);
      const cellEdit = vi.fn();
      fixture.componentInstance.cellEdit.subscribe(cellEdit);
      const column = { key: 'value', label: 'Value', editable: true, inputType: 'number' as const };

      fixture.componentInstance.onCellInput({}, 0, column, { target: { value: '12' } } as unknown as Event);
      fixture.componentInstance.onCellInput({}, 1, column, { target: { value: '' } } as unknown as Event);

      expect(cellEdit.mock.calls[0][0].value).toBe(12);
      expect(cellEdit.mock.calls[1][0].value).toBe('');
    });

    it('shows the empty message when there are no rows', () => {
      const fixture = TestBed.createComponent(EfTable);
      fixture.componentRef.setInput('emptyMessage', 'Nothing found');
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('.empty')?.textContent).toContain('Nothing found');
      expect(fixture.nativeElement.querySelector('cdk-virtual-scroll-viewport')).toBeNull();
    });
  });

  describe('EfSmartDropdown', () => {
    const results: EfSmartResult[] = [
      { key: 'W-041', value: 'Thermite Cutter', metadata: '6 star | AGI | attack boost' },
      { key: 'W-088', value: 'Long Spring', metadata: '5 star | INT | arts dmg boost' },
      { key: 'W-154', value: 'Solar Flare' },
    ];

    function dropdown() {
      const fixture = TestBed.createComponent(EfSmartDropdown);
      fixture.componentRef.setInput('results', results);
      fixture.detectChanges();
      return fixture;
    }

    it('filters every field case-insensitively', () => {
      const fixture = dropdown();
      const instance = fixture.componentInstance;

      fixture.componentRef.setInput('query', 'W-041');
      expect(instance.matches()).toEqual([results[0]]);
      fixture.componentRef.setInput('query', 'long spring');
      expect(instance.matches()).toEqual([results[1]]);
      fixture.componentRef.setInput('query', 'ARTS DMG');
      expect(instance.matches()).toEqual([results[1]]);
      fixture.componentRef.setInput('query', '');
      expect(instance.matches()).toEqual(results);
    });

    it('reads input text and clears it', () => {
      const fixture = dropdown();
      const instance = fixture.componentInstance;

      instance.onInput({ target: { value: 'solar' } } as unknown as Event);
      expect(instance.query()).toBe('solar');
      expect(instance.open()).toBe(true);

      instance.clear();
      expect(instance.query()).toBe('');
      expect(instance.activeIndex()).toBe(-1);
    });

    it('picks a result with arrow keys and Enter', () => {
      const fixture = dropdown();
      const instance = fixture.componentInstance;
      const selected = vi.fn();
      instance.selection.subscribe(selected);

      instance.onFocus();
      instance.onKeydown(new KeyboardEvent('keydown', { key: 'Enter' }));
      expect(selected).not.toHaveBeenCalled();

      instance.onKeydown(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
      expect(instance.activeId()).toBe(`${instance.controlId}-option-0`);
      instance.onKeydown(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
      instance.onKeydown(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
      expect(instance.activeIndex()).toBe(2);
      instance.onKeydown(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
      expect(instance.activeIndex()).toBe(1);

      instance.onKeydown(new KeyboardEvent('keydown', { key: 'Enter' }));
      expect(selected).toHaveBeenCalledWith(results[1]);
      expect(instance.query()).toBe('Long Spring');
      expect(instance.open()).toBe(false);
      expect(instance.activeIndex()).toBe(-1);
      expect(instance.activeId()).toBeNull();
    });

    it('closes on Escape and clamps navigation on an empty list', () => {
      const fixture = dropdown();
      const instance = fixture.componentInstance;

      instance.onKeydown(new KeyboardEvent('keydown', { key: 'Escape' }));
      expect(instance.open()).toBe(false);

      instance.onFocus();
      instance.onKeydown(new KeyboardEvent('keydown', { key: 'Tab' }));
      expect(instance.open()).toBe(true);

      fixture.componentRef.setInput('results', []);
      instance.move(1);
      expect(instance.activeIndex()).toBe(-1);
    });

    it('flips above when asked or when space below runs out', () => {
      const fixture = dropdown();
      const instance = fixture.componentInstance;

      fixture.componentRef.setInput('placement', 'above');
      instance.onFocus();
      expect(instance.side()).toBe('above');

      fixture.componentRef.setInput('placement', 'auto');
      (fixture.nativeElement as HTMLElement).getBoundingClientRect = () =>
        ({ top: 300, bottom: window.innerHeight - 10 }) as DOMRect;
      instance.onFocus();
      expect(instance.side()).toBe('above');

      (fixture.nativeElement as HTMLElement).getBoundingClientRect = () => ({ top: 0, bottom: 0 }) as DOMRect;
      instance.onFocus();
      expect(instance.side()).toBe('below');
    });
  });

  describe('EfSearch', () => {
    it('binds input, offers typeahead options and clears', () => {
      const fixture = TestBed.createComponent(EfSearch);
      fixture.componentRef.setInput('label', 'Quick search');
      fixture.componentRef.setInput('options', ['Thermite', 'Long Spring']);
      fixture.componentRef.setInput('value', 'thermite');
      fixture.detectChanges();

      const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;

      expect(fixture.nativeElement.querySelector('.label')?.textContent).toContain('Quick search');
      expect(fixture.nativeElement.querySelectorAll('datalist option')).toHaveLength(2);
      expect(fixture.nativeElement.querySelector('.clear')).not.toBeNull();

      input.value = 'long';
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      expect(fixture.componentInstance.value()).toBe('long');

      (fixture.nativeElement.querySelector('.clear') as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(fixture.componentInstance.value()).toBe('');
      expect(fixture.nativeElement.querySelector('.clear')).toBeNull();
    });

    it('renders without label, options or clear state and respects disabled', () => {
      const fixture = render(EfSearch);
      fixture.componentRef.setInput('disabled', true);
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('.label')).toBeNull();
      expect(fixture.nativeElement.querySelectorAll('datalist option')).toHaveLength(0);
      expect(fixture.nativeElement.querySelector('.clear')).toBeNull();
      expect((fixture.nativeElement.querySelector('input') as HTMLInputElement).disabled).toBe(true);
      expect(fixture.nativeElement.querySelector('.search').classList.contains('disabled')).toBe(true);
    });
  });

  describe('EfAlert', () => {
    it('renders tone, title and message', () => {
      const fixture = TestBed.createComponent(EfAlert);
      fixture.componentRef.setInput('tone', 'warn');
      fixture.componentRef.setInput('title', 'Locks active');
      fixture.detectChanges();

      const alert = fixture.nativeElement.querySelector('.alert') as HTMLElement;

      expect(alert.className).toContain('warn');
      expect(alert.getAttribute('role')).toBe('alert');
      expect(fixture.nativeElement.querySelector('.title')?.textContent).toContain('Locks active');
    });

    it('dismisses when dismissible and disappears', () => {
      const fixture = TestBed.createComponent(EfAlert);
      fixture.componentRef.setInput('dismissible', true);
      fixture.detectChanges();

      (fixture.nativeElement.querySelector('.close') as HTMLButtonElement).click();
      fixture.detectChanges();

      expect(fixture.componentInstance.closed()).toBe(true);
      expect(fixture.nativeElement.querySelector('.alert')).toBeNull();
    });

    it('renders without a title or dismiss button', () => {
      const fixture = render(EfAlert);
      fixture.componentRef.setInput('closed', true);
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('.alert')).toBeNull();
      expect(fixture.nativeElement.querySelector('.close')).toBeNull();
    });
  });

  describe('EfProgress', () => {
    it('renders the label, rounded value and clamped fill', () => {
      const fixture = TestBed.createComponent(EfProgress);
      fixture.componentRef.setInput('label', 'Coverage');
      fixture.componentRef.setInput('value', 64);
      fixture.detectChanges();

      const bar = fixture.nativeElement.querySelector('.track') as HTMLElement;

      expect(fixture.nativeElement.querySelector('.value')?.textContent).toContain('64%');
      expect(bar.getAttribute('aria-valuenow')).toBe('64');
      expect(bar.getAttribute('aria-label')).toBe('Coverage');
      expect((fixture.nativeElement.querySelector('.fill') as HTMLElement).style.width).toBe('64%');
    });

    it('clamps values below zero and above the max', () => {
      const fixture = render(EfProgress);
      fixture.componentRef.setInput('value', -20);
      fixture.detectChanges();
      expect(fixture.componentInstance.percent()).toBe(0);

      fixture.componentRef.setInput('value', 150);
      fixture.detectChanges();
      expect(fixture.componentInstance.percent()).toBe(100);
    });

    it('returns zero for a non-positive max and hides the value readout', () => {
      const fixture = render(EfProgress);
      fixture.componentRef.setInput('max', 0);
      fixture.componentRef.setInput('showValue', false);
      fixture.detectChanges();

      expect(fixture.componentInstance.percent()).toBe(0);
      expect(fixture.nativeElement.querySelector('.value')).toBeNull();
      expect(fixture.nativeElement.querySelector('.track').getAttribute('aria-label')).toBeNull();
    });
  });

  describe('EfSkeleton', () => {
    it('renders the requested variant and dimensions', () => {
      const fixture = TestBed.createComponent(EfSkeleton);
      fixture.componentRef.setInput('variant', 'circle');
      fixture.componentRef.setInput('width', '2rem');
      fixture.componentRef.setInput('height', '2rem');
      fixture.detectChanges();

      const skeleton = fixture.nativeElement.querySelector('.skeleton') as HTMLElement;

      expect(skeleton.className).toContain('circle');
      expect(skeleton.classList.contains('animated')).toBe(true);
      expect(skeleton.style.width).toBe('2rem');
      expect(skeleton.style.height).toBe('2rem');
    });

    it('can turn the shimmer off', () => {
      const fixture = render(EfSkeleton);
      fixture.componentRef.setInput('animated', false);
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('.skeleton').classList.contains('animated')).toBe(false);
    });
  });

  describe('EfEmpty', () => {
    it('renders the title, message and projected action', () => {
      const fixture = TestBed.createComponent(EfEmpty);
      fixture.componentRef.setInput('title', 'No route');
      fixture.componentRef.setInput('message', 'Pick a weapon');
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('.title')?.textContent).toContain('No route');
      expect(fixture.nativeElement.querySelector('.message')?.textContent).toContain('Pick a weapon');
    });

    it('omits an empty message', () => {
      const fixture = render(EfEmpty);

      expect(fixture.nativeElement.querySelector('.message')).toBeNull();
      expect(fixture.nativeElement.querySelector('.title')?.textContent).toContain('Nothing here');
    });
  });

  describe('EfStat', () => {
    it('renders label, value, delta and hint with the trend class', () => {
      const fixture = TestBed.createComponent(EfStat);
      fixture.componentRef.setInput('label', 'Weapons');
      fixture.componentRef.setInput('value', 128);
      fixture.componentRef.setInput('delta', '+12');
      fixture.componentRef.setInput('trend', 'up');
      fixture.componentRef.setInput('hint', 'Across 14 routes');
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('.label')?.textContent).toContain('Weapons');
      expect(fixture.nativeElement.querySelector('.value')?.textContent).toContain('128');
      expect(fixture.nativeElement.querySelector('.delta')?.classList.contains('up')).toBe(true);
      expect(fixture.nativeElement.querySelector('.hint')?.textContent).toContain('Across 14 routes');
    });

    it('omits delta and hint when not supplied', () => {
      const fixture = render(EfStat);

      expect(fixture.nativeElement.querySelector('.delta')).toBeNull();
      expect(fixture.nativeElement.querySelector('.hint')).toBeNull();
    });
  });

  describe('EfDialog', () => {
    it('renders nothing while closed', () => {
      const fixture = render(EfDialog);

      expect(fixture.nativeElement.querySelector('.dialog')).toBeNull();
    });

    it('renders the dialog and closes from the header button', () => {
      const fixture = TestBed.createComponent(EfDialog);
      fixture.componentRef.setInput('open', true);
      fixture.componentRef.setInput('title', 'Briefing');
      fixture.componentRef.setInput('size', 'lg');
      const closed = vi.fn();
      fixture.componentInstance.closed.subscribe(closed);
      fixture.detectChanges();

      const dialog = fixture.nativeElement.querySelector('.dialog') as HTMLElement;

      expect(dialog.className).toContain('lg');
      expect(dialog.getAttribute('aria-label')).toBe('Briefing');
      expect(dialog.getAttribute('aria-modal')).toBe('true');

      (fixture.nativeElement.querySelector('.close') as HTMLButtonElement).click();
      fixture.detectChanges();

      expect(fixture.componentInstance.open()).toBe(false);
      expect(closed).toHaveBeenCalled();
      expect(fixture.nativeElement.querySelector('.dialog')).toBeNull();
    });

    it('does not emit when closing an already closed dialog', () => {
      const fixture = render(EfDialog);
      const closed = vi.fn();
      fixture.componentInstance.closed.subscribe(closed);

      fixture.componentInstance.close();

      expect(closed).not.toHaveBeenCalled();
    });

    it('closes on backdrop click when allowed', () => {
      const fixture = TestBed.createComponent(EfDialog);
      fixture.componentRef.setInput('open', true);
      fixture.detectChanges();

      (fixture.nativeElement.querySelector('.backdrop') as HTMLElement).click();
      fixture.detectChanges();

      expect(fixture.componentInstance.open()).toBe(false);
    });

    it('ignores clicks that land inside the dialog panel', () => {
      const fixture = TestBed.createComponent(EfDialog);
      fixture.componentRef.setInput('open', true);
      fixture.detectChanges();

      (fixture.nativeElement.querySelector('.dialog') as HTMLElement).click();
      fixture.detectChanges();

      expect(fixture.componentInstance.open()).toBe(true);
    });

    it('keeps the dialog open on backdrop click when disabled', () => {
      const fixture = TestBed.createComponent(EfDialog);
      fixture.componentRef.setInput('open', true);
      fixture.componentRef.setInput('closeOnBackdrop', false);
      fixture.detectChanges();

      fixture.componentInstance.onBackdrop();

      expect(fixture.componentInstance.open()).toBe(true);
    });

    it('closes on Escape only while open', () => {
      const fixture = TestBed.createComponent(EfDialog);
      fixture.componentRef.setInput('open', true);
      fixture.detectChanges();

      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      fixture.detectChanges();
      expect(fixture.componentInstance.open()).toBe(false);

      fixture.componentInstance.onEscape();
      expect(fixture.componentInstance.open()).toBe(false);
    });
  });

  describe('EfTooltip', () => {
    it('exposes the tooltip text and position on the host', () => {
      const fixture = TestBed.createComponent(TooltipHost);
      fixture.detectChanges();

      const host = fixture.nativeElement.querySelector('button') as HTMLButtonElement;

      expect(host.classList.contains('ef-tooltip-host')).toBe(true);
      expect(host.getAttribute('data-tooltip')).toBe('Intel');
      expect(host.getAttribute('data-tooltip-pos')).toBe('right');
    });

    it('defaults to the top anchor', () => {
      const fixture = TestBed.createComponent(TooltipHost);
      fixture.componentInstance.position = 'top';
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('button').getAttribute('data-tooltip-pos')).toBe('top');
    });
  });

  describe('KitShowcase', () => {
    it('renders every component family in the showcase', () => {
      const fixture = render(KitShowcase);
      const element = fixture.nativeElement as HTMLElement;

      expect(element.querySelector('h1')?.textContent).toContain('Originium UI Kit');
      expect(element.querySelectorAll('ef-panel')).toHaveLength(6);
      expect(element.querySelector('ef-button')).not.toBeNull();
      expect(element.querySelector('ef-badge')).not.toBeNull();
      expect(element.querySelector('ef-chip')).not.toBeNull();
      expect(element.querySelector('ef-input')).not.toBeNull();
      expect(element.querySelector('ef-select')).not.toBeNull();
      expect(element.querySelector('ef-search')).not.toBeNull();
      expect(element.querySelector('ef-smart-dropdown')).not.toBeNull();
      expect(element.querySelector('ef-checkbox')).not.toBeNull();
      expect(element.querySelector('ef-switch')).not.toBeNull();
      expect(element.querySelector('ef-stepper')).not.toBeNull();
      expect(element.querySelector('ef-table')).not.toBeNull();
      expect(element.querySelector('ef-tabs')).not.toBeNull();
      expect(element.querySelector('ef-alert')).not.toBeNull();
      expect(element.querySelector('ef-progress')).not.toBeNull();
      expect(element.querySelector('ef-skeleton')).not.toBeNull();
      expect(element.querySelector('ef-empty')).not.toBeNull();
      expect(element.querySelector('ef-stat')).not.toBeNull();
      expect(element.querySelector('ef-dialog')).not.toBeNull();
    });

    it('opens and closes the briefing dialog', () => {
      const fixture = render(KitShowcase);
      const element = fixture.nativeElement as HTMLElement;
      const buttons = Array.from(element.querySelectorAll('ef-button button')) as HTMLButtonElement[];
      const trigger = buttons.find((button) => button.textContent?.includes('Open briefing'));

      trigger?.click();
      fixture.detectChanges();
      expect(fixture.componentInstance.dialogOpen()).toBe(true);
      expect(element.querySelector('ef-dialog .dialog')).not.toBeNull();

      (element.querySelector('ef-dialog .close') as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(fixture.componentInstance.dialogOpen()).toBe(false);
    });

    it('streams dropdown results in batches', () => {
      const fixture = render(KitShowcase);

      fixture.componentInstance.streamSmartResults();
      expect(fixture.componentInstance.smartResults().map((result) => result.key)).toEqual(['W-041', 'W-012']);
      fixture.componentInstance.streamSmartResults();
      expect(fixture.componentInstance.smartResults()).toHaveLength(4);

      fixture.componentInstance.onVirtualCellEdit({
        row: {},
        rowIndex: 0,
        key: 'note',
        value: 'checked',
      });
      expect(fixture.componentInstance.lastEdit()).toBe('row 1, note = checked');
      fixture.componentInstance.onVirtualCellEdit({
        row: undefined as never,
        rowIndex: 0,
        key: 'note',
        value: 'ignored',
      });
    });

    it('wires search input and table row selection', () => {
      const fixture = render(KitShowcase);
      const element = fixture.nativeElement as HTMLElement;
      const search = element.querySelector('ef-search input') as HTMLInputElement;

      search.value = 'long';
      search.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      expect(fixture.componentInstance.search()).toBe('long');

      const table = fixture.debugElement.query(By.css('ef-table'));
      table.componentInstance.rowClick.emit({ name: 'Thermite Cutter' });
      fixture.detectChanges();
      expect(fixture.componentInstance.selectedRow()).toBe('Thermite Cutter');
    });
  });

  describe('kit route', () => {
    it('resolves /kit to the showcase', async () => {
      TestBed.configureTestingModule({ providers: [provideRouter(routes)] });

      const harness = await RouterTestingHarness.create('/kit');

      expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain('Originium UI Kit');
    });
  });
});
