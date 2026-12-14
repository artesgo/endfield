import { booleanAttribute, Component, input } from '@angular/core';

@Component({
  selector: 'ef-panel',
  templateUrl: './panel.html',
  styleUrl: './panel.css',
})
export class EfPanel {
  heading = input('');
  eyebrow = input('');
  padded = input(true, { transform: booleanAttribute });
  accent = input(true, { transform: booleanAttribute });
}
