// After the whole run (QA-DATA-07): test support sweeps every leftover marked as test data —
// names starting "QA ", e-mails of the test domain — so a failed test's data does not pile up.
// The sweep deletes the test data of every run on the product, so it runs only when this run is
// the only one: QA_SWEEP_AFTER_RUN=1. The Factory runs several suites at once and leaves it off
// (run-8: a finished suite deleted the users of a suite still running); each test still deletes
// what it made through the `made` fixture.
// The stack's file, protected: suites register it, they do not change it.
/** The one prefix of test support (/test/…), the same in the contract, the backend and QA. */
const SWEEP_PATH = 'test/sweep';
const SWEEP_SWITCH = 'QA_SWEEP_AFTER_RUN';
const SWEEP_ON = '1';
const NOT_FOUND = 404;

const addSlash = (url: string): string => (url.endsWith('/') ? url : `${url}/`);

/** Calls the product's sweep, when switched on; a product without test support yet has nothing to sweep. */
export default async function sweepTestData(): Promise<void> {
  const apiUrl = process.env['API_URL'];
  if (!apiUrl || process.env[SWEEP_SWITCH] !== SWEEP_ON) return;
  const response = await fetch(new URL(SWEEP_PATH, addSlash(apiUrl)), { method: 'POST' });
  if (response.status === NOT_FOUND) {
    console.warn('no test-support sweep (POST /test/sweep): test data may be left behind');
    return;
  }
  if (!response.ok)
    throw new Error(`the sweep of test data failed: ${response.status} ${SWEEP_PATH}`);
  console.log(`test data swept (${SWEEP_PATH}): ${await response.text()}`);
}
