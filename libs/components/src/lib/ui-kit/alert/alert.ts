import { booleanAttribute, Component, input, model } from '@angular/core';

@Component({
  selector: 'ef-alert',
  templateUrl: './alert.html',
  styleUrl: './alert.css',
})
export class EfAlert {
  tone = input<'info' | 'success' | 'warn' | 'danger'>('info');
  title = input('');
  dismissible = input(false, { transform: booleanAttribute });
  closed = model(false);

  dismiss() {
    this.closed.set(true);
  }
}
