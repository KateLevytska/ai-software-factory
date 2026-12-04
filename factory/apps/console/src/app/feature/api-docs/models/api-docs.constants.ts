/** Text of the API docs page (FE-TEXT-01). */
export const API_DOCS_TEXT = {
  title: 'API docs',
  lead: 'The backend API from the approved contract. Try a request on the running product: the Factory sends it to the backend of Product preview.',
  file: 'Contract',
  reload: 'Reload',
  loading: 'Reading the contract…',
  failed: 'The orchestrator did not answer. Is it running?',
  outdated:
    'The running orchestrator is older than the console and has no API docs yet: restart it.',
  backendRunning: 'Requests go to',
  backendDown: 'The backend is not running: start it in Product preview to send requests.',
  openPreview: 'Product preview',
  token: 'Bearer token',
  tokenHint:
    'For operations that need a signed-in user: the token a sign-in or registration returns.',
  tokenPlaceholder: 'paste the session token',
  operations: 'operations',
  empty: 'The contract has no operations yet.',
  parameters: 'Parameters',
  required: 'required',
  body: 'Request body',
  responses: 'Responses',
  send: 'Send',
  sending: 'Sending…',
  response: 'Response',
  secured: 'needs sign-in',
  sendFailed: 'The request could not be sent:',
  ms: 'ms',
  readyOnly: 'Only what runs now',
  readiness: 'Built',
  schemas: 'Schemas',
  schemasLead: 'The models of the contract: what each request sends and each response returns.',
  field: 'Field',
  type: 'Type',
  notes: 'Limits and meaning',
  values: 'Values',
  bodySchema: 'Body',
} as const;

/** Colour of an HTTP method; the method name is always shown too. */
export const METHOD_TONE: Readonly<Record<string, string>> = {
  GET: 'bg-info-soft',
  POST: 'bg-success-soft',
  PUT: 'bg-warning-soft',
  PATCH: 'bg-warning-soft',
  DELETE: 'bg-error-soft',
};

/** Colour of a response by its status class (2xx, 4xx, 5xx); the status is always shown too. */
export const STATUS_CLASS_TONE: Readonly<Record<number, string>> = {
  1: 'bg-success-soft',
  2: 'bg-success-soft',
  3: 'bg-success-soft',
  4: 'bg-warning-soft',
  5: 'bg-error-soft',
};
