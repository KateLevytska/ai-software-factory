import { describe, it, expect } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ProfileCard } from './profile-card';

@Component({
  imports: [ProfileCard],
  template: `
    <ht-profile-card
      name="Олена Іваненко"
      role="Клієнт"
      photoHint="JPG, PNG або WebP, до 2 МБ"
      photoError="Причина"
    >
      <span slot="photo">фото</span>
      <button slot="photo-action" type="button">Змінити</button>
      <p id="content">зміст</p>
    </ht-profile-card>
  `,
})
class Host {}

describe('ProfileCard', () => {
  it('F-23 AC-1: names the person with the role in brackets, and keeps the photo column apart from the content', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const card = fixture.nativeElement as HTMLElement;
    expect(card.querySelector('h2')?.textContent?.trim()).toBe('Олена Іваненко (Клієнт)');
    const photoColumn = card.querySelector('section > div') as HTMLElement;
    expect(photoColumn.textContent).toContain('JPG, PNG або WebP, до 2 МБ');
    expect(photoColumn.querySelector('[role=alert]')?.textContent).toBe('Причина');
    expect(photoColumn.querySelector('#content')).toBeNull();
    expect(card.querySelector('#content')).not.toBeNull();
  });
});
