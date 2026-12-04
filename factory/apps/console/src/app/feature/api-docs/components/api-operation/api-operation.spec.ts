import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { ApiTryRequest } from '@contracts';
import type { ApiOperationViewModel } from '@shared/models/open-api.model';
import { API_DOCS_TEXT } from '../../models/api-docs.constants';
import { ApiOperation } from './api-operation';
import { ParameterLocation } from '@shared/models/parameter-location.enum';

const operation: ApiOperationViewModel = {
  id: 'POST /rooms/{roomId}/bookings',
  method: 'POST',
  path: '/rooms/{roomId}/bookings',
  summary: 'Book a room',
  description: null,
  parameters: [
    {
      name: 'roomId',
      in: ParameterLocation.Path,
      required: true,
      type: 'integer',
      description: null,
      example: '1',
      meta: 'path · integer · required',
    },
    {
      name: 'dryRun',
      in: ParameterLocation.Query,
      required: false,
      type: 'boolean',
      description: null,
      example: 'true',
      meta: 'query · boolean',
    },
  ],
  body: { required: true, example: '{\n  "guests": 1\n}', schema: 'NewBooking' },
  responses: [{ code: '201', description: 'Booked', schema: 'Booking' }],
  secured: true,
};

describe('ApiOperation', () => {
  let fixture: ComponentFixture<ApiOperation>;
  const sent: ApiTryRequest[] = [];

  beforeEach(async () => {
    sent.length = 0;
    await TestBed.configureTestingModule({ imports: [ApiOperation] }).compileComponents();
    fixture = TestBed.createComponent(ApiOperation);
    fixture.componentRef.setInput('operation', operation);
    fixture.componentRef.setInput('token', 'abc');
    fixture.componentInstance.sent.subscribe(request => sent.push(request));
  });

  const sendButton = (): HTMLButtonElement =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('button')].find(
      (element: HTMLButtonElement) => element.textContent?.includes(API_DOCS_TEXT.send)
    )!;

  it('cannot send while the backend does not run', async () => {
    await fixture.whenStable();
    expect(sendButton().disabled).toBe(true);
  });

  it('sends the filled path, the example body and the token of a secured operation', async () => {
    fixture.componentRef.setInput('live', true);
    await fixture.whenStable();
    const room = (fixture.nativeElement as HTMLElement).querySelector('input') as HTMLInputElement;
    room.value = '12';
    room.dispatchEvent(new Event('input'));
    sendButton().click();
    expect(sent).toEqual([
      {
        method: 'POST',
        path: '/rooms/12/bookings',
        body: '{\n  "guests": 1\n}',
        headers: { Authorization: 'Bearer abc' },
      },
    ]);
  });

  it('shows the answer of the last request', async () => {
    fixture.componentRef.setInput('attempt', {
      sending: false,
      failure: null,
      answer: {
        status: 409,
        statusText: 'Conflict',
        contentType: 'application/problem+json',
        body: '{}',
        pretty: '{}',
        durationMs: 7,
        url: 'x',
        tone: 'bg-warning-soft',
      },
    });
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('409 Conflict');
  });
});
