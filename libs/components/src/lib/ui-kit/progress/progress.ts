import { booleanAttribute, Component, computed, input } from '@angular/core';

@Component({
  selector: 'ef-progress',
  templateUrl: './progress.html',
  styleUrl: './progress.css',
})
export class EfProgress {
  value = input(0);
  max = input(100);
  label = input('');
  showValue = input(true, { transform: booleanAttribute });
  tone = input<'originium' | 'holo' | 'amber' | 'danger'>('originium');

  readonly percent = computed(() => {
    const max = this.max();
    if (max <= 0) {
      return 0;
    }
    return Math.min(100, Math.max(0, (this.value() / max) * 100));
  });
  readonly displayPercent = computed(() => Math.round(this.percent()));
}
