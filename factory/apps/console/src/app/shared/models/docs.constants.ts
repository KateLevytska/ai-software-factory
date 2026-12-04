/** The tabs of the documentation page (24.11). */
export enum DocsTab {
  UseCases = 'use-cases',
  Rules = 'rules',
}

/** The query parameter that opens a tab of the documentation. */
export const DOCS_TAB_PARAM = 'tab';

/** A use case id (UC-12); anything else a link names is a rule. */
const USE_CASE_ID = /^UC-\d+$/;

/** The documentation tab an id lives on. */
export const findDocsTab = (id: string): DocsTab =>
  USE_CASE_ID.test(id) ? DocsTab.UseCases : DocsTab.Rules;
