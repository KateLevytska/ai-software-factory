import { describe, it, expect, beforeEach } from 'vitest';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReviewForm } from './review-form';

@Component({
  imports: [ReviewForm],
  template: `
    <ht-review-form>
      <span slot="title">Forest Lodge</span>
      <span slot="place">Яремче, Україна</span>
      <span slot="score">4,6</span>
      <p slot="notice">Відгук не надіслано</p>
      <p slot="rating">Зірки</p>
      <p slot="comment">Коментар</p>
    </ht-review-form>
  `,
})
class Host {}

describe('ReviewForm', () => {
  let fixture: ComponentFixture<Host>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    element = fixture.nativeElement as HTMLElement;
  });

  it('F-27 AC-2: shows the hotel, its place and score, then the notice, the stars and the comment in order', () => {
    const text = element.textContent ?? '';
    const order = [
      'Forest Lodge',
      'Яремче, Україна',
      '4,6',
      'Відгук не надіслано',
      'Зірки',
      'Коментар',
    ].map(part => text.indexOf(part));
    expect(order.every(position => position >= 0)).toBe(true);
    expect([...order].sort((first, second) => first - second)).toEqual(order);
  });

  it('F-27 AC-2: draws the hotel photo place with the default picture when there is no photo', () => {
    expect(element.querySelector('img')).not.toBeNull();
  });
});
