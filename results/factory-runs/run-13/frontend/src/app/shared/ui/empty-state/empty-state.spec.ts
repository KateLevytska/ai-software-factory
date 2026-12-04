import { describe, it, expect, beforeEach } from 'vitest';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EmptyState } from './empty-state';

@Component({
  imports: [EmptyState],
  template: `
    <ht-empty-state>
      <span slot="title">Нічого не знайдено</span>
      Змініть дати — і спробуйте ще раз.
      <button slot="action" type="button">Скинути</button>
    </ht-empty-state>
  `,
})
class Host {}

@Component({
  imports: [EmptyState],
  template: `<ht-empty-state><span slot="title">Порожньо</span>Немає даних.</ht-empty-state>`,
})
class HostWithoutAction {}

describe('EmptyState', () => {
  let fixture: ComponentFixture<Host>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Host, HostWithoutAction],
    }).compileComponents();
    fixture = TestBed.createComponent(Host);
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  it("F-10 AC-1: draws the template's section: a status with the search icon, a heading, the hint and the action", () => {
    const section = element.querySelector('ht-empty-state > section') as HTMLElement;
    expect(section.getAttribute('role')).toBe('status');
    expect(section.className).toBe(
      'flex flex-col items-center gap-3 glass-card px-6 py-10 text-center on-glass'
    );
    expect(section.querySelector('ht-icon svg use')?.getAttribute('href')).toBe(
      '/brand/icons/search.svg#icon'
    );
    expect(section.querySelector('h2')?.textContent?.trim()).toBe('Нічого не знайдено');
    expect(section.querySelector('p')?.textContent?.trim()).toBe(
      'Змініть дати — і спробуйте ще раз.'
    );
    expect(section.querySelector('button')?.textContent?.trim()).toBe('Скинути');
  });

  it('F-10 AC-1: the host has no box of its own, so the section is its only content', () => {
    const host = element.querySelector('ht-empty-state') as HTMLElement;
    expect(host.classList.contains('contents')).toBe(true);
    expect(host.children).toHaveLength(1);
  });

  it('F-10 AC-1: without an action it draws none', async () => {
    const bare = TestBed.createComponent(HostWithoutAction);
    await bare.whenStable();
    expect(bare.nativeElement.querySelector('button')).toBeNull();
    expect(bare.nativeElement.querySelector('h2')?.textContent?.trim()).toBe('Порожньо');
  });
});
