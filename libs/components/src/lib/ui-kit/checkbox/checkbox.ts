import { booleanAttribute, Component, input, model } from '@angular/core';

@Component({
  selector: 'ef-checkbox',
  templateUrl: './checkbox.html',
  styleUrl: './checkbox.css',
})
export class EfCheckbox {
  checked = model(false);
  label = input('');
  hint = input('');
  disabled = input(false, { transform: booleanAttribute });

  onChange(event: Event) {
    this.checked.set((event.target as HTMLInputElement).checked);
  }
}
