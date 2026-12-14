import { booleanAttribute, Component, computed, input } from '@angular/core';
import { EfTone } from '../kit.types';

@Component({
  selector: 'ef-badge',
  templateUrl: './badge.html',
  styleUrl: './badge.css',
})
export class EfBadge {
  tone = input<EfTone>('neutral');
  solid = input(false, { transform: booleanAttribute });

  readonly classes = computed(() => `badge ${this.tone()}`);
}
