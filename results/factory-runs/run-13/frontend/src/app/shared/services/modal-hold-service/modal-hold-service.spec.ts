import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Component, inject, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ModalHoldService } from './modal-hold-service';

@Component({ selector: 'ht-modal-host', template: '', providers: [ModalHoldService] })
class Host {
  readonly isHeld = signal(false);

  constructor() {
    inject(ModalHoldService).lockWhile(() => this.isHeld());
  }
}

describe('ModalHoldService', () => {
  let fixture: ComponentFixture<Host>;
  let opener: HTMLButtonElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({}).compileComponents();
    opener = document.createElement('button');
    document.body.appendChild(opener);
    opener.focus();
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
  });

  afterEach(() => opener.remove());

  async function setHeld(isHeld: boolean): Promise<void> {
    fixture.componentInstance.isHeld.set(isHeld);
    await fixture.whenStable();
  }

  it('F-11 AC-3: remembers the opener once however often it is asked, and gives the focus back once', async () => {
    await setHeld(true);
    const other = document.createElement('button');
    document.body.appendChild(other);
    other.focus();
    await setHeld(true);
    opener.blur();

    await setHeld(false);
    expect(document.activeElement).toBe(opener);

    other.focus();
    await setHeld(false);
    expect(document.activeElement).toBe(other);
    other.remove();
  });

  it('F-11 AC-3: gives the focus back to the control that had it when the modal opened', async () => {
    await setHeld(true);
    opener.blur();
    expect(document.activeElement).not.toBe(opener);

    await setHeld(false);

    expect(document.activeElement).toBe(opener);
  });

  it('F-11 AC-3: does not move the focus to a control that has left the page', async () => {
    await setHeld(true);
    opener.remove();

    await setHeld(false);

    expect(document.activeElement).toBe(document.body);
  });

  it('F-11 AC-3: gives the focus back when its component is destroyed while open', async () => {
    await setHeld(true);
    opener.blur();

    fixture.destroy();

    expect(document.activeElement).toBe(opener);
  });
});
