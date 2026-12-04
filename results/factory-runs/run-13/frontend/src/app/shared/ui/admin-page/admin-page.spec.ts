import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { AdminPage } from './admin-page';

describe('AdminPage', () => {
  it("F-36 AC-1: shows the heading as the one h1 with its lead, the content under it and the brand's photo behind", async () => {
    const fixture = TestBed.createComponent(AdminPage);
    fixture.componentRef.setInput('heading', 'Співробітники');
    fixture.componentRef.setInput('lead', 'Керуйте акаунтами');
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelectorAll('h1')).toHaveLength(1);
    expect(root.querySelector('h1')?.textContent).toBe('Співробітники');
    expect(root.textContent).toContain('Керуйте акаунтами');
    expect(root.querySelector('img[slot="photo"]')?.getAttribute('alt')).toBe('');
  });

  it('F-36 AC-1: leaves no empty frame when the photo does not load', async () => {
    const fixture = TestBed.createComponent(AdminPage);
    fixture.componentRef.setInput('heading', 'Співробітники');
    fixture.componentRef.setInput('lead', 'Керуйте акаунтами');
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    root.querySelector('img[slot="photo"]')?.dispatchEvent(new Event('error'));
    await fixture.whenStable();
    expect(root.querySelector('img[slot="photo"]')).toBeNull();
  });
});
