import { describe, it, expect, beforeEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MediaCard } from './media-card';

@Component({
  imports: [MediaCard],
  template: `<__prefix__-media-card
    heading="Forest Lodge"
    photo="/samples/cards/card-2.webp"
    [openable]="openable()"
    (opened)="openings.set(openings() + 1)"
  >
    <p>Yaremche</p>
    <p cardAside>9 600</p>
  </__prefix__-media-card>`,
})
class Host {
  readonly openable = signal(false);
  readonly openings = signal(0);
}

describe('MediaCard', () => {
  let fixture: ComponentFixture<Host>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    element = fixture.nativeElement;
  });

  it('shows the heading, the facts and the aside of the item', () => {
    expect(element.querySelector('h3')?.textContent?.trim()).toBe('Forest Lodge');
    expect(element.querySelector('h3 + p')?.textContent).toBe('Yaremche');
    expect(element.querySelector('[cardAside]')?.textContent).toBe('9 600');
  });

  it('is not a control unless it opens details', () => {
    expect(element.querySelector('h3 button')).toBeNull();
  });

  it('opens the details from its heading button, which covers the card', async () => {
    fixture.componentInstance.openable.set(true);
    await fixture.whenStable();
    element.querySelector<HTMLButtonElement>('h3 button')?.click();
    expect(fixture.componentInstance.openings()).toBe(1);
  });
});
