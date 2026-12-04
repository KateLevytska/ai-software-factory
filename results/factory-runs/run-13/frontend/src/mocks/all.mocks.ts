import { AuthMocks } from './auth.mocks';
import { BookingsMocks } from './bookings.mocks';
import { HotelsMocks } from './hotels.mocks';
import { MockRecord } from './mock-response.model';

/** Every area's mocks, the mock interceptor's one table; a task that calls the API adds its area here. */
export const ALL_MOCKS: MockRecord = { ...AuthMocks, ...BookingsMocks, ...HotelsMocks };
