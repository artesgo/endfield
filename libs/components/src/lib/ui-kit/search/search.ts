import { booleanAttribute, Component, input, model } from '@angular/core';

let nextSearchId = 0;

@Component({
  selector: 'ef-search',
  templateUrl: './search.html',
  styleUrl: './search.css',
})
export class EfSearch {
  value = model('');
  options = input<string[]>([]);
  label = input('');
  placeholder = input('Search...');
  disabled = input(false, { transform: booleanAttribute });

  readonly listId = `ef-search-${nextSearchId++}`;

  onInput(event: Event) {
    this.value.set((event.target as HTMLInputElement).value);
  }

  clear() {
    this.value.set('');
  }
}
