import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { ApprovalMockup } from '@contracts';
import { PrototypeViewer } from './prototype-viewer';

const MOCKUPS: readonly ApprovalMockup[] = [
  { name: 'login', path: '/mockups/login.html', url: 'http://localhost:4201/mockups/login.html' },
  {
    name: 'register',
    path: '/mockups/register.html',
    url: 'http://localhost:4201/mockups/register.html',
  },
  { name: 'offline', path: '/mockups/offline.html' },
];

describe('PrototypeViewer', () => {
  let fixture: ComponentFixture<PrototypeViewer>;
  let element: HTMLElement;
  const findButton = (label: string) =>
    [...element.querySelectorAll('button')].find(button => button.textContent?.trim() === label);

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [PrototypeViewer] }).compileComponents();
    fixture = TestBed.createComponent(PrototypeViewer);
    fixture.componentRef.setInput('mockups', MOCKUPS);
    await fixture.whenStable();
    element = fixture.nativeElement;
  });

  it('opens the first live mockup at the desktop width, ready to click through (run-8)', () => {
    const frame = element.querySelector('iframe');
    expect(frame?.getAttribute('src')).toBe('http://localhost:4201/mockups/login.html');
    expect(frame?.getAttribute('width')).toBe('1280');
    expect(findButton('offline')).toBeUndefined();
  });

  it('switches the screen and the width, and opens the mockup in a new tab', async () => {
    findButton('register')?.click();
    findButton('Phone · 375 px')?.click();
    await fixture.whenStable();
    const frame = element.querySelector('iframe');
    expect(frame?.getAttribute('src')).toBe('http://localhost:4201/mockups/register.html');
    expect(frame?.getAttribute('width')).toBe('375');
    expect(element.querySelector('a[target="_blank"]')?.getAttribute('href')).toBe(
      'http://localhost:4201/mockups/register.html'
    );
  });

  it('shows nothing when the preview serves none of the mockups', async () => {
    fixture.componentRef.setInput('mockups', [MOCKUPS[2]]);
    await fixture.whenStable();
    expect(element.querySelector('[data-prototype]')).toBeNull();
  });
});
