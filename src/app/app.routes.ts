import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./components/comparison/comparison.component').then(m => m.ComparisonComponent)
  }
];
