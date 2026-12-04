import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FactoryMode } from '@contracts';
import { ModeSwitch } from './mode-switch';

describe('ModeSwitch', () => {
  let fixture: ComponentFixture<ModeSwitch>;
  const chosen: FactoryMode[] = [];

  beforeEach(async () => {
    chosen.length = 0;
    await TestBed.configureTestingModule({ imports: [ModeSwitch] }).compileComponents();
    fixture = TestBed.createComponent(ModeSwitch);
    fixture.componentRef.setInput('mode', FactoryMode.Auto);
    fixture.componentInstance.changed.subscribe(mode => chosen.push(mode));
    await fixture.whenStable();
  });

  const listButtons = (): HTMLButtonElement[] => [
    ...(fixture.nativeElement as HTMLElement).querySelectorAll('button'),
  ];

  it('marks the current mode as pressed', () => {
    expect(listButtons().map(button => button.getAttribute('aria-pressed'))).toEqual([
      'true',
      'false',
    ]);
  });

  it('emits only a different mode', () => {
    listButtons().forEach(button => button.click());
    expect(chosen).toEqual([FactoryMode.Manual]);
  });
});
