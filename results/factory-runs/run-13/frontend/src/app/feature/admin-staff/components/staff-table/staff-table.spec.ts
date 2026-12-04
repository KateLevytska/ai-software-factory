import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { StaffRole, StaffStatus } from '@shared/api/generated/api-models';
import { BadgeVariant } from '@shared/models/badge-variant.enum';
import { DataTableVariant } from '@shared/models/data-table-variant.enum';
import { StaffAction } from '../../models/staff-action.enum';
import type { StaffRowViewModel } from '../../models/staff.model';
import { StaffTable } from './staff-table';

const ROW: StaffRowViewModel = {
  id: 'r-1',
  name: 'Марія Коваль',
  hasName: true,
  isSelf: false,
  email: 'maria@mail.com',
  role: StaffRole.Receptionist,
  label: 'Марія Коваль',
  roleText: 'Рецепціоніст',
  hotelText: 'Forest Lodge',
  createdText: '03.11.2026',
  status: StaffStatus.Active,
  statusText: 'Активний',
  badge: BadgeVariant.Success,
  lastSignInText: '01.12.2026',
  hasSignedIn: true,
};
const ALLOWED = {
  [StaffAction.Block]: true,
  [StaffAction.Unblock]: false,
  [StaffAction.Archive]: true,
};

async function render(selected: string[], asked: StaffAction[] = []): Promise<HTMLElement> {
  const fixture = TestBed.createComponent(StaffTable);
  fixture.componentRef.setInput('variant', DataTableVariant.Default);
  fixture.componentRef.setInput('rows', [ROW]);
  fixture.componentRef.setInput('total', 12);
  fixture.componentRef.setInput('allowed', ALLOWED);
  fixture.componentInstance.selected.set(selected);
  fixture.componentInstance.asked.subscribe(action => asked.push(action));
  await fixture.whenStable();
  return fixture.nativeElement;
}

describe('StaffTable', () => {
  it('F-36 AC-1: draws a row with its words and the status as a badge @BKG-STAFF-001', async () => {
    const root = await render([]);
    const cells = [...root.querySelectorAll('tbody td')].map(cell => cell.textContent?.trim());
    expect(cells).toContain('Марія Коваль');
    expect(cells).toContain('Forest Lodge');
    expect(root.querySelector('ht-badge')?.textContent?.trim()).toBe('Активний');
    expect(root.querySelector('ht-selection-bar')).toBeNull();
  });

  it('F-36 AC-3: a chosen row shows the bar with the actions that apply, and pressing one asks for it @BKG-STAFF-001', async () => {
    const asked: StaffAction[] = [];
    const root = await render(['r-1'], asked);
    expect(root.querySelector('[role="status"]')?.textContent?.trim()).toBe('Вибрано 1 з 12');
    const buttons = [...root.querySelectorAll('ht-selection-bar button')];
    const findNamed = (name: string) =>
      buttons.find(
        button => (button.getAttribute('aria-label') ?? button.textContent?.trim()) === name
      ) as HTMLButtonElement;
    expect(findNamed('Розблокувати').disabled).toBe(true);
    findNamed('Архівувати').click();
    expect(asked).toEqual([StaffAction.Archive]);
  });
});
