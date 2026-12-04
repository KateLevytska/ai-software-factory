// What a stack profile says about a run's files: the scope it may change and its test files.
import type { StackProfile } from '../gate-config.ts';
import type { ScopeRules, TestMatcher } from '../gates.ts';

export const readScope = (stack: StackProfile): ScopeRules => ({
  root: stack.root,
  protectedFiles: stack.protectedFiles,
  generatedPrefixes: [],
});

export const readTestMatcher =
  (stack: StackProfile): TestMatcher =>
  path =>
    stack.testFilePattern.test(path);
