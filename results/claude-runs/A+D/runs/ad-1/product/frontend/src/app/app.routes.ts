import { Routes } from '@angular/router';
import { guestGuard, roleGuard } from '@core/auth/role.guard';
import { UserRole } from '@core/auth/user-role.enum';
import { AppRoute } from '@core/routing/app-route.enum';
import { unsavedChangesGuard } from '@core/routing/unsaved-changes.guard';

/**
 * Routes of the product (FE-ROUTE-01): the full-screen sign-in pages beside the shell (FE-UI-04),
 * every other screen inside it, each area open only to its role (DEF-SEC-04).
 */
/** A hotel's admin page, new or changed: admins only, and leaving with changes asks first. */
const ADMIN_HOTEL_PAGE = {
  canActivate: [roleGuard(UserRole.Admin)],
  canDeactivate: [unsavedChangesGuard],
  loadComponent: () =>
    import('./feature/admin-hotel/admin-hotel-page').then(module => module.AdminHotelPage),
};

export const routes: Routes = [
  {
    path: AppRoute.Login,
    canActivate: [guestGuard],
    loadComponent: () => import('./feature/login/login-page').then(module => module.LoginPage),
  },
  {
    path: AppRoute.Register,
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./feature/register/register-page').then(module => module.RegisterPage),
  },
  {
    path: AppRoute.ForgotPassword,
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./feature/forgot-password/forgot-password-page').then(
        module => module.ForgotPasswordPage
      ),
  },
  {
    path: AppRoute.Invitation,
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./feature/invitation/invitation-page').then(module => module.InvitationPage),
  },
  {
    path: AppRoute.ConfirmEmail,
    canActivate: [roleGuard(UserRole.Customer, UserRole.Receptionist, UserRole.Admin)],
    loadComponent: () =>
      import('./feature/confirm-email/confirm-email-page').then(module => module.ConfirmEmailPage),
  },
  {
    path: '',
    loadComponent: () =>
      import('@core/layout/shell-layout/shell-layout').then(module => module.ShellLayout),
    children: [
      {
        path: AppRoute.Home,
        pathMatch: 'full',
        loadComponent: () => import('./feature/home/home-page').then(module => module.HomePage),
      },
      {
        path: AppRoute.Hotels,
        loadComponent: () =>
          import('./feature/hotels/hotels-page').then(module => module.HotelsPage),
      },
      {
        path: AppRoute.HotelDetails,
        loadComponent: () =>
          import('./feature/hotel-details/hotel-details-page').then(
            module => module.HotelDetailsPage
          ),
      },
      {
        path: AppRoute.Profile,
        canActivate: [roleGuard(UserRole.Customer, UserRole.Receptionist, UserRole.Admin)],
        loadComponent: () =>
          import('./feature/profile/profile-page').then(module => module.ProfilePage),
      },
      {
        path: AppRoute.Reception,
        canActivate: [roleGuard(UserRole.Receptionist)],
        loadComponent: () =>
          import('./feature/reception/reception-page').then(module => module.ReceptionPage),
      },
      {
        path: AppRoute.AdminHotels,
        canActivate: [roleGuard(UserRole.Admin)],
        loadComponent: () =>
          import('./feature/admin-hotels/admin-hotels-page').then(module => module.AdminHotelsPage),
      },
      {
        path: AppRoute.AdminHotelNew,
        ...ADMIN_HOTEL_PAGE,
      },
      {
        path: AppRoute.AdminHotelEdit,
        ...ADMIN_HOTEL_PAGE,
      },
      {
        path: AppRoute.AdminStaff,
        canActivate: [roleGuard(UserRole.Admin)],
        loadComponent: () =>
          import('./feature/admin-staff/admin-staff-page').then(module => module.AdminStaffPage),
      },
      {
        path: AppRoute.AdminReports,
        canActivate: [roleGuard(UserRole.Admin)],
        loadComponent: () =>
          import('./feature/admin-reports/admin-reports-page').then(
            module => module.AdminReportsPage
          ),
      },
    ],
  },
  { path: '**', redirectTo: AppRoute.Home },
];
