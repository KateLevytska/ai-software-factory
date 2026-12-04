import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DialogFooter } from './dialog-footer';

describe('DialogFooter', () => {
  let fixture: ComponentFixture<DialogFooter>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [DialogFooter] }).compileComponents();
    fixture = TestBed.createComponent(DialogFooter);
    fixture.componentRef.setInput('submitLabel', 'Зберегти');
    fixture.componentRef.setInput('closeLabel', 'Назад');
  });

  const findButtons = () => [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')];

  it('closes on its closing button and sends only when ready', async () => {
    let closed = 0;
    fixture.componentInstance.closed.subscribe(() => closed++);
    fixture.componentRef.setInput('ready', false);
    await fixture.whenStable();
    const [close, submit] = findButtons();
    expect(submit.disabled).toBe(true);
    close.click();
    expect(closed).toBe(1);
    fixture.componentRef.setInput('ready', true);
    await fixture.whenStable();
    expect(submit.disabled).toBe(false);
    expect(submit.type).toBe('submit');
  });

  it('shows the request’s message', async () => {
    fixture.componentRef.setInput('message', 'Не вдалося.');
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Не вдалося.');
  });
});
