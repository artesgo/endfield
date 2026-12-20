import { booleanAttribute, Component, computed, ElementRef, inject, input, model, output, signal } from '@angular/core';
import { EfSmartResult } from '../kit.types';

let nextSmartDropdownId = 0;

const MIN_SPACE_BELOW = 240;

@Component({
  selector: 'ef-smart-dropdown',
  templateUrl: './smart-dropdown.html',
  styleUrl: './smart-dropdown.css',
})
export class EfSmartDropdown {
  results = input<EfSmartResult[]>([]);
  query = model('');
  label = input('');
  placeholder = input('Search results...');
  emptyMessage = input('No results');
  loading = input(false, { transform: booleanAttribute });
  disabled = input(false, { transform: booleanAttribute });
  placement = input<'auto' | 'below' | 'above'>('auto');

  selection = output<EfSmartResult>();

  readonly controlId = `ef-smart-dropdown-${nextSmartDropdownId++}`;
  readonly listId = `${this.controlId}-results`;
  readonly open = signal(false);
  readonly activeIndex = signal(-1);
  readonly side = signal<'below' | 'above'>('below');

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly matches = computed(() => {
    const term = this.query().trim().toLowerCase();
    if (!term) return this.results();
    return this.results().filter((result) =>
      [result.key, result.value, result.metadata ?? ''].some((field) => field.toLowerCase().includes(term)),
    );
  });

  readonly activeId = computed(() => {
    const index = this.activeIndex();
    return index >= 0 && index < this.matches().length ? `${this.controlId}-option-${index}` : null;
  });

  onInput(event: Event) {
    this.query.set((event.target as HTMLInputElement).value);
    this.activeIndex.set(-1);
    this.open.set(true);
    this.updateSide();
  }

  onFocus() {
    this.open.set(true);
    this.updateSide();
  }

  onKeydown(event: KeyboardEvent) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      this.open.set(true);
      this.move(event.key === 'ArrowDown' ? 1 : -1);
    } else if (event.key === 'Enter') {
      const result = this.matches()[this.activeIndex()];
      if (result) {
        event.preventDefault();
        this.choose(result);
      }
    } else if (event.key === 'Escape') {
      this.open.set(false);
    }
  }

  move(step: number) {
    const count = this.matches().length;
    this.activeIndex.set(count ? Math.min(Math.max(this.activeIndex() + step, 0), count - 1) : -1);
  }

  choose(result: EfSmartResult) {
    this.query.set(result.value);
    this.selection.emit(result);
    this.open.set(false);
    this.activeIndex.set(-1);
  }

  clear() {
    this.query.set('');
    this.activeIndex.set(-1);
    this.open.set(true);
    this.updateSide();
  }

  private updateSide() {
    const placement = this.placement();
    if (placement !== 'auto') {
      this.side.set(placement);
      return;
    }
    const rect = this.host.nativeElement.getBoundingClientRect();
    const roomBelow = window.innerHeight - rect.bottom;
    this.side.set(roomBelow < MIN_SPACE_BELOW && rect.top > roomBelow ? 'above' : 'below');
  }
}
