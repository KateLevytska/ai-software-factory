import { describe, it, expect } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AccountRow } from './account-row';

@Component({
  imports: [AccountRow],
  template: `
    <ht-account-row>
      <span slot="label">Електронна пошта</span>
      olena@mail.com
      <span slot="state">Email підтверджено</span>
      <button slot="action" type="button">Змінити</button>
    </ht-account-row>
  `,
})
class Host {}

describe('AccountRow', () => {
  it('F-23 AC-1: puts the label over the value, the state beside it and the action at the end', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const [label, value] = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('p'));
    expect(label.textContent).toContain('Електронна пошта');
    expect(value.textContent).toContain('olena@mail.com');
    expect(value.querySelector('[slot=state]')?.textContent).toBe('Email підтверджено');
    expect(fixture.nativeElement.querySelector('div > button[slot=action]')).not.toBeNull();
  });
});
