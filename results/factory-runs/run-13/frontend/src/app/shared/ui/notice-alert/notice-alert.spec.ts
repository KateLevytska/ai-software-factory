import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AlertVariant } from '@shared/models/alert-variant.enum';
import { NoticeAlert } from './notice-alert';

describe('NoticeAlert', () => {
  let fixture: ComponentFixture<NoticeAlert>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [NoticeAlert] }).compileComponents();
    fixture = TestBed.createComponent(NoticeAlert);
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  it('F-16 AC-4: draws nothing while there is nothing to say', () => {
    expect(element.querySelector('ht-alert')).toBeNull();
  });

  it('F-16 AC-4: says a failure by default, announced as an alert, with its title and words', async () => {
    fixture.componentRef.setInput('notice', { title: 'Не вдалося', text: 'Спробуйте ще раз' });
    await fixture.whenStable();
    const alert = element.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent).toContain('Не вдалося');
    expect(alert.textContent).toContain('Спробуйте ще раз');
  });

  it('F-16 AC-4: says an info notice as a status, not as an alert', async () => {
    fixture.componentRef.setInput('notice', {
      variant: AlertVariant.Info,
      title: 'Новий код надіслано',
      text: 'olena@mail.com',
    });
    await fixture.whenStable();
    expect(element.querySelector('[role="status"]')?.textContent).toContain('olena@mail.com');
    expect(element.querySelector('[role="alert"]')).toBeNull();
  });
});
