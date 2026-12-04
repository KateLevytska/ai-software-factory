import { describe, it, expect } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NotificationPanel } from './notification-panel';

@Component({
  imports: [NotificationPanel],
  template: `
    <ht-notification-panel>
      <button slot="actions" type="button">Прочитати</button>
      <ul slot="body">
        <li>Рядок</li>
      </ul>
      <div slot="footer">Більше</div>
    </ht-notification-panel>
  `,
})
class Host {}

describe('NotificationPanel', () => {
  it('F-28 AC-2: is a named section with its heading, the action beside it, the list that scrolls and the footer under it', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const section = (fixture.nativeElement as HTMLElement).querySelector('section') as HTMLElement;
    expect(section.getAttribute('aria-label')).toBe('Сповіщення');
    expect(section.querySelector('h2')?.textContent).toBe('Сповіщення');
    expect(section.querySelector('div > button')?.textContent).toBe('Прочитати');
    expect(section.querySelector('.overflow-auto ul li')?.textContent).toBe('Рядок');
    expect(section.lastElementChild?.textContent).toBe('Більше');
  });
});
