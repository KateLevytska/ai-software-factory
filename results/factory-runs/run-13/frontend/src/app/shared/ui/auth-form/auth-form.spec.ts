import { describe, it, expect, beforeEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AuthForm } from './auth-form';

@Component({
  imports: [AuthForm],
  template: `
    <ht-auth-form>
      <span slot="eyebrow">Вхід</span>
      <h1 slot="title" class="font-heading text-title text-text">З поверненням</h1>
      <span slot="lead">{{ lead() }}</span>
      <form id="body"></form>
    </ht-auth-form>
  `,
})
class Host {
  readonly lead = signal('Увійдіть електронною поштою та паролем.');
}

describe('AuthForm', () => {
  let fixture: ComponentFixture<Host>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  it("F-14 AC-1: draws the template's column: the small label, the screen's own h1, the lead and then the form, one under another", () => {
    const column = element.querySelector('ht-auth-form > div') as HTMLElement;
    for (const name of ['flex', 'w-full', 'max-w-md', 'flex-col', 'gap-6'])
      expect(column.classList.contains(name)).toBe(true);
    const header = column.firstElementChild as HTMLElement;
    expect(header.tagName).toBe('HEADER');
    const [eyebrow, lead] = Array.from(header.querySelectorAll('p'));
    expect(eyebrow.classList.contains('uppercase')).toBe(true);
    expect(eyebrow.textContent?.trim()).toBe('Вхід');
    expect(header.querySelector('h1')?.textContent?.trim()).toBe('З поверненням');
    expect(lead.textContent?.trim()).toBe('Увійдіть електронною поштою та паролем.');
    expect(header.nextElementSibling?.id).toBe('body');
  });

  it('F-14 AC-1: leaves the lead empty (so the template hides it) when the screen gives none', async () => {
    fixture.componentInstance.lead.set('');
    await fixture.whenStable();
    const lead = element.querySelectorAll('header p')[1] as HTMLElement;
    expect(lead.classList.contains('empty:hidden')).toBe(true);
    expect(lead.textContent?.trim()).toBe('');
  });

  it('F-14 AC-1: the host has no box of its own, so the column is its only content', () => {
    const host = element.querySelector('ht-auth-form') as HTMLElement;
    expect(host.classList.contains('contents')).toBe(true);
    expect(host.children).toHaveLength(1);
  });
});
