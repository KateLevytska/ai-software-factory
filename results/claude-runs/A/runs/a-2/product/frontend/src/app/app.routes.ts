import type { Routes } from '@angular/router';
import { guestOnlyGuard, roleGuard } from './core/auth/guards';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./features/home/home.page').then((m) => m.HomePage), title: 'YourChoice' },
  {
    path: 'hotels',
    loadComponent: () => import('./features/hotels/hotel-list.page').then((m) => m.HotelListPage),
    title: 'Готелі — YourChoice',
  },
  {
    path: 'hotels/:id',
    loadComponent: () => import('./features/hotels/hotel.page').then((m) => m.HotelPage),
    title: 'Готель — YourChoice',
  },
  {
    path: 'login',
    canActivate: [guestOnlyGuard],
    loadComponent: () => import('./features/auth/login.page').then((m) => m.LoginPage),
    title: 'Вхід — YourChoice',
  },
  {
    path: 'register',
    canActivate: [guestOnlyGuard],
    loadComponent: () => import('./features/auth/register.page').then((m) => m.RegisterPage),
    title: 'Реєстрація — YourChoice',
  },
  {
    path: 'confirm-email',
    loadComponent: () => import('./features/auth/confirm-email.page').then((m) => m.ConfirmEmailPage),
    title: 'Підтвердження e-mail — YourChoice',
  },
  {
    path: 'password',
    loadComponent: () => import('./features/auth/password.page').then((m) => m.PasswordPage),
    title: 'Встановити пароль — YourChoice',
  },
  {
    path: 'profile',
    canActivate: [roleGuard()],
    loadComponent: () => import('./features/profile/profile.page').then((m) => m.ProfilePage),
    title: 'Профіль — YourChoice',
  },
  {
    path: 'profile/bookings',
    canActivate: [roleGuard('customer')],
    loadComponent: () => import('./features/profile/profile.page').then((m) => m.ProfilePage),
    data: { tab: 'bookings' },
    title: 'Мої бронювання — YourChoice',
  },
  {
    path: 'desk',
    canActivate: [roleGuard('receptionist')],
    loadComponent: () => import('./features/desk/desk.page').then((m) => m.DeskPage),
    title: 'Рецепція — YourChoice',
  },
  {
    path: 'admin/staff',
    canActivate: [roleGuard('admin')],
    loadComponent: () => import('./features/admin/staff.page').then((m) => m.StaffPage),
    title: 'Працівники — YourChoice',
  },
  {
    path: 'admin/hotels',
    canActivate: [roleGuard('admin')],
    loadComponent: () => import('./features/admin/hotels.page').then((m) => m.AdminHotelsPage),
    title: 'Готелі та номери — YourChoice',
  },
  {
    path: 'admin/reports',
    canActivate: [roleGuard('admin')],
    loadComponent: () => import('./features/admin/reports.page').then((m) => m.ReportsPage),
    title: 'Звіти — YourChoice',
  },
  { path: 'admin', redirectTo: 'admin/staff', pathMatch: 'full' },
  {
    path: '**',
    loadComponent: () => import('./features/not-found.page').then((m) => m.NotFoundPage),
    title: 'Сторінку не знайдено — YourChoice',
  },
];
