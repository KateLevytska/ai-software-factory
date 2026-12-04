import { mergeTests, type APIRequestContext, type Page } from '@playwright/test';
import { expect, test as browser } from '../support/fixtures/browser.ts';
import { test as staffRoom } from '../support/fixtures/staff.ts';
import { AccountRole, AccountStatus } from '../support/accounts.ts';
import { readLayoutWidths } from '../support/layout.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { buildTextOfLength, LONGEST_EMAIL } from '../support/registration.ts';
import { buildPaddingSuffix, type StaffRoom } from '../support/staff-cast.ts';
import { ROLE_WORD } from '../support/header-texts.ts';
import { createStaffTarget, StaffAction } from '../support/staff-status.ts';
import { ALL_VIEWPORTS, setViewport } from '../support/viewports.ts';
import { StaffListPage } from './staff.page.ts';

const test = mergeTests(browser, staffRoom);
const LONGEST_NAME = PRODUCT_CONFIG.accounts.personName.maxLength;

enum StaffPageState {
  List = 'the list',
  Selection = 'the selection with its actions',
  Question = 'the question before an action',
  Archive = 'the archive',
  AddDialog = 'the add dialog',
  Error = 'the failed read',
}

interface StaffStateVisit {
  page: Page;
  api: APIRequestContext;
  staff: StaffRoom;
}

/** The e-mails of the account the page lists and of the one it archives. */
interface Accounts {
  listed: string;
  archived: string;
}

/** What a test does on the opened page to bring it into each state. */
const ARRANGEMENTS: Record<
  StaffPageState,
  (staffPage: StaffListPage, accounts: Accounts) => Promise<void>
> = {
  [StaffPageState.List]: () => Promise.resolve(),
  [StaffPageState.Selection]: async (staffPage, accounts) => {
    await staffPage.select([accounts.listed]);
    await expect(staffPage.selectionCount).toBeVisible();
  },
  [StaffPageState.Question]: async (staffPage, accounts) => {
    await staffPage.ask(StaffAction.Block, [accounts.listed]);
  },
  [StaffPageState.Archive]: async (staffPage, accounts) => {
    await staffPage.archiveTab.click();
    await expect(staffPage.locateRow(accounts.archived)).toBeVisible();
  },
  [StaffPageState.AddDialog]: async staffPage => {
    await staffPage.openAddDialog();
    await staffPage.choose(staffPage.roleField, ROLE_WORD[AccountRole.Receptionist]);
    await expect(staffPage.hotelField).toBeVisible();
  },
  [StaffPageState.Error]: async staffPage => {
    await expect(staffPage.errorState).toBeVisible();
  },
};

/** Opens the page in the state; the accounts have the longest e-mail and name an account may have. */
async function openStaffPageState(visit: StaffStateVisit, state: StaffPageState): Promise<void> {
  const staffPage = new StaffListPage(visit.page);
  const longest = {
    token: visit.staff.word,
    suffix: buildPaddingSuffix(visit.staff.word, LONGEST_EMAIL),
    firstName: buildTextOfLength(LONGEST_NAME),
    lastName: buildTextOfLength(LONGEST_NAME),
  };
  const listed = await createStaffTarget(visit.api, visit.staff.made, longest);
  const archived = await createStaffTarget(visit.api, visit.staff.made, {
    ...longest,
    suffix: longest.suffix.slice(1),
    status: AccountStatus.Archived,
  });
  if (state === StaffPageState.Error) {
    await staffPage.failNextListRequest();
    await staffPage.openAs(visit.staff);
  } else {
    await staffPage.openShowing(visit.staff, 2);
  }
  await ARRANGEMENTS[state](staffPage, { listed: listed.email, archived: archived.email });
}

for (const width of ALL_VIEWPORTS) {
  for (const state of Object.values(StaffPageState)) {
    test(`F-36 AC-6: ${state} does not scroll sideways at ${width} px`, async ({
      page,
      api,
      staff,
    }) => {
      await setViewport(page, width);
      await openStaffPageState({ page, api, staff }, state);

      const widths = await readLayoutWidths(page);
      expect(widths.innerWidth).toBe(width);
      expect(widths.scrollWidth).toBeLessThanOrEqual(widths.innerWidth);
    });
  }
}
