import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PasswordRequirements } from './password-requirements';

describe('PasswordRequirements', () => {
  let fixture: ComponentFixture<PasswordRequirements>;
  let element: HTMLElement;

  const findLines = () => [...element.querySelectorAll('li')];
  const readMet = () => findLines().map(line => line.hasAttribute('data-met'));
  const readIcons = () =>
    findLines().map(line => line.querySelector('use')?.getAttribute('href')?.split('/').pop());

  async function render(password: string) {
    fixture.componentRef.setInput('password', password);
    await fixture.whenStable();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [PasswordRequirements] }).compileComponents();
    fixture = TestBed.createComponent(PasswordRequirements);
    element = fixture.nativeElement;
    await render('');
  });

  it('F-05 AC-1: draws a named list of the five requirements in the design order', () => {
    expect(element.querySelector('ul')?.getAttribute('aria-label')).toBe('Вимоги до пароля');
    expect(findLines().map(line => line.textContent?.trim())).toEqual([
      'Велика латинська літера',
      'Мала латинська літера',
      'Цифра',
      'Спецсимвол',
      expect.stringMatching(/^\d+–\d+ символів$/),
    ]);
  });

  it('F-05 AC-3: marks every requirement not met with a cross while the password is empty @BKG-AUTH-003', () => {
    expect(readMet()).toEqual([false, false, false, false, false]);
    expect(readIcons()).toEqual(Array(5).fill('times.svg#icon'));
  });

  it('F-05 AC-3: marks each requirement met with a check mark as the password gets it @BKG-AUTH-003', async () => {
    await render('Abcdefgh');
    expect(readMet()).toEqual([true, true, false, false, true]);
    expect(readIcons()).toEqual([
      'check.svg#icon',
      'check.svg#icon',
      'times.svg#icon',
      'times.svg#icon',
      'check.svg#icon',
    ]);
    await render('Abcdefg1#');
    expect(readMet()).toEqual([true, true, true, true, true]);
  });

  it('F-05 AC-3: the length line is unmet for a password longer than the limit @BKG-AUTH-003', async () => {
    await render('Abcdefg1#'.repeat(3));
    expect(readMet()).toEqual([true, true, true, true, false]);
  });
});
