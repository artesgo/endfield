import { Component, input, model } from '@angular/core';
import { EfTab } from '../kit.types';

@Component({
  selector: 'ef-tabs',
  templateUrl: './tabs.html',
  styleUrl: './tabs.css',
})
export class EfTabs {
  tabs = input<EfTab[]>([]);
  active = model('');
  label = input('Sections');

  select(tab: EfTab) {
    if (!tab.disabled) {
      this.active.set(tab.id);
    }
  }
}
