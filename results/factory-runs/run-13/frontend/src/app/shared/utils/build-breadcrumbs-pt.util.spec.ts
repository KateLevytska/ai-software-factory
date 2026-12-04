import { describe, it, expect } from 'vitest';
import { BREADCRUMBS_PARTS, BREADCRUMBS_TEXT } from '@shared/ui/breadcrumbs/breadcrumbs.constants';
import { buildBreadcrumbsPt } from './build-breadcrumbs-pt.util';

type StepPart = (options: { context: { index: number } }) => Record<string, string | null>;

describe('buildBreadcrumbsPt', () => {
  it('F-06 AC-1: names the nav and gives the list and the separators the template’s classes', () => {
    const pt = buildBreadcrumbsPt(2) as Record<string, Record<string, string>>;
    expect(pt['root']).toEqual({ 'aria-label': BREADCRUMBS_TEXT.navigation });
    expect(pt['list']).toEqual({ class: BREADCRUMBS_PARTS.list });
    expect(pt['separator']).toEqual({ class: BREADCRUMBS_PARTS.separator, 'aria-hidden': 'true' });
  });

  it('F-06 AC-1: marks only the last of the steps as the current page', () => {
    const item = buildBreadcrumbsPt(3)['item'] as StepPart;
    // A step that stops being the last loses the mark: null removes the attribute.
    expect(item({ context: { index: 0 } })).toEqual({
      class: BREADCRUMBS_PARTS.item,
      'aria-current': null,
    });
    expect(item({ context: { index: 1 } })).toEqual({
      class: BREADCRUMBS_PARTS.item,
      'aria-current': null,
    });
    expect(item({ context: { index: 2 } })).toEqual({
      class: BREADCRUMBS_PARTS.itemCurrent,
      'aria-current': 'page',
    });
  });
});
