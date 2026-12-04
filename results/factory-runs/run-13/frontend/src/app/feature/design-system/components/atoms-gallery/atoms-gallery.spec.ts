import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BadgeVariant } from '@shared/models/badge-variant.enum';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { BUTTON_STATES, ICON_SAMPLES } from '../../models/design-system.constants';
import { AtomsGallery } from './atoms-gallery';

describe('AtomsGallery', () => {
  let element: HTMLElement;
  let fixture: ComponentFixture<AtomsGallery>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [AtomsGallery] }).compileComponents();
    fixture = TestBed.createComponent(AtomsGallery);
    await fixture.whenStable();
    element = fixture.nativeElement;
  });

  it('F-03 AC-1: has a section headed by each tag: ht-icon, ht-button, ht-badge', () => {
    const headings = Array.from(element.querySelectorAll('h2')).map(h2 => h2.textContent);
    expect(headings).toEqual(['ht-icon', 'ht-button', 'ht-badge']);
  });

  it('F-03 AC-1: shows every button variant in every state, the busy and disabled ones off', () => {
    const buttons = Array.from(element.querySelectorAll('button'));
    expect(buttons).toHaveLength(Object.values(ButtonVariant).length * BUTTON_STATES.length);
    expect(buttons.filter(button => button.getAttribute('aria-busy') === 'true')).toHaveLength(5);
    expect(buttons.filter(button => button.disabled)).toHaveLength(10);
  });

  it('F-03 AC-1: draws hover, pressed and focus still on every variant, as the design’s states do', () => {
    const cells = Array.from(element.querySelectorAll('ht-gallery-cell'));
    const listClasses = (variant: string, index: number) =>
      Array.from(
        cells
          .find(cell => cell.querySelector('h3')?.textContent === variant)
          ?.querySelectorAll('button')[index]?.classList ?? []
      );
    const [hover, pressed, focus] = [1, 2, 3];
    expect(listClasses('primary', hover)).toContain('bg-primary-hover!');
    expect(listClasses('primary', pressed)).toContain('brightness-75');
    expect(listClasses('secondary', hover)).toContain('bg-primary/10!');
    expect(listClasses('secondary', pressed)).toContain('bg-primary/20!');
    expect(listClasses('danger', hover)).toContain('bg-danger-soft!');
    expect(listClasses('text', hover)).toContain('no-underline!');
    for (const variant of Object.values(ButtonVariant)) {
      expect(listClasses(variant, focus)).toContain('outline-focus');
      expect(listClasses(variant, 0)).not.toContain('outline-focus');
    }
  });

  it('F-03 AC-1: shows every badge variant and every icon by name', () => {
    expect(element.querySelectorAll('ht-badge')).toHaveLength(Object.values(BadgeVariant).length);
    const icons = element.querySelectorAll('ht-gallery-section:first-of-type use');
    expect(icons).toHaveLength(ICON_SAMPLES.length);
  });
});
