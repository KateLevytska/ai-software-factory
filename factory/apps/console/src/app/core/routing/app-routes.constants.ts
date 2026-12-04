import { AppRoute } from './app-route.enum';

/** URL of one task's page. */
export const buildTaskDetailsUrl = (taskId: string): string =>
  `/tasks/${encodeURIComponent(taskId)}`;

/** The sections in the console header, in order. */
export const APP_LINKS: readonly {
  readonly label: string;
  readonly route: readonly string[];
  readonly exact: boolean;
}[] = [
  { label: 'Console', route: ['/', AppRoute.Home], exact: true },
  { label: 'Backlog', route: ['/', AppRoute.Backlog], exact: false },
  { label: 'Docs', route: ['/', AppRoute.Docs], exact: false },
  { label: 'Agent lab', route: ['/', AppRoute.Lab], exact: false },
  { label: 'Integrations', route: ['/', AppRoute.Integrations], exact: false },
  { label: 'Product preview', route: ['/', AppRoute.Product], exact: false },
  { label: 'API docs', route: ['/', AppRoute.Api], exact: false },
];
