import { booleanAttribute, Component, input } from '@angular/core';

@Component({
  selector: 'ef-skeleton',
  templateUrl: './skeleton.html',
  styleUrl: './skeleton.css',
})
export class EfSkeleton {
  width = input('100%');
  height = input('1rem');
  variant = input<'line' | 'block' | 'circle'>('line');
  animated = input(true, { transform: booleanAttribute });
}
