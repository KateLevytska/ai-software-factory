import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TaskState } from '@contracts';
import type { BrandVariantChoice } from '@contracts';
import { BrandVariants } from './brand-variants';

describe('BrandVariants', () => {
  let fixture: ComponentFixture<BrandVariants>;
  const asked: string[] = [];
  const chosen: BrandVariantChoice[] = [];

  beforeEach(async () => {
    asked.length = 0;
    chosen.length = 0;
    await TestBed.configureTestingModule({ imports: [BrandVariants] }).compileComponents();
    fixture = TestBed.createComponent(BrandVariants);
    fixture.componentRef.setInput('item', 'icon:amenity wifi');
    fixture.componentRef.setInput('label', 'amenity wifi');
    fixture.componentInstance.asked.subscribe(prompt => asked.push(prompt));
    fixture.componentInstance.chosen.subscribe(choice => chosen.push(choice));
    await fixture.whenStable();
  });

  const getElement = (): HTMLElement => fixture.nativeElement as HTMLElement;

  it('sends the person’s prompt and empties the field; an empty one is not sent', async () => {
    const field = getElement().querySelector('textarea') as HTMLTextAreaElement;
    const draw = getElement().querySelector('button') as HTMLButtonElement;
    draw.click();
    expect(asked).toEqual([]);
    field.value = ' lighter, rounder ';
    field.dispatchEvent(new Event('input'));
    // A person types, then clicks: the page renders between the two, as it does here.
    await fixture.whenStable();
    draw.click();
    await fixture.whenStable();
    expect(asked).toEqual(['lighter, rounder']);
    expect(field.value).toBe('');
  });

  it('shows a request being drawn, then its variants to take', async () => {
    fixture.componentRef.setInput('drawn', [
      {
        item: 'icon:amenity wifi',
        taskId: 'D-07',
        prompt: 'rounder',
        state: TaskState.InProgress,
        variants: [],
      },
      {
        item: 'icon:amenity wifi',
        taskId: 'D-08',
        prompt: 'like the others',
        state: TaskState.Done,
        variants: [
          { id: 'v1', primeIcon: 'wifi', note: 'The stack’s sign' },
          { id: 'v2', file: 'frontend/public/brand/variants/icon-amenity-wifi/v2.svg' },
          { id: 'v3', file: 'frontend/public/brand/variants/icon-amenity-wifi/v3.svg' },
        ],
      },
    ]);
    await fixture.whenStable();
    expect(getElement().querySelector('[data-request="D-07"] [role="status"]')).not.toBeNull();
    const variants = getElement().querySelectorAll('[data-request="D-08"] [data-variant]');
    expect(variants).toHaveLength(3);
    (variants[1]?.querySelector('button') as HTMLButtonElement).click();
    expect(chosen).toEqual([{ variantsTaskId: 'D-08', variantId: 'v2' }]);
  });

  it('says why a request failed instead of drawing on forever (run-9)', async () => {
    fixture.componentRef.setInput('drawn', [
      {
        item: 'logo',
        taskId: 'R-D-01-variants',
        prompt: 'red stars',
        state: TaskState.Blocked,
        variants: [],
        failure: 'the result breaks its contract.',
      },
    ]);
    await fixture.whenStable();
    const request = getElement().querySelector('[data-request="R-D-01-variants"]');
    expect(request?.querySelector('[data-failure]')?.textContent).toContain(
      'the result breaks its contract.'
    );
    expect(request?.querySelector('[role="status"]')).toBeNull();
  });

  it('tells that taking a logo variant renames the product to the name its wordmark reads (run-12)', async () => {
    fixture.componentRef.setInput('item', 'logo');
    fixture.componentRef.setInput('drawn', [
      {
        item: 'logo',
        taskId: 'R-D-01-variants-2',
        prompt: 'a bolder mark',
        state: TaskState.Done,
        variants: [
          { id: 'v1', file: 'frontend/public/brand/variants/logo/v1.svg', name: 'PickMe' },
          { id: 'v2', file: 'frontend/public/brand/variants/logo/v2.svg' },
        ],
      },
    ]);
    await fixture.whenStable();
    const named = getElement().querySelector('[data-variant="v1"] [data-variant-name]');
    expect(named?.textContent).toContain('renames the product to PickMe');
    expect(getElement().querySelector('[data-variant="v2"] [data-variant-name]')).toBeNull();
  });
});
