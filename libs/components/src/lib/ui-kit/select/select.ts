import { booleanAttribute, Component, computed, input, model } from '@angular/core';
import { EfOption } from '../kit.types';

let nextSelectId = 0;

@Component({
  selector: 'ef-select',
  templateUrl: './select.html',
  styleUrl: './select.css',
})
export class EfSelect {
  value = model('');
  options = input<EfOption[]>([]);
  label = input('');
  hint = input('');
  error = input('');
  placeholder = input('');
  disabled = input(false, { transform: booleanAttribute });
  required = input(false, { transform: booleanAttribute });
  id = input('');

  private readonly fallbackId = `ef-select-${nextSelectId++}`;
  readonly controlId = computed(() => this.id() || this.fallbackId);
  readonly helpId = computed(() => `${this.controlId()}-help`);

  onChange(event: Event) {
    this.value.set((event.target as HTMLSelectElement).value);
  }
}
