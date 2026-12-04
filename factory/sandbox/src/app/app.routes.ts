import { Routes } from '@angular/router';
import { AppRoute } from '@core/routing/app-route.enum';

export const routes: Routes = [
  { path: AppRoute.Home, pathMatch: 'full', redirectTo: AppRoute.StaySearch },
  {
    path: AppRoute.StaySearch,
    loadComponent: () =>
      import('./feature/stay-search/stay-search-page').then(module => module.StaySearchPage),
  },
  { path: '**', redirectTo: AppRoute.Home },
];
