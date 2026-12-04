// C(Aᵢ, t) = C_core ∪ C_domain ∪ C_stack ∪ C_local ∪ C_task ∪ C_artifact (thesis 2.3.2:
// CG ∪ CD ∪ CR ∪ CP ∪ CA). Reads the real knowledge files of factory/ and selects
// only what the task needs: role + preloaded skills, the skill-index row of the
// task's kind in the role's stack profile, the domain skills of the rules it
// touches for that layer (client, server or QA), the project config and mapping,
// and the approved artifact versions the role reads (agent.md → artifacts).
// One builder serves all roles; the review agent gets a projection of the
// reviewed run instead (buildReview).
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  AgentRole,
  ArtifactType,
  type ArtifactVersion,
  type Task,
} from '../../../../packages/contracts/src/index.ts';
import { BACKEND_LAYER, readStackProfile, type StackProfile } from '../quality/gate-config.ts';
import type { AgentResult } from '../runtime/provider.ts';
import {
  buildContext,
  ContextLayer,
  describeRulesSource,
  describeTaskSource,
  estimateTokens,
  readSource,
  readText,
  removeDuplicates,
  type AgentContext,
  type ContextSource,
} from './context-source.ts';
import {
  describeTaskKinds,
  FactoryKnowledge,
  listPatternKinds,
  listTaskKinds,
} from './factory-knowledge.ts';
import { buildCodeMap } from './code-map.ts';
import type { ReviewerCases } from './reviewer-cases.ts';
import {
  projectConventions,
  FACTORY_DEFAULTS_SKILL,
  projectExecutorChecklists,
  projectFactoryDefaults,
  projectDefaultsForQuestions,
  DESIGNER_LAYER,
  REVIEWERS_LAYER,
  projectSkillIndex,
  readChecklist,
} from './context-projection.ts';

export { ContextLayer, type AgentContext, type ContextSource } from './context-source.ts';

export interface ContextBuilderOptions {
  readonly factoryRoot: string; // ai-software-factory/
  /** Stack profile of each role the project enables (project.yaml → stackProfiles). */
  readonly stacks: Readonly<Partial<Record<AgentRole, string>>>;
  readonly domain: string; // booking
  readonly project: string; // hotel-booking
  /** The product repository on main: an executor gets the code map of its layer (case 43). */
  readonly productRoot?: string;
  /** Each reviewer's test cases: the open ones are in its context (Agent lab, 21.11). */
  readonly reviewerCases?: ReviewerCases;
}

/** What a task builds on besides the factory's knowledge. */
export interface ContextInputs {
  /** The current approved artifact versions of the project. */
  readonly artifacts?: readonly ArtifactVersion[];
  /**
   * The approved design files the task builds on (docs/design/…), named so the agent reads them.
   * Given, they replace the role's design and mockup artifacts: the task reads its own screens,
   * not every screen of the product (run-12: F-13 was given all 20 mockups twice).
   */
  readonly designs?: readonly string[];
}

/** What the review agent reviews: a task and the result of its run. */
export interface ReviewSubjectRun {
  readonly task: Task;
  readonly reviewed: AgentResult;
  readonly related?: readonly Task[];
}

/** Artifacts live in the product repository; the builder budgets them by type (a contract fragment, not the file). */
const ARTIFACT_TOKENS: Readonly<Record<ArtifactType, number>> = {
  [ArtifactType.ProductSpec]: 1600,
  [ArtifactType.Architecture]: 1200,
  [ArtifactType.DataModel]: 700,
  [ArtifactType.ApiContract]: 1800,
  [ArtifactType.Backlog]: 900,
  [ArtifactType.ReviewReport]: 500,
  [ArtifactType.Brand]: 400,
  [ArtifactType.Design]: 600,
  [ArtifactType.Mockups]: 900,
};
/**
 * The defaults the designer draws: its own, the frontend's (the fields, hints and buttons its
 * mockup shows as the product's markup, DEF-DS-07) and the analyst's (the screens' layouts,
 * DEF-UI-01…10). Not the backend's, QA's or architect's alone, nor the analyst's question index
 * (run-12: 19 000 tokens of factory-defaults in every designer run).
 */
const DESIGNER_DEFAULT_LAYERS: readonly string[] = ['designer', 'frontend', 'analyst'];
/** Template skills scaffold a file from the stack's own template (`tpl-search-panel`). */
const TEMPLATE_SKILL_PREFIX = 'tpl-';
/** The design artifacts a task's own designs replace (ContextInputs.designs). */
const DESIGN_ARTIFACTS: ReadonlySet<ArtifactType> = new Set([
  ArtifactType.Design,
  ArtifactType.Mockups,
]);
/** What a reviewed run costs: its gate results and each changed file. */
const REVIEWED_RUN_TOKENS = { base: 400, perFile: 350 } as const;
const ALL = 'all';
/** The context source of the code map; the prompt puts it after the reusable knowledge. */
export const CODE_MAP_REF = 'code map of main';
const INVARIANTS = 'invariants.md';
const MARKDOWN = '.md';
const SKILL_FILE = 'SKILL.md';
/** Domain skills are named after their domain (booking-…): one that is not found is still a domain skill. */
const buildDomainSkillPrefix = (domain: string): string => `${domain}-`;

export class ContextBuilder {
  private readonly options: ContextBuilderOptions;
  private readonly knowledge: FactoryKnowledge;

  constructor(options: ContextBuilderOptions) {
    this.options = options;
    this.knowledge = new FactoryKnowledge(options.factoryRoot);
  }

  /**
   * Kinds of work of a role: the rows of its stack's skill index; for a role without a
   * stack (analyst, architect, designer) the rows of "## Kinds of task" in its agent.md.
   */
  listKinds(role: AgentRole): string[] {
    const stack = this.readStack(role);
    return stack ? this.knowledge.listStackKinds(stack) : this.knowledge.listAgentKinds(role);
  }

  /**
   * `related`: for a QA task, the tasks it verifies; their specs and AC are part of C_task.
   * `inputs`: the approved artifacts and the design files the task builds on.
   */
  build(task: Task, related: readonly Task[] = [], inputs: ContextInputs = {}): AgentContext {
    const { artifacts = [], designs } = inputs;
    const read = designs
      ? artifacts.filter(artifact => !DESIGN_ARTIFACTS.has(artifact.type))
      : artifacts;
    const stack = this.readStack(task.role);
    const skills = this.selectSkills(task, stack, Boolean(designs?.length));
    // A role that reads the whole invariants.md (agent.md → domain) needs no excerpt of it.
    const readsInvariants = this.knowledge.readAgentList(task.role, 'domain').includes(INVARIANTS);
    const everyTask = this.listSkillsOfEveryTask(task.role, stack);
    const sources: ContextSource[] = [
      this.describeAgent(task.role),
      ...skills.map(skill => {
        const stable = everyTask.has(skill);
        const source = { ...this.locateSkill(skill, stack), ...(stable ? { stable } : {}) };
        if (stack && skill === stack.skillIndex)
          return projectSkillIndex(source, describeTaskKinds(task), skills);
        if (skill !== FACTORY_DEFAULTS_SKILL) return source;
        if (stack)
          return projectFactoryDefaults(source, stack.layer, findVerifiedLayer(task, related));
        return task.role === AgentRole.Designer
          ? projectFactoryDefaults(source, DESIGNER_DEFAULT_LAYERS)
          : projectDefaultsForQuestions(source);
      }),
      ...(readsInvariants ? [] : describeRulesSource(task.domainRules)),
      ...(stack
        ? [
            { ...this.describeStackFile(stack.id), stable: true },
            ...this.listExecutorConventions(stack, skills),
            ...this.describeCodeMap(stack),
          ]
        : []),
      ...this.listKnowledgeFiles(task.role),
      ...this.describeLibraryStack(task.role),
      ...this.listArtifacts(task.role, read),
      ...(designs ?? []).map(path => ({
        layer: ContextLayer.Artifact,
        ref: `${path} (approved design this task builds)`,
        tokens: ARTIFACT_TOKENS[ArtifactType.Design],
      })),
      ...this.describeProject(),
      describeTaskSource(task),
      ...related.map(other =>
        describeTaskSource(other, task.role === AgentRole.Designer ? 'designs for ' : 'verifies ')
      ),
    ];
    return buildContext(skills, sources);
  }

  /**
   * Context of the review agent (thesis 2.3.2: QA and review get a projection of
   * the shared state, not the executor's instructions): the reviewed task, the
   * changes of its run, the conventions of the reviewed stack (the `review` rules
   * no checker can enforce), the domain rules of the task and the architecture.
   */
  buildReview(
    subject: ReviewSubjectRun,
    artifacts: readonly ArtifactVersion[] = [],
    role = AgentRole.ReviewAgent
  ): AgentContext {
    const { task, reviewed } = subject;
    const skills = removeDuplicates(this.knowledge.readAgentList(role, 'skills'));
    const changed = reviewed.changedFiles.length;
    // A reviewer's skill may be its stack's (qa-review-standard, 24.11): found where it lives.
    const stack = this.readStack(task.role);
    const sources: ContextSource[] = [
      this.describeAgent(role),
      // A reviewer's skills and its stack's review rules are the same for every task it reviews.
      ...skills.map(skill => ({
        ...this.projectReviewSkill(this.locateSkill(skill, stack), { skill, role, stack }),
        stable: true,
      })),
      ...this.listConventions(stack)
        .map(source => ({ ...projectConventions(source, '', true), stable: true }))
        .filter(source => source.tokens > 0),
      ...this.describeExecutorChecklists(task),
      ...this.describeReviewerCases(role),
      ...describeRulesSource(task.domainRules),
      ...this.listArtifacts(role, artifacts),
      describeTaskSource(task),
      ...(subject.related ?? []).map(verified => describeTaskSource(verified, 'verifies ')),
      ...describeRulesSource((subject.related ?? []).flatMap(verified => verified.domainRules)),
      {
        layer: ContextLayer.Task,
        ref: `${reviewed.runId}: ${changed} changed file(s) + gate results`,
        tokens: REVIEWED_RUN_TOKENS.base + REVIEWED_RUN_TOKENS.perFile * changed,
      },
    ];
    return buildContext(skills, sources);
  }

  /** The reviewer's open test cases: findings the owner judged incorrect, not to be raised again. */
  private describeReviewerCases(role: AgentRole): ContextSource[] {
    const content = this.options.reviewerCases?.describeOpen(role);
    return content
      ? [
          {
            layer: ContextLayer.Core,
            ref: `agents/${role}/test-cases.md (open cases)`,
            tokens: estimateTokens(content),
            content,
          },
        ]
      : [];
  }

  /** What main already exports in the executor's layer, so it reuses instead of copying (case 43). */
  private describeCodeMap(stack: StackProfile): ContextSource[] {
    const { productRoot } = this.options;
    if (!productRoot) return [];
    const content = buildCodeMap({
      productRoot,
      layerRoot: stack.root,
      testFilePattern: stack.testFilePattern,
    });
    return content
      ? [{ layer: ContextLayer.Local, ref: CODE_MAP_REF, content, tokens: estimateTokens(content) }]
      : [];
  }

  /** The skills the reviewed executor worked with and their checklists (code-review: the executor's checklist). */
  private describeExecutorChecklists(task: Task): ContextSource[] {
    const stack = this.readStack(task.role);
    if (!stack) return [];
    const checklists = this.selectSkills(task, stack).map(skill => ({
      skill,
      checklist: readChecklist(readText(this.locateSkill(skill, stack).file ?? '')),
    }));
    const index = readSource(
      ContextLayer.Stack,
      stack.skillIndex,
      this.knowledge.findSkillFile(stack, stack.skillIndex)
    );
    return [projectExecutorChecklists(index, checklists)];
  }

  /**
   * A reviewer reads the defaults of the layer it reviews and of every reviewer, the design review
   * those of the designer too, not the whole catalogue (run-11: 14 of the 49 thousand tokens of a
   * reviewer's context, read again at every turn, were defaults of other layers). A review without
   * a stack (specification, contract) keeps the whole catalogue.
   */
  private projectReviewSkill(
    source: ContextSource,
    review: {
      readonly skill: string;
      readonly role: AgentRole;
      readonly stack: StackProfile | null;
    }
  ): ContextSource {
    if (review.skill !== FACTORY_DEFAULTS_SKILL || !review.stack) return source;
    const designer = review.role === AgentRole.Designer ? [DESIGNER_LAYER] : [];
    // The reviewers' own defaults are the mockup's (DEF-DS-06, DEF-DS-07): no part of a backend review.
    const reviewers = review.stack.layer === BACKEND_LAYER ? [] : [REVIEWERS_LAYER];
    return projectFactoryDefaults(source, [review.stack.layer, ...reviewers, ...designer]);
  }

  private readStack(role: AgentRole): StackProfile | null {
    const id = this.options.stacks[role];
    return id ? readStackProfile(this.options.factoryRoot, id) : null;
  }

  /** Preloaded skills, the stack's skills for the task's kind (with what they require) and the domain skills of its rules. */
  private selectSkills(task: Task, stack: StackProfile | null, designed = false): string[] {
    const preloaded = this.knowledge.readAgentList(task.role, 'skills');
    if (!stack) return removeDuplicates(preloaded);
    // A screen that builds on an approved design takes its components from the design system
    // (the shared ht-* components of its mockup): the templates its page pattern would scaffold
    // them from are a second instruction for the same component (run-12: tpl-search-panel and
    // tpl-date-range-field loaded in 18 screen runs each, used in none).
    const patternSkills = this.knowledge
      .listStackSkills(stack, listPatternKinds(task))
      .filter(skill => !(designed && skill.startsWith(TEMPLATE_SKILL_PREFIX)));
    // Roles without a stack read the domain package's files themselves (agent.md → domain).
    const stackSkills = this.knowledge.addRequiredSkills(
      [...this.knowledge.listStackSkills(stack, listTaskKinds(task)), ...patternSkills],
      stack
    );
    const domainSkills = this.knowledge.findDomainSkills(
      this.options.domain,
      stack.layer,
      task.domainRules
    );
    return removeDuplicates([...preloaded, ...stackSkills, ...domainSkills]);
  }

  /**
   * The skills every task of the role reads: the ones its agent.md preloads and the ones its
   * stack's index always brings — not the index itself, which is cut to the task's kinds.
   */
  private listSkillsOfEveryTask(role: AgentRole, stack: StackProfile | null): ReadonlySet<string> {
    const preloaded = this.knowledge.readAgentList(role, 'skills');
    const always = stack ? this.knowledge.listStackSkills(stack, []) : [];
    return new Set([...preloaded, ...always].filter(skill => skill !== stack?.skillIndex));
  }

  /** Where a skill lives: the role's stack, the domain package or core. */
  private locateSkill(name: string, stack: StackProfile | null): ContextSource {
    const inStack = stack ? this.knowledge.findSkillFile(stack, name) : null;
    if (inStack && existsSync(inStack)) return readSource(ContextLayer.Stack, name, inStack);
    const { domain } = this.options;
    const inDomain = this.knowledge.resolvePath('domains', domain, 'skills', name, SKILL_FILE);
    if (existsSync(inDomain) || name.startsWith(buildDomainSkillPrefix(domain)))
      return readSource(ContextLayer.Domain, name, inDomain);
    return readSource(
      ContextLayer.Core,
      name,
      this.knowledge.resolvePath('core', 'skills', name, SKILL_FILE)
    );
  }

  private describeAgent(role: AgentRole): ContextSource {
    return readSource(
      ContextLayer.Core,
      `agents/${role}/agent.md`,
      this.knowledge.findAgentFile(role)
    );
  }

  private describeStackFile(stackId: string): ContextSource {
    return readSource(
      ContextLayer.Stack,
      `stacks/${stackId}/stack.yaml`,
      this.knowledge.resolvePath('stacks', stackId, 'stack.yaml')
    );
  }

  /**
   * The designer draws on the frontend's library: it reads that stack's profile (the library and
   * its version) and may run the stack's own script that lists a component's parts and states
   * (`run.mjs --pt`, screen-design → Design system), which a role may run only from a stack in
   * its context.
   */
  private describeLibraryStack(role: AgentRole): ContextSource[] {
    const frontend = this.options.stacks[AgentRole.FrontendAgent];
    if (role !== AgentRole.Designer || !frontend) return [];
    return [{ ...this.describeStackFile(frontend), stable: true }];
  }

  private describeProject(): ContextSource[] {
    const { project } = this.options;
    return ['project.yaml', 'domain-mapping.md'].map(file =>
      readSource(
        ContextLayer.Local,
        `projects/${project}/${file}`,
        this.knowledge.resolvePath('projects', project, file)
      )
    );
  }

  /** C_artifact: the approved versions of the artifact types the role reads. */
  private listArtifacts(role: AgentRole, artifacts: readonly ArtifactVersion[]): ContextSource[] {
    const wanted = new Set(this.knowledge.readAgentList(role, 'artifacts'));
    return artifacts
      .filter(artifact => wanted.has(artifact.type))
      .map(artifact => ({
        layer: ContextLayer.Artifact,
        ref: `${artifact.path}@${artifact.version}`,
        tokens: ARTIFACT_TOKENS[artifact.type],
      }));
  }

  /** Roles without a stack read whole files of the domain package and the project (agent.md → domain, project). */
  private listKnowledgeFiles(role: AgentRole): ContextSource[] {
    const { domain, project } = this.options;
    const read = (key: string) => this.knowledge.readAgentList(role, key);
    return [
      ...read('domain').map(file =>
        readSource(
          ContextLayer.Domain,
          `domains/${domain}/${file}`,
          this.knowledge.resolvePath('domains', domain, file)
        )
      ),
      ...(read('stackProfiles').includes(ALL)
        ? this.listStackIds().map(id => this.describeStackFile(id))
        : []),
      // Roles that plan work for the executors read their kinds of work (agent.md → skillIndexes: all):
      // a backlog task's kind must be a row of its role's skill index.
      ...(read('skillIndexes').includes(ALL)
        ? this.listStackIds().map(id => this.describeSkillIndex(id))
        : []),
      ...read('project').map(file =>
        readSource(
          ContextLayer.Local,
          `projects/${project}/${file}`,
          this.knowledge.resolvePath('projects', project, file)
        )
      ),
    ];
  }

  private listStackIds(): string[] {
    return Object.values(this.options.stacks).filter((id): id is string => Boolean(id));
  }

  private describeSkillIndex(stackId: string): ContextSource {
    const stack = readStackProfile(this.options.factoryRoot, stackId);
    return readSource(
      ContextLayer.Stack,
      `${stack.skillIndex} (${stackId})`,
      this.knowledge.findSkillFile(stack, stack.skillIndex)
    );
  }

  /** Referenced sections and every section with review rules: the executor knows its acceptance standard. */
  private listExecutorConventions(stack: StackProfile, skills: readonly string[]): ContextSource[] {
    const text = skills
      .map(skill => {
        const source = this.locateSkill(skill, stack);
        return source.file ? readText(source.file) : '';
      })
      .join('\n');
    const sections = new Set(
      [...text.matchAll(/\b((?:FE|BE|QA)-[A-Z]+)(?:-\d+)?\b/g)].map(match => match[1])
    );
    return this.listConventions(stack)
      .filter(source => {
        if (!source.file) return false;
        const content = readText(source.file);
        const section = /^# ((?:FE|BE|QA)-[A-Z]+)\b/m.exec(content)?.[1];
        return Boolean(section && (sections.has(section) || /^### .+ · review\s*$/m.test(content)));
      })
      .map(source => projectConventions(source, text));
  }

  /** The conventions of the reviewed stack: the `review` rules no checker can enforce. */
  private listConventions(stack: StackProfile | null): ContextSource[] {
    const dir = stack ? this.knowledge.resolvePath('stacks', stack.id, 'conventions') : null;
    if (!stack || !dir || !existsSync(dir)) return [];
    return readdirSync(dir)
      .filter(name => name.endsWith(MARKDOWN))
      .sort()
      .map(name =>
        readSource(ContextLayer.Stack, `stacks/${stack.id}/conventions/${name}`, join(dir, name))
      );
  }
}

/**
 * QA that verifies only backend tasks tests the API: it reads the defaults QA shares with the
 * backend, not those of the screens (run-12: 6 100 tokens of defaults in every QA run, named as
 * used in 43 % of them). QA of a screen, and every other role, reads its whole layer.
 */
function findVerifiedLayer(task: Task, verified: readonly Task[]): string | undefined {
  const api =
    task.role === AgentRole.QaAgent &&
    verified.length > 0 &&
    verified.every(other => other.role === AgentRole.BackendAgent);
  return api ? BACKEND_LAYER : undefined;
}
