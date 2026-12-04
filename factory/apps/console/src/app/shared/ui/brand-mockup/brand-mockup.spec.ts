import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BrandMockup } from './brand-mockup';

describe('BrandMockup', () => {
  let fixture: ComponentFixture<BrandMockup>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [BrandMockup] }).compileComponents();
    fixture = TestBed.createComponent(BrandMockup);
    fixture.componentRef.setInput('name', 'Hotel Booking');
    fixture.componentRef.setInput('fonts', {
      heading: "'Montserrat', ui-sans-serif, sans-serif",
      body: "'Inter', ui-sans-serif, sans-serif",
    });
  });

  it('draws the page in the palette and redraws when a colour changes', async () => {
    fixture.componentRef.setInput('palette', { primary: '#a61b2b' });
    await fixture.whenStable();
    const getHost = (): HTMLElement => fixture.nativeElement as HTMLElement;
    expect(getHost().style.getPropertyValue('--mock-primary')).toBe('#a61b2b');
    expect(fixture.nativeElement.querySelector('[data-mock-button]').classList).toContain(
      'bg-mock-primary'
    );
    fixture.componentRef.setInput('palette', { primary: '#1f4e79' });
    await fixture.whenStable();
    expect(getHost().style.getPropertyValue('--mock-primary')).toBe('#1f4e79');
  });

  it('draws the headings and the text in the stacks it is given (DEF-DS-08)', async () => {
    fixture.componentRef.setInput('palette', { primary: '#a61b2b' });
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.style.getPropertyValue('--mock-heading')).toContain('Montserrat');
    expect(host.style.getPropertyValue('--mock-body')).toContain('Inter');
  });

  it('shows the logo when there is one, the name otherwise', async () => {
    fixture.componentRef.setInput('palette', { primary: '#a61b2b' });
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('[data-mock-logo]')).toBeNull();
    fixture.componentRef.setInput('logoUrl', '/api/workspace/file?path=logo.svg');
    await fixture.whenStable();
    expect(
      (fixture.nativeElement as HTMLElement)
        .querySelector('[data-mock-logo]')!
        .getAttribute('data-src')
    ).toContain('logo.svg');
  });
});
