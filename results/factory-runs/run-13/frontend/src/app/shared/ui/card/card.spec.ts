import { describe, it, expect, beforeEach } from 'vitest';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CardVariant } from '@shared/models/card-variant.enum';
import { Card } from './card';

@Component({
  imports: [Card],
  template: `<ht-card><p>Вміст</p></ht-card>`,
})
class Host {}

describe('Card', () => {
  let fixture: ComponentFixture<Card>;
  let element: HTMLElement;

  const findSection = (): HTMLElement => element.querySelector('section') as HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Card, Host] }).compileComponents();
    fixture = TestBed.createComponent(Card);
    element = fixture.nativeElement;
  });

  it('F-08 AC-1: is the template’s section on the canvas with a border and no box of its own', async () => {
    await fixture.whenStable();
    const section = findSection();
    for (const name of ['rounded-card', 'border', 'border-border', 'bg-canvas', 'p-6', 'on-canvas'])
      expect(section.classList.contains(name)).toBe(true);
    expect(section.classList.contains('glass-card')).toBe(false);
    expect(element.classList.contains('contents')).toBe(true);
  });

  it('F-08 AC-1: the glass variant is the translucent card over a photo, with none of the default’s classes', async () => {
    fixture.componentRef.setInput('variant', CardVariant.Glass);
    await fixture.whenStable();
    const section = findSection();
    for (const name of ['glass-card', 'p-6', 'on-glass'])
      expect(section.classList.contains(name)).toBe(true);
    for (const name of ['bg-canvas', 'border', 'on-canvas'])
      expect(section.classList.contains(name)).toBe(false);
  });

  it('F-08 AC-1: holds what the screen puts in it', async () => {
    const hosted = TestBed.createComponent(Host);
    await hosted.whenStable();
    expect(hosted.nativeElement.querySelector('section p')?.textContent).toBe('Вміст');
  });
});
