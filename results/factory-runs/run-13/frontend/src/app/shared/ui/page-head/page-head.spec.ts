import { describe, it, expect } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PageHead } from './page-head';

@Component({
  imports: [PageHead],
  template: `
    <ht-page-head>
      <h1 slot="title">Готелі й номери</h1>
      <span slot="lead">Керуйте готелями</span>
    </ht-page-head>
  `,
})
class Host {}

describe('PageHead', () => {
  it('F-33 AC-1: puts the title slot in the header and the lead slot in the line under it', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;

    expect(element.querySelector('header > h1')?.textContent).toBe('Готелі й номери');
    expect(element.querySelector('header > p')?.textContent?.trim()).toBe('Керуйте готелями');
  });

  it("F-29 AC-1: draws the template's header classes and has no box of its own", async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;

    expect(element.querySelector('header')?.className).toBe('flex flex-col gap-1');
    expect(element.querySelector('header > p')?.className).toBe('text-body text-text-secondary');
    expect(element.querySelector('ht-page-head')?.classList.contains('contents')).toBe(true);
  });
});
