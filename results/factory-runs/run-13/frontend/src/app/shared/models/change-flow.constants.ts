import { InjectionToken } from '@angular/core';
import type { ChangeFlow } from './change-flow.model';

/** The change form's flow: provided by the route of the page that uses it. */
export const CHANGE_FLOW = new InjectionToken<ChangeFlow>('CHANGE_FLOW');
