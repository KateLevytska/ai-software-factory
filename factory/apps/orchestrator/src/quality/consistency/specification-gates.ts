// product-analyst: the specification is complete (every domain rule relied on or excluded) and its
// acceptance statements are testable.
import type { AgentResult, Specification } from '../../runtime/provider.ts';
import { failProblems, judgeProblems, type GateVerdict } from '../gates/verdict.ts';
import { findDuplicates, type DomainCatalog } from './factory-knowledge.ts';

type UseCase = Specification['useCases'][number];

const USE_CASE_ID = /^UC-\d+$/;
/** Words a test cannot check. */
const VAGUE =
  /\b(fast|quickly|easy|easily|user[- ]friendly|intuitive|appropriate(?:ly)?|as needed|etc\.?|and\/or|simple|nice|properly|robust|seamless(?:ly)?|reasonable)\b/i;

function checkSections(spec: Specification): string[] {
  return [
    ...findDuplicates(spec.useCases.map(useCase => useCase.id)).map(
      id => `${id}: duplicate use case id`
    ),
    ...(spec.goals.length === 0 ? ['no goals'] : []),
    ...(spec.roles.length === 0 ? ['no user roles'] : []),
    ...(spec.outOfScope.length === 0
      ? ['out of scope is empty: state what the product does not do']
      : []),
  ];
}

function checkUseCase(useCase: UseCase, spec: Specification, catalog: DomainCatalog): string[] {
  return [
    ...(USE_CASE_ID.test(useCase.id) ? [] : [`${useCase.id}: use case ids look like UC-1`]),
    ...(useCase.acceptance.length === 0 ? [`${useCase.id}: no acceptance statement`] : []),
    ...(spec.roles.includes(useCase.actor)
      ? []
      : [`${useCase.id}: actor ${useCase.actor} is not a role of the specification`]),
    ...useCase.rules
      .filter(rule => !catalog.has(rule))
      .map(rule => `${useCase.id}: ${rule} is not a rule of the domain package`),
  ];
}

type Exclusion = NonNullable<Specification['notApplicableRules']>[number];

function checkExclusion(
  { ruleId, reason }: Exclusion,
  relied: ReadonlySet<string>,
  catalog: DomainCatalog
): string[] {
  return [
    ...(catalog.has(ruleId)
      ? []
      : [`notApplicableRules: ${ruleId} is not a rule of the domain package`]),
    ...(reason.trim() ? [] : [`notApplicableRules: ${ruleId} needs a reason`]),
    ...(relied.has(ruleId) ? [`${ruleId}: both relied on and marked not applicable`] : []),
  ];
}

/** Every rule of the domain package is either relied on by a use case or excluded with a reason. */
export function checkSpecCompleteness(
  spec: Specification | undefined,
  catalog: DomainCatalog
): GateVerdict {
  if (!spec) return failProblems(['the result has no specification']);
  const relied = new Set(spec.useCases.flatMap(useCase => useCase.rules));
  const excluded = new Map(
    (spec.notApplicableRules ?? []).map(exclusion => [exclusion.ruleId, exclusion.reason])
  );
  const problems = [
    ...checkSections(spec),
    ...spec.useCases.flatMap(useCase => checkUseCase(useCase, spec, catalog)),
    ...(spec.notApplicableRules ?? []).flatMap(exclusion =>
      checkExclusion(exclusion, relied, catalog)
    ),
    ...[...catalog.keys()]
      .filter(ruleId => !relied.has(ruleId) && !excluded.has(ruleId))
      .map(ruleId => `${ruleId}: neither covered by a use case nor marked not applicable`),
  ];
  return judgeProblems(
    problems,
    () =>
      `${spec.useCases.length} use case(s); ${relied.size} of ${catalog.size} domain rule(s) relied on, ${excluded.size} not applicable`
  );
}

/** No acceptance statement relies on words a test cannot check. */
export function checkAcTestability(
  result: Pick<AgentResult, 'specification' | 'backlog'>
): GateVerdict {
  const statements = [
    ...(result.specification?.useCases ?? []).flatMap(useCase =>
      useCase.acceptance.map((text, index) => ({ ref: `${useCase.id}#${index + 1}`, text }))
    ),
    ...(result.backlog ?? []).flatMap(item =>
      item.acceptanceCriteria.map(ac => ({ ref: `${item.id} ${ac.id}`, text: ac.text }))
    ),
  ];
  const problems = statements
    .map(statement => ({ ref: statement.ref, word: VAGUE.exec(statement.text)?.[1] }))
    .filter(statement => statement.word)
    .map(
      statement =>
        `${statement.ref}: "${statement.word}" cannot be tested — state the observable outcome`
    );
  return judgeProblems(problems, () => `${statements.length} acceptance statement(s) are testable`);
}
