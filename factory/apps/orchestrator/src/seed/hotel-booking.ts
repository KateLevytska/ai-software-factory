// Demo project: the hotel product built from its brief. Only the product
// baseline is seeded (thesis 2.5.1): P-01 specification → A-01 architecture and
// contract → P-02 decomposition. The backlog B-01 … Q-01 is what the analyst
// proposes in P-02; the orchestrator creates those tasks once a human approves
// it. Scenarios script the fake provider so that one architect draft fails a
// consistency gate, one task reworks per executor role, the reviewer requests a
// change, QA finds a race, and a handback goes to the architect, whose contract
// amendment adds the backend task the frontend waits for.
import type { ArtifactVersion, Task } from '../../../../packages/contracts/src/index.ts';
import type { ScriptedFailure } from '../quality/quality-service.ts';
import type { FakeScenario } from '../runtime/fake-provider.ts';
import type {
  AgentResult,
  BacklogItem,
  ContractSummary,
  DataModel,
  Specification,
} from '../runtime/provider.ts';
import type { ProjectRecord } from '../store/database.ts';
import { ColourRole, HarmonyScheme, ThemeMode } from '../../../../packages/contracts/src/colour.ts';
import {
  ProviderKind,
  AgentRole,
  TaskState,
  ApprovalGate,
  ArtifactType,
  HttpMethod,
} from '../../../../packages/contracts/src/index.ts';
import {
  ArtifactChange,
  ReviewVerdict,
  FindingSeverity,
  AcCoverage,
  FileChange,
  AgentStatus,
} from '../runtime/agent-values.ts';
import { HttpStatus } from '../api/http-status.ts';

const HOTEL_PROJECT_ID = 'hotel-booking';

export const HOTEL_PROJECT: ProjectRecord = {
  id: HOTEL_PROJECT_ID,
  // The console shows the product's name from product.variables.yaml → identity.name, its one
  // home (the brand card renames it there); the id until the product repository has one.
  name: HOTEL_PROJECT_ID,
  description: 'Hotel room booking web application — search, book, manage stays.',
  domain: 'booking@0.1.0',
  stack: 'angular22-primeng-tailwind@0.1.0 + fastify-postgres@0.1.0 + qa-playwright@0.1.0',
  provider: ProviderKind.Fake,
};

const readTimestamp = () => new Date().toISOString();

const buildTask = (
  fields: Omit<Task, 'projectId' | 'state' | 'attempt' | 'blockedReason' | 'updatedAt' | 'role'>,
  role: AgentRole = AgentRole.FrontendAgent
): Task => ({
  ...fields,
  projectId: HOTEL_PROJECT.id,
  role,
  state: TaskState.Created,
  attempt: 0,
  blockedReason: null,
  updatedAt: readTimestamp(),
});

// --- product baseline (thesis 2.5.1) ---------------------------------------------------

export const HOTEL_BASELINE: readonly Task[] = [
  buildTask(
    {
      id: 'P-01',
      title: 'Product specification',
      description:
        'Turn the product brief (factory/projects/hotel-booking/brief.md) into the Product Specification: goals, user roles, what is out of scope, and use cases UC-n, each with an actor, acceptance statements and the domain rules it relies on. Writes docs/product/specification.md. A person approves it (gate product-spec) before the architect starts.',
      kind: 'Product specification',
      dependsOn: [],
      acceptanceCriteria: [
        { id: 'AC-1', text: 'Goals, user roles and out of scope follow the brief' },
        {
          id: 'AC-2',
          text: 'Each use case has an actor, acceptance statements and the domain rules it relies on',
        },
        {
          id: 'AC-3',
          text: 'Every rule of the domain package is relied on or excluded with a reason',
        },
      ],
      domainRules: [],
      gate: ApprovalGate.ProductSpec,
    },
    AgentRole.ProductAnalyst
  ),
  buildTask(
    {
      id: 'A-01',
      title: 'Architecture and API contract',
      description:
        'Design how the approved specification is built: components, the data model and the ApiContract (contracts/openapi.yaml) that the frontend and backend implement in parallel. Every use case gets an operation or is client-only with a reason; server rules get a 4xx code, atomic rules a storage constraint. A person approves the contract (gate api-contract) before any code is written.',
      kind: 'Architecture and API contract',
      dependsOn: ['P-01'],
      acceptanceCriteria: [
        {
          id: 'AC-1',
          text: 'Every use case is served by an operation of the ApiContract or marked client-only with a reason',
        },
        {
          id: 'AC-2',
          text: 'Every server rule has an operation with a 4xx code; every atomic rule has a storage constraint',
        },
      ],
      domainRules: [],
      gate: ApprovalGate.ApiContract,
    },
    AgentRole.SolutionArchitect
  ),
  buildTask(
    {
      id: 'P-02',
      title: 'Backlog decomposition',
      description:
        'Split the approved specification and contract into backlog tasks: one role and one kind of work each, testable AC, the domain rules each task carries, the use cases and operations it delivers, the dependencies and one QA task that verifies the rest. A person approves the backlog (gate backlog); then the orchestrator creates the tasks.',
      kind: 'Backlog decomposition',
      dependsOn: ['A-01'],
      acceptanceCriteria: [
        {
          id: 'AC-1',
          text: 'Every use case, contract operation and relied-on rule is delivered by a task',
        },
        {
          id: 'AC-2',
          text: 'Tasks have one role, a skill-index kind, testable AC and an acyclic dependency graph',
        },
      ],
      domainRules: [],
      gate: ApprovalGate.Backlog,
    },
    AgentRole.ProductAnalyst
  ),
];

/** Designer (when the project enables it): brand after the specification, in parallel with the architecture. */
export const BRAND_TASK: Task = buildTask(
  {
    id: 'D-01',
    title: 'Brand: logo, favicon, palette and fonts',
    description:
      'Give the product its identity from the brief and the approved specification: an SVG logo and favicon in frontend/public/brand/, a palette, the surfaces and a pair of fonts reported in brand, and docs/brand/brand.md with the intent of the brand. Assets the product owner provided in frontend/public/brand/ are kept and built on. A person approves it (gate brand); at the approval the Factory writes the brand into product.variables.yaml and generates the theme from it.',
    kind: 'Brand identity',
    dependsOn: ['P-01'],
    acceptanceCriteria: [
      {
        id: 'AC-1',
        text: 'Logo and favicon are SVG files that read well on light and dark backgrounds',
      },
      {
        id: 'AC-2',
        text: 'The palette names primary, accent and neutral colours; text on primary meets WCAG AA contrast',
      },
      { id: 'AC-3', text: "Heading and body fonts are families of the Factory's font list" },
    ],
    domainRules: [],
    gate: ApprovalGate.Brand,
  },
  AgentRole.Designer
);

export const HOTEL_SPECIFICATION: Specification = {
  goals: [
    'Guests find a free room for their dates and see the price for the whole stay',
    'Customers book a free room, wait for the hotel to confirm it and never get a double booking',
    'Customers change or cancel a booking until 2 hours before check-in',
    'Guests see the most popular hotels on the start page',
    "Guests see a hotel's page with its photos, amenities and free rooms, and book one from it",
    'Guests search every hotel by destination, dates and guests, filter, sort and page the list',
    'After check-out a customer reviews the stay once; the hotel shows the mean of the stars',
    'Customers and receptionists learn of booking changes in the app and by e-mail',
    "Receptionists work their hotel's bookings, also for guests who call",
    'Admins manage the staff and build reports',
    'Customers see their bookings with their state',
  ],
  roles: ['GUEST', 'CUSTOMER', 'RECEPTIONIST', 'ADMIN'],
  useCases: [
    {
      id: 'UC-1',
      title: 'Search free rooms for a stay',
      actor: 'GUEST',
      acceptance: [
        'Only rooms with enough capacity and no active booking overlapping the stay are offered',
        'Each offer shows the price per night and for the whole stay',
        'An invalid stay is explained with the violated rule and never searched',
      ],
      rules: ['BKG-INV-001', 'BKG-INV-002', 'BKG-INV-003', 'BKG-INV-004'],
    },
    {
      id: 'UC-2',
      title: 'Book a stay',
      actor: 'CUSTOMER',
      acceptance: [
        'A booking for a free stay is created in state REQUESTED and belongs to the customer',
        'Of two concurrent bookings of the same free stay exactly one succeeds',
        'More guests than the room capacity are rejected with the rule id',
      ],
      rules: ['BKG-INV-001', 'BKG-INV-002', 'BKG-INV-003', 'BKG-LC-001', 'BKG-AUTH-001'],
    },
    {
      id: 'UC-3',
      title: 'See my bookings',
      actor: 'CUSTOMER',
      acceptance: [
        'A customer sees only their own bookings, each with its state',
        'Only the actions allowed in the state are offered',
      ],
      rules: ['BKG-LC-001', 'BKG-AUTH-001'],
    },
    {
      id: 'UC-4',
      title: 'Identify as a customer',
      actor: 'GUEST',
      acceptance: [
        'A guest who enters an e-mail receives a customer identity and a token',
        'A malformed e-mail is rejected with 422 at the e-mail field',
      ],
      rules: ['BKG-AUTH-002'],
    },
    {
      id: 'UC-5',
      title: 'Change or cancel my booking',
      actor: 'CUSTOMER',
      acceptance: [
        'Up to 2 hours before check-in a customer changes or cancels their own active booking',
        'A change is checked like a new booking, its own stay excluded, and returns it to REQUESTED',
        'Later, or in a final state, the request is rejected with the rule id',
      ],
      rules: [
        'BKG-INV-001',
        'BKG-INV-002',
        'BKG-INV-003',
        'BKG-LC-001',
        'BKG-LC-002',
        'BKG-AUTH-001',
      ],
    },
    {
      id: 'UC-6',
      title: 'See popular hotels on the start page',
      actor: 'GUEST',
      acceptance: [
        'The start page shows the hotels most booked in the last 30 days first',
        'Each hotel card shows how many rooms are free tonight',
      ],
      rules: ['BKG-HOME-001'],
    },
    {
      id: 'UC-7',
      title: "See a hotel's page and book one of its rooms",
      actor: 'GUEST',
      acceptance: [
        "The page shows the hotel's photos, description, amenities and its place on a map",
        'A search of the hotel offers only its free rooms that hold the party, with the price per night and for the stay',
        'Booking a room signs a visitor in first and returns to the same search; a customer gets a REQUESTED booking',
      ],
      rules: [
        'BKG-RES-001',
        'BKG-INV-001',
        'BKG-INV-002',
        'BKG-INV-003',
        'BKG-INV-004',
        'BKG-LC-001',
      ],
    },
    {
      id: 'UC-8',
      title: 'Search every hotel',
      actor: 'GUEST',
      acceptance: [
        'Before a search every hotel is listed, most popular first, 10 a page',
        'A destination, a stay and guests leave only hotels with a free room for the party, each from its cheapest such room',
        'Price, stars and amenities filter the list; popularity or price sort it; the search lives in the URL',
      ],
      rules: [
        'BKG-RES-002',
        'BKG-INV-001',
        'BKG-INV-002',
        'BKG-INV-003',
        'BKG-INV-004',
        'BKG-HOME-001',
      ],
    },
    {
      id: 'UC-9',
      title: 'Review my stay',
      actor: 'CUSTOMER',
      acceptance: [
        'A completed booking without a review offers a review; any other booking does not',
        'Stars and a comment are optional, not both empty; the review is never changed',
        "Once sent the booking says Review left and the hotel's score is the mean of the stars",
      ],
      rules: ['BKG-REV-001', 'BKG-LC-001', 'BKG-AUTH-001'],
    },
    {
      id: 'UC-10',
      title: 'Learn of booking changes',
      actor: 'CUSTOMER',
      acceptance: [
        'What the customer does notifies the receptionists of its hotel, what a receptionist does notifies the customer, in the app and by e-mail',
        'Every booking change is an event written with it; a retried event never notifies twice',
        'The bell shows the unread count; a user reads and marks only their own notifications',
      ],
      rules: ['BKG-EVT-001', 'BKG-NTF-001', 'BKG-AUTH-001'],
    },
    {
      id: 'UC-11',
      title: "Work my hotel's bookings",
      actor: 'RECEPTIONIST',
      acceptance: [
        "A receptionist sees only their hotel's bookings, filtered by period, room, state and guest",
        'A new booking is confirmed, rejected with a reason or asked to call; a confirmed one is changed (staying confirmed) or cancelled by the owner rules',
        'A booking for a visitor (name and phone) or a customer (e-mail) starts confirmed',
      ],
      rules: ['BKG-DESK-001', 'BKG-LC-001', 'BKG-LC-002', 'BKG-AUTH-001', 'BKG-INV-001'],
    },
    {
      id: 'UC-12',
      title: 'Manage the staff',
      actor: 'ADMIN',
      acceptance: [
        'An admin adds a receptionist with a hotel or an admin by e-mail; they are invited',
        'Selected accounts are blocked, unblocked or archived; the last active admin never is',
      ],
      rules: ['BKG-STAFF-001'],
    },
    {
      id: 'UC-13',
      title: 'Build reports',
      actor: 'ADMIN',
      acceptance: [
        'A staff report counts what each receptionist confirmed, rejected, asked to call and created for a period',
        'A hotels report sums bookings, nights, revenue and the mean rating for a period; it downloads as CSV',
      ],
      rules: ['BKG-RPT-001'],
    },
    {
      id: 'UC-14',
      title: 'Manage the hotels',
      actor: 'ADMIN',
      acceptance: [
        'A hotel saves with its time zone chosen from the list and its Google Maps link read into coordinates',
        'Several photos are added at once and saved with the fields by one Save at the end',
      ],
      rules: ['BKG-RES-003'],
    },
  ],
  outOfScope: ['Payments', 'Channel managers', 'Loyalty programmes'],
  notApplicableRules: [
    {
      ruleId: 'BKG-AUTH-003',
      reason: 'A guest identifies with an e-mail only: the first release has no passwords',
    },
  ],
};

const SEARCH_OP = {
  method: HttpMethod.Get,
  path: '/room-offers',
  useCases: ['UC-1'],
  rules: ['BKG-INV-001', 'BKG-INV-002', 'BKG-INV-003', 'BKG-INV-004'],
  errors: [HttpStatus.UnprocessableEntity],
} as const;
const BOOK_OP = {
  method: HttpMethod.Post,
  path: '/bookings',
  useCases: ['UC-2'],
  rules: ['BKG-INV-001', 'BKG-INV-002', 'BKG-INV-003', 'BKG-LC-001', 'BKG-AUTH-001'],
  errors: [
    HttpStatus.Unauthorized,
    HttpStatus.NotFound,
    HttpStatus.Conflict,
    HttpStatus.UnprocessableEntity,
  ],
} as const;
const CHANGE_OP = {
  method: HttpMethod.Put,
  path: '/bookings/{id}',
  useCases: ['UC-5'],
  rules: [
    'BKG-EVT-001',
    'BKG-INV-001',
    'BKG-INV-002',
    'BKG-INV-003',
    'BKG-LC-001',
    'BKG-LC-002',
    'BKG-AUTH-001',
  ],
  errors: [
    HttpStatus.Unauthorized,
    HttpStatus.NotFound,
    HttpStatus.Conflict,
    HttpStatus.UnprocessableEntity,
  ],
} as const;
const CANCEL_OP = {
  method: HttpMethod.Post,
  path: '/bookings/{id}/cancel',
  useCases: ['UC-5'],
  rules: ['BKG-LC-001', 'BKG-LC-002', 'BKG-AUTH-001'],
  errors: [HttpStatus.Unauthorized, HttpStatus.NotFound, HttpStatus.Conflict],
} as const;
const POPULAR_OP = {
  method: HttpMethod.Get,
  path: '/popular-hotels',
  useCases: ['UC-6'],
  rules: ['BKG-HOME-001'],
  errors: [HttpStatus.UnprocessableEntity],
} as const;
const HOTEL_OP = {
  method: HttpMethod.Get,
  path: '/hotels/{id}',
  useCases: ['UC-7'],
  rules: ['BKG-RES-001'],
  errors: [HttpStatus.NotFound],
} as const;
const HOTEL_OFFERS_OP = {
  method: HttpMethod.Get,
  path: '/hotels/{id}/room-offers',
  useCases: ['UC-7'],
  rules: ['BKG-RES-001', 'BKG-INV-001', 'BKG-INV-002', 'BKG-INV-003', 'BKG-INV-004'],
  errors: [HttpStatus.NotFound, HttpStatus.UnprocessableEntity],
} as const;
const HOTELS_OP = {
  method: HttpMethod.Get,
  path: '/hotels',
  useCases: ['UC-8'],
  rules: ['BKG-RES-002', 'BKG-INV-001', 'BKG-INV-002', 'BKG-INV-003', 'BKG-INV-004'],
  errors: [HttpStatus.UnprocessableEntity],
} as const;
const DESTINATIONS_OP = {
  method: HttpMethod.Get,
  path: '/destinations',
  useCases: ['UC-8'],
  rules: [],
  errors: [],
} as const;
const REVIEW_OP = {
  method: HttpMethod.Post,
  path: '/bookings/{id}/review',
  useCases: ['UC-9'],
  rules: ['BKG-REV-001', 'BKG-LC-001', 'BKG-AUTH-001'],
  errors: [
    HttpStatus.Unauthorized,
    HttpStatus.NotFound,
    HttpStatus.Conflict,
    HttpStatus.UnprocessableEntity,
  ],
} as const;
const NOTIFICATIONS_OP = {
  method: HttpMethod.Get,
  path: '/notifications',
  useCases: ['UC-10'],
  rules: ['BKG-NTF-001', 'BKG-AUTH-001'],
  errors: [HttpStatus.Unauthorized, HttpStatus.UnprocessableEntity],
} as const;
const UNREAD_OP = {
  method: HttpMethod.Get,
  path: '/notifications/unread-count',
  useCases: ['UC-10'],
  rules: ['BKG-NTF-001'],
  errors: [HttpStatus.Unauthorized],
} as const;
const READ_OP = {
  method: HttpMethod.Post,
  path: '/notifications/{id}/read',
  useCases: ['UC-10'],
  rules: ['BKG-NTF-001', 'BKG-AUTH-001'],
  errors: [HttpStatus.Unauthorized, HttpStatus.NotFound],
} as const;
const READ_ALL_OP = {
  method: HttpMethod.Post,
  path: '/notifications/read-all',
  useCases: ['UC-10'],
  rules: ['BKG-NTF-001'],
  errors: [HttpStatus.Unauthorized],
} as const;
const MAILS_OP = {
  method: HttpMethod.Get,
  path: '/test/mails',
  useCases: [],
  rules: [],
  errors: [HttpStatus.UnprocessableEntity],
  support: 'QA reads the e-mails the stub mailer sent: codes and notifications',
} as const;
const DESK_LIST_OP = {
  method: HttpMethod.Get,
  path: '/desk/bookings',
  useCases: ['UC-11'],
  rules: ['BKG-DESK-001', 'BKG-AUTH-001'],
  errors: [HttpStatus.Unauthorized, HttpStatus.Forbidden, HttpStatus.UnprocessableEntity],
} as const;
const DESK_CREATE_OP = {
  method: HttpMethod.Post,
  path: '/desk/bookings',
  useCases: ['UC-11'],
  rules: ['BKG-DESK-001', 'BKG-INV-001', 'BKG-AUTH-001'],
  errors: [
    HttpStatus.Unauthorized,
    HttpStatus.Forbidden,
    HttpStatus.Conflict,
    HttpStatus.UnprocessableEntity,
  ],
} as const;
const DESK_DECIDE_OP = {
  method: HttpMethod.Post,
  path: '/desk/bookings/{id}/decision',
  useCases: ['UC-11'],
  rules: ['BKG-DESK-001', 'BKG-LC-001'],
  errors: [
    HttpStatus.Unauthorized,
    HttpStatus.Forbidden,
    HttpStatus.NotFound,
    HttpStatus.Conflict,
    HttpStatus.UnprocessableEntity,
  ],
} as const;
const DESK_CHANGE_OP = {
  method: HttpMethod.Put,
  path: '/desk/bookings/{id}',
  useCases: ['UC-11'],
  rules: ['BKG-DESK-001', 'BKG-LC-002', 'BKG-INV-001'],
  errors: [
    HttpStatus.Unauthorized,
    HttpStatus.Forbidden,
    HttpStatus.NotFound,
    HttpStatus.Conflict,
    HttpStatus.UnprocessableEntity,
  ],
} as const;
const STAFF_LIST_OP = {
  method: HttpMethod.Get,
  path: '/admin/staff',
  useCases: ['UC-12'],
  rules: ['BKG-STAFF-001'],
  errors: [HttpStatus.Unauthorized, HttpStatus.Forbidden],
} as const;
const STAFF_ADD_OP = {
  method: HttpMethod.Post,
  path: '/admin/staff',
  useCases: ['UC-12'],
  rules: ['BKG-STAFF-001'],
  errors: [
    HttpStatus.Unauthorized,
    HttpStatus.Forbidden,
    HttpStatus.Conflict,
    HttpStatus.UnprocessableEntity,
  ],
} as const;
const STAFF_STATUS_OP = {
  method: HttpMethod.Post,
  path: '/admin/staff/status',
  useCases: ['UC-12'],
  rules: ['BKG-STAFF-001'],
  errors: [
    HttpStatus.Unauthorized,
    HttpStatus.Forbidden,
    HttpStatus.Conflict,
    HttpStatus.UnprocessableEntity,
  ],
} as const;
const REPORTS_OP = {
  method: HttpMethod.Get,
  path: '/admin/reports',
  useCases: ['UC-13'],
  rules: ['BKG-RPT-001'],
  errors: [HttpStatus.Unauthorized, HttpStatus.Forbidden, HttpStatus.UnprocessableEntity],
} as const;
const HOTEL_ADMIN_OP = {
  method: HttpMethod.Put,
  path: '/admin/hotels/{id}',
  useCases: ['UC-14'],
  rules: ['BKG-RES-003'],
  errors: [
    HttpStatus.Unauthorized,
    HttpStatus.Forbidden,
    HttpStatus.NotFound,
    HttpStatus.UnprocessableEntity,
  ],
} as const;
const TOKEN_OP = {
  method: HttpMethod.Post,
  path: '/auth/guest-token',
  useCases: ['UC-4'],
  rules: ['BKG-AUTH-002'],
  errors: [HttpStatus.UnprocessableEntity],
} as const;
const ROOMS_OP = {
  method: HttpMethod.Post,
  path: '/test/rooms',
  useCases: [],
  rules: [],
  errors: [HttpStatus.UnprocessableEntity],
  support: 'QA creates the rooms its black-box tests book',
} as const;
const USERS_OP = {
  method: HttpMethod.Post,
  path: '/test/users',
  useCases: [],
  rules: [],
  errors: [HttpStatus.UnprocessableEntity],
  support: 'QA creates a user of any role to sign in with (run-3, case 41)',
} as const;
const CLEANUP_OP = {
  method: HttpMethod.Post,
  path: '/test/cleanup',
  useCases: [],
  rules: [],
  errors: [HttpStatus.UnprocessableEntity],
  support: 'QA deletes for good what a test made, with its files (QA-DATA-07)',
} as const;
const SWEEP_OP = {
  method: HttpMethod.Post,
  path: '/test/sweep',
  useCases: [],
  rules: [],
  errors: [],
  support: 'QA deletes every leftover marked as test data after a run (QA-DATA-07)',
} as const;

/** A-01: the contract of contracts/openapi.yaml. "My bookings" is (wrongly) decided client-only: F-06 will hand it back. */
export const HOTEL_CONTRACT: ContractSummary = {
  version: '1.0.0',
  operations: [
    SEARCH_OP,
    BOOK_OP,
    CHANGE_OP,
    CANCEL_OP,
    POPULAR_OP,
    HOTEL_OP,
    HOTEL_OFFERS_OP,
    HOTELS_OP,
    DESTINATIONS_OP,
    REVIEW_OP,
    NOTIFICATIONS_OP,
    UNREAD_OP,
    READ_OP,
    READ_ALL_OP,
    DESK_LIST_OP,
    DESK_CREATE_OP,
    DESK_DECIDE_OP,
    DESK_CHANGE_OP,
    STAFF_LIST_OP,
    STAFF_ADD_OP,
    STAFF_STATUS_OP,
    REPORTS_OP,
    HOTEL_ADMIN_OP,
    TOKEN_OP,
    ROOMS_OP,
    USERS_OP,
    CLEANUP_OP,
    SWEEP_OP,
    MAILS_OP,
  ],
  clientOnly: [
    { useCase: 'UC-3', reason: 'The client keeps the bookings it created during the session' },
  ],
};

/** A-02: the amendment that resolves F-06's handback. */
export const HOTEL_CONTRACT_V1_1: ContractSummary = {
  version: '1.1.0',
  operations: [
    SEARCH_OP,
    BOOK_OP,
    CHANGE_OP,
    CANCEL_OP,
    POPULAR_OP,
    HOTEL_OP,
    HOTEL_OFFERS_OP,
    HOTELS_OP,
    DESTINATIONS_OP,
    REVIEW_OP,
    NOTIFICATIONS_OP,
    UNREAD_OP,
    READ_OP,
    READ_ALL_OP,
    DESK_LIST_OP,
    DESK_CREATE_OP,
    DESK_DECIDE_OP,
    DESK_CHANGE_OP,
    STAFF_LIST_OP,
    STAFF_ADD_OP,
    STAFF_STATUS_OP,
    REPORTS_OP,
    HOTEL_ADMIN_OP,
    TOKEN_OP,
    ROOMS_OP,
    USERS_OP,
    CLEANUP_OP,
    SWEEP_OP,
    MAILS_OP,
    {
      method: HttpMethod.Get,
      path: '/bookings/me',
      useCases: ['UC-3'],
      rules: ['BKG-LC-001', 'BKG-AUTH-001'],
      errors: [HttpStatus.Unauthorized],
    },
  ],
};

export const HOTEL_DATA_MODEL: DataModel = {
  entities: [
    {
      name: 'Hotel',
      fields: [
        'id',
        'name',
        'city',
        'country',
        'stars',
        'description',
        'amenities',
        'photos',
        'latitude',
        'longitude',
        'timeZone',
        'checkInTime',
      ],
    },
    {
      name: 'Room',
      fields: [
        'id',
        'hotelId',
        'name',
        'category',
        'rooms',
        'capacity',
        'areaM2',
        'features',
        'photos',
        'pricePerNight',
        'currency',
      ],
    },
    {
      name: 'Booking',
      fields: [
        'id',
        'roomId',
        'customerId',
        'stay daterange [checkIn, checkOut)',
        'guests',
        'status',
      ],
    },
    { name: 'Customer', fields: ['id', 'email'] },
    { name: 'Review', fields: ['id', 'bookingId', 'rating (1–5, null)', 'comment', 'createdAt'] },
    {
      name: 'BookingEvent',
      fields: ['id', 'bookingId', 'type', 'actorId', 'reason', 'createdAt', 'processedAt'],
    },
    { name: 'Notification', fields: ['id', 'eventId', 'userId', 'type', 'createdAt', 'readAt'] },
    {
      name: 'StaffMember',
      fields: ['id', 'email', 'firstName', 'lastName', 'role', 'hotelId', 'status', 'addedAt'],
    },
  ],
  constraints: [
    { name: 'ex_bookings_room_stay', kind: 'exclusion', rules: ['BKG-INV-001'] },
    { name: 'ck_bookings_guests_positive', kind: 'check', rules: ['BKG-INV-002'] },
    { name: 'uq_reviews_booking', kind: 'unique', rules: ['BKG-REV-001'] },
    { name: 'uq_notifications_event_user', kind: 'unique', rules: ['BKG-NTF-001'] },
    { name: 'uq_users_email', kind: 'unique', rules: ['BKG-STAFF-001'] },
  ],
};

// --- the backlog the analyst proposes in P-02 ----------------------------------------------

const buildBacklogItem = (
  i: Omit<BacklogItem, 'gate'> & { gate?: BacklogItem['gate'] }
): BacklogItem => ({
  gate: null,
  ...i,
});

export const HOTEL_BACKLOG: readonly BacklogItem[] = [
  buildBacklogItem({
    id: 'B-01',
    title: 'Room availability API',
    description:
      'Backend endpoint that lists the rooms a guest can book for a stay: enough capacity and no active booking overlapping the dates, with the price per night and for the whole stay. Invalid stays (past, too long, too far ahead) are rejected with 422 and the rule id. Includes the rooms table, its migration and a test-support route to seed rooms.',
    role: AgentRole.BackendAgent,
    kind: 'Read endpoint',
    dependsOn: [],
    acceptanceCriteria: [
      {
        id: 'AC-1',
        text: 'GET /room-offers lists rooms with enough capacity and no active booking overlapping the stay',
      },
      { id: 'AC-2', text: 'An invalid stay is rejected with 422 and the rule id' },
    ],
    domainRules: ['BKG-INV-001', 'BKG-INV-002', 'BKG-INV-003', 'BKG-INV-004'],
    covers: ['UC-1'],
    operations: [
      'GET /room-offers',
      'POST /test/rooms',
      'POST /test/users',
      'POST /test/cleanup',
      'POST /test/sweep',
    ],
  }),
  buildBacklogItem({
    id: 'B-02',
    title: 'Create a booking without overlaps',
    description:
      'Backend endpoint that books a free room for a customer; the booking waits for the hotel to confirm it. Two bookings of one room can never overlap, even when two requests arrive at the same moment: the database enforces it. Too many guests for the room is rejected. Also issues the guest token a customer books with.',
    role: AgentRole.BackendAgent,
    kind: 'Write endpoint',
    dependsOn: ['B-01'],
    acceptanceCriteria: [
      {
        id: 'AC-1',
        text: 'POST /bookings creates a REQUESTED booking owned by the customer (201)',
      },
      {
        id: 'AC-2',
        text: 'An overlapping stay is rejected with 409, also for two concurrent requests',
      },
      { id: 'AC-3', text: 'More guests than the room capacity is rejected with 422' },
    ],
    domainRules: ['BKG-INV-001', 'BKG-INV-002', 'BKG-LC-001', 'BKG-AUTH-002'],
    covers: ['UC-2', 'UC-4'],
    operations: ['POST /bookings', 'POST /auth/guest-token'],
  }),
  buildBacklogItem({
    id: 'F-01',
    title: 'App shell and hotel theme',
    description:
      'The visual base of the hotel site: colour tokens for light and dark themes, fonts and radii from the approved palette, and the layout shell (header, page container, toast outlet) every page sits in. A person approves the theme (gate theme) before the pages are built on it.',
    role: AgentRole.FrontendAgent,
    kind: 'Theme, tokens, layout shell',
    dependsOn: [],
    acceptanceCriteria: [
      {
        id: 'AC-1',
        text: 'Semantic colour tokens for light and dark themes come from the approved palette',
      },
      { id: 'AC-2', text: 'Layout shell provides the page container and the toast outlet' },
    ],
    domainRules: [],
    gate: ApprovalGate.Theme,
    covers: [],
  }),
  buildBacklogItem({
    id: 'F-02',
    title: 'Stay search page',
    description:
      'The start page of the site: guests pick check-in and check-out dates and the number of guests. A stay that breaks a rule (in the past, more than 30 nights, more than a year ahead) is explained next to the field and never searched.',
    role: AgentRole.FrontendAgent,
    kind: 'New routed screen',
    dependsOn: ['F-01'],
    acceptanceCriteria: [
      { id: 'AC-1', text: 'Guests choose check-in, check-out and party size' },
      { id: 'AC-2', text: 'An invalid stay is explained and never searched' },
    ],
    domainRules: ['BKG-INV-003', 'BKG-INV-004'],
    covers: ['UC-1'],
  }),
  buildBacklogItem({
    id: 'F-03',
    title: 'Room offers data service',
    description:
      'Frontend data service that asks the backend for free rooms of a valid stay (GET /room-offers) and maps the answer to what the page shows. No request is sent for an invalid stay.',
    role: AgentRole.FrontendAgent,
    kind: 'Reading data from the API',
    dependsOn: ['F-01', 'B-01'],
    acceptanceCriteria: [
      { id: 'AC-1', text: 'Offers are requested only for a valid stay and mapped to view models' },
    ],
    domainRules: ['BKG-INV-001'],
    covers: ['UC-1'],
  }),
  buildBacklogItem({
    id: 'F-04',
    title: 'Room offers list with filters',
    description:
      'The search results: one card per free room with its price per night and for the whole stay, filters, and clear loading, empty and error states.',
    role: AgentRole.FrontendAgent,
    kind: 'List with filters and cards',
    dependsOn: ['F-02', 'F-03'],
    acceptanceCriteria: [
      { id: 'AC-1', text: 'Each offer shows price per night and for the whole stay' },
      { id: 'AC-2', text: 'Loading, empty and error states are shown' },
    ],
    domainRules: ['BKG-INV-001', 'BKG-INV-002'],
    covers: ['UC-1'],
  }),
  buildBacklogItem({
    id: 'F-05',
    title: 'Booking status badge',
    description:
      'A small reusable badge that shows the state of a booking (confirmed, cancelled …) with a label and a tone, so colour is never the only signal.',
    role: AgentRole.FrontendAgent,
    kind: 'New presentational component',
    dependsOn: ['F-01'],
    acceptanceCriteria: [
      {
        id: 'AC-1',
        text: 'Each lifecycle state has a label and a tone; colour is never the only signal',
      },
    ],
    domainRules: ['BKG-LC-001'],
    covers: ['UC-3'],
  }),
  buildBacklogItem({
    id: 'Q-01',
    title: 'Acceptance tests: stay search and booking',
    description:
      'Black-box acceptance tests of the running product: every AC of the search and booking tasks through the API and the browser, and every domain rule as a scenario; the no-overlap rule as two parallel booking requests. Defects go back to the task that owns them.',
    role: AgentRole.QaAgent,
    kind: 'Acceptance suite',
    dependsOn: ['B-01', 'B-02', 'F-02', 'F-03', 'F-04'],
    verifies: ['B-01', 'B-02', 'F-02', 'F-03', 'F-04'],
    acceptanceCriteria: [
      {
        id: 'AC-1',
        text: 'Every AC of the verified tasks is covered by a black-box API or browser test',
      },
      {
        id: 'AC-2',
        text: 'Every domain rule of the verified tasks has a scenario test; the overlap rule as a parallel-request race',
      },
    ],
    domainRules: ['BKG-INV-001', 'BKG-INV-002', 'BKG-INV-003', 'BKG-INV-004'],
    covers: ['UC-1', 'UC-2'],
  }),
  buildBacklogItem({
    id: 'F-06',
    title: 'My bookings page',
    description:
      'Page where a signed-in customer sees their bookings with their state and only the actions allowed in that state.',
    role: AgentRole.FrontendAgent,
    kind: 'New routed screen',
    dependsOn: ['F-03', 'F-05'],
    acceptanceCriteria: [
      { id: 'AC-1', text: 'Customers see their bookings with status' },
      { id: 'AC-2', text: 'Only allowed actions are offered per state' },
    ],
    domainRules: ['BKG-LC-001', 'BKG-AUTH-001'],
    covers: ['UC-3'],
  }),
  buildBacklogItem({
    id: 'B-04',
    title: 'Change and cancel a booking',
    description:
      "Backend endpoints with which a customer changes (location, hotel, room, dates, guests) or cancels their own active booking until 2 hours before check-in in the hotel's time zone. A change is checked like a new booking with its own stay excluded and returns the booking to REQUESTED; a cancelled booking keeps its record and frees the room. Later, in a final state or for another customer's booking the request is rejected.",
    role: AgentRole.BackendAgent,
    kind: 'Write endpoint',
    dependsOn: ['B-02'],
    acceptanceCriteria: [
      {
        id: 'AC-1',
        text: 'PUT /bookings/{id} changes an own active booking to a free stay and returns it to REQUESTED',
      },
      {
        id: 'AC-2',
        text: 'POST /bookings/{id}/cancel moves an own active booking to CANCELLED and frees the room',
      },
      {
        id: 'AC-3',
        text: 'Less than 2 hours before check-in or in a final state the request is rejected with 409 and the rule id',
      },
    ],
    domainRules: ['BKG-INV-001', 'BKG-LC-001', 'BKG-LC-002', 'BKG-AUTH-001'],
    covers: ['UC-5'],
    operations: ['PUT /bookings/{id}', 'POST /bookings/{id}/cancel'],
  }),
  buildBacklogItem({
    id: 'B-05',
    title: 'Popular hotels API',
    description:
      'Public backend endpoint for the start page: the hotels with the most bookings of the last 30 days first (cancelled and rejected ones do not count), each with its city, stars, photo and the number of rooms free tonight. Includes the hotel columns and their migration.',
    role: AgentRole.BackendAgent,
    kind: 'Read endpoint',
    dependsOn: ['B-01'],
    acceptanceCriteria: [
      {
        id: 'AC-1',
        text: 'GET /popular-hotels ranks hotels by bookings of the last 30 days, then by name',
      },
      { id: 'AC-2', text: 'Each hotel shows the number of rooms free tonight' },
      { id: 'AC-3', text: 'A limit outside 1–12 is rejected with 422' },
    ],
    domainRules: ['BKG-HOME-001'],
    covers: ['UC-6'],
    operations: ['GET /popular-hotels'],
  }),
  buildBacklogItem({
    id: 'F-07',
    title: 'Start page with popular hotels',
    description:
      'The start page: a banner with the search and the most popular hotels as photo cards, each with its city, stars and the rooms free tonight in words; loading, empty and error states.',
    role: AgentRole.FrontendAgent,
    kind: 'New routed screen',
    dependsOn: ['F-01', 'B-05'],
    acceptanceCriteria: [
      { id: 'AC-1', text: 'The popular hotels are shown as cards in the order of the API' },
      { id: 'AC-2', text: 'Each card says how many rooms are free tonight' },
    ],
    domainRules: ['BKG-HOME-001'],
    covers: ['UC-6'],
  }),
  buildBacklogItem({
    id: 'F-08',
    title: 'Change or cancel a booking',
    description:
      'On the My bookings page a customer changes a booking in a form whose steps open in turn — location, guests and dates, hotel, room — each offering only what is free for the steps before it, or cancels it; both ask first in a dialog with two buttons. Neither action is offered less than 2 hours before check-in or in a final state.',
    role: AgentRole.FrontendAgent,
    kind: 'Cascading form',
    dependsOn: ['F-06', 'B-04'],
    acceptanceCriteria: [
      {
        id: 'AC-1',
        text: 'The steps open in turn and a changed earlier step resets the later ones',
      },
      {
        id: 'AC-2',
        text: 'Change and cancel are offered only for an active booking at least 2 hours before check-in',
      },
    ],
    domainRules: ['BKG-LC-001', 'BKG-LC-002'],
    covers: ['UC-5'],
  }),
  buildBacklogItem({
    id: 'B-06',
    title: "A hotel's details and its free rooms API",
    description:
      "Public backend endpoints of a hotel's page: the hotel's details (photos, description, amenities, coordinates) and its free rooms for a stay, filtered by rooms and category, each with the price per night and for the stay. Includes the hotel and room columns and their migration.",
    role: AgentRole.BackendAgent,
    kind: 'Read endpoint',
    dependsOn: ['B-01'],
    acceptanceCriteria: [
      { id: 'AC-1', text: 'GET /hotels/{id} returns the hotel details; an unknown id → 404' },
      {
        id: 'AC-2',
        text: 'GET /hotels/{id}/room-offers lists only free rooms that hold the party, total = nights × price per night',
      },
      { id: 'AC-3', text: 'An invalid stay is rejected with 422 and the rule id' },
    ],
    domainRules: ['BKG-RES-001', 'BKG-INV-001', 'BKG-INV-002', 'BKG-INV-003', 'BKG-INV-004'],
    covers: ['UC-7'],
    operations: ['GET /hotels/{id}', 'GET /hotels/{id}/room-offers'],
  }),
  buildBacklogItem({
    id: 'F-09',
    title: 'Hotel page',
    description:
      "The page of one hotel: its gallery, about with the amenities, the search of its free rooms and their cards; a room's details open in a dialog with the real Book — a visitor signs in first and returns to the same search, a customer gets a booking waiting for confirmation.",
    role: AgentRole.FrontendAgent,
    kind: 'New routed screen',
    dependsOn: ['F-01', 'B-06', 'B-02'],
    acceptanceCriteria: [
      { id: 'AC-1', text: "The page shows the hotel's gallery, about and amenities in words" },
      { id: 'AC-2', text: 'The search keeps the stay in the URL and never sends an invalid stay' },
      {
        id: 'AC-3',
        text: "A room's dialog books it; a visitor signs in first and returns to the same search",
      },
    ],
    domainRules: ['BKG-RES-001', 'BKG-INV-003', 'BKG-LC-001'],
    covers: ['UC-7'],
  }),
  buildBacklogItem({
    id: 'B-07',
    title: 'Hotels list API',
    description:
      'Public backend endpoints of the hotels list: the destinations (cities and hotels) and the hotels searched by destination, stay and guests, filtered by price, stars and amenities, sorted by popularity or price, in pages with the total; each hotel with its price from.',
    role: AgentRole.BackendAgent,
    kind: 'Read endpoint',
    dependsOn: ['B-06', 'B-05'],
    acceptanceCriteria: [
      {
        id: 'AC-1',
        text: 'GET /hotels lists only hotels with a free room for the stay and party, each from its cheapest such room',
      },
      {
        id: 'AC-2',
        text: 'Filters, sort and pages apply in one query; the total counts every match',
      },
      { id: 'AC-3', text: 'An invalid or unknown parameter is rejected with 422 naming the field' },
    ],
    domainRules: ['BKG-RES-002', 'BKG-INV-001', 'BKG-INV-002', 'BKG-INV-003'],
    covers: ['UC-8'],
    operations: ['GET /hotels', 'GET /destinations'],
  }),
  buildBacklogItem({
    id: 'F-10',
    title: 'Hotels list page',
    description:
      'The list of every hotel: the search by destination, the stay in one range calendar and guests; the filters, the sort and numbered pages, all in the URL; a card per hotel with its price from, whose View opens the hotel page with the same stay.',
    role: AgentRole.FrontendAgent,
    kind: 'New routed screen',
    dependsOn: ['F-01', 'B-07', 'F-09'],
    acceptanceCriteria: [
      { id: 'AC-1', text: 'Search, filters, sort and page live in the URL and survive a reload' },
      {
        id: 'AC-2',
        text: 'The count says the number of hotels with its plural; the pager moves between pages',
      },
      { id: 'AC-3', text: "A card's View opens the hotel page with the same stay and guests" },
    ],
    domainRules: ['BKG-RES-002', 'BKG-INV-003'],
    covers: ['UC-8'],
  }),
  buildBacklogItem({
    id: 'B-08',
    title: 'Review a completed stay API',
    description:
      "Backend endpoint with which a customer reviews their own completed booking once: stars and a comment, both optional, not both empty, never changed; one review per booking is a database constraint. The hotel's score becomes the mean of its reviews' stars, and a booking says whether it has a review.",
    role: AgentRole.BackendAgent,
    kind: 'Write endpoint',
    dependsOn: ['B-04', 'B-06'],
    acceptanceCriteria: [
      {
        id: 'AC-1',
        text: 'POST /bookings/{id}/review accepts one review of an own COMPLETED booking (201)',
      },
      {
        id: 'AC-2',
        text: 'Another state or a second review → 409 with the rule id, also for two concurrent requests',
      },
      {
        id: 'AC-3',
        text: "The hotel's score is the mean of its reviews' stars, 1–5 with one decimal",
      },
    ],
    domainRules: ['BKG-REV-001', 'BKG-LC-001', 'BKG-AUTH-001'],
    covers: ['UC-9'],
    operations: ['POST /bookings/{id}/review'],
  }),
  buildBacklogItem({
    id: 'F-11',
    title: 'Review dialog on a booking card',
    description:
      'In My bookings a completed booking without a review offers "Review": a dialog with the hotel, five stars, an apology at a low rating, an optional comment and Send; once sent a toast thanks the guest and the card says Review left.',
    role: AgentRole.FrontendAgent,
    kind: 'Dialog',
    dependsOn: ['F-06', 'B-08'],
    acceptanceCriteria: [
      {
        id: 'AC-1',
        text: 'Leave a review is offered only on a completed booking without a review',
      },
      { id: 'AC-2', text: 'Send is enabled once there are stars or a comment' },
      { id: 'AC-3', text: 'After sending, a toast thanks the guest and the card says Review left' },
    ],
    domainRules: ['BKG-REV-001', 'BKG-LC-001'],
    covers: ['UC-9'],
  }),
  buildBacklogItem({
    id: 'B-09',
    title: 'Booking events and notifications API',
    description:
      "Every booking change writes its event in the same transaction; a worker delivers it after the commit as one notification and one e-mail (the stub mailer) per recipient — the receptionists of the hotel for a customer's change, never the actor. Users read their own notifications, the unread count, and mark one or all read; QA reads the sent e-mails.",
    role: AgentRole.BackendAgent,
    kind: 'Owned resources and roles',
    dependsOn: ['B-04'],
    acceptanceCriteria: [
      { id: 'AC-1', text: 'A booking change and its event are written in one transaction' },
      {
        id: 'AC-2',
        text: 'The worker notifies each recipient once by notification and e-mail, also when the event is retried',
      },
      {
        id: 'AC-3',
        text: "GET /notifications returns only the user's own, newest first; another user's is 404",
      },
    ],
    domainRules: ['BKG-EVT-001', 'BKG-NTF-001', 'BKG-AUTH-001'],
    covers: ['UC-10'],
    operations: [
      'GET /notifications',
      'GET /notifications/unread-count',
      'POST /notifications/{id}/read',
      'POST /notifications/read-all',
      'GET /test/mails',
    ],
  }),
  buildBacklogItem({
    id: 'F-12',
    title: 'Notification bell',
    description:
      'A bell in the header for the customer and the receptionist only (an admin has none): the unread count as a badge, the list newest first with the type in words and an unread mark, "Прочитано" that marks them all read and "More" for the next page; an item opens its booking.',
    role: AgentRole.FrontendAgent,
    kind: 'Notifications',
    dependsOn: ['F-01', 'B-09'],
    acceptanceCriteria: [
      { id: 'AC-1', text: 'The badge shows the unread count, 9+ above 9, none at 0' },
      {
        id: 'AC-2',
        text: 'The list shows the newest first with the type in words and an unread mark',
      },
      { id: 'AC-3', text: 'Opening an item marks it read; "Прочитано" clears the count' },
    ],
    domainRules: ['BKG-NTF-001'],
    covers: ['UC-10'],
  }),
  buildBacklogItem({
    id: 'B-10',
    title: 'Front desk API',
    description:
      "Backend endpoints of the receptionist's page: the bookings of their own hotel filtered by period, room, state and guest; confirm, reject with a reason or ask to call; change and cancel by the owner's rules with the hotel fixed; create a booking for a customer by e-mail or for a visitor by name and phone, confirmed at once.",
    role: AgentRole.BackendAgent,
    kind: 'Owned resources and roles',
    dependsOn: ['B-04', 'B-09'],
    acceptanceCriteria: [
      {
        id: 'AC-1',
        text: "GET /desk/bookings lists only the receptionist's hotel; another hotel's booking is 404",
      },
      {
        id: 'AC-2',
        text: 'A decision on a booking in another state is 409; a rejection without a reason is 422',
      },
      {
        id: 'AC-3',
        text: 'A booking for a visitor or a customer starts CONFIRMED with exactly one of them',
      },
    ],
    domainRules: ['BKG-DESK-001', 'BKG-LC-001', 'BKG-LC-002', 'BKG-AUTH-001', 'BKG-INV-001'],
    covers: ['UC-11'],
    operations: [
      'GET /desk/bookings',
      'POST /desk/bookings',
      'POST /desk/bookings/{id}/decision',
      'PUT /desk/bookings/{id}',
    ],
  }),
  buildBacklogItem({
    id: 'F-13',
    title: 'Front desk page',
    description:
      'The receptionist\'s page: the filter, a card per booking with the period, room, guests and whom it is for, the actions by state, each asking first in a dialog with two buttons, and "Create" for a booking for a visitor or a customer.',
    role: AgentRole.FrontendAgent,
    kind: 'New routed screen',
    dependsOn: ['F-01', 'B-10', 'F-08'],
    acceptanceCriteria: [
      {
        id: 'AC-1',
        text: 'A card says whether the booking is for a customer or a visitor, with the name',
      },
      { id: 'AC-2', text: 'A new booking offers Confirm, with Reject and Ask to call in its menu' },
      {
        id: 'AC-3',
        text: 'Create a booking asks for a visitor name and phone or a customer e-mail',
      },
    ],
    domainRules: ['BKG-DESK-001', 'BKG-LC-001'],
    covers: ['UC-11'],
  }),
  buildBacklogItem({
    id: 'B-11',
    title: 'Staff accounts API',
    description:
      'Backend endpoints for admins: the staff list; adding a receptionist with a hotel or an admin by e-mail as invited, with a code by e-mail; blocking, unblocking and archiving many at once, never the last active admin or oneself.',
    role: AgentRole.BackendAgent,
    kind: 'Owned resources and roles',
    dependsOn: ['B-09'],
    acceptanceCriteria: [
      {
        id: 'AC-1',
        text: 'An added account is INVITED; a receptionist without a hotel is 422; an existing e-mail is 409',
      },
      {
        id: 'AC-2',
        text: 'A blocked account cannot sign in; the last active admin is never blocked or archived',
      },
    ],
    domainRules: ['BKG-STAFF-001'],
    covers: ['UC-12'],
    operations: ['GET /admin/staff', 'POST /admin/staff', 'POST /admin/staff/status'],
  }),
  buildBacklogItem({
    id: 'F-14',
    title: 'Staff page',
    description:
      'The staff page for admins: "Add", the tabs Staff and Archive, a table with selection, search, sort, a status filter and pages, and Block, Unblock and Archive, each asking first in a dialog with two buttons.',
    role: AgentRole.FrontendAgent,
    kind: 'New routed screen',
    dependsOn: ['F-01', 'B-11'],
    acceptanceCriteria: [
      { id: 'AC-1', text: 'An action is enabled only when it applies to every selected row' },
      { id: 'AC-2', text: 'Block, Unblock and Archive each ask first, naming the e-mails' },
    ],
    domainRules: ['BKG-STAFF-001'],
    covers: ['UC-12'],
  }),
  buildBacklogItem({
    id: 'B-12',
    title: 'Reports API',
    description:
      "Backend endpoint for admins: the staff report (per receptionist: confirmed, rejected, asked to call, created for guests) and the hotels report (bookings, nights, revenue, mean rating) for a period not later than today, in each hotel's time zone.",
    role: AgentRole.BackendAgent,
    kind: 'Read endpoint',
    dependsOn: ['B-10'],
    acceptanceCriteria: [
      {
        id: 'AC-1',
        text: 'The staff report counts the decisions of each receptionist in the period',
      },
      { id: 'AC-2', text: 'A period ending after today is 422; a receptionist gets 403' },
    ],
    domainRules: ['BKG-RPT-001'],
    covers: ['UC-13'],
    operations: ['GET /admin/reports'],
  }),
  buildBacklogItem({
    id: 'F-15',
    title: 'Reports page',
    description:
      'The reports page for admins: the hotel, the report type and the period, "Build", the table and "Download" as CSV; No data to show for a report with no booking or action in the period, even when its rows would be zeros.',
    role: AgentRole.FrontendAgent,
    kind: 'New routed screen',
    dependsOn: ['F-14', 'B-12'],
    acceptanceCriteria: [
      { id: 'AC-1', text: 'The period accepts no future dates' },
      { id: 'AC-2', text: 'The report shows as a table and downloads as CSV' },
    ],
    domainRules: ['BKG-RPT-001'],
    covers: ['UC-13'],
  }),
  buildBacklogItem({
    id: 'B-13',
    title: 'Hotels admin API',
    description:
      "Backend endpoint for admins: a hotel's fields, its time zone from the server's zones, its Google Maps link read into coordinates, its receptionists and its photos saved together.",
    role: AgentRole.BackendAgent,
    kind: 'Owned resources and roles',
    dependsOn: ['B-11'],
    acceptanceCriteria: [
      { id: 'AC-1', text: 'An unknown time zone or an unreadable map link is 422 at its field' },
      { id: 'AC-2', text: 'The fields and the photos are saved together or not at all' },
    ],
    domainRules: ['BKG-RES-003'],
    covers: ['UC-14'],
    operations: ['PUT /admin/hotels/{id}'],
  }),
  buildBacklogItem({
    id: 'F-16',
    title: 'Hotels admin page',
    description:
      "The hotel's form for admins: the time zone and the amenities chosen from lists, the Google Maps link, several photos at once and one Save at the end of the form.",
    role: AgentRole.FrontendAgent,
    kind: 'New routed screen',
    dependsOn: ['F-14', 'B-13'],
    acceptanceCriteria: [
      { id: 'AC-1', text: 'The time zone is chosen from a list, never typed' },
      { id: 'AC-2', text: 'One Save at the end saves the fields and the photos' },
    ],
    domainRules: ['BKG-RES-003'],
    covers: ['UC-14'],
  }),
];

/** A-02's impact analysis: the backend task the new operation needs. */
export const MY_BOOKINGS_API: BacklogItem = buildBacklogItem({
  id: 'B-03',
  title: 'My bookings API',
  description:
    "Backend endpoint that returns the bookings of the signed-in customer with their state; another customer's bookings are never returned, and a request without a valid token gets 401. Added by the contract amendment A-02.",
  role: AgentRole.BackendAgent,
  kind: 'Owned resources and roles',
  dependsOn: [],
  acceptanceCriteria: [
    {
      id: 'AC-1',
      text: 'GET /bookings/me returns only the bookings of the authenticated customer with their state',
    },
    { id: 'AC-2', text: 'Without a valid token the request is rejected with 401' },
  ],
  domainRules: ['BKG-LC-001', 'BKG-AUTH-001'],
  covers: ['UC-3'],
  operations: ['GET /bookings/me'],
});

/** A backlog item as the orchestrator turns it into a task. */
export const toTask = (i: BacklogItem): Task =>
  buildTask(
    {
      id: i.id,
      title: i.title,
      description: i.description,
      kind: i.kind,
      dependsOn: [...i.dependsOn],
      acceptanceCriteria: i.acceptanceCriteria.map(ac => ({ ...ac })),
      domainRules: [...i.domainRules],
      gate: i.gate,
      ...(i.covers.length ? { covers: [...i.covers] } : {}),
      ...(i.operations?.length ? { operations: [...i.operations] } : {}),
      ...(i.verifies ? { verifies: [...i.verifies] } : {}),
      ...(i.review !== undefined ? { review: i.review } : {}),
    },
    i.role
  );

/** The tasks P-02 creates once approved (tests and the validation runner start from them). */
export const HOTEL_TASKS: readonly Task[] = HOTEL_BACKLOG.map(toTask);

const text = 'frontend/src/app';
const SEARCH = `${text}/feature/stay-search`;
const HOME = `${text}/feature/home`;
const HOTEL = `${text}/feature/hotel`;
const HOTELS = `${text}/feature/hotels`;
const DESK = `${text}/feature/desk`;
const ADMIN = `${text}/feature/admin`;
const CHANGE = `${text}/feature/my-bookings/components/change-booking-form`;

// Paths are repository-relative; with a real workspace the Quality Service maps
// frontend/… onto the frontend root (the stack sandbox in the demo) and checks
// that every traced file exists and every domain rule is named by a test.
const BE = 'backend/src/features';
const BT = 'backend/test/features';

export const HOTEL_SCENARIOS: Readonly<Record<string, FakeScenario>> = {
  'B-01': {
    files: [
      { path: `${BE}/rooms/routes.ts` },
      { path: `${BE}/rooms/schemas.ts` },
      { path: `${BE}/rooms/service.ts` },
      { path: `${BE}/rooms/repository.ts` },
      { path: 'backend/src/core/stays.ts' },
      { path: 'backend/migrations/0001_rooms_and_bookings.ts' },
      { path: `${BT}/rooms/room-offers.test.ts` },
    ],
    endpoints: [{ method: HttpMethod.Get, path: '/room-offers', change: ArtifactChange.Added }],
    migrations: [
      { revision: '0001', path: 'backend/migrations/0001_rooms_and_bookings.ts', reversible: true },
    ],
    trace: {
      'AC-1': {
        code: [`${BE}/rooms/service.ts`, `${BE}/rooms/repository.ts`],
        tests: [`${BT}/rooms/room-offers.test.ts`],
      },
      'AC-2': { code: ['backend/src/core/stays.ts'], tests: [`${BT}/rooms/room-offers.test.ts`] },
    },
    rules: {
      'BKG-INV-001': [`${BE}/rooms/repository.ts`, `${BT}/rooms/room-offers.test.ts`],
      'BKG-INV-002': [`${BE}/rooms/repository.ts`, `${BT}/rooms/room-offers.test.ts`],
      'BKG-INV-003': ['backend/src/core/stays.ts', `${BT}/rooms/room-offers.test.ts`],
      'BKG-INV-004': ['backend/src/core/stays.ts', `${BT}/rooms/room-offers.test.ts`],
    },
  },
  'B-02': {
    files: [
      { path: `${BE}/bookings/routes.ts` },
      { path: `${BE}/bookings/schemas.ts` },
      { path: `${BE}/bookings/service.ts` },
      { path: `${BE}/bookings/repository.ts` },
      { path: 'backend/migrations/0002_bookings_no_overlap.ts' },
      { path: `${BT}/bookings/create-booking.test.ts` },
    ],
    endpoints: [{ method: HttpMethod.Post, path: '/bookings', change: ArtifactChange.Added }],
    migrations: [
      {
        revision: '0002',
        path: 'backend/migrations/0002_bookings_no_overlap.ts',
        reversible: true,
      },
    ],
    trace: {
      'AC-1': {
        code: [`${BE}/bookings/service.ts`, `${BE}/bookings/routes.ts`],
        tests: [`${BT}/bookings/create-booking.test.ts`],
      },
      'AC-2': {
        code: [`${BE}/bookings/service.ts`, 'backend/migrations/0002_bookings_no_overlap.ts'],
        tests: [`${BT}/bookings/create-booking.test.ts`],
      },
      'AC-3': {
        code: [`${BE}/bookings/service.ts`],
        tests: [`${BT}/bookings/create-booking.test.ts`],
      },
    },
    rules: {
      'BKG-INV-001': [
        'backend/migrations/0002_bookings_no_overlap.ts',
        `${BT}/bookings/create-booking.test.ts`,
      ],
      'BKG-INV-002': [`${BE}/bookings/service.ts`, `${BT}/bookings/create-booking.test.ts`],
      'BKG-LC-001': [`${BE}/bookings/service.ts`, `${BT}/bookings/create-booking.test.ts`],
      'BKG-AUTH-002': [`${BE}/bookings/schemas.ts`, `${BT}/bookings/create-booking.test.ts`],
    },
  },
  'F-01': {
    files: [
      { path: 'frontend/src/styles.css' },
      { path: `${text}/core/theme/app-preset.ts` },
      { path: `${text}/app.ts` },
    ],
    trace: {
      'AC-1': {
        code: ['frontend/src/styles.css', `${text}/core/theme/app-preset.ts`],
        tests: [`${text}/app.spec.ts`],
      },
      'AC-2': { code: [`${text}/app.ts`], tests: [`${text}/app.spec.ts`] },
    },
  },
  'F-02': {
    files: [
      { path: `${SEARCH}/stay-search-page.ts`, template: 'tpl-feature-page' },
      { path: `${text}/shared/helpers/countNights.ts` },
      { path: `${text}/shared/validators/stay-range.validator.ts` },
    ],
    trace: {
      'AC-1': {
        code: [`${SEARCH}/stay-search-page.ts`],
        tests: [`${SEARCH}/stay-search-page.spec.ts`],
      },
      'AC-2': {
        code: [`${text}/shared/validators/stay-range.validator.ts`],
        tests: [`${text}/shared/validators/stay-range.validator.spec.ts`],
      },
    },
    rules: {
      'BKG-INV-003': [
        `${text}/shared/validators/stay-range.validator.ts`,
        `${text}/shared/validators/stay-range.validator.spec.ts`,
      ],
      'BKG-INV-004': [
        `${text}/shared/helpers/countNights.ts`,
        `${text}/shared/helpers/countNights.spec.ts`,
      ],
    },
  },
  'F-03': {
    files: [
      {
        path: `${SEARCH}/services/room-offers-service/room-offers-service.ts`,
        template: 'tpl-feature-service',
      },
      { path: `${SEARCH}/models/room-offers.endpoints.ts`, template: 'tpl-feature-service' },
    ],
    trace: {
      'AC-1': {
        code: [`${SEARCH}/services/room-offers-service/room-offers-service.ts`],
        tests: [`${SEARCH}/services/room-offers-service/room-offers-service.spec.ts`],
      },
    },
    rules: {
      'BKG-INV-001': [
        `${SEARCH}/services/room-offers-service/room-offers-service.ts`,
        `${SEARCH}/services/room-offers-service/room-offers-service.spec.ts`,
      ],
    },
  },
  'F-04': {
    files: [
      {
        path: `${SEARCH}/components/room-offer-filter/room-offer-filter.ts`,
        template: 'tpl-list-filter-card',
      },
      {
        path: `${SEARCH}/components/room-offer-list/room-offer-list.ts`,
        template: 'tpl-list-filter-card',
      },
      {
        path: `${SEARCH}/components/room-offer-card/room-offer-card.ts`,
        template: 'tpl-list-filter-card',
      },
    ],
    trace: {
      'AC-1': {
        code: [`${SEARCH}/components/room-offer-card/room-offer-card.ts`],
        tests: [`${SEARCH}/components/room-offer-card/room-offer-card.spec.ts`],
      },
      'AC-2': {
        code: [`${SEARCH}/components/room-offer-list/room-offer-list.ts`],
        tests: [`${SEARCH}/components/room-offer-list/room-offer-list.spec.ts`],
      },
    },
    // The reviewer finds what no gate checks: the card counts nights in UTC instead of the hotel zone.
    reviews: {
      1: {
        verdict: ReviewVerdict.RequestChanges,
        findings: [
          {
            severity: FindingSeverity.Blocking,
            file: `${SEARCH}/components/room-offer-card/room-offer-card.ts`,
            rule: 'BKG-INV-004',
            acId: 'AC-1',
            message:
              'The stay total counts nights from UTC dates; use countNights() so nights are counted in the hotel time zone',
          },
        ],
      },
    },
    rules: {
      'BKG-INV-001': [
        `${SEARCH}/components/room-offer-list/room-offer-list.ts`,
        `${SEARCH}/components/room-offer-list/room-offer-list.spec.ts`,
      ],
      'BKG-INV-002': [
        `${SEARCH}/components/room-offer-filter/room-offer-filter.ts`,
        `${SEARCH}/components/room-offer-filter/room-offer-filter.spec.ts`,
      ],
    },
  },
  'F-05': {
    files: [
      {
        path: `${text}/shared/ui/booking-status-badge/booking-status-badge.ts`,
        template: 'tpl-presentational-component',
      },
    ],
    trace: {
      'AC-1': {
        code: [`${text}/shared/ui/booking-status-badge/booking-status-badge.ts`],
        tests: [`${text}/shared/ui/booking-status-badge/booking-status-badge.spec.ts`],
      },
    },
    rules: {
      'BKG-LC-001': [
        `${text}/shared/ui/booking-status-badge/booking-status-badge.ts`,
        `${text}/shared/ui/booking-status-badge/booking-status-badge.spec.ts`,
      ],
    },
  },
  'Q-01': {
    files: [
      { path: 'qa/support/fixtures.ts' },
      { path: 'qa/support/dates.ts' },
      { path: 'qa/api/room-offers.spec.ts' },
      { path: 'qa/api/bookings.spec.ts' },
      { path: 'qa/e2e/stay-search.page.ts' },
      { path: 'qa/e2e/stay-search.spec.ts' },
    ],
    qaTests: {
      'B-01': ['qa/api/room-offers.spec.ts'],
      'B-02': ['qa/api/bookings.spec.ts'],
      'F-02': ['qa/e2e/stay-search.spec.ts'],
      'F-03': ['qa/e2e/stay-search.spec.ts'],
      'F-04': ['qa/e2e/stay-search.spec.ts'],
    },
    trace: {
      'AC-1': {
        code: ['qa/support/fixtures.ts', 'qa/support/dates.ts'],
        tests: [
          'qa/api/room-offers.spec.ts',
          'qa/api/bookings.spec.ts',
          'qa/e2e/stay-search.spec.ts',
        ],
      },
      'AC-2': { code: ['qa/support/fixtures.ts'], tests: ['qa/api/bookings.spec.ts'] },
    },
    rules: {
      'BKG-INV-001': ['qa/api/bookings.spec.ts'],
      'BKG-INV-002': ['qa/api/room-offers.spec.ts'],
      'BKG-INV-003': ['qa/api/room-offers.spec.ts', 'qa/e2e/stay-search.spec.ts'],
      'BKG-INV-004': ['qa/api/room-offers.spec.ts'],
    },
    // The first run finds the race the backend's own tests missed; the re-run after the fix is clean.
    defectsByAttempt: {
      1: [
        {
          id: 'D-1',
          taskId: 'B-02',
          acId: 'AC-2',
          ruleId: 'BKG-INV-001',
          test: 'B-02 AC-2: two parallel bookings of the same stay — exactly one succeeds',
          title: 'Two parallel bookings of the same free stay both succeed',
          steps: [
            'Create a free room through the API',
            'Send 2 parallel POST /bookings for the same stay',
          ],
          expected: 'one 201 and one 409 with rule BKG-INV-001',
          actual: 'two 201 responses; the room is double-booked',
        },
      ],
    },
  },
  'F-06': {
    // The approved contract has no "my bookings" operation: hand back to the architect.
    handback: {
      to: AgentRole.SolutionArchitect,
      reason:
        'ApiContract has no GET /bookings/me for the current customer (AC-1): UC-3 cannot be client-only across sessions',
      refs: ['AC-1', 'UC-3', 'GET /bookings/me'],
    },
    files: [
      { path: `${text}/feature/my-bookings/my-bookings-page.ts`, template: 'tpl-feature-page' },
      {
        path: `${text}/feature/my-bookings/services/my-bookings-service/my-bookings-service.ts`,
        template: 'tpl-feature-service',
      },
    ],
    trace: {
      'AC-1': {
        code: [
          `${text}/feature/my-bookings/services/my-bookings-service/my-bookings-service.ts`,
          `${text}/feature/my-bookings/my-bookings-page.ts`,
        ],
        tests: [`${text}/feature/my-bookings/my-bookings-page.spec.ts`],
      },
      'AC-2': {
        code: [`${text}/feature/my-bookings/my-bookings-page.ts`],
        tests: [`${text}/feature/my-bookings/my-bookings-page.spec.ts`],
      },
    },
    rules: {
      'BKG-LC-001': [
        `${text}/feature/my-bookings/my-bookings-page.ts`,
        `${text}/feature/my-bookings/my-bookings-page.spec.ts`,
      ],
      'BKG-AUTH-001': [
        `${text}/feature/my-bookings/my-bookings-page.ts`,
        `${text}/feature/my-bookings/my-bookings-page.spec.ts`,
      ],
    },
  },
  'B-03': {
    files: [
      { path: `${BE}/bookings/routes.ts` },
      { path: `${BE}/bookings/service.ts` },
      { path: `${BE}/bookings/repository.ts` },
      { path: `${BT}/bookings/my-bookings.test.ts` },
    ],
    endpoints: [{ method: HttpMethod.Get, path: '/bookings/me', change: ArtifactChange.Added }],
    trace: {
      'AC-1': {
        code: [`${BE}/bookings/service.ts`, `${BE}/bookings/repository.ts`],
        tests: [`${BT}/bookings/my-bookings.test.ts`],
      },
      'AC-2': { code: [`${BE}/bookings/routes.ts`], tests: [`${BT}/bookings/my-bookings.test.ts`] },
    },
    rules: {
      'BKG-LC-001': [`${BE}/bookings/service.ts`, `${BT}/bookings/my-bookings.test.ts`],
      'BKG-AUTH-001': [`${BE}/bookings/repository.ts`, `${BT}/bookings/my-bookings.test.ts`],
    },
  },
  'B-04': {
    files: [
      { path: `${BE}/bookings/routes.ts` },
      { path: `${BE}/bookings/schemas.ts` },
      { path: `${BE}/bookings/service.ts` },
      { path: `${BE}/bookings/repository.ts` },
      { path: 'backend/src/core/change-window.ts' },
      { path: `${BT}/bookings/change-booking.test.ts` },
    ],
    endpoints: [
      { method: HttpMethod.Put, path: '/bookings/{id}', change: ArtifactChange.Added },
      { method: HttpMethod.Post, path: '/bookings/{id}/cancel', change: ArtifactChange.Added },
    ],
    trace: {
      'AC-1': {
        code: [`${BE}/bookings/service.ts`, `${BE}/bookings/repository.ts`],
        tests: [`${BT}/bookings/change-booking.test.ts`],
      },
      'AC-2': {
        code: [`${BE}/bookings/service.ts`, `${BE}/bookings/routes.ts`],
        tests: [`${BT}/bookings/change-booking.test.ts`],
      },
      'AC-3': {
        code: ['backend/src/core/change-window.ts', `${BE}/bookings/service.ts`],
        tests: [`${BT}/bookings/change-booking.test.ts`],
      },
    },
    rules: {
      'BKG-INV-001': [`${BE}/bookings/repository.ts`, `${BT}/bookings/change-booking.test.ts`],
      'BKG-LC-001': [`${BE}/bookings/service.ts`, `${BT}/bookings/change-booking.test.ts`],
      'BKG-LC-002': ['backend/src/core/change-window.ts', `${BT}/bookings/change-booking.test.ts`],
      'BKG-AUTH-001': [`${BE}/bookings/repository.ts`, `${BT}/bookings/change-booking.test.ts`],
    },
  },
  'B-05': {
    files: [
      { path: `${BE}/hotels/routes.ts` },
      { path: `${BE}/hotels/schemas.ts` },
      { path: `${BE}/hotels/service.ts` },
      { path: `${BE}/hotels/repository.ts` },
      { path: 'backend/migrations/0003_hotels.ts' },
      { path: `${BT}/hotels/popular-hotels.test.ts` },
    ],
    endpoints: [{ method: HttpMethod.Get, path: '/popular-hotels', change: ArtifactChange.Added }],
    migrations: [{ revision: '0003', path: 'backend/migrations/0003_hotels.ts', reversible: true }],
    trace: {
      'AC-1': {
        code: [`${BE}/hotels/repository.ts`],
        tests: [`${BT}/hotels/popular-hotels.test.ts`],
      },
      'AC-2': {
        code: [`${BE}/hotels/repository.ts`],
        tests: [`${BT}/hotels/popular-hotels.test.ts`],
      },
      'AC-3': { code: [`${BE}/hotels/schemas.ts`], tests: [`${BT}/hotels/popular-hotels.test.ts`] },
    },
    rules: {
      'BKG-HOME-001': [`${BE}/hotels/repository.ts`, `${BT}/hotels/popular-hotels.test.ts`],
    },
  },
  'F-07': {
    files: [
      { path: `${HOME}/home-page.ts`, template: 'tpl-hero-banner' },
      {
        path: `${HOME}/components/popular-hotels/popular-hotels.ts`,
        template: 'tpl-showcase-grid',
      },
      {
        path: `${HOME}/services/popular-hotels-service/popular-hotels-service.ts`,
        template: 'tpl-feature-service',
      },
    ],
    trace: {
      'AC-1': {
        code: [
          `${HOME}/services/popular-hotels-service/popular-hotels-service.ts`,
          `${HOME}/components/popular-hotels/popular-hotels.ts`,
        ],
        tests: [`${HOME}/components/popular-hotels/popular-hotels.spec.ts`],
      },
      'AC-2': {
        code: [`${HOME}/components/popular-hotels/popular-hotels.ts`],
        tests: [`${HOME}/components/popular-hotels/popular-hotels.spec.ts`],
      },
    },
    rules: {
      'BKG-HOME-001': [
        `${HOME}/components/popular-hotels/popular-hotels.ts`,
        `${HOME}/components/popular-hotels/popular-hotels.spec.ts`,
      ],
    },
  },
  'F-08': {
    files: [
      { path: `${CHANGE}/change-booking-form.ts`, template: 'tpl-cascade-form' },
      { path: `${text}/shared/helpers/canChangeBooking.ts` },
    ],
    trace: {
      'AC-1': {
        code: [`${CHANGE}/change-booking-form.ts`],
        tests: [`${CHANGE}/change-booking-form.spec.ts`],
      },
      'AC-2': {
        code: [`${text}/shared/helpers/canChangeBooking.ts`],
        tests: [`${text}/shared/helpers/canChangeBooking.spec.ts`],
      },
    },
    rules: {
      'BKG-LC-001': [
        `${text}/shared/helpers/canChangeBooking.ts`,
        `${text}/shared/helpers/canChangeBooking.spec.ts`,
      ],
      'BKG-LC-002': [
        `${text}/shared/helpers/canChangeBooking.ts`,
        `${text}/shared/helpers/canChangeBooking.spec.ts`,
      ],
    },
  },
  'B-06': {
    files: [
      { path: `${BE}/hotels/routes.ts` },
      { path: `${BE}/hotels/schemas.ts` },
      { path: `${BE}/hotels/service.ts` },
      { path: `${BE}/hotels/repository.ts` },
      { path: 'backend/migrations/0004_hotel_details.ts' },
      { path: `${BT}/hotels/hotel-page.test.ts` },
    ],
    endpoints: [
      { method: HttpMethod.Get, path: '/hotels/{id}', change: ArtifactChange.Added },
      { method: HttpMethod.Get, path: '/hotels/{id}/room-offers', change: ArtifactChange.Added },
    ],
    migrations: [
      { revision: '0004', path: 'backend/migrations/0004_hotel_details.ts', reversible: true },
    ],
    trace: {
      'AC-1': {
        code: [`${BE}/hotels/service.ts`, `${BE}/hotels/routes.ts`],
        tests: [`${BT}/hotels/hotel-page.test.ts`],
      },
      'AC-2': {
        code: [`${BE}/hotels/repository.ts`, `${BE}/hotels/service.ts`],
        tests: [`${BT}/hotels/hotel-page.test.ts`],
      },
      'AC-3': { code: ['backend/src/core/stays.ts'], tests: [`${BT}/hotels/hotel-page.test.ts`] },
    },
    rules: {
      'BKG-RES-001': [`${BE}/hotels/service.ts`, `${BT}/hotels/hotel-page.test.ts`],
      'BKG-INV-001': [`${BE}/hotels/repository.ts`, `${BT}/hotels/hotel-page.test.ts`],
      'BKG-INV-002': [`${BE}/hotels/repository.ts`, `${BT}/hotels/hotel-page.test.ts`],
      'BKG-INV-003': ['backend/src/core/stays.ts', `${BT}/hotels/hotel-page.test.ts`],
      'BKG-INV-004': ['backend/src/core/stays.ts', `${BT}/hotels/hotel-page.test.ts`],
    },
  },
  'F-09': {
    files: [
      { path: `${HOTEL}/hotel-page.ts`, template: 'tpl-detail-overview' },
      { path: `${text}/shared/ui/photo-gallery/photo-gallery.ts`, template: 'tpl-photo-gallery' },
      { path: `${HOTEL}/components/room-search/room-search.ts`, template: 'tpl-filter-bar' },
      {
        path: `${HOTEL}/components/room-dialog/room-dialog.ts`,
        template: 'tpl-modal-dialog',
      },
      {
        path: `${HOTEL}/services/hotel-service/hotel-service.ts`,
        template: 'tpl-feature-service',
      },
    ],
    trace: {
      'AC-1': {
        code: [`${HOTEL}/hotel-page.ts`, `${text}/shared/ui/photo-gallery/photo-gallery.ts`],
        tests: [`${HOTEL}/hotel-page.spec.ts`],
      },
      'AC-2': {
        code: [`${HOTEL}/components/room-search/room-search.ts`],
        tests: [`${HOTEL}/components/room-search/room-search.spec.ts`],
      },
      'AC-3': {
        code: [`${HOTEL}/components/room-dialog/room-dialog.ts`],
        tests: [`${HOTEL}/components/room-dialog/room-dialog.spec.ts`],
      },
    },
    rules: {
      'BKG-RES-001': [`${HOTEL}/hotel-page.ts`, `${HOTEL}/hotel-page.spec.ts`],
      'BKG-INV-003': [
        `${HOTEL}/components/room-search/room-search.ts`,
        `${HOTEL}/components/room-search/room-search.spec.ts`,
      ],
      'BKG-LC-001': [
        `${HOTEL}/components/room-dialog/room-dialog.ts`,
        `${HOTEL}/components/room-dialog/room-dialog.spec.ts`,
      ],
    },
  },
  'B-07': {
    files: [
      { path: `${BE}/hotels/routes.ts` },
      { path: `${BE}/hotels/schemas.ts` },
      { path: `${BE}/hotels/service.ts` },
      { path: `${BE}/hotels/repository.ts` },
      { path: `${BT}/hotels/hotels-list.test.ts` },
    ],
    endpoints: [
      { method: HttpMethod.Get, path: '/hotels', change: ArtifactChange.Added },
      { method: HttpMethod.Get, path: '/destinations', change: ArtifactChange.Added },
    ],
    trace: {
      'AC-1': { code: [`${BE}/hotels/repository.ts`], tests: [`${BT}/hotels/hotels-list.test.ts`] },
      'AC-2': { code: [`${BE}/hotels/repository.ts`], tests: [`${BT}/hotels/hotels-list.test.ts`] },
      'AC-3': { code: [`${BE}/hotels/schemas.ts`], tests: [`${BT}/hotels/hotels-list.test.ts`] },
    },
    rules: {
      'BKG-RES-002': [`${BE}/hotels/repository.ts`, `${BT}/hotels/hotels-list.test.ts`],
      'BKG-INV-001': [`${BE}/hotels/repository.ts`, `${BT}/hotels/hotels-list.test.ts`],
      'BKG-INV-002': [`${BE}/hotels/repository.ts`, `${BT}/hotels/hotels-list.test.ts`],
      'BKG-INV-003': ['backend/src/core/stays.ts', `${BT}/hotels/hotels-list.test.ts`],
    },
  },
  'F-10': {
    files: [
      { path: `${HOTELS}/hotels-page.ts`, template: 'tpl-search-panel' },
      {
        path: `${text}/shared/ui/date-range-field/date-range-field.ts`,
        template: 'tpl-date-range-field',
      },
      { path: `${text}/shared/ui/listing-card/listing-card.ts`, template: 'tpl-listing-grid' },
      {
        path: `${HOTELS}/services/hotels-service/hotels-service.ts`,
        template: 'tpl-feature-service',
      },
    ],
    trace: {
      'AC-1': { code: [`${HOTELS}/hotels-page.ts`], tests: [`${HOTELS}/hotels-page.spec.ts`] },
      'AC-2': { code: [`${HOTELS}/hotels-page.ts`], tests: [`${HOTELS}/hotels-page.spec.ts`] },
      'AC-3': {
        code: [`${text}/shared/ui/listing-card/listing-card.ts`],
        tests: [`${text}/shared/ui/listing-card/listing-card.spec.ts`],
      },
    },
    rules: {
      'BKG-RES-002': [`${HOTELS}/hotels-page.ts`, `${HOTELS}/hotels-page.spec.ts`],
      'BKG-INV-003': [
        `${text}/shared/ui/date-range-field/date-range-field.ts`,
        `${text}/shared/ui/date-range-field/date-range-field.spec.ts`,
      ],
    },
  },
  'B-08': {
    files: [
      { path: `${BE}/reviews/routes.ts` },
      { path: `${BE}/reviews/schemas.ts` },
      { path: `${BE}/reviews/service.ts` },
      { path: `${BE}/reviews/repository.ts` },
      { path: 'backend/migrations/0005_reviews.ts' },
      { path: `${BT}/reviews/review-stay.test.ts` },
    ],
    endpoints: [
      { method: HttpMethod.Post, path: '/bookings/{id}/review', change: ArtifactChange.Added },
    ],
    migrations: [
      { revision: '0005', path: 'backend/migrations/0005_reviews.ts', reversible: true },
    ],
    trace: {
      'AC-1': {
        code: [`${BE}/reviews/service.ts`, `${BE}/reviews/routes.ts`],
        tests: [`${BT}/reviews/review-stay.test.ts`],
      },
      'AC-2': {
        code: [`${BE}/reviews/service.ts`, 'backend/migrations/0005_reviews.ts'],
        tests: [`${BT}/reviews/review-stay.test.ts`],
      },
      'AC-3': {
        code: [`${BE}/reviews/repository.ts`],
        tests: [`${BT}/reviews/review-stay.test.ts`],
      },
    },
    rules: {
      'BKG-REV-001': ['backend/migrations/0005_reviews.ts', `${BT}/reviews/review-stay.test.ts`],
      'BKG-LC-001': [`${BE}/reviews/service.ts`, `${BT}/reviews/review-stay.test.ts`],
      'BKG-AUTH-001': [`${BE}/reviews/repository.ts`, `${BT}/reviews/review-stay.test.ts`],
    },
  },
  'F-11': {
    files: [
      { path: `${text}/shared/ui/review-dialog/review-dialog.ts`, template: 'tpl-review-dialog' },
      { path: `${text}/feature/my-bookings/my-bookings-page.ts` },
    ],
    trace: {
      'AC-1': {
        code: [`${text}/feature/my-bookings/my-bookings-page.ts`],
        tests: [`${text}/feature/my-bookings/my-bookings-page.spec.ts`],
      },
      'AC-2': {
        code: [`${text}/shared/ui/review-dialog/review-dialog.ts`],
        tests: [`${text}/shared/ui/review-dialog/review-dialog.spec.ts`],
      },
      'AC-3': {
        code: [`${text}/feature/my-bookings/my-bookings-page.ts`],
        tests: [`${text}/feature/my-bookings/my-bookings-page.spec.ts`],
      },
    },
    rules: {
      'BKG-REV-001': [
        `${text}/shared/ui/review-dialog/review-dialog.ts`,
        `${text}/shared/ui/review-dialog/review-dialog.spec.ts`,
      ],
      'BKG-LC-001': [
        `${text}/feature/my-bookings/my-bookings-page.ts`,
        `${text}/feature/my-bookings/my-bookings-page.spec.ts`,
      ],
    },
  },
  'B-09': {
    files: [
      { path: `${BE}/notifications/routes.ts` },
      { path: `${BE}/notifications/schemas.ts` },
      { path: `${BE}/notifications/service.ts` },
      { path: `${BE}/notifications/repository.ts` },
      { path: 'backend/src/core/outbox.ts' },
      { path: 'backend/src/core/mailer.ts' },
      { path: 'backend/migrations/0006_events_notifications.ts' },
      { path: `${BT}/notifications/notifications.test.ts` },
    ],
    endpoints: [
      { method: HttpMethod.Get, path: '/notifications', change: ArtifactChange.Added },
      { method: HttpMethod.Get, path: '/notifications/unread-count', change: ArtifactChange.Added },
      { method: HttpMethod.Post, path: '/notifications/{id}/read', change: ArtifactChange.Added },
      { method: HttpMethod.Post, path: '/notifications/read-all', change: ArtifactChange.Added },
      { method: HttpMethod.Get, path: '/test/mails', change: ArtifactChange.Added },
    ],
    migrations: [
      {
        revision: '0006',
        path: 'backend/migrations/0006_events_notifications.ts',
        reversible: true,
      },
    ],
    trace: {
      'AC-1': {
        code: [`${BE}/bookings/service.ts`, 'backend/src/core/outbox.ts'],
        tests: [`${BT}/notifications/notifications.test.ts`],
      },
      'AC-2': {
        code: ['backend/src/core/outbox.ts', `${BE}/notifications/service.ts`],
        tests: [`${BT}/notifications/notifications.test.ts`],
      },
      'AC-3': {
        code: [`${BE}/notifications/repository.ts`],
        tests: [`${BT}/notifications/notifications.test.ts`],
      },
    },
    rules: {
      'BKG-EVT-001': ['backend/src/core/outbox.ts', `${BT}/notifications/notifications.test.ts`],
      'BKG-NTF-001': [
        'backend/migrations/0006_events_notifications.ts',
        `${BT}/notifications/notifications.test.ts`,
      ],
      'BKG-AUTH-001': [
        `${BE}/notifications/repository.ts`,
        `${BT}/notifications/notifications.test.ts`,
      ],
    },
  },
  'F-12': {
    files: [
      {
        path: `${text}/shared/ui/notification-bell/notification-bell.ts`,
        template: 'tpl-notification-bell',
      },
      {
        path: `${text}/core/notifications/notifications-service/notifications-service.ts`,
        template: 'tpl-feature-service',
      },
      { path: `${text}/core/layout/shell-layout/shell-layout.html` },
    ],
    trace: {
      'AC-1': {
        code: [`${text}/shared/ui/notification-bell/notification-bell.ts`],
        tests: [`${text}/shared/ui/notification-bell/notification-bell.spec.ts`],
      },
      'AC-2': {
        code: [`${text}/shared/ui/notification-bell/notification-bell.ts`],
        tests: [`${text}/shared/ui/notification-bell/notification-bell.spec.ts`],
      },
      'AC-3': {
        code: [`${text}/core/notifications/notifications-service/notifications-service.ts`],
        tests: [`${text}/core/notifications/notifications-service/notifications-service.spec.ts`],
      },
    },
    rules: {
      'BKG-NTF-001': [
        `${text}/shared/ui/notification-bell/notification-bell.ts`,
        `${text}/shared/ui/notification-bell/notification-bell.spec.ts`,
      ],
    },
  },
  'B-10': {
    files: [
      { path: `${BE}/desk/routes.ts` },
      { path: `${BE}/desk/schemas.ts` },
      { path: `${BE}/desk/service.ts` },
      { path: `${BE}/desk/repository.ts` },
      { path: 'backend/migrations/0007_desk_bookings.ts' },
      { path: `${BT}/desk/desk-bookings.test.ts` },
    ],
    endpoints: [
      { method: HttpMethod.Get, path: '/desk/bookings', change: ArtifactChange.Added },
      { method: HttpMethod.Post, path: '/desk/bookings', change: ArtifactChange.Added },
      {
        method: HttpMethod.Post,
        path: '/desk/bookings/{id}/decision',
        change: ArtifactChange.Added,
      },
      { method: HttpMethod.Put, path: '/desk/bookings/{id}', change: ArtifactChange.Added },
    ],
    migrations: [
      { revision: '0007', path: 'backend/migrations/0007_desk_bookings.ts', reversible: true },
    ],
    trace: {
      'AC-1': { code: [`${BE}/desk/repository.ts`], tests: [`${BT}/desk/desk-bookings.test.ts`] },
      'AC-2': { code: [`${BE}/desk/service.ts`], tests: [`${BT}/desk/desk-bookings.test.ts`] },
      'AC-3': {
        code: [`${BE}/desk/service.ts`, 'backend/migrations/0007_desk_bookings.ts'],
        tests: [`${BT}/desk/desk-bookings.test.ts`],
      },
    },
    rules: {
      'BKG-DESK-001': [`${BE}/desk/service.ts`, `${BT}/desk/desk-bookings.test.ts`],
      'BKG-LC-001': [`${BE}/desk/service.ts`, `${BT}/desk/desk-bookings.test.ts`],
      'BKG-LC-002': ['backend/src/core/change-window.ts', `${BT}/desk/desk-bookings.test.ts`],
      'BKG-AUTH-001': [`${BE}/desk/repository.ts`, `${BT}/desk/desk-bookings.test.ts`],
      'BKG-INV-001': [`${BE}/desk/repository.ts`, `${BT}/desk/desk-bookings.test.ts`],
    },
  },
  'F-13': {
    files: [
      { path: `${DESK}/desk-page.ts`, template: 'tpl-record-grid' },
      {
        path: `${DESK}/components/desk-booking-dialog/desk-booking-dialog.ts`,
        template: 'tpl-modal-dialog',
      },
      { path: `${DESK}/services/desk-service/desk-service.ts`, template: 'tpl-feature-service' },
    ],
    trace: {
      'AC-1': { code: [`${DESK}/desk-page.ts`], tests: [`${DESK}/desk-page.spec.ts`] },
      'AC-2': { code: [`${DESK}/desk-page.ts`], tests: [`${DESK}/desk-page.spec.ts`] },
      'AC-3': {
        code: [`${DESK}/components/desk-booking-dialog/desk-booking-dialog.ts`],
        tests: [`${DESK}/components/desk-booking-dialog/desk-booking-dialog.spec.ts`],
      },
    },
    rules: {
      'BKG-DESK-001': [`${DESK}/desk-page.ts`, `${DESK}/desk-page.spec.ts`],
      'BKG-LC-001': [`${DESK}/desk-page.ts`, `${DESK}/desk-page.spec.ts`],
    },
  },
  'B-11': {
    files: [
      { path: `${BE}/staff/routes.ts` },
      { path: `${BE}/staff/schemas.ts` },
      { path: `${BE}/staff/service.ts` },
      { path: `${BE}/staff/repository.ts` },
      { path: 'backend/migrations/0008_staff.ts' },
      { path: `${BT}/staff/staff.test.ts` },
    ],
    endpoints: [
      { method: HttpMethod.Get, path: '/admin/staff', change: ArtifactChange.Added },
      { method: HttpMethod.Post, path: '/admin/staff', change: ArtifactChange.Added },
      { method: HttpMethod.Post, path: '/admin/staff/status', change: ArtifactChange.Added },
    ],
    migrations: [{ revision: '0008', path: 'backend/migrations/0008_staff.ts', reversible: true }],
    trace: {
      'AC-1': { code: [`${BE}/staff/service.ts`], tests: [`${BT}/staff/staff.test.ts`] },
      'AC-2': { code: [`${BE}/staff/service.ts`], tests: [`${BT}/staff/staff.test.ts`] },
    },
    rules: {
      'BKG-STAFF-001': ['backend/migrations/0008_staff.ts', `${BT}/staff/staff.test.ts`],
    },
  },
  'F-14': {
    files: [
      { path: `${ADMIN}/staff/staff-page.ts`, template: 'tpl-data-table' },
      {
        path: `${ADMIN}/staff/services/staff-service/staff-service.ts`,
        template: 'tpl-feature-service',
      },
    ],
    trace: {
      'AC-1': {
        code: [`${ADMIN}/staff/staff-page.ts`],
        tests: [`${ADMIN}/staff/staff-page.spec.ts`],
      },
      'AC-2': {
        code: [`${ADMIN}/staff/staff-page.ts`],
        tests: [`${ADMIN}/staff/staff-page.spec.ts`],
      },
    },
    rules: {
      'BKG-STAFF-001': [`${ADMIN}/staff/staff-page.ts`, `${ADMIN}/staff/staff-page.spec.ts`],
    },
  },
  'B-12': {
    files: [
      { path: `${BE}/reports/routes.ts` },
      { path: `${BE}/reports/schemas.ts` },
      { path: `${BE}/reports/service.ts` },
      { path: `${BE}/reports/repository.ts` },
      { path: `${BT}/reports/reports.test.ts` },
    ],
    endpoints: [{ method: HttpMethod.Get, path: '/admin/reports', change: ArtifactChange.Added }],
    trace: {
      'AC-1': { code: [`${BE}/reports/repository.ts`], tests: [`${BT}/reports/reports.test.ts`] },
      'AC-2': { code: [`${BE}/reports/schemas.ts`], tests: [`${BT}/reports/reports.test.ts`] },
    },
    rules: {
      'BKG-RPT-001': [`${BE}/reports/repository.ts`, `${BT}/reports/reports.test.ts`],
    },
  },
  'F-15': {
    files: [
      { path: `${ADMIN}/reports/reports-page.ts`, template: 'tpl-data-table' },
      {
        path: `${ADMIN}/reports/services/reports-service/reports-service.ts`,
        template: 'tpl-feature-service',
      },
    ],
    trace: {
      'AC-1': {
        code: [`${ADMIN}/reports/reports-page.ts`],
        tests: [`${ADMIN}/reports/reports-page.spec.ts`],
      },
      'AC-2': {
        code: [`${ADMIN}/reports/reports-page.ts`],
        tests: [`${ADMIN}/reports/reports-page.spec.ts`],
      },
    },
    rules: {
      'BKG-RPT-001': [`${ADMIN}/reports/reports-page.ts`, `${ADMIN}/reports/reports-page.spec.ts`],
    },
  },
  'B-13': {
    files: [
      { path: `${BE}/admin-hotels/routes.ts` },
      { path: `${BE}/admin-hotels/schemas.ts` },
      { path: `${BE}/admin-hotels/service.ts` },
      { path: `${BT}/admin-hotels/admin-hotels.test.ts` },
    ],
    endpoints: [
      { method: HttpMethod.Put, path: '/admin/hotels/{id}', change: ArtifactChange.Added },
    ],
    trace: {
      'AC-1': {
        code: [`${BE}/admin-hotels/schemas.ts`],
        tests: [`${BT}/admin-hotels/admin-hotels.test.ts`],
      },
      'AC-2': {
        code: [`${BE}/admin-hotels/service.ts`],
        tests: [`${BT}/admin-hotels/admin-hotels.test.ts`],
      },
    },
    rules: {
      'BKG-RES-003': [`${BE}/admin-hotels/service.ts`, `${BT}/admin-hotels/admin-hotels.test.ts`],
    },
  },
  'F-16': {
    files: [
      { path: `${ADMIN}/hotels/hotels-admin-page.ts`, template: 'tpl-feature-page' },
      {
        path: `${ADMIN}/hotels/services/hotels-admin-service/hotels-admin-service.ts`,
        template: 'tpl-feature-service',
      },
    ],
    trace: {
      'AC-1': {
        code: [`${ADMIN}/hotels/hotels-admin-page.ts`],
        tests: [`${ADMIN}/hotels/hotels-admin-page.spec.ts`],
      },
      'AC-2': {
        code: [`${ADMIN}/hotels/hotels-admin-page.ts`],
        tests: [`${ADMIN}/hotels/hotels-admin-page.spec.ts`],
      },
    },
    rules: {
      'BKG-RES-003': [
        `${ADMIN}/hotels/hotels-admin-page.ts`,
        `${ADMIN}/hotels/hotels-admin-page.spec.ts`,
      ],
    },
  },
  // --- baseline: analyst and architect ---
  'P-01': {
    files: [],
    artifacts: [{ type: ArtifactType.ProductSpec, path: 'docs/product/specification.md' }],
    specification: HOTEL_SPECIFICATION,
    trace: {
      'AC-1': { code: ['docs/product/specification.md'], tests: [] },
      'AC-2': { code: ['docs/product/specification.md'], tests: [] },
      'AC-3': { code: ['docs/product/specification.md'], tests: [] },
    },
  },
  'A-01': {
    files: [],
    artifacts: [
      { type: ArtifactType.Architecture, path: 'docs/architecture/architecture.md' },
      { type: ArtifactType.DataModel, path: 'docs/architecture/data-model.md' },
      { type: ArtifactType.ApiContract, path: 'contracts/openapi.yaml' },
    ],
    contract: HOTEL_CONTRACT,
    dataModel: HOTEL_DATA_MODEL,
    trace: {
      'AC-1': { code: ['contracts/openapi.yaml'], tests: [] },
      'AC-2': { code: ['contracts/openapi.yaml', 'docs/architecture/data-model.md'], tests: [] },
    },
    // The first draft checks overlaps in the service ("read, then write"): rule-enforcement rejects it.
    attempts: {
      1: {
        dataModel: {
          ...HOTEL_DATA_MODEL,
          constraints: HOTEL_DATA_MODEL.constraints.filter(
            constraint => constraint.kind !== 'exclusion'
          ),
        },
      },
    },
  },
  'P-02': {
    files: [],
    artifacts: [{ type: ArtifactType.Backlog, path: 'docs/product/backlog.md' }],
    backlog: HOTEL_BACKLOG,
    trace: {
      'AC-1': { code: ['docs/product/backlog.md'], tests: [] },
      'AC-2': { code: ['docs/product/backlog.md'], tests: [] },
    },
  },
  'D-01': {
    files: [
      { path: 'frontend/public/brand/logo.svg' },
      { path: 'frontend/public/brand/favicon.svg' },
      { path: 'docs/brand/brand.md' },
    ],
    artifacts: [{ type: ArtifactType.Brand, path: 'docs/brand/brand.md' }],
    brand: {
      name: 'Hotel Booking',
      palette: { primary: '#1f4e79', accent: '#c9822b', neutral: '#5f6b76', background: '#ffffff' },
      fonts: { heading: 'Montserrat', body: 'Inter' },
      logo: 'frontend/public/brand/logo.svg',
      favicon: 'frontend/public/brand/favicon.svg',
      icons: [
        { use: 'search rooms', primeIcon: 'search' },
        { use: 'my bookings', primeIcon: 'calendar' },
        { use: 'sign out', primeIcon: 'sign-out' },
      ],
      surfaces: [
        {
          name: 'page',
          theme: ThemeMode.Light,
          background: 'background',
          colours: {
            [ColourRole.Text]: 'neutral',
            [ColourRole.Link]: 'primary',
            [ColourRole.Primary]: 'primary',
            [ColourRole.TextInverse]: '#ffffff',
          },
        },
      ],
      harmony: { scheme: HarmonyScheme.Complementary },
      notes: 'Deep blue for trust, warm amber for calls to action.',
    },
    trace: {
      'AC-1': {
        code: ['frontend/public/brand/logo.svg', 'frontend/public/brand/favicon.svg'],
        tests: [],
      },
      'AC-2': { code: ['docs/brand/brand.md'], tests: [] },
      'AC-3': { code: ['docs/brand/brand.md'], tests: [] },
    },
  },
  // Follow-up of F-06's handback (created by the orchestrator as A-02).
  'A-02': {
    files: [],
    artifacts: [{ type: ArtifactType.ApiContract, path: 'contracts/openapi.yaml' }],
    contract: HOTEL_CONTRACT_V1_1,
    dataModel: HOTEL_DATA_MODEL,
    backlog: [MY_BOOKINGS_API],
    trace: { 'AC-1': { code: ['contracts/openapi.yaml'], tests: [] } },
  },
};

/** One task per executor role fails a gate on its first attempt → REWORK with the diagnostics → passes. */
/**
 * The baseline as if P-01, A-01 and P-02 had been approved: their results and
 * artifact versions (for the validation runner and tests that start from the backlog).
 */
export function buildApprovedBaseline(): { results: AgentResult[]; artifacts: ArtifactVersion[] } {
  const results: AgentResult[] = HOTEL_BASELINE.map(otherTask => {
    const scenario = HOTEL_SCENARIOS[otherTask.id];
    return {
      taskId: otherTask.id,
      runId: `R-${otherTask.id}-1`,
      status: AgentStatus.Completed,
      summary: 'approved baseline',
      changedFiles: (scenario.artifacts ?? []).map(ref => ({
        path: ref.path,
        change: FileChange.Added,
      })),
      acTrace: otherTask.acceptanceCriteria.map(ac => ({
        acId: ac.id,
        status: AcCoverage.Covered,
        code: scenario.trace?.[ac.id]?.code ?? [],
        tests: [],
      })),
      selfCheck: [],
      ...(scenario.artifacts ? { artifacts: scenario.artifacts } : {}),
      ...(scenario.specification ? { specification: scenario.specification } : {}),
      ...(scenario.contract ? { contract: scenario.contract } : {}),
      ...(scenario.dataModel ? { dataModel: scenario.dataModel } : {}),
      ...(scenario.backlog ? { backlog: scenario.backlog } : {}),
    };
  });
  const artifacts = results.flatMap(result =>
    (result.artifacts ?? []).map(ref => ({
      id: `${ref.type}@1`,
      type: ref.type,
      path: ref.path,
      version: 1,
      taskId: result.taskId,
      runId: result.runId,
      createdAt: readTimestamp(),
    }))
  );
  return { results, artifacts };
}

export const HOTEL_SCRIPTED_FAILURES: Readonly<Record<string, ScriptedFailure>> = {
  'F-02': {
    attempts: [1],
    gate: 'tests',
    detail: 'AC-1: expected the error message to be shown on submit',
  },
  'B-02': {
    attempts: [1],
    gate: 'tests',
    detail:
      "AC-2: 'AC-2: parallel requests for the same stay book once [BKG-INV-001]' — expected [201, 409], got [201, 500]: error 23P01 of ex_bookings_room_stay is not translated (BE-ERR-04)",
  },
};
