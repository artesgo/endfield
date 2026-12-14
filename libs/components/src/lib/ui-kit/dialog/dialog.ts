import { booleanAttribute, Component, input, model, output } from '@angular/core';

@Component({
  selector: 'ef-dialog',
  templateUrl: './dialog.html',
  styleUrl: './dialog.css',
  host: { '(document:keydown.escape)': 'onEscape()' },
})
export class EfDialog {
  open = model(false);
  title = input('');
  size = input<'sm' | 'md' | 'lg'>('md');
  closeOnBackdrop = input(true, { transform: booleanAttribute });
  closed = output<void>();

  close() {
    if (!this.open()) {
      return;
    }
    this.open.set(false);
    this.closed.emit();
  }

  onBackdrop(event?: Event) {
    if (event && event.target !== event.currentTarget) {
      return;
    }
    if (this.closeOnBackdrop()) {
      this.close();
    }
  }

  onEscape() {
    if (this.open()) {
      this.close();
    }
  }
}
