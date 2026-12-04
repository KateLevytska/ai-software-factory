// A role as the Factory defines it (factory/core/agents/<role>): its instructions, tools, model,
// effort, turn limit and output contract. Read for every run, so a changed agent.md or
// io-contract.json applies at once.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Effort, type AgentRole } from '../../../../../packages/contracts/src/index.ts';
import { isEffort } from '../../domain/effort.ts';

export interface RoleDefinition {
  readonly body: string;
  readonly tools: ReadonlySet<string>;
  readonly model: string;
  /** The model of its review runs (agent.md → reviewModel; the role's model when it names none). */
  readonly reviewModel: string;
  /**
   * The model of a re-review, which only checks the fixes of the previous review's findings
   * (agent.md → reReviewModel). The first review's model when it names none, which every reviewer
   * does since 02.12: a re-review continues the first review's session, and another model cannot
   * read that session's cache (run-12). FACTORY_MODEL_<ROLE> pins both.
   */
  readonly reReviewModel?: string;
  readonly effort: Effort;
  readonly maxTurns: number;
  readonly outputSchema: unknown;
}

const DEFAULT_TOOLS = 'Read, Glob, Grep';
const DEFAULT_MAX_TURNS = 40;
/** agent.md says the role runs on the Factory's model. */
const INHERIT = 'inherit';
/** Roles that decide (opus: specification, contract, review) think harder by default than executors. */
const DECIDING_MODEL = /opus/;
const FRONTMATTER = /^---\n([\s\S]*?)\n---\n?/;
const FRONTMATTER_LINE = /^([A-Za-z][\w-]*):\s*(.+?)\s*(?:#.*)?$/;

/** The `key: value` lines of a markdown file's frontmatter, and the text after it. */
export function parseFrontmatter(text: string): { data: Record<string, string>; body: string } {
  const match = FRONTMATTER.exec(text);
  if (!match) return { data: {}, body: text };
  const pairs = (match[1] ?? '')
    .split('\n')
    .map(line => FRONTMATTER_LINE.exec(line))
    .filter((pair): pair is RegExpExecArray => pair !== null);
  return {
    data: Object.fromEntries(pairs.map(pair => [pair[1], pair[2]])),
    body: text.slice(match[0].length).trim(),
  };
}

export class RoleDefinitions {
  private readonly factoryRoot: string;
  private readonly env: Readonly<Record<string, string | undefined>>;
  /** The Factory's model when a role names none (FACTORY_MODEL). */
  private readonly defaultModel: string;

  constructor(options: {
    readonly factoryRoot: string;
    readonly env: Readonly<Record<string, string | undefined>>;
    readonly defaultModel: string;
  }) {
    this.factoryRoot = options.factoryRoot;
    this.env = options.env;
    this.defaultModel = options.defaultModel;
  }

  findRole(role: AgentRole): RoleDefinition {
    const dir = join(this.factoryRoot, 'factory', 'core', 'agents', role);
    const { data, body } = parseFrontmatter(readFileSync(join(dir, 'agent.md'), 'utf8'));
    const contract = JSON.parse(readFileSync(join(dir, 'io-contract.json'), 'utf8')) as {
      output: object;
      $defs?: object;
    };
    return {
      body,
      tools: new Set(
        (data['tools'] ?? DEFAULT_TOOLS)
          .split(',')
          .map(part => part.trim())
          .filter(Boolean)
      ),
      model: this.chooseModel(role, data['model']),
      reviewModel: data['reviewModel'] ?? this.chooseModel(role, data['model']),
      ...this.chooseReReviewModel(role, data['reReviewModel']),
      effort: chooseEffort(data),
      maxTurns: Number(data['maxTurns'] ?? DEFAULT_MAX_TURNS),
      outputSchema: { ...contract.output, ...(contract.$defs ? { $defs: contract.$defs } : {}) },
    };
  }

  /** agent.md → reReviewModel, unless FACTORY_MODEL_<ROLE> pins the role's model for every run. */
  private chooseReReviewModel(
    role: AgentRole,
    declared: string | undefined
  ): { reReviewModel?: string } {
    if (this.env[`FACTORY_MODEL_${role.toUpperCase().replace(/-/g, '_')}`] || !declared) return {};
    return { reReviewModel: declared };
  }

  /** FACTORY_MODEL_<ROLE> first, then agent.md, then the Factory's model. */
  private chooseModel(role: AgentRole, declared: string | undefined): string {
    const override = this.env[`FACTORY_MODEL_${role.toUpperCase().replace(/-/g, '_')}`];
    if (override) return override;
    return declared && declared !== INHERIT ? declared : this.defaultModel;
  }
}

function chooseEffort(data: Readonly<Record<string, string>>): Effort {
  if (isEffort(data['effort'])) return data['effort'];
  return DECIDING_MODEL.test(data['model'] ?? '') ? Effort.High : Effort.Medium;
}
