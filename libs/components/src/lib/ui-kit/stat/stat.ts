import { Component, input } from '@angular/core';

@Component({
  selector: 'ef-stat',
  templateUrl: './stat.html',
  styleUrl: './stat.css',
})
export class EfStat {
  label = input('');
  value = input<string | number>('—');
  delta = input('');
  trend = input<'up' | 'down' | 'flat'>('flat');
  hint = input('');
}
