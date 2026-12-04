import { Routes } from '@angular/router';
import { AppRoute } from '@core/routing/app-route.enum';

export const routes: Routes = [
  {
    path: AppRoute.Home,
    pathMatch: 'full',
    loadComponent: () =>
      import('./feature/overview/overview-page').then(module => module.OverviewPage),
  },
  {
    path: AppRoute.TaskDetails,
    loadComponent: () =>
      import('./feature/task-details/task-details-page').then(module => module.TaskDetailsPage),
  },
  {
    path: AppRoute.Backlog,
    loadComponent: () =>
      import('./feature/backlog/backlog-page').then(module => module.BacklogPage),
  },
  {
    path: AppRoute.Archive,
    loadComponent: () =>
      import('./feature/archive/archive-page').then(module => module.ArchivePage),
  },
  {
    path: AppRoute.Docs,
    loadComponent: () => import('./feature/docs/docs-page').then(module => module.DocsPage),
  },
  {
    path: AppRoute.Lab,
    loadComponent: () => import('./feature/lab/lab-page').then(module => module.LabPage),
  },
  {
    path: AppRoute.Integrations,
    loadComponent: () =>
      import('./feature/integrations/integrations-page').then(module => module.IntegrationsPage),
  },
  {
    path: AppRoute.Api,
    loadComponent: () =>
      import('./feature/api-docs/api-docs-page').then(module => module.ApiDocsPage),
  },
  {
    path: AppRoute.Product,
    loadComponent: () =>
      import('./feature/product-preview/product-preview-page').then(
        module => module.ProductPreviewPage
      ),
  },
  { path: '**', redirectTo: AppRoute.Home },
];
