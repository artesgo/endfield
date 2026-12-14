import { booleanAttribute, Component, input, model } from '@angular/core';

@Component({
  selector: 'ef-chip',
  templateUrl: './chip.html',
  styleUrl: './chip.css',
})
export class EfChip {
  selected = model(false);
  disabled = input(false, { transform: booleanAttribute });

  toggle() {
    if (!this.disabled()) {
      this.selected.set(!this.selected());
    }
  }
}
