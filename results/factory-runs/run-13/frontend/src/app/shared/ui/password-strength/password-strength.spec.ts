import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PasswordStrength } from './password-strength';

describe('PasswordStrength', () => {
  let fixture: ComponentFixture<PasswordStrength>;
  let element: HTMLElement;

  const findMeter = () => element.querySelector('[role="meter"]') as HTMLElement;
  const countOn = () => findMeter().querySelectorAll('span.bg-text').length;

  async function render(password: string) {
    fixture.componentRef.setInput('password', password);
    await fixture.whenStable();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [PasswordStrength] }).compileComponents();
    fixture = TestBed.createComponent(PasswordStrength);
    element = fixture.nativeElement;
  });

  it('F-05 AC-3: draws a meter of eight cells with its name and caption', async () => {
    await render('');
    expect(findMeter().getAttribute('aria-label')).toBe('Надійність пароля');
    expect(findMeter().getAttribute('aria-valuemax')).toBe('8');
    expect(findMeter().querySelectorAll('span')).toHaveLength(8);
    expect(element.querySelector('p')?.textContent).toContain('Надійність:');
  });

  it('F-05 AC-3: a weak password fills up to two cells and says «Слабкий»', async () => {
    await render('xkcd');
    expect(findMeter().getAttribute('aria-valuenow')).toBe('2');
    expect(countOn()).toBe(2);
    expect(element.querySelector('strong')?.textContent).toBe('Слабкий');
  });

  it('F-05 AC-3: a medium password fills three to six cells and says «Середній»', async () => {
    await render('Xk7#mnbv');
    expect(countOn()).toBe(6);
    expect(findMeter().getAttribute('aria-valuetext')).toBe('Середній');
  });

  it('F-05 AC-3: a strong password fills seven or eight cells and says «Сильний»', async () => {
    await render('Xk7#mnbvQw9!zT2$');
    expect(countOn()).toBe(8);
    expect(element.querySelector('strong')?.textContent).toBe('Сильний');
  });

  it('F-05 AC-3: a common word or three equal characters take a point off', async () => {
    await render('Xk7#mnbvQw9!zT2$');
    await render('Xk7#mnbvQw9!zzz');
    expect(countOn()).toBe(6);
  });
});
