import type { Type } from '@angular/core';
import { Routes } from '@angular/router';
import { UserRole } from '@core/auth/user-role.enum';
import { authGuard, guestGuard, roleGuard } from '@core/auth/role.guard';
import { AppRoute } from '@core/routing/app-route.enum';
import { unsavedChangesGuard } from '@core/routing/unsaved-changes.guard';
import type { ChangeFlow } from '@shared/models/change-flow.model';
import { CHANGE_FLOW } from '@shared/models/change-flow.constants';

/** The change form of a booking, with the flow of the person who changes it (UC-9, UC-17): the flow loads with the route, the page lazily. */
const loadChangeRoutes =
  (loadFlow: () => Promise<Type<ChangeFlow>>) => async (): Promise<Routes> => {
    const flow = await loadFlow();
    return [
      {
        path: '',
        loadComponent: () =>
          import('./feature/booking-change/booking-change-page').then(
            module => module.BookingChangePage
          ),
        providers: [{ provide: CHANGE_FLOW, useExisting: flow }],
      },
    ];
  };

const loadAdminHotelForm = () =>
  import('./feature/admin-hotel-form/admin-hotel-form-page').then(
    module => module.AdminHotelFormPage
  );

const loadAdminRoomForm = () =>
  import('./feature/admin-room-form/admin-room-form-page').then(module => module.AdminRoomFormPage);

/**
 * Routes of the product; each routed page adds itself here (FE-ROUTE-01). The shell layout is the
 * parent of the product's screens; full-screen patterns (auth-split) are routes beside it (FE-UI-04).
 * The areas of the roles stand behind their guards with an empty page that their screen tasks
 * replace (F-16 registration, F-23 profile, F-29 front desk, F-36 staff, F-37 reports): the header's menu links to each of them.
 * The wildcard comes last: an unknown address shows the not-found page inside the shell.
 */
export const routes: Routes = [
  {
    path: AppRoute.Login,
    canActivate: [guestGuard],
    loadComponent: () => import('./feature/sign-in/sign-in-page').then(module => module.SignInPage),
  },
  {
    path: AppRoute.Register,
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./feature/register/register-page').then(module => module.RegisterPage),
  },
  {
    path: AppRoute.Invitation,
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./feature/invitation/invitation-page').then(module => module.InvitationPage),
  },
  {
    path: AppRoute.PasswordReset,
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./feature/password-reset/password-reset-page').then(
        module => module.PasswordResetPage
      ),
  },
  {
    path: AppRoute.Home,
    loadComponent: () =>
      import('./core/layout/shell-layout/shell-layout').then(module => module.ShellLayout),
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
        loadComponent: () => import('./feature/hotel/hotel-page').then(module => module.HotelPage),
      },
      {
        path: AppRoute.Profile,
        canActivate: [authGuard],
        loadComponent: () =>
          import('./feature/profile/profile-page').then(module => module.ProfilePage),
      },
      {
        path: AppRoute.BookingChange,
        canActivate: [roleGuard(UserRole.Customer)],
        loadChildren: loadChangeRoutes(() =>
          import('./feature/booking-change/services/customer-change-service/customer-change-service').then(
            module => module.CustomerChangeService
          )
        ),
      },
      {
        path: AppRoute.Reception,
        canActivate: [roleGuard(UserRole.Receptionist)],
        loadComponent: () =>
          import('./feature/reception/reception-page').then(module => module.ReceptionPage),
      },
      {
        path: AppRoute.ReceptionChange,
        canActivate: [roleGuard(UserRole.Receptionist)],
        loadChildren: loadChangeRoutes(() =>
          import('./feature/reception/services/desk-change-service/desk-change-service').then(
            module => module.DeskChangeService
          )
        ),
      },
      {
        path: AppRoute.AdminHotels,
        canActivate: [roleGuard(UserRole.Admin)],
        loadComponent: () =>
          import('./feature/admin-hotels/admin-hotels-page').then(module => module.AdminHotelsPage),
      },
      {
        path: AppRoute.AdminHotelNew,
        canActivate: [roleGuard(UserRole.Admin)],
        canDeactivate: [unsavedChangesGuard],
        loadComponent: loadAdminHotelForm,
      },
      {
        path: AppRoute.AdminHotelEdit,
        canActivate: [roleGuard(UserRole.Admin)],
        canDeactivate: [unsavedChangesGuard],
        loadComponent: loadAdminHotelForm,
      },
      {
        path: AppRoute.AdminHotelRooms,
        canActivate: [roleGuard(UserRole.Admin)],
        loadComponent: () =>
          import('./feature/admin-rooms/admin-rooms-page').then(module => module.AdminRoomsPage),
      },
      {
        path: AppRoute.AdminRoomNew,
        canActivate: [roleGuard(UserRole.Admin)],
        canDeactivate: [unsavedChangesGuard],
        loadComponent: loadAdminRoomForm,
      },
      {
        path: AppRoute.AdminRoomEdit,
        canActivate: [roleGuard(UserRole.Admin)],
        canDeactivate: [unsavedChangesGuard],
        loadComponent: loadAdminRoomForm,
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
      {
        path: AppRoute.DesignSystem,
        loadComponent: () =>
          import('./feature/design-system/design-system-page').then(
            module => module.DesignSystemPage
          ),
      },
      {
        path: AppRoute.NotFound,
        loadComponent: () =>
          import('./feature/not-found/not-found-page').then(module => module.NotFoundPage),
      },
    ],
  },
];
