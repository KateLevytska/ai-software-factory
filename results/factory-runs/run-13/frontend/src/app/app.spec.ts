import { describe, it, expect, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { App } from './app';
import { routes } from './app.routes';

describe('App', () => {
  beforeEach(async () => {
    // The shell's mobile menu asks the browser whether the screen is a phone's.
    setFakeBrowserApis();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes), MessageService],
    }).compileComponents();
  });

  it('F-01 AC-2: renders only the router outlet; the shell is the parent route of the screens', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelector('router-outlet')).not.toBeNull();
    expect(element.querySelector('header')).toBeNull();
    expect(element.querySelector('footer')).toBeNull();
  });

  it('F-01 AC-2: every routed page lies between the header and the footer', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/no-such-page');
    const element: HTMLElement = harness.routeNativeElement as HTMLElement;
    const shell = element.closest('ht-shell-layout') as HTMLElement;
    expect(shell.querySelector('header')).not.toBeNull();
    expect(shell.querySelector('main')).not.toBeNull();
    expect(shell.querySelector('footer')).not.toBeNull();
  });
});
