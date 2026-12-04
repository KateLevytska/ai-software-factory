import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ChangeView } from '../../models/change-view.enum';
import { ChangeUnavailable } from './change-unavailable';

describe('ChangeUnavailable', () => {
  let fixture: ComponentFixture<ChangeUnavailable>;

  const show = async (view: ChangeView): Promise<HTMLElement> => {
    fixture.componentRef.setInput('view', view);
    fixture.componentRef.setInput('backLink', ['/', 'profile']);
    fixture.componentRef.setInput('notFoundHint', 'Такого бронювання немає.');
    fixture.componentRef.setInput('windowClosedHint', 'Зверніться до готелю.');
    await fixture.whenStable();
    return fixture.nativeElement;
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChangeUnavailable],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(ChangeUnavailable);
  });

  it('F-26 AC-4: says the booking can no longer be changed and leads back @BKG-LC-002', async () => {
    const element = await show(ChangeView.WindowClosed);
    expect(element.textContent).toContain('Бронювання вже не можна змінити');
    expect(element.querySelector('a')?.getAttribute('href')).toBe('/profile');
  });

  it('F-26 AC-1: says another customer’s booking is not found, as an error state with a way back @BKG-AUTH-001', async () => {
    const element = await show(ChangeView.NotFound);
    expect(element.querySelector('ht-error-state [role="alert"]')).not.toBeNull();
    expect(element.querySelector('ht-empty-state')).toBeNull();
    expect(element.querySelector('[role="status"]')).toBeNull();
    expect(element.querySelector('h2')?.textContent).toContain('Бронювання не знайдено');
    expect(element.textContent).toContain('Такого бронювання немає.');
    expect(element.querySelector('a')?.getAttribute('href')).toBe('/profile');
  });

  it('F-26 AC-2: a failed read offers a retry', async () => {
    const element = await show(ChangeView.Error);
    let retried = 0;
    fixture.componentInstance.retried.subscribe(() => retried++);
    element.querySelector('button')?.click();
    expect(retried).toBe(1);
  });
});
