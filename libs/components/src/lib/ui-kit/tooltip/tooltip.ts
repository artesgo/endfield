import { Directive, input } from '@angular/core';

@Directive({
  selector: '[efTooltip]',
  host: {
    class: 'ef-tooltip-host',
    '[attr.data-tooltip]': 'efTooltip()',
    '[attr.data-tooltip-pos]': 'efTooltipPosition()',
  },
})
export class EfTooltip {
  efTooltip = input('');
  efTooltipPosition = input<'top' | 'bottom' | 'left' | 'right'>('top');
}
