import { booleanAttribute, Component, input, model } from '@angular/core';

@Component({
  selector: 'ef-switch',
  templateUrl: './switch.html',
  styleUrl: './switch.css',
})
export class EfSwitch {
  checked = model(false);
  label = input('');
  disabled = input(false, { transform: booleanAttribute });

  onChange(event: Event) {
    this.checked.set((event.target as HTMLInputElement).checked);
  }
}
