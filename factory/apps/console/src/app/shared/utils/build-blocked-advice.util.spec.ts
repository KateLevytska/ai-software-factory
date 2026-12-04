import { describe, it, expect } from 'vitest';
import { buildBlockedAdvice } from './build-blocked-advice.util';

describe('blockedAdvice', () => {
  it('says in plain words what happened and what to do, keeping the technical reason', () => {
    const gates = buildBlockedAdvice(
      'quality gates still failing after 2 automatic rework(s): output-contract: /backlog/0/description is not allowed'
    );
    expect(gates.what).toContain('did not pass its automatic checks');
    expect(gates.advice).toContain('without a comment');
    expect(gates.detail).toContain('output-contract');
    expect(buildBlockedAdvice('the product is not running (Product preview)').advice).toContain(
      'Product preview'
    );
    expect(buildBlockedAdvice(null).what).toBe('The agent could not finish this task.');
    expect(
      buildBlockedAdvice(
        'design review still finds differences after 2 automatic rework(s): Design review: the button is outlined'
      ).what
    ).toContain('The designer still finds differences');
    expect(
      buildBlockedAdvice(
        'the approved design still needs changes after 3 attempt(s): Design review: the stars read at 2.4:1'
      ).what
    ).toContain('in the approved design itself');
  });

  it('tells an environment stop apart: no rework spent, resume re-runs the checks', () => {
    const env = buildBlockedAdvice(
      'environment (checks): migrations: TypeError [ERR_UNKNOWN_FILE_EXTENSION] — Docker is not running: start Docker Desktop'
    );
    expect(env.what).toContain("environment failed, not the agent's code");
    expect(env.advice).toContain('without a new agent run');
    expect(
      buildBlockedAdvice(
        'environment (testing): the product is not running (Product preview): frontend: port 4201'
      ).what
    ).toContain('environment');
  });

  it('shows what the agent said about why it stopped', () => {
    const stopped = buildBlockedAdvice(
      'the agent stopped: The test database holds a stale migration history; a person must reset hotel_test.'
    );
    expect(stopped.what).toBe('The agent stopped and says why.');
    expect(stopped.explanation).toBe(
      'The test database holds a stale migration history; a person must reset hotel_test.'
    );
    expect(
      buildBlockedAdvice('handback to solution-architect: the contract lacks GET /bookings/me')
        .explanation
    ).toBe('the contract lacks GET /bookings/me');
    expect(buildBlockedAdvice('agent failed').explanation).toBeNull();
  });
});
