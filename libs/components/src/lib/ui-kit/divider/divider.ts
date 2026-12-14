import { booleanAttribute, Component, input } from '@angular/core';

@Component({
  selector: 'ef-divider',
  templateUrl: './divider.html',
  styleUrl: './divider.css',
})
export class EfDivider {
  label = input('');
  vertical = input(false, { transform: booleanAttribute });
}
