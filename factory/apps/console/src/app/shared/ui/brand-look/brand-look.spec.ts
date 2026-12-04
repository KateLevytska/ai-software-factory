import { TestBed } from '@angular/core/testing';
import { BrandCorners, BrandFieldLabels, type BrandLook } from '@contracts';
import { BrandLookPicker } from './brand-look';

const LOOK: BrandLook = {
  corners: BrandCorners.Rounded,
  backdropBlurPx: 0,
  fieldLabels: BrandFieldLabels.Visible,
};

describe('BrandLookPicker', () => {
  const create = async () => {
    const fixture = TestBed.createComponent(BrandLookPicker);
    fixture.componentRef.setInput('look', LOOK);
    const changes: BrandLook[] = [];
    fixture.componentInstance.changed.subscribe(look => changes.push(look));
    await fixture.whenStable();
    return { element: fixture.nativeElement as HTMLElement, changes };
  };
  const findButton = (element: HTMLElement, label: string) =>
    Array.from(element.querySelectorAll('button')).find(
      button => button.textContent?.trim() === label
    );

  it("shows the product's look as chosen", async () => {
    const { element } = await create();
    expect(findButton(element, 'Rounded')?.getAttribute('aria-pressed')).toBe('true');
    expect(findButton(element, 'Square')?.getAttribute('aria-pressed')).toBe('false');
  });

  it('changes one option and keeps the others', async () => {
    const { element, changes } = await create();
    findButton(element, 'Square')?.click();
    findButton(element, 'Hidden (the placeholder names each field)')?.click();
    expect(changes).toEqual([
      { ...LOOK, corners: BrandCorners.Square },
      { ...LOOK, fieldLabels: BrandFieldLabels.Hidden },
    ]);
  });
});
