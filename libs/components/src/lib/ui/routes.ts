import { Routes } from '@angular/router';
import { Essence } from '../essence/essence';
import { Factory } from '../factory/factory';
import { Foundry } from '../foundry/foundry';
import { Shell } from '../shell/shell';
import { KitShowcase } from '../ui-kit/showcase/showcase';
import { Ui } from './ui';

export const routes: Routes = [
  {
    path: '',
    component: Shell,
    children: [
      {
        path: '',
        redirectTo: 'essence',
        pathMatch: 'full',
      },
      {
        path: 'essence',
        component: Essence,
      },
      {
        path: 'kit',
        component: KitShowcase,
      },
      {
        path: 'factory',
        component: Factory,
      },
      {
        path: 'foundry',
        component: Foundry,
      },
    ],
  },
  {
    path: 'ui',
    component: Ui,
  },
];
