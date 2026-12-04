import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { __Name__Dialog } from './__name__-dialog';

describe('__Name__Dialog', () => {
  let fixture: ComponentFixture<__Name__Dialog>;

  const listButtons = (): HTMLButtonElement[] => Array.from(document.querySelectorAll<HTMLButtonElement>('button'));
  const findButton = (label: string): HTMLButtonElement | undefined =>
    listButtons().find(button => button.textContent?.trim() === label);

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [__Name__Dialog] }).compileComponents();
    fixture = TestBed.createComponent(__Name__Dialog);
    fixture.componentRef.setInput('header', 'Скасувати бронювання?');
    fixture.componentRef.setInput('confirmLabel', 'Скасувати');
    fixture.componentRef.setInput('cancelLabel', 'Назад');
    fixture.componentRef.setInput('closeLabel', 'Закрити');
    fixture.componentRef.setInput('destructive', true);
    fixture.componentRef.setInput('visible', true);
    await fixture.whenStable();
  });

  it('emits confirmed and closes on its action', async () => {
    let confirmed = 0;
    fixture.componentInstance.confirmed.subscribe(() => confirmed++);
    findButton('Скасувати')?.click();
    await fixture.whenStable();
    expect(confirmed).toBe(1);
    expect(fixture.componentInstance.visible()).toBe(false);
  });

  it('has two one-word buttons, and its cancel closes without confirming', async () => {
    let confirmed = 0;
    fixture.componentInstance.confirmed.subscribe(() => confirmed++);
    const labelled = listButtons().filter(button => button.textContent?.trim());
    expect(labelled.map(button => button.textContent?.trim())).toEqual(['Назад', 'Скасувати']);
    findButton('Назад')?.click();
    await fixture.whenStable();
    expect(confirmed).toBe(0);
    expect(fixture.componentInstance.visible()).toBe(false);
  });

  it('closes by its × without confirming', async () => {
    let confirmed = 0;
    fixture.componentInstance.confirmed.subscribe(() => confirmed++);
    document.querySelector<HTMLButtonElement>('button[aria-label="Закрити"]')?.click();
    await fixture.whenStable();
    expect(confirmed).toBe(0);
    expect(fixture.componentInstance.visible()).toBe(false);
  });
});
