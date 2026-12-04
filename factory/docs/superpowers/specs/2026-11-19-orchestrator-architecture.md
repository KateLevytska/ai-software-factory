# Orchestrator architecture refactor (run-3, cases 56–67)

Goal: the Factory's own code follows the rules it enforces on agents — names, nesting ≤ 2 (blocks and
functions), complexity ≤ 10, ≤ 3 parameters, no nested ternaries, no magic values, enums for closed sets,
pure functions, logic in services/classes with encapsulation, shared behaviour in a base class.
`npm run lint` in apps/orchestrator is the measure (0 findings).

## Module map (apps/orchestrator/src)

| Module | Responsibility | From |
| --- | --- | --- |
| `orchestrator/orchestrator.ts` | Facade: public API (start, pause, decide, createTask, setPriority, setEffort, approval, snapshot) composing the parts | old God class (2300 lines) |
| `orchestrator/orchestrator-part.ts` | Base class `OrchestratorPart`: deps, `TaskKernel` (apply δ, publish, requireTask, transitionPolicy, relatedTasks, roleOfRun, nextId), access to the other parts | — |
| `orchestrator/scheduler.ts` | running flag, tick, idle, recover, provider limit, active runs | start/pause/tick/trackIdle/recover |
| `orchestrator/human-decisions.ts` | decide, answers, waivers, approval, brand decisions | applyDecision… |
| `orchestrator/backlog-service.ts` | createTask, kinds, priority, effort, materialize backlog, handbacks, defects, completion | createTask… |
| `orchestrator/task-runner.ts` | execute a task: workspace, agent run, events | execute/runAgent |
| `orchestrator/validation-step.ts` | gates, waivers, environment healing | validate/evaluate |
| `orchestrator/review-step.ts` | reviewer runs | review… |
| `orchestrator/testing-step.ts` | QA verification, deferrals | test… |
| `orchestrator/integration.ts` | commit, merge, API types, pull requests | commit/integrate… |
| `orchestrator/snapshot-view.ts` | snapshot, approval card | snapshot/approval |
| `orchestrator/orchestrator.constants.ts` | tables: reviewer of role, priority rank, event status, correctable states | constants |
| `reports/*` | approval facts/view, PR body, task timings (class `TaskTimings`) | reports.ts — done |
| `runtime/shell-policy.ts` | shell tokenizer, path/network/read-only policy (class `ToolPolicy`) | claude-provider.ts — done |
| `runtime/claude-provider.ts` + `runtime/claude/*` | provider (230 lines); `RoleDefinitions` (agent.md), `AgentPrompt` (system and task prompt by section), `SessionHooks` (policy, Factory Node, lint on save), `SessionTranscript` (SDK messages → progress events, usage per response), `repository-files` (git status), `sdk` (SDK types, lazy load) | claude-provider.ts (700 lines, `run()` complexity 67) |
| `runtime/agent-values.ts` | enums of what an agent reports: `AgentStatus`, `ProgressType`, `ToolOutcome`, `FileChange`, `ArtifactChange`, `AcCoverage`, `VerificationOutcome`, `FindingSeverity`, `ReviewVerdict` | string unions in provider.ts |
| `runtime/fake-provider.ts` + `runtime/fake/*` | `FakeProvider` picks the scenario; `FakeRun` (one run: skills, look, write or fix, self-checks, handback, ask, review); `fake-results` (result builders, QA verdicts); `fake-provider.config.ts` (self-checks, first look, token figures) | fake-provider.ts (`run()` complexity 45) |
| `runtime/environment.ts` + `runtime/environment/*` | `ProductEnvironment` facade; `DatabaseRepair` (one step per method), `LocalProcesses` (ports, listeners, terminate), `ReportBuilder`, `product-files` (.env, DATABASE_URL, compose name) | environment.ts (`database()` complexity 32) |
| `quality/gates.ts` + `quality/gates/*` | one module per gate; trace gates as classes on a `TraceCheck` base (`AcTraceCheck`, `DomainTraceCheck`, `VerificationTraceCheck`), `DefectEvidenceCheck`, `CoverageCheck`; `verdict.ts` (pass/fail/judgeProblems) | gates.ts (520 lines) |
| `quality/consistency-gates.ts` + `quality/consistency/*` | factory knowledge, specification, backlog (`DependencyGraph`, `BacklogItemCheck`), contract (`RuleEnforcementCheck`), review (`ReviewEvidenceCheck`), brand (`BrandFiles`) | consistency-gates.ts (505 lines) |
| `quality/quality-service.ts` + `quality/service/*` | `BaseQualityService` (validation, contract, trace, scripted failure) → `ScriptedQualityService`, `WorkspaceQualityService`, `ArtifactQualityService` (consistency judges by `GateId`); `GateEvaluation` (one evaluation: skip reasons, data gates, suites, commands); `WorkspaceFiles`; `suite-verdict` | quality-service.ts (836 lines) |
| `quality/gate-config.ts` | `GateKind`, `GateId` enums; `GateReader`; placeholders by table | — |
| `quality/json-schema.ts`, `yaml-lite.ts`, `junit.ts` | `SchemaValidator` (one method per keyword group), `YamlReader`, `TestOutcome` enum | one function each (complexity 47 / 18) |
| `domain/state-machine.ts` + `transition-input.ts` | `TransitionType`, `EnvironmentPhase` enums; `TaskTransition` class (one method per input, `reject` for the shared rework limit); arrival states as tables | `transition()` complexity 81 |
| `context/*` | `ContextBuilder`; `FactoryKnowledge` (agent.md, skill indexes, domain skills by `metadata.rules`/`metadata.layers` — case 67); `context-source` (`ContextLayer` enum, token budgets) | `DOMAIN_SKILLS_BY_RULE` table |
| `preview/product-preview.ts` + `preview/preview/*` | `ProductPreview` facade; `PreviewServer` (one dev server: state, log, process); `preview-processes` | product-preview.ts |
| `composition/*`, `factory.ts` | `FactoryBuilder` (seed, quality, worktrees, API types, provider, policy); `project-config`; `factory.config.ts` (limits); `BaselineSource`, `IsolationMode` enums | createFactory (complexity 81) |
| `api/http-status.ts` | `HttpStatus` enum | numbers |

Status (2026-11-20): `npm run lint` 0 findings (from ~280), with `@typescript-eslint/no-magic-numbers` added; every function and method name starts with a verb (`tools/rename-symbols.mjs` renamed 115 through the TypeScript language service: store `tasks()` → `listTasks()`, `whenIdle()` → `waitUntilIdle()`, `transition()` → `applyTransition()`, gates `acTraceGate` → `checkAcTrace` …); tests 129/129. Earlier: reports ✓, shell-policy ✓, enums in contracts/orchestrator/console ✓, orchestrator split ✓ (facade 161 lines; parts extend `OrchestratorPart`; `orchestrator-part.ts` holds `Pipeline`, `OrchestratorParts`, `StepRun`).  Old God class kept in `_to_delete/orchestrator-god-class.ts`.
