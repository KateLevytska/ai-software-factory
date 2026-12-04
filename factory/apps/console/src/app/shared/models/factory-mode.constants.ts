import { FactoryMode } from '@contracts';

/** The two modes of the Factory, in the order the switch shows them (FE-TEXT-01). */
export const FACTORY_MODE_OPTIONS: readonly {
  readonly mode: FactoryMode;
  readonly label: string;
  readonly hint: string;
}[] = [
  {
    mode: FactoryMode.Auto,
    label: 'Auto',
    hint: 'The Factory starts ready tasks by itself after Start.',
  },
  {
    mode: FactoryMode.Manual,
    label: 'Manual',
    hint: 'Nothing starts by itself: you start one agent at a time in the Agent lab.',
  },
];

export const FACTORY_MODE_TEXT = {
  label: 'Mode',
} as const;
