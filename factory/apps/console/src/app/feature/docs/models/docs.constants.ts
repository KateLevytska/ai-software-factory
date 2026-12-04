import { RuleFamily } from '@contracts';
import { DocsTab } from '@shared/models/docs.constants';

/** What the rules tab shows: every rule, one family, or the architecture's decisions. */
export enum RulesFilter {
  All = 'all',
  Domain = 'domain',
  Defaults = 'defaults',
  Architecture = 'architecture',
  Conventions = 'conventions',
}

/** The family each filter shows; the architecture's decisions are no family. */
export const FILTER_FAMILY: Readonly<Record<RulesFilter, RuleFamily | null>> = {
  [RulesFilter.All]: null,
  [RulesFilter.Domain]: RuleFamily.Domain,
  [RulesFilter.Defaults]: RuleFamily.Defaults,
  [RulesFilter.Architecture]: null,
  [RulesFilter.Conventions]: RuleFamily.Convention,
};

/** Text of the documentation page (FE-TEXT-01). */
export const DOCS_TEXT = {
  title: 'Documentation',
  lead: 'What the product does and the rules it follows. Each use case and rule links the tasks that build it or whose review or QA cites it.',
  loading: 'Loading the documentation…',
  failed: 'The documentation could not be loaded.',
  none: 'The Factory has no sources for documentation here.',
  tabs: {
    [DocsTab.UseCases]: 'Use cases',
    [DocsTab.Rules]: 'Domain rules',
  } satisfies Record<DocsTab, string>,
  tabsLabel: 'Parts of the documentation',
  filters: {
    [RulesFilter.All]: 'All',
    [RulesFilter.Domain]: 'Domain (BKG)',
    [RulesFilter.Defaults]: 'Factory defaults (DEF)',
    [RulesFilter.Architecture]: 'Architecture decisions',
    [RulesFilter.Conventions]: 'Code conventions (FE, BE, QA)',
  } satisfies Record<RulesFilter, string>,
  search: 'Search',
  searchPlaceholder: 'Id or words: BKG-INV-003, password',
  actor: 'Actor',
  acceptance: 'Acceptance',
  rules: 'Rules',
  tasks: 'Tasks',
  noTasks: 'No task names it yet.',
  cited: 'cited in a finding',
  source: 'Source',
  decisions: 'Architecture decisions',
  noUseCases: 'No approved specification yet.',
  empty: 'Nothing matches.',
} as const;
