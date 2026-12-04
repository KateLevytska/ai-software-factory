#!/usr/bin/env node
// The agent supplies its candidate result on stdin; no task state or run database is changed.
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import {
  checkTaskCandidate,
  type PreflightRequest,
} from '../apps/orchestrator/src/quality/task-preflight.ts';
import type { AgentResult } from '../apps/orchestrator/src/runtime/provider.ts';

const { values } = parseArgs({ options: { request: { type: 'string' } } });
if (!values.request) throw new Error('--request is required');
const data = JSON.parse(readFileSync(values.request, 'utf8')) as PreflightRequest;
const result = JSON.parse(readFileSync(0, 'utf8')) as AgentResult;
const report = await checkTaskCandidate(data, result);
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
process.exitCode = report.passed ? 0 : 1;
