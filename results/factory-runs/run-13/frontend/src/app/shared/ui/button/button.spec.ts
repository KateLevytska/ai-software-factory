import { describe, it, expect, beforeEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ButtonType } from '@shared/models/button-type.enum';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { Icon } from '@shared/ui/icon/icon';
import { Button } from './button';

@Component({
  imports: [Button, Icon],
  template: `<ht-button
    [variant]="variant()"
    [type]="type()"
    [busy]="busy()"
    [disabled]="disabled()"
    [ariaLabel]="ariaLabel()"
    [expanded]="expanded()"
    [haspopup]="haspopup()"
    (click)="clicks.set(clicks() + 1)"
    ><ht-icon slot="icon" name="plus" />Знайти</ht-button
  >`,
})
class Host {
  readonly variant = signal(ButtonVariant.Primary);
  readonly type = signal(ButtonType.Button);
  readonly busy = signal(false);
  readonly disabled = signal(false);
  readonly ariaLabel = signal<string | undefined>(undefined);
  readonly expanded = signal<boolean | null>(null);
  readonly haspopup = signal<string | null>(null);
  readonly clicks = signal(0);
}

@Component({
  imports: [Button],
  template: `<ht-button [type]="submit" class="w-full lg:w-auto">Знайти</ht-button>`,
})
class ClassHost {
  protected readonly submit = ButtonType.Submit;
}

/** A class each variant's template has and no other variant has: the look is the variant's. */
const SIGNATURE: Record<ButtonVariant, { has: string[]; lacks: string[] }> = {
  [ButtonVariant.Primary]: { has: ['bg-primary', 'text-text-inverse'], lacks: ['bg-transparent'] },
  [ButtonVariant.Secondary]: {
    has: ['bg-transparent', 'border-primary', 'text-primary'],
    lacks: ['bg-primary'],
  },
  [ButtonVariant.Danger]: { has: ['border-danger', 'text-danger'], lacks: ['border-primary'] },
  [ButtonVariant.Text]: { has: ['underline', 'text-link'], lacks: ['border'] },
  [ButtonVariant.Icon]: { has: ['size-control', 'border-transparent'], lacks: ['h-control'] },
};

describe('Button', () => {
  let fixture: ComponentFixture<Host>;
  let element: HTMLElement;

  const findButton = () => element.querySelector('button') as HTMLButtonElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  async function change(update: (host: Host) => void) {
    update(fixture.componentInstance);
    await fixture.whenStable();
  }

  it('F-03 AC-1: draws every variant with the classes of its own template', async () => {
    for (const variant of Object.values(ButtonVariant)) {
      await change(host => host.variant.set(variant));
      const classes = findButton().classList;
      for (const name of SIGNATURE[variant].has) expect(classes.contains(name)).toBe(true);
      for (const name of SIGNATURE[variant].lacks) expect(classes.contains(name)).toBe(false);
    }
  });

  it('F-03 AC-1: the root is the template’s button (type button, control height, focus ring) with no library frame', () => {
    expect(findButton().type).toBe('button');
    expect(findButton().className).toContain('h-control');
    expect(findButton().className).toContain('focus-visible:outline-focus');
    expect(findButton().className).not.toContain('p-button');
  });

  it('F-03 AC-1: a class given on ht-button (w-full, lg:w-auto) reaches the button, after its variant’s classes', async () => {
    const withClass = TestBed.createComponent(ClassHost);
    await withClass.whenStable();
    const inner = withClass.nativeElement.querySelector('button') as HTMLButtonElement;
    expect(inner.classList.contains('w-full')).toBe(true);
    expect(inner.classList.contains('lg:w-auto')).toBe(true);
    expect(inner.classList.contains('bg-primary')).toBe(true);
    expect(inner.classList.contains('h-control')).toBe(true);
    expect(findButton().classList.contains('w-full')).toBe(false);
  });

  it('F-03 AC-1: the label is the content and a leading icon sits in the slot icon, before it', () => {
    const [iconPart, spinnerPart] = Array.from(findButton().children);
    expect(iconPart.querySelector('use')?.getAttribute('href')).toBe('/brand/icons/plus.svg#icon');
    expect(spinnerPart.querySelector('use')?.getAttribute('href')).toBe(
      '/brand/icons/spinner.svg#icon'
    );
    expect(findButton().textContent?.trim()).toBe('Знайти');
  });

  it('F-03 AC-1: the icon variant is square, has no label and is named by its aria-label', async () => {
    await change(host => {
      host.variant.set(ButtonVariant.Icon);
      host.ariaLabel.set('Меню');
    });
    expect(findButton().getAttribute('aria-label')).toBe('Меню');
    expect(findButton().textContent?.trim()).toBe('');
  });

  it('F-10 AC-1: a button that opens something says whether it is open with aria-expanded; any other has none', async () => {
    expect(findButton().hasAttribute('aria-expanded')).toBe(false);
    await change(host => host.expanded.set(false));
    expect(findButton().getAttribute('aria-expanded')).toBe('false');
    await change(host => host.expanded.set(true));
    expect(findButton().getAttribute('aria-expanded')).toBe('true');
  });

  it('F-29 AC-3: a button that opens a menu says so with aria-haspopup; any other has none', async () => {
    expect(findButton().hasAttribute('aria-haspopup')).toBe(false);
    await change(host => host.haspopup.set('menu'));
    expect(findButton().getAttribute('aria-haspopup')).toBe('menu');
  });

  it('F-03 AC-3: a busy button is disabled, aria-busy and sends no press', async () => {
    await change(host => host.busy.set(true));
    expect(findButton().disabled).toBe(true);
    expect(findButton().getAttribute('aria-busy')).toBe('true');
    findButton().click();
    findButton().click();
    expect(fixture.componentInstance.clicks()).toBe(0);
  });

  it('F-03 AC-3: a button that is not busy sends its press and has no aria-busy', () => {
    expect(findButton().hasAttribute('aria-busy')).toBe(false);
    findButton().click();
    expect(fixture.componentInstance.clicks()).toBe(1);
  });

  it('F-03 AC-3: a disabled button sends no press', async () => {
    await change(host => host.disabled.set(true));
    findButton().click();
    expect(findButton().disabled).toBe(true);
    expect(fixture.componentInstance.clicks()).toBe(0);
  });

  it('F-03 AC-3: a form’s main action can be a submit button', async () => {
    await change(host => host.type.set(ButtonType.Submit));
    expect(findButton().type).toBe('submit');
  });
});
