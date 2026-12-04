/** The addresses of the web app that F-02's guards decide about. */
export enum AppRoute {
  Profile = '/profile',
  Reception = '/reception',
  AdminHotels = '/admin/hotels',
  Login = '/login',
  Register = '/register',
  Invitation = '/invitation',
  Reset = '/password-reset',
}

/** Where a guarded page leads a visitor without a session: the sign-in page with the return path. */
export function buildLoginUrl(returnPath: string): string {
  return `${AppRoute.Login}?returnUrl=${encodeURIComponent(returnPath)}`;
}

/** The gallery of the shared components (F-03). */
export enum GalleryRoute {
  DesignSystem = '/design-system',
}

/** The pages of the shell's menu (F-15), beside the ones F-02's guards decide about. */
export enum ShellRoute {
  Home = '/',
  Hotels = '/hotels',
  AdminStaff = '/admin/staff',
  AdminReports = '/admin/reports',
}
