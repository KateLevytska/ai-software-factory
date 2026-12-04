import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { GuestsStepper } from './guests-stepper';

const { guestsMin } = PRODUCT_CONFIG.domain.stay;

describe('GuestsStepper', () => {
  it('shows the count with its noun and keeps it within the limits @BKG-INV-002', async () => {
    await TestBed.configureTestingModule({ imports: [GuestsStepper] }).compileComponents();
    const fixture = TestBed.createComponent(GuestsStepper);
    fixture.componentRef.setInput('most', guestsMin + 1);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const [less, more] = [...element.querySelectorAll('button')];
    expect(element.querySelector('output')?.textContent?.trim()).toBe(`${guestsMin} гість`);
    expect(less?.disabled).toBe(true);
    more?.click();
    await fixture.whenStable();
    expect(element.querySelector('output')?.textContent?.trim()).toBe(`${guestsMin + 1} гості`);
    expect(more?.disabled).toBe(true);
    less?.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.value()).toBe(guestsMin);
  });
});
