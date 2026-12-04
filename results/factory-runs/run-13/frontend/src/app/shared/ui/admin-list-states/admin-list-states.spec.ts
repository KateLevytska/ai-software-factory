import { describe, it, expect, beforeEach } from 'vitest';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { AdminListStatesText } from '@shared/models/admin-list-states-text.model';
import { ListView } from '@shared/models/list-view.enum';
import { AdminListStates } from './admin-list-states';

const TEXTS: AdminListStatesText = {
  loading: 'Завантаження номерів',
  emptyTitle: 'Номерів ще немає',
  emptyHint: 'Додайте перший номер.',
  add: 'Додати',
  errorTitle: 'Не вдалося завантажити номери',
  errorHint: 'Повторіть спробу.',
  retry: 'Повторити',
};

@Component({
  imports: [AdminListStates],
  template: `
    <ht-admin-list-states
      [view]="view()"
      [texts]="texts"
      [addLink]="['/admin/hotels/h-1/rooms/new']"
      (retry)="retries = retries + 1"
    >
      @if (view() === 'loaded') {
        <p>список</p>
      }
    </ht-admin-list-states>
  `,
})
class Host {
  readonly view = signal(ListView.Loading);
  readonly texts = TEXTS;
  retries = 0;
}

describe('AdminListStates', () => {
  let fixture: ComponentFixture<Host>;
  const findElement = (): HTMLElement => fixture.nativeElement;

  async function show(view: ListView): Promise<void> {
    fixture.componentInstance.view.set(view);
    await fixture.whenStable();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ providers: [provideRouter([])] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
  });

  it('F-35 AC-1: while loading it shows skeleton rows with a hidden label announced as a status', () => {
    const status = findElement().querySelector('[role="status"]')!;

    expect(status.textContent).toContain(TEXTS.loading);
    expect(status.querySelectorAll('ht-skeleton-card')).toHaveLength(3);
    expect(findElement().textContent).not.toContain('список');
  });

  it('F-35 AC-1: an empty list says so and offers «Додати» to the form of a new item', async () => {
    await show(ListView.Empty);

    expect(findElement().textContent).toContain(TEXTS.emptyTitle);
    const add = [...findElement().querySelectorAll('a')].find(link =>
      link.textContent?.includes(TEXTS.add)
    );
    expect(add?.getAttribute('href')).toBe('/admin/hotels/h-1/rooms/new');
  });

  it('F-35 AC-1: a failed read says what failed and «Повторити» asks the page to read again', async () => {
    await show(ListView.Error);
    expect(findElement().textContent).toContain(TEXTS.errorTitle);

    [...findElement().querySelectorAll('button')]
      .find(button => button.textContent?.trim() === TEXTS.retry)!
      .click();

    expect(fixture.componentInstance.retries).toBe(1);
  });

  it('F-35 AC-1: a loaded list shows the page’s own content and none of the states', async () => {
    await show(ListView.Loaded);

    expect(findElement().textContent).toContain('список');
    expect(findElement().textContent).not.toContain(TEXTS.errorTitle);
    expect(findElement().querySelector('[role="status"]')).toBeNull();
  });
});
