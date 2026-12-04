// The facts of an approval card (thesis 2.5.3: Q_human decides on facts, not on a file name),
// one section per kind of result a gate approves.
import type { ApprovalFact, Task } from '../../../../packages/contracts/src/index.ts';
import type { AgentResult, BacklogItem } from '../runtime/provider.ts';

/** One line from the parts that are there: `a · b · c`. */
export const joinFactLine = (parts: readonly (string | false | null | undefined)[]): string =>
  parts.filter(Boolean).join(' · ');

type Result = AgentResult;
type Section = (result: Result) => ApprovalFact[];

/** The product specification: goals, roles, use cases, what is out of scope. */
const describeSpecification: Section = ({ specification: spec }) => {
  if (!spec) return [];
  const facts: ApprovalFact[] = [
    { label: 'Goals', items: [...spec.goals] },
    { label: 'Roles', items: [...spec.roles] },
    {
      label: `Use cases (${spec.useCases.length})`,
      items: spec.useCases.map(useCase => `${useCase.id} · ${useCase.title} — ${useCase.actor}`),
    },
    { label: 'Out of scope', items: [...spec.outOfScope] },
  ];
  const unused = spec.notApplicableRules ?? [];
  if (!unused.length) return facts;
  return [
    ...facts,
    { label: 'Domain rules not used', items: unused.map(rule => `${rule.ruleId}: ${rule.reason}`) },
  ];
};

/** The API contract: its operations, and the use cases the client serves alone. */
const describeContract: Section = ({ contract: api }) => {
  if (!api) return [];
  const operations = {
    label: `Operations of contract ${api.version} (${api.operations.length})`,
    items: api.operations.map(operation =>
      joinFactLine([
        `${operation.method} ${operation.path}`,
        operation.useCases.length ? operation.useCases.join(', ') : operation.support,
        operation.errors.length ? `errors ${operation.errors.join(', ')}` : null,
      ])
    ),
  };
  const clientOnly = api.clientOnly ?? [];
  if (!clientOnly.length) return [operations];
  return [
    operations,
    {
      label: 'Served by the client alone',
      items: clientOnly.map(entry => `${entry.useCase}: ${entry.reason}`),
    },
  ];
};

/** The data model: what the database guarantees. */
const describeDataModel: Section = ({ dataModel: model }) =>
  model
    ? [
        {
          label: 'What the database guarantees',
          items: model.constraints.map(
            constraint => `${constraint.name} (${constraint.kind}) — ${constraint.rules.join(', ')}`
          ),
        },
      ]
    : [];

const describeBacklogItem = (item: BacklogItem): string =>
  joinFactLine([
    `${item.id} · ${item.title}`,
    item.role,
    item.description,
    item.dependsOn.length ? `after ${item.dependsOn.join(', ')}` : 'can start at once',
    item.gate ? `needs your approval (${item.gate})` : null,
  ]);

/** Which tasks cover each use case. */
function groupTasksByUseCase(backlog: readonly BacklogItem[]): Map<string, string[]> {
  const byUseCase = new Map<string, string[]>();
  const pairs = backlog.flatMap(item =>
    (item.covers ?? []).map(useCase => [useCase, item.id] as const)
  );
  for (const [useCase, id] of pairs)
    byUseCase.set(useCase, [...(byUseCase.get(useCase) ?? []), id]);
  return byUseCase;
}

/** The backlog: its tasks, and which tasks cover each use case. */
const describeBacklog: Section = ({ backlog: items }) => {
  if (!items?.length) return [];
  const tasks = { label: `Tasks (${items.length})`, items: items.map(describeBacklogItem) };
  const byUseCase = groupTasksByUseCase(items);
  if (!byUseCase.size) return [tasks];
  return [
    tasks,
    {
      label: 'Use cases → tasks',
      items: [...byUseCase].map(([useCase, ids]) => `${useCase}: ${ids.join(', ')}`),
    },
  ];
};

/** The brand: name, palette, fonts and the designer's notes. */
const describeBrand: Section = ({ brand: identity }) => {
  if (!identity) return [];
  const palette = Object.entries(identity.palette).map(([name, value]) => `${name} ${value}`);
  return [
    {
      label: 'Brand',
      items: [
        `Name: ${identity.name}`,
        `Palette: ${palette.join(', ')}`,
        `Fonts: ${identity.fonts.heading} / ${identity.fonts.body}`,
        ...(identity.notes ? [identity.notes] : []),
      ],
    },
  ];
};

/** A screen design: the screens, where their mockups open, and texts measured too faint on them. */
const describeScreenDesign: Section = ({ screenDesign: design, mockupAudit: audit }) => {
  if (!design) return [];
  const faint = (audit?.contrast ?? []).map(
    finding =>
      `${finding.screen} (${finding.theme}, ${finding.width}px): "${finding.text}" ${finding.foreground} on ${finding.background} — ${finding.ratio}:1, needs ${finding.required}:1`
  );
  const unseen = audit?.errors ?? [];
  return [
    ...(unseen.length
      ? [
          {
            label: `Not photographed: check the mockup yourself (${unseen.length})`,
            items: [...unseen],
          },
        ]
      : []),
    ...(faint.length ? [{ label: `Text too faint to read (${faint.length})`, items: faint }] : []),
    { label: `Screens (${design.screens.length})`, items: [...design.screens] },
    {
      label: 'Mockups — open in the Product preview',
      items: (design.mockups ?? []).map(mockup => `${mockup.name}: ${mockup.path}`),
    },
    { label: 'Design', items: [design.file] },
  ];
};

const SECTIONS: readonly Section[] = [
  describeSpecification,
  describeContract,
  describeDataModel,
  describeBacklog,
  describeBrand,
  describeScreenDesign,
];

/** Facts of the approval card, per gate, from the run's structured result. */
export function buildApprovalFacts(task: Task, result: AgentResult | undefined): ApprovalFact[] {
  if (!result) return [];
  const facts = SECTIONS.flatMap(section => section(result));
  const changed =
    !facts.length && result.changedFiles.length
      ? [
          {
            label: `Changed files (${result.changedFiles.length})`,
            items: result.changedFiles.map(file => `${file.change} ${file.path}`),
          },
        ]
      : [];
  const criteria = task.acceptanceCriteria.length
    ? [
        {
          label: 'Acceptance criteria of this task',
          items: task.acceptanceCriteria.map(ac => `${ac.id} ${ac.text}`),
        },
      ]
    : [];
  return [...facts, ...changed, ...criteria];
}
