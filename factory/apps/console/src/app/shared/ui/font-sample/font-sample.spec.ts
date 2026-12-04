import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { FontSample } from './font-sample';

describe('FontSample', () => {
  it('draws its content in the stack it is given', async () => {
    const fixture = TestBed.createComponent(FontSample);
    fixture.componentRef.setInput('stack', "'Lora', ui-serif, Georgia, serif");
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).style.fontFamily).toContain('Lora');
  });
});
