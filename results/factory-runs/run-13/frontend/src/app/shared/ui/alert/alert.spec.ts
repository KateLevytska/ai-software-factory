import { describe, it, expect, beforeEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AlertVariant } from '@shared/models/alert-variant.enum';
import { ALERT_PARTS } from './alert.constants';
import { Alert } from './alert';

@Component({
  imports: [Alert],
  template: `
    <ht-alert [variant]="variant()">
      <span slot="title">Невірна пошта або пароль</span>
      Залишилось спроб: 3
    </ht-alert>
  `,
})
class Host {
  readonly variant = signal(AlertVariant.Default);
}

describe('Alert', () => {
  let fixture: ComponentFixture<Host>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  it('F-14 AC-3: draws the default template: an alert on white with a danger border, the warning icon, the title and the words', () => {
    const root = element.querySelector('ht-alert > div') as HTMLElement;
    expect(root.getAttribute('role')).toBe('alert');
    expect([...root.classList].sort()).toEqual(
      ALERT_PARTS[AlertVariant.Default].root.split(' ').sort()
    );
    expect(root.classList.contains('border-danger')).toBe(true);
    const icon = root.querySelector('ht-icon') as HTMLElement;
    expect(icon.classList.contains('text-danger')).toBe(true);
    expect(icon.querySelector('use')?.getAttribute('href')).toBe(
      '/brand/icons/exclamation-triangle.svg#icon'
    );
    const [title, words] = Array.from(root.querySelectorAll('p'));
    expect(title.classList.contains('font-semibold')).toBe(true);
    expect(title.textContent?.trim()).toBe('Невірна пошта або пароль');
    expect(words.textContent?.trim()).toBe('Залишилось спроб: 3');
  });

  it('F-14 AC-3: draws the info variant as a status with the primary border and the check icon, not the danger look', async () => {
    fixture.componentInstance.variant.set(AlertVariant.Info);
    await fixture.whenStable();
    const root = element.querySelector('ht-alert > div') as HTMLElement;
    expect(root.getAttribute('role')).toBe('status');
    expect(root.classList.contains('border-primary')).toBe(true);
    expect(root.classList.contains('border-danger')).toBe(false);
    expect(root.querySelector('use')?.getAttribute('href')).toBe(
      '/brand/icons/check-circle.svg#icon'
    );
  });

  it('F-14 AC-3: the host has no box of its own, so the div is its only content', () => {
    const host = element.querySelector('ht-alert') as HTMLElement;
    expect(host.classList.contains('contents')).toBe(true);
    expect(host.children).toHaveLength(1);
  });
});
