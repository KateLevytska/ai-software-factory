// Review reports of the Agent lab (owner's request, 21.11): each review step's findings, each
// marked with the reviewer's test case when the owner judged it incorrect.
import {
  LabStepKind,
  type LabExperiment,
  type LabFinding,
  type LabStep,
  type ReviewCase,
} from '../../../../packages/contracts/src/index.ts';
import type { AgentResult } from '../runtime/provider.ts';

/** What a report reads: a run's result and a reviewer's test cases. */
export interface ReportSource {
  findResult(runId: string): AgentResult | undefined;
  listCases(step: LabStep): readonly ReviewCase[];
}

function buildReport(step: LabStep, source: ReportSource): LabFinding[] {
  const findings = source.findResult(step.runId)?.review?.findings ?? [];
  const cases = source.listCases(step).filter(item => item.runId === step.runId);
  return findings.map((finding, index) => ({
    index,
    severity: finding.severity,
    rule: finding.rule,
    file: finding.file,
    message: finding.message,
    acId: finding.acId ?? null,
    caseId: cases.find(item => item.finding === index)?.id ?? null,
  }));
}

/** The report of every review step of the experiment, by its run id. */
export function buildReviewReports(
  experiment: LabExperiment,
  source: ReportSource
): Record<string, LabFinding[]> {
  return Object.fromEntries(
    experiment.steps
      .filter(step => step.kind === LabStepKind.Review)
      .map(step => [step.runId, buildReport(step, source)])
  );
}
