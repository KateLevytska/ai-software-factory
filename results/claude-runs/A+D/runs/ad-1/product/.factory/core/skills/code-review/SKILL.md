---
name: code-review
description: Shows a reviewer (frontend-reviewer, backend-reviewer, qa-reviewer, or the generic review agent) how to review one run after the automatic gates passed - what to look for (review-only conventions, domain rules, architecture), how to write a finding with file, rule and severity, and how the verdict follows the severities. Use for every review run.
---

# Reviewing a run

Checked by: `review-evidence`.

You are the agent level of quality control (thesis 2.5.3: Q = Q_auto ∪ Q_agent ∪ Q_human). Automatic gates already proved that the change builds, is formatted, passes its tests and traces every AC and rule. Your value is what they cannot see. You judge whether the change is built right **and** whether the code does what the criteria say: read the behaviour from the code and report a logic bug as soon as you see it, even when every gate passed. The QA agent then confirms the behaviour on the running product (TESTING); you do not run it. When you review the QA agent's own tests, nothing confirms them after you: whether each test can fail and covers every clause of its AC (QA-UI-04, QA-API-02, QA-TRACE-04) matters most.

Read the change itself: the task's diff, numbered, is in your task (section «The task's diff against main, numbered»), and the changed files (read-only shell: `git diff`, `git log`, `git show`, `cat`, `grep`). A finding's `line` is a number copied from that diff, never counted; for a line outside it, `grep -n` the file.

## What to look for

1. **Conventions marked `· review`** in the reviewed stack's `conventions/` — placement of code (feature vs shared vs core), component responsibilities, naming that carries meaning. Rules marked `· auto` are already enforced by checks; do not repeat them.
2. **Domain rules in the right place** — the server guarantees, the client explains (thesis 2.3.3). A client that recomputes a rule differently from the shared helper, or a server that checks a rule by reading before writing, is a finding.
3. **Architecture and contract** — operations, codes and data used as the approved ApiContract and data model define them.
4. **Code quality** (`FE-CQ`, `BE-CQ`, `QA-CQ`) — the `· review` part only: the same markup, logic or query twice; branches and markup for modes the product does not have; logic where a table belongs; logic in a component instead of a service or a util; an abstraction that does not pay for itself (a helper, a shared component or a base class that makes the next change harder, or a base class without an extension point, FE-CQ-14, BE-CQ-13); a hidden side effect through a called function. Formatting, nesting, names, magic numbers, unused code, enums and direct calls to the clock, randomness or storage are linted and checked; do not report them.
5. **Behaviour from the code** — the requirement done right, not just present: an ownership filter on the wrong user, a rule checked on the client only, a state the AC names but the code never reaches; parts that are right alone and wrong together (interceptor order, a guard and a route that disagree); edge cases — empty data, a repeated action, another user, a network error, concurrent requests.
6. **Exports kept for a later task** — `// TODO(<task id>)` above an export is allowed only for a task in the backlog that comes later and needs it (FE-CQ-15, BE-CQ-14, QA-CQ-09); when you review task X, no `TODO(X)` is left.
7. **Strength of the tests** — would a test fail if the requirement broke? A mock that hides the very error the test is for, an assertion on the status only, a test that cannot fail, a negative ("does not submit") asserted in a state where the forbidden action would leave no trace.

## The executor's checklist

The executor finished with the checklist of its stack's code-quality skill (`fe-code-quality`, `be-code-quality`; for QA tests the table of `qa-review-standard`): the same points 2, 4, 5 and 7 above. Your context names the skills the executor worked with. When a finding asks for something one of those skills teaches otherwise, start its message with `Skill <name> teaches …`: the executor followed its instructions, and a person fixes the skill.

## Not findings

Each of these has cost a rework round and changed nothing a user or a defect would see. Do not report them as `major`/`blocking`; where a line says `minor`, that is the most they are.

| Do not report                                                                                                                                         | Why                                                                                                                                                                            |
| ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Several tables, loops or named tests of one check that "could be one table" (QA-CQ-03) — `minor` at most                                              | each test still names one behaviour and fails alone; merging them changes nothing a defect would show. A step written out though a helper or page object does it stays `major` |
| A class set repeated on two or three elements (FE-CQ-05) — `minor`, and only `Skill fe-tailwind-theme teaches …` when the theme has no utility for it | the executor cannot fix what the theme does not offer; a shared look is the theme's token or `@utility`                                                                        |
| Names of foreign keys, primary keys and indexes (BE-MIG-04)                                                                                           | the rule names domain constraints the API maps to a rule (`uq_…`, `ex_…`, `ck_…`); PostgreSQL's default names of the rest are fine                                             |
| Icons a stack template uses (eye/eye-slash, bell, images) as outside the brand (FE-PRIME-05)                                                          | the brand gets every icon of the templates its pages require; the template is the approved source                                                                              |
| A missing test for a clause this run cannot reach (a role a later task adds, test support that is always on)                                          | the finding is the AC reported `passed`: ask for `deferred` with `until` or `internal` with the reason (QA-TRACE-04), not for a test that cannot run                           |
| A copy that exists only because main got the helper after the branch started — `minor`, origin `main`                                                 | the executor could not see it; the next task uses the helper                                                                                                                   |
| A file a stack template created unchanged — `minor`, as `Skill <tpl> teaches …`                                                                       | the executor followed the template; a person fixes the template                                                                                                                |

**The rule id names the broken rule.** A behaviour problem (no mail written, a wrong status) cites the domain rule or the AC with its `acId`, and the closest `ERR`/`API` convention, not a code-quality id it does not break (a missing e-mail log is not BE-CQ-13). A finding with the wrong rule sends the executor to the wrong skill.

## One full report per round

The executor gets your report once and fixes everything in one rework, so the report is complete:

- Read every changed file against every point above and every AC before you write the verdict. Do not stop at the first finding; collect them all.
- One finding per problem and place; the same problem in several files is one finding per file.
- **Re-review** (your context has _Your previous review_): you verify the fix, you do not review the task again. Check each previous finding — `blocking`, `major` and `minor`: fixed, or still open (report it again with its rule, file and severity). A finding you do not report again counts as fixed: it leaves the task's report. Read only the lines the rework changed; a problem there is a finding only when the fix itself brought it (`origin: rework`) or main did (`origin: main`). Code you reviewed before is not reviewed again: a problem you did not report in the first round is not a finding now. Everything fixed → `approve`. If the rework limit is exhausted, keep an open finding for a human decision; do not downgrade it to obtain approval.
- **A minor finding stays in the report while you report it.** The executor may leave a `minor` finding: on a re-review, report it again while it is still open; one you do not report again counts as fixed.
- **Where a re-review finding comes from** (`origin`, for every `blocking` or `major` finding of a re-review): `missed` — a previous finding still open; `rework` — the fix, the change since your previous review, put it there; `main` — it came into the branch with main. Be exact: a round whose serious findings are all `rework` or `main` gives the executor one round that does not count against its attempts.

An approval without a finding is a normal verdict once you went through the `· review` rules of the stack: never look for a finding to have one.

## A finding

```json
{
  "severity": "blocking",
  "file": "frontend/src/app/feature/stay-search/components/room-offer-card/room-offer-card.ts",
  "line": 42,
  "rule": "BKG-INV-004",
  "acId": "AC-1",
  "message": "The stay total counts nights from UTC dates; use countNights() so nights are counted in the hotel time zone."
}
```

- `file` is a changed file of the run; `rule` is an existing convention or domain rule id. The `review-evidence` gate rejects anything else.
- `line` is the line of the file after the change, as the task's diff shows it: the person sees your finding under that line, like a comment in a merge request. Leave it out only when the finding is about the whole file (a missing test, a file that should not exist).
- `severity`: one of the scale below.
- `message` says what to change, so the executor's REWORK can act on it.

## Severity

One scale for every reviewer and every stage (the code reviewers, the QA reviewer, the generic review agent), and the one an executor reads in its feedback:

| Severity   | When                                                                                                                                                                                                          | What happens                                               |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| `blocking` | a domain rule, the API contract or an AC is broken — a person or a defect would see it. A rule that only holds without concurrency (a read, then a write, where a constraint or a lock is required) is broken | the task is not DONE; the executor fixes it now            |
| `major`    | a convention is violated (a `review` rule, or an `auto` one the checks missed), or an AC is reported verified without the evidence it requires                                                                | fixed in this rework round                                 |
| `minor`    | a suggestion, or one of _Not findings_ that says `minor` at most                                                                                                                                              | does not stop the task; fixed when the line changes anyway |

A stack's review standard (`qa-review-standard`, the reviewer checklists) gives each of its rows one of these three; it never defines a fourth or changes what they mean.

## Verdict

- `request_changes` when at least one finding is blocking or major; `approve` otherwise.
- `checked` lists the AC whose implementation you read (any subset; QA verifies behaviour).
- Without a rule id there is no finding. Preferences are not reviews.
- A finding carries the rule of what is wrong, not of where you noticed it: behaviour that differs from the approved design — a button enabled when it must be busy, an error text for the wrong reason, an action shown when it does not apply — is a finding of the behaviour's rule (DEF-FLD-09, DEF-FLD-10, FE-ERR-02, FE-ERR-03), not of FE-UI-05 or DEF-DS-07, which are for markup, classes and components: the executor reads a finding by its rule.

## How the Factory checks your report (`review-evidence`)

Everything you need is in this skill and in your context; the full selected convention references are available read-only when you need their details. Your report is rejected, and the review runs again, when:

- `file` of a finding is not a file of the reviewed task (its changed files or its branch). Cite repository-relative paths (`frontend/…`, `backend/…`, `qa/…`).
- `line` of a finding is not a line the task's diff shows in that file (an added or changed line, or one around it).
- `rule` is not a convention rule of the stack (`FE-…`, `BE-…`, `QA-…`) or a domain rule (`BKG-…`) of your context.
- `acId` (of a finding) or an id in `checked` is not an AC of the reviewed task. When you review QA tests, the AC of the task they verify count too (e.g. `AC-2` of `B-01`), cited by their own id.
- `message` is empty.
- the verdict does not match the findings: `approve` with a `blocking` or `major` finding, or `request_changes` without one.
