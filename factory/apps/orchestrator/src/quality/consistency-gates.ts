// Consistency gates of the roles that produce artifacts instead of code (product-analyst,
// solution-architect, designer) and of the review agent (thesis 2.4.1: "completeness,
// consistency"; 2.5.3: Q_agent). Pure checks over the agent's structured result, the approved
// baseline and the Factory's own knowledge (domain package, stack skill indexes, conventions), so
// every verdict is reproducible without a model. One module per role under consistency/.
export {
  readConventionIds,
  readDomainCatalog,
  readSkillIndexKinds,
  type DomainCatalog,
  type DomainRuleInfo,
} from './consistency/factory-knowledge.ts';
export { checkAcTestability, checkSpecCompleteness } from './consistency/specification-gates.ts';
export {
  checkBacklogCoverage,
  checkBacklogGraph,
  findDesignOrderGaps,
  findParallelSharedRules,
  type BacklogContext,
} from './consistency/backlog-gates.ts';
export {
  checkContractCoverage,
  checkRuleEnforcement,
  type SolutionDesign,
} from './consistency/contract-gates.ts';
export { buildReviewFeedback, reviewEvidenceGate } from './consistency/review-gates.ts';
export { checkBrandAssets as brandAssetsGate } from './consistency/brand-gates.ts';
export { checkMockupLinks } from './consistency/mockup-gates.ts';
export { checkMockupMarkup } from './consistency/mockup-markup-gates.ts';
export { checkBrandVariants } from './consistency/brand-variant-gates.ts';
export { checkMockupDuplicates } from './consistency/mockup-duplicate-gates.ts';
export {
  checkQuestionScope,
  findDecidingEntry,
  readDefaultsCatalog,
  type DefaultEntry,
} from './consistency/question-gates.ts';
