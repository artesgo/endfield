import { booleanAttribute, Component, computed, input, model } from '@angular/core';

let nextInputId = 0;

@Component({
  selector: 'ef-input',
  templateUrl: './input.html',
  styleUrl: './input.css',
})
export class EfInput {
  value = model('');
  label = input('');
  hint = input('');
  error = input('');
  placeholder = input('');
  type = input('text');
  autocomplete = input('off');
  disabled = input(false, { transform: booleanAttribute });
  required = input(false, { transform: booleanAttribute });
  id = input('');

  private readonly fallbackId = `ef-input-${nextInputId++}`;
  readonly controlId = computed(() => this.id() || this.fallbackId);
  readonly helpId = computed(() => `${this.controlId()}-help`);

  onInput(event: Event) {
    this.value.set((event.target as HTMLInputElement).value);
  }
}
