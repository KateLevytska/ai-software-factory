import { readSession } from './session-store';

export const notifySessionChanged = (): string => readSession();
