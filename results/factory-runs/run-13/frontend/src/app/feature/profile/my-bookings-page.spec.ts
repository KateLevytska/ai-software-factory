import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors, type HttpRequest } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import { MessageService } from 'primeng/api';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { errorInterceptor } from '@core/http/error.interceptor';
import { AppRoute } from '@core/routing/app-route.enum';
import { BookingStatus, type BookingPage } from '@shared/api/generated/api-models';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { MY_BOOKINGS_EMPTY_TEXT, MY_BOOKINGS_TEXT } from './models/my-bookings.constants';
import { MyBookingsPage } from './my-bookings-page';
import { buildBooking } from '@shared/testing/build-booking';

const buildPage = (items = [buildBooking()], total = items.length): BookingPage => ({
  items,
  total,
  page: 0,
  size: 10,
});
const buildProblem = (status: number) => ({
  body: { title: 'Problem', status, detail: 'English detail' },
  init: { status, statusText: 'Problem' },
});

describe('MyBookingsPage', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;
  let element: HTMLElement;

  const isList = (request: HttpRequest<unknown>) => request.url === '/bookings';
  const refresh = async () => {
    await new Promise(resolve => setTimeout(resolve));
    harness.fixture.detectChanges();
    await new Promise(resolve => setTimeout(resolve));
  };
  /** Opens `/profile` with the query and answers the list it asks with `reply`, unless told to leave it loading. */
  const open = async (query = '', reply?: (request: TestRequest) => void) => {
    const created = RouterTestingHarness.create(`/${AppRoute.Profile}${query}`);
    harness = await created;
    element = harness.fixture.nativeElement;
    if (reply) {
      let request!: TestRequest;
      await vi.waitFor(() => (request = http.expectOne(isList)));
      reply(request);
      await refresh();
    }
  };
  const answer = (body: BookingPage) => (request: TestRequest) => request.flush(body);
  const readDialog = () => document.body.querySelector('[role="dialog"]');
  const readDialogText = () => readDialog()?.textContent.replace(/\s+/g, ' ') ?? '';
  const findButton = (label: string) =>
    [...element.querySelectorAll('button')].find(
      button => button.textContent.trim() === label
    ) as HTMLButtonElement;

  beforeEach(() => {
    setFakeBrowserApis();
    Object.defineProperty(HTMLElement.prototype, 'offsetParent', {
      configurable: true,
      get(this: HTMLElement) {
        return this.parentElement;
      },
    });
    TestBed.configureTestingModule({
      providers: [
        MessageService,
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        provideRouter(
          [{ path: AppRoute.Profile, component: MyBookingsPage }],
          withComponentInputBinding()
        ),
        { provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    document.body.querySelectorAll('.p-dialog-mask').forEach(mask => mask.remove());
    vi.restoreAllMocks();
  });

  it('F-25 AC-5: shows skeleton cards while the bookings load', async () => {
    await open();
    await refresh();
    const list = element.querySelector('ul[aria-busy="true"]');
    expect(list?.querySelectorAll('ht-skeleton-card').length).toBeGreaterThan(0);
    expect(element.querySelector('h2')?.textContent.trim()).toBe(MY_BOOKINGS_TEXT.title);
    http.expectOne(isList).flush(buildPage());
  });

  it('F-25 AC-1: asks the upcoming tab first and shows its bookings in the API’s order, a card each', async () => {
    await open(
      '',
      answer(
        buildPage(
          [buildBooking({ id: 'b-2' }), buildBooking({ id: 'b-1' })].map((booking, index) => ({
            ...booking,
            hotel: { ...booking.hotel, name: index === 0 ? 'City Garden' : 'Forest Lodge' },
          }))
        )
      )
    );
    const titles = [...element.querySelectorAll('h3')].map(title => title.textContent.trim());
    expect(titles).toEqual(['City Garden', 'Forest Lodge']);
    expect(element.querySelector('[role="tab"][aria-selected="true"]')?.textContent.trim()).toBe(
      'Майбутні'
    );
  });

  it('F-25 AC-1: reads the tab named in the address from the API, and an empty tab says so', async () => {
    await open('?tab=cancelled', request => {
      expect(request.request.params.get('tab')).toBe('cancelled');
      request.flush(buildPage([]));
    });
    expect(element.textContent).toContain(MY_BOOKINGS_EMPTY_TEXT.cancelled.title);
    expect(element.querySelector('h3')).toBeNull();
  });

  it('F-25 AC-1: an empty upcoming tab leads to the hotels', async () => {
    await open('', answer(buildPage([])));
    expect(element.textContent).toContain(MY_BOOKINGS_EMPTY_TEXT.upcoming.title);
    expect(element.querySelector('a')?.getAttribute('href')).toBe('/hotels');
  });

  it('F-25 AC-1: switching to «Минулі» puts the tab in the address and asks the API for it', async () => {
    await open('', answer(buildPage()));
    const tab = [...element.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find(
      button => button.textContent.trim() === 'Минулі'
    );
    tab?.click();
    const request = await vi.waitFor(() => http.expectOne(isList));
    expect(request.request.params.get('tab')).toBe('past');
    expect(TestBed.inject(Router).url).toBe('/profile?tab=past');
    request.flush(buildPage([buildBooking({ status: BookingStatus.Completed })]));
    await refresh();
    expect(element.textContent).toContain('Завершено');
  });

  it('F-25 AC-1: pages through a tab: page 2 asks the API for page 1', async () => {
    await open('', answer(buildPage([buildBooking()], 25)));
    const next = [...element.querySelectorAll<HTMLButtonElement>('nav button')].find(
      button => button.textContent.trim() === '2'
    );
    next?.click();
    const request = await vi.waitFor(() => http.expectOne(isList));
    expect(request.request.params.get('page')).toBe('1');
    expect(TestBed.inject(Router).url).toBe('/profile?page=2');
    request.flush(buildPage());
  });

  it('F-25 AC-5: says the bookings could not be loaded and a retry asks again with the loading state', async () => {
    await open('', request => request.flush(buildProblem(500).body, buildProblem(500).init));
    expect(element.textContent).toContain(MY_BOOKINGS_TEXT.loadFailedTitle);
    expect(element.textContent).not.toContain('English detail');

    findButton(MY_BOOKINGS_TEXT.retry).click();
    await refresh();
    expect(element.querySelector('ul[aria-busy="true"]')).not.toBeNull();
    const request = http.expectOne(isList);
    request.flush(buildPage());
    await refresh();
    expect(element.querySelector('h3')?.textContent.trim()).toBe('Forest Lodge');
  });

  it('F-25 AC-3: «Деталі» opens the booking’s details with the room and puts its id in the address', async () => {
    await open('', answer(buildPage()));
    findButton(MY_BOOKINGS_TEXT.details).click();
    const request = await vi.waitFor(() => http.expectOne('/bookings/b-1'));
    request.flush(buildBooking());
    await refresh();
    expect(TestBed.inject(Router).url).toBe('/profile?bookingId=b-1');
    expect(readDialogText()).toContain('Двомісний з балконом');
  });

  it('F-25 AC-1: opening and closing the details does not read the list again, so the cards stay behind the dialog', async () => {
    await open('', answer(buildPage()));
    findButton(MY_BOOKINGS_TEXT.details).click();
    const request = await vi.waitFor(() => http.expectOne('/bookings/b-1'));
    http.expectNone(isList);
    request.flush(buildBooking());
    await refresh();
    expect(element.querySelector('ht-skeleton-card')).toBeNull();

    document.body
      .querySelector<HTMLButtonElement>(
        `[role="dialog"] button[aria-label="${MY_BOOKINGS_TEXT.close}"]`
      )
      ?.click();
    await refresh();
    http.expectNone(isList);
    expect(TestBed.inject(Router).url).toBe('/profile');
    expect(element.querySelector('h3')?.textContent.trim()).toBe('Forest Lodge');
  });

  it('F-25 AC-5: shows a loading state in the dialog as soon as «Деталі» is pressed, before the booking answers', async () => {
    await open('', answer(buildPage()));
    findButton(MY_BOOKINGS_TEXT.details).click();
    const request = await vi.waitFor(() => http.expectOne('/bookings/b-1'));
    await refresh();
    expect(document.body.querySelector('[role="dialog"] [role="status"]')).not.toBeNull();
    expect(readDialogText()).not.toContain('Номер:');
    request.flush(buildBooking());
    await refresh();
    expect(document.body.querySelector('[role="dialog"] [role="status"]')).toBeNull();
    expect(readDialogText()).toContain('Двомісний з балконом');
  });

  it('F-25 AC-5: a retry of a failed details read shows the loading state, not the old failure', async () => {
    await open('?bookingId=b-7', answer(buildPage()));
    const failed = await vi.waitFor(() => http.expectOne('/bookings/b-7'));
    failed.flush(buildProblem(500).body, buildProblem(500).init);
    await refresh();
    expect(readDialogText()).toContain(MY_BOOKINGS_TEXT.loadFailedTitle);

    [...document.body.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')]
      .find(button => button.textContent.trim() === MY_BOOKINGS_TEXT.retry)
      ?.click();
    const retried = await vi.waitFor(() => http.expectOne('/bookings/b-7'));
    await refresh();
    expect(document.body.querySelector('[role="dialog"] [role="status"]')).not.toBeNull();
    expect(readDialogText()).not.toContain(MY_BOOKINGS_TEXT.loadFailedTitle);
    retried.flush(buildBooking({ id: 'b-7' }));
    await refresh();
    expect(readDialogText()).toContain('Двомісний з балконом');
  });

  it('F-25 AC-3: a booking’s id in the address opens its details, with the reason of a rejected one @BKG-LC-001', async () => {
    await open('?bookingId=b-7', answer(buildPage()));
    const request = await vi.waitFor(() => http.expectOne('/bookings/b-7'));
    request.flush(
      buildBooking({
        id: 'b-7',
        status: BookingStatus.Rejected,
        rejectionReason: 'номер закрито на ремонт',
      })
    );
    await refresh();
    expect(readDialogText()).toContain('Відхилено');
    expect(readDialogText()).toContain('Причина: номер закрито на ремонт');
  });

  it('F-25 AC-5: another customer’s booking id says it was not found @BKG-AUTH-001', async () => {
    await open('?bookingId=b-other', answer(buildPage()));
    const request = await vi.waitFor(() => http.expectOne('/bookings/b-other'));
    request.flush(buildProblem(404).body, buildProblem(404).init);
    await refresh();
    expect(readDialogText()).toContain(MY_BOOKINGS_TEXT.notFoundTitle);
    expect(readDialogText()).not.toContain('English detail');
  });

  describe('cancelling a booking', () => {
    const isCancel = (request: HttpRequest<unknown>) =>
      request.url === '/bookings/b-1/cancel' && request.method === 'POST';
    const isCancelledList = (request: HttpRequest<unknown>) =>
      isList(request) && request.params.get('tab') === 'cancelled';
    const findCancelledList = async (): Promise<TestRequest> => {
      let found!: TestRequest;
      await vi.waitFor(() => {
        found = http.expectOne(isCancelledList);
      });
      return found;
    };
    const findDialogButton = (label: string) =>
      [...document.body.querySelectorAll('[role="dialog"] button')].find(
        button => button.textContent.trim() === label
      ) as HTMLButtonElement;
    const openCancelQuestion = async (hotel: string, reply = buildPage()) => {
      await open('', answer(reply));
      (
        element.querySelector(`button[aria-label="Скасувати ${hotel}"]`) as HTMLButtonElement
      ).click();
      await refresh();
    };

    it('F-26 AC-5: «Скасувати» on a card asks first with «Скасувати» and «Назад», naming the hotel and the dates', async () => {
      await openCancelQuestion('Forest Lodge');
      expect(readDialogText()).toContain('Скасувати бронювання?');
      expect(readDialogText()).toContain('Forest Lodge');
      expect(readDialogText()).toContain('номер стане вільним для інших гостей');
      expect(findDialogButton('Скасувати')).toBeDefined();
      expect(findDialogButton('Назад')).toBeDefined();
    });

    it('F-26 AC-5: «Назад» closes the question and sends nothing @BKG-LC-002', async () => {
      await openCancelQuestion('Forest Lodge');
      findDialogButton('Назад').click();
      await refresh();
      http.expectNone(isCancel);
      expect(findButton('Скасувати')).toBeDefined();
    });

    it('F-26 AC-5: confirmed, it sends POST /bookings/{id}/cancel, shows the «Скасовані» tab and thanks with a toast @BKG-LC-001', async () => {
      const toast = vi.spyOn(TestBed.inject(MessageService), 'add');
      await openCancelQuestion('Forest Lodge');
      findDialogButton('Скасувати').click();
      await refresh();
      http.expectOne(isCancel).flush(buildBooking({ status: BookingStatus.Cancelled }));
      await refresh();
      const reread = await findCancelledList();
      reread.flush(buildPage([buildBooking({ status: BookingStatus.Cancelled })]));
      await refresh();
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({ summary: MY_BOOKINGS_TEXT.cancelled })
      );
      expect(element.querySelector('[role="tab"][aria-selected="true"]')?.textContent.trim()).toBe(
        'Скасовані'
      );
    });

    it('F-26 AC-5: a 409 naming BKG-LC-002 shows its text, and the next question for another booking does not keep it @BKG-LC-002', async () => {
      await openCancelQuestion(
        'Forest Lodge',
        buildPage([
          buildBooking(),
          {
            ...buildBooking({ id: 'b-2' }),
            hotel: { ...buildBooking().hotel, name: 'City Garden' },
          },
        ])
      );
      findDialogButton('Скасувати').click();
      await refresh();
      const problem = buildProblem(409);
      http.expectOne(isCancel).flush({ ...problem.body, rule: 'BKG-LC-002' }, problem.init);
      await refresh();
      expect(readDialogText()).toContain(MY_BOOKINGS_TEXT.cancelWindowClosed);
      findDialogButton('Назад').click();
      await refresh();
      http.expectOne(isList).flush(buildPage());
      await refresh();
      (
        element.querySelector('button[aria-label="Скасувати Forest Lodge"]') as HTMLButtonElement
      ).click();
      await refresh();
      expect(readDialogText()).not.toContain(MY_BOOKINGS_TEXT.cancelWindowClosed);
    });
  });
  describe('reviewing a completed stay', () => {
    const isReview = (request: HttpRequest<unknown>) =>
      request.url === '/bookings/b-1/review' && request.method === 'POST';
    const buildCompleted = (overrides = {}) =>
      buildBooking({
        status: BookingStatus.Completed,
        canChange: false,
        canCancel: false,
        canReview: true,
        ...overrides,
      });
    const reviewButton = () =>
      element.querySelector('button[aria-label="Відгук про Forest Lodge"]') as HTMLButtonElement;
    const findReviewButton = (label: string) =>
      [...document.body.querySelectorAll('[role="dialog"] button')].find(
        button => button.textContent.trim() === label
      ) as HTMLButtonElement;
    const openReview = async (booking = buildCompleted()) => {
      await open('?tab=past', answer(buildPage([booking])));
      reviewButton().click();
      await refresh();
      await vi.waitFor(() => http.expectOne('/hotels/h-1').flush({ score: 4.6, reviewCount: 12 }));
      await refresh();
    };
    const chooseStars = async (stars: number) => {
      (
        document.body.querySelector(
          `[role="dialog"] button[role="radio"][aria-label="${stars} із 5"]`
        ) as HTMLButtonElement
      ).click();
      await refresh();
    };

    it('F-27 AC-1: «Відгук» is on a completed booking without a review, and «Відгук залишено» on one with a review @BKG-REV-001', async () => {
      await open(
        '?tab=past',
        answer(
          buildPage([
            buildCompleted(),
            buildCompleted({ id: 'b-2', canReview: false, hasReview: true }),
          ])
        )
      );
      expect(element.querySelectorAll('button[aria-label^="Відгук про"]').length).toBe(1);
      expect(element.textContent).toContain('Відгук залишено');
    });

    it('F-27 AC-1: has no review action on a booking the API does not allow to review @BKG-REV-001', async () => {
      await open('', answer(buildPage([buildBooking()])));
      expect(reviewButton()).toBeNull();
      expect(element.textContent).not.toContain('Відгук залишено');
    });

    it('F-27 AC-2: opens with the hotel, its place and score read from the hotel @BKG-REV-001', async () => {
      await openReview();
      expect(readDialogText()).toContain('Ваш відгук');
      expect(readDialogText()).toContain('Forest Lodge');
      expect(readDialogText()).toContain('Яремче, Україна');
      expect(readDialogText()).toContain('4,6');
      expect(findReviewButton('Надіслати').disabled).toBe(true);
    });

    it('F-27 AC-1: sends POST /bookings/{id}/review, thanks with a toast and shows «Відгук залишено» at once @BKG-REV-001', async () => {
      const toast = vi.spyOn(TestBed.inject(MessageService), 'add');
      await openReview();
      await chooseStars(5);
      findReviewButton('Надіслати').click();
      await refresh();
      const request = http.expectOne(isReview);
      expect(request.request.body).toEqual({ rating: 5 });
      request.flush({
        id: 'r-1',
        bookingId: 'b-1',
        rating: 5,
        comment: null,
        createdAt: '2026-12-10T10:00:00Z',
      });
      await refresh();
      expect(toast).toHaveBeenCalledWith(expect.objectContaining({ summary: 'Дякуємо за відгук' }));
      expect(reviewButton()).toBeNull();
      expect(element.textContent).toContain('Відгук залишено');
    });

    it('F-27 AC-3: a 409 says the review cannot be left and reads the bookings again @BKG-REV-001', async () => {
      await openReview();
      await chooseStars(4);
      findReviewButton('Надіслати').click();
      await refresh();
      const problem = buildProblem(409);
      http.expectOne(isReview).flush({ ...problem.body, rule: 'BKG-REV-001' }, problem.init);
      await refresh();
      expect(readDialogText()).toContain('Відгук залишити не можна');
      http
        .expectOne(isList)
        .flush(buildPage([buildCompleted({ canReview: false, hasReview: true })]));
      await refresh();
      expect(reviewButton()).toBeNull();
    });

    it('F-27 AC-3: a 422 naming the stars shows the app’s words at the stars and no alert @BKG-REV-001', async () => {
      await openReview();
      await chooseStars(2);
      findReviewButton('Надіслати').click();
      await refresh();
      const problem = buildProblem(422);
      http
        .expectOne(isReview)
        .flush(
          { ...problem.body, errors: [{ field: 'rating', message: 'must be <= 5' }] },
          problem.init
        );
      await refresh();
      expect(readDialogText()).toContain('Оцінка: від 1 до 5 зірок');
      expect(readDialogText()).not.toContain('Відгук не надіслано');
      expect(readDialogText()).not.toContain('must be <= 5');
      await chooseStars(3);
      expect(readDialogText()).not.toContain('Оцінка: від 1 до 5 зірок');
    });

    it('F-27 AC-3: a 422 naming the comment shows the app’s words at the comment @BKG-REV-001', async () => {
      await openReview();
      const comment = document.body.querySelector(
        '[role="dialog"] textarea'
      ) as HTMLTextAreaElement;
      comment.value = 'Тихо';
      comment.dispatchEvent(new Event('input'));
      await refresh();
      findReviewButton('Надіслати').click();
      await refresh();
      const problem = buildProblem(422);
      http
        .expectOne(isReview)
        .flush(
          { ...problem.body, errors: [{ field: 'comment', message: 'too long' }] },
          problem.init
        );
      await refresh();
      expect(readDialogText()).toContain('Коментар: до 500 символів');
      expect(readDialogText()).not.toContain('too long');
    });

    it('F-27 AC-3: a 422 that names no field of the form shows the alert @BKG-REV-001', async () => {
      await openReview();
      await chooseStars(2);
      findReviewButton('Надіслати').click();
      await refresh();
      const problem = buildProblem(422);
      http
        .expectOne(isReview)
        .flush({ ...problem.body, errors: [{ field: 'other', message: 'unknown' }] }, problem.init);
      await refresh();
      expect(readDialogText()).toContain('Відгук не надіслано');
    });

    it('F-27 AC-1: another failure keeps the form with its words for another try', async () => {
      await openReview();
      await chooseStars(2);
      findReviewButton('Надіслати').click();
      await refresh();
      const problem = buildProblem(500);
      http.expectOne(isReview).flush(problem.body, problem.init);
      await refresh();
      expect(readDialogText()).toContain('Відгук не надіслано');
      expect(findReviewButton('Надіслати').disabled).toBe(false);
    });
  });
});
