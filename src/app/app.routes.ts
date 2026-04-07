import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'practice',
    loadComponent: () => import('./practice/practice').then((m) => m.Practice),
  },
];
