import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { ADMIN_SAMPLE_TEXT } from '../../models/admin-samples.constants';
import { AdminGallery } from './admin-gallery';

describe('AdminGallery', () => {
  let fixture: ComponentFixture<AdminGallery>;
  let element: HTMLElement;

  beforeEach(async () => {
    setFakeBrowserApis();
    await TestBed.configureTestingModule({ imports: [AdminGallery] }).compileComponents();
    fixture = TestBed.createComponent(AdminGallery);
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  it('F-33 AC-1: shows a section for each of the four components, headed by its tag', () => {
    expect(
      [...element.querySelectorAll('h2[id^="gallery-section-"]')].map(heading =>
        heading.textContent?.trim()
      )
    ).toEqual(['ht-admin-list', 'ht-admin-row', 'ht-form-section', 'ht-form-actions']);
  });

  it('F-33 AC-1: shows rows in the list and one alone, each with its two facts and three actions', () => {
    const list = element.querySelector('ht-admin-list') as HTMLElement;
    expect(list.querySelectorAll('ht-admin-row')).toHaveLength(ADMIN_SAMPLE_TEXT.rowCount);
    const rows = [...element.querySelectorAll('ht-admin-row')];
    expect(rows).toHaveLength(ADMIN_SAMPLE_TEXT.rowCount + 1);
    for (const row of rows) {
      expect(row.querySelector('h2')?.textContent?.trim()).toBe(ADMIN_SAMPLE_TEXT.name);
      expect([...row.querySelectorAll('ul > li')].map(fact => fact.textContent)).toEqual([
        ...ADMIN_SAMPLE_TEXT.facts,
      ]);
      expect([...row.querySelectorAll('button')].map(button => button.textContent?.trim())).toEqual(
        Object.values(ADMIN_SAMPLE_TEXT.actions)
      );
    }
  });

  it('F-34 AC-3: shows the form section with its heading and fields, and the actions in their default, disabled and busy states', () => {
    const section = element.querySelector('ht-form-section') as HTMLElement;
    expect(section.querySelector('h2')?.textContent?.trim()).toBe(ADMIN_SAMPLE_TEXT.sectionTitle);
    expect(section.querySelectorAll('input')).toHaveLength(2);

    const actions = [...element.querySelectorAll('ht-form-actions')];
    const listWords = (box: Element) =>
      [...box.querySelectorAll('button')].map(button => button.textContent?.trim());
    expect(actions.map(listWords)).toEqual(
      Array(3).fill([ADMIN_SAMPLE_TEXT.back, ADMIN_SAMPLE_TEXT.save])
    );
    const buttons = actions.map(box => box.querySelectorAll('button')[1]);
    expect(buttons.map(button => button.disabled)).toEqual([false, true, true]);
  });
});
