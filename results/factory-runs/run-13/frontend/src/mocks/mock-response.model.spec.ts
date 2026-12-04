import { describe, it, expect } from 'vitest';
import { buildProblem } from './mock-response.model';

describe('buildProblem', () => {
  it('F-02 AC-3: answers with the problem body of the contract', () => {
    expect(buildProblem(401, 'Unauthorized', 'The session has ended.')).toEqual({
      status: 401,
      body: { title: 'Unauthorized', status: 401, detail: 'The session has ended.' },
    });
  });
});
