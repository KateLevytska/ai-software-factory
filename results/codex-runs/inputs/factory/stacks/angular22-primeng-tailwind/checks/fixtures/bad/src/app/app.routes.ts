import { Routes } from '@angular/router';
import { LoginPage } from './feature/login/login-page';

export const routes: Routes = [
  { path: 'login', component: LoginPage },
  // { path: 'feedback', loadComponent: () => import('./x').then(m => m.X) },
];
