import { booleanAttribute, Component, computed, input } from '@angular/core';
import { EfSize, EfVariant } from '../kit.types';

@Component({
  selector: 'ef-button',
  templateUrl: './button.html',
  styleUrl: './button.css',
  host: { '[class.ef-block]': 'block()' },
})
export class EfButton {
  variant = input<EfVariant>('secondary');
  size = input<EfSize>('md');
  type = input<'button' | 'submit' | 'reset'>('button');
  disabled = input(false, { transform: booleanAttribute });
  loading = input(false, { transform: booleanAttribute });
  block = input(false, { transform: booleanAttribute });

  readonly classes = computed(() => `button ${this.variant()} ${this.size()}`);
}
