// The one report a person sends back with a task (24.11, the owner's policy: always one report with
// every bug and remark): her words, her remarks on lines of the code, and every finding still open.
import type { CodeComment, ReportItem } from '../../../../packages/contracts/src/index.ts';

const CODE_HEADING = 'Remarks of the product owner on the code:';
const FINDINGS_HEADING = 'Findings still open in the report (fix them, or say why not):';

const describeComment = (comment: CodeComment): string =>
  `- ${comment.file}:${comment.line} — ${comment.text.trim()}`;

const describePlace = (item: ReportItem): string | null =>
  item.file && item.line ? `${item.file}:${item.line}` : item.file;

const describeFinding = (item: ReportItem): string =>
  `- [${item.id}] ${[item.severity, item.rule, describePlace(item)].filter(Boolean).join(' ')}: ${item.text}`;

/** The report as one text; undefined when the person sent nothing and nothing is open. */
export function composeReturnReport(parts: {
  readonly comment?: string;
  readonly codeComments: readonly CodeComment[];
  readonly open: readonly ReportItem[];
}): string | undefined {
  const remarks = parts.codeComments.filter(comment => comment.text.trim());
  const sections = [
    parts.comment?.trim() ?? '',
    remarks.length ? [CODE_HEADING, ...remarks.map(describeComment)].join('\n') : '',
    parts.open.length ? [FINDINGS_HEADING, ...parts.open.map(describeFinding)].join('\n') : '',
  ].filter(Boolean);
  return sections.length ? sections.join('\n\n') : undefined;
}
