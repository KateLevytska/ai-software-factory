import { Service, Signal, inject } from '@angular/core';
import { HttpClient, httpResource } from '@angular/common/http';
import type {
  BrandVariantChoice,
  BrandVariantsRequest,
  ApiTryRequest,
  ApiTryResponse,
  ApprovalView,
  ContractView,
  BrandAsset,
  FactoryEvent,
  AgentRole,
  AgentPromptTexts,
  FactoryMode,
  HumanDecisionRequest,
  IncorrectFindingRequest,
  LabCodeView,
  LabFileDiff,
  ReviewCase,
  LabExperimentView,
  LabPlanView,
  NewLabRunRequest,
  LabStepRequest,
  LabView,
  NewLabExperimentRequest,
  NewTaskRequest,
  PreviewAction,
  PreviewServiceName,
  PreviewStatus,
  ProjectSnapshot,
  ProjectSummary,
  BugReport,
  TaskDiff,
  ProductDocs,
  ReturnRecipient,
  ReportItem,
  Run,
  Task,
  TaskPriority,
  AdoptDraftRequest,
} from '@contracts';
import { environment } from '@env/environment';
import { FACTORY_ENDPOINTS } from '../factory.endpoints';

/** A task with its runs and events, as GET /tasks/:id returns it. */
export interface TaskDetails {
  readonly task: Task;
  readonly runs: readonly Run[];
  readonly events: readonly FactoryEvent[];
  /** The approval card while the task waits for a person. */
  readonly approval: ApprovalView | null;
  /** The latest review and QA findings, each marked when the person skipped it (absent before run-4). */
  readonly report?: readonly ReportItem[];
  /** Every defect QA reported on the task, in every QA run (absent before 24.11). */
  readonly bugs?: readonly BugReport[];
  /** Who the task may be sent back to now, with the report (absent before 24.11). */
  readonly recipients?: readonly ReturnRecipient[];
}

/** Commands and reads of the orchestrator API (FE-DATA-*). */
@Service()
export class FactoryApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiBaseUrl;

  loadSnapshot() {
    return this.http.get<ProjectSnapshot>(`${this.baseUrl}${FACTORY_ENDPOINTS.snapshot}`);
  }

  /** Task details; re-fetched when `taskId` or `version` changes. */
  createTaskResource(taskId: Signal<string>, version: Signal<number>) {
    return httpResource<TaskDetails>(() => {
      version();
      return `${this.baseUrl}${FACTORY_ENDPOINTS.task(taskId())}`;
    });
  }

  /** The product's use cases and rules with their tasks; re-read when `version` changes (24.11). */
  createDocsResource(version: Signal<number>) {
    return httpResource<ProductDocs | null>(() => {
      version();
      return `${this.baseUrl}${FACTORY_ENDPOINTS.docs}`;
    });
  }

  /** The task's change in rounds, like a merge request; loaded only while `enabled` (24.11). */
  createTaskDiffResource(
    taskId: Signal<string>,
    version: Signal<number>,
    enabled: Signal<boolean>
  ) {
    return httpResource<TaskDiff>(() => {
      version();
      return enabled() ? `${this.baseUrl}${FACTORY_ENDPOINTS.taskDiff(taskId())}` : undefined;
    });
  }

  start() {
    return this.http.post<ProjectSummary>(`${this.baseUrl}${FACTORY_ENDPOINTS.start}`, {});
  }

  pause() {
    return this.http.post<ProjectSummary>(`${this.baseUrl}${FACTORY_ENDPOINTS.pause}`, {});
  }

  reset() {
    return this.http.post<ProjectSummary>(`${this.baseUrl}${FACTORY_ENDPOINTS.reset}`, {});
  }

  /** Auto: the Factory starts tasks itself; Manual: a person starts agents in the Agent lab. */
  setMode(mode: FactoryMode) {
    return this.http.post<ProjectSummary>(`${this.baseUrl}${FACTORY_ENDPOINTS.mode}`, { mode });
  }

  /** The Agent lab; re-fetched when `version` changes (a run started or ended, a step ended). */
  createLabResource(version: Signal<number>) {
    return httpResource<LabView>(() => {
      version();
      return `${this.baseUrl}${FACTORY_ENDPOINTS.lab}`;
    });
  }

  /** A copy of a backlog task, or a task a person writes for one agent; optionally started at once. */
  /** An experiment the autopilot carries through its plan (review, QA). */
  createLabRun(request: NewLabRunRequest) {
    return this.http.post<{ experiment: LabExperimentView; plan: LabPlanView }>(
      `${this.baseUrl}${FACTORY_ENDPOINTS.labRuns}`,
      request
    );
  }
  /** The autopilot's plans, read again with the lab. */
  createLabRunsResource(version: Signal<number>) {
    return httpResource<LabPlanView[]>(() => {
      version();
      return `${this.baseUrl}${FACTORY_ENDPOINTS.labRuns}`;
    });
  }
  stopLabRun(id: string) {
    return this.http.post<LabPlanView>(`${this.baseUrl}${FACTORY_ENDPOINTS.labRunStop(id)}`, {});
  }

  createExperiment(request: NewLabExperimentRequest) {
    return this.http.post<LabExperimentView>(
      `${this.baseUrl}${FACTORY_ENDPOINTS.labExperiments}`,
      request
    );
  }

  /** The analyst's drafted task (Task brief) as an experiment of its own. */
  adoptLabDraft(experimentId: string, request: AdoptDraftRequest) {
    return this.http.post<LabExperimentView>(
      `${this.baseUrl}${FACTORY_ENDPOINTS.labAdopt(experimentId)}`,
      request
    );
  }

  /** The next agent on an experiment's task. */
  startLabStep(experimentId: string, request: LabStepRequest) {
    return this.http.post<LabExperimentView>(
      `${this.baseUrl}${FACTORY_ENDPOINTS.labSteps(experimentId)}`,
      request
    );
  }

  /** The prompt the next agent of an experiment would get. */
  previewLabPrompt(experimentId: string, request: LabStepRequest) {
    return this.http.post<AgentPromptTexts>(
      `${this.baseUrl}${FACTORY_ENDPOINTS.labPreviewPrompt(experimentId)}`,
      request
    );
  }

  /** What a step's agent was told; re-fetched when `runId` changes. */
  createRunPromptResource(runId: Signal<string | null>) {
    return httpResource<{ prompt: AgentPromptTexts | null }>(() => {
      const id = runId();
      return id ? `${this.baseUrl}${FACTORY_ENDPOINTS.labRunPrompt(id)}` : undefined;
    });
  }

  /** A review finding the owner judges incorrect: a test case of its reviewer. */
  markIncorrect(runId: string, index: number, request: IncorrectFindingRequest) {
    return this.http.post<ReviewCase>(
      `${this.baseUrl}${FACTORY_ENDPOINTS.labIncorrect(runId, index)}`,
      request
    );
  }

  /** What an experiment changed against main; re-fetched when the id or `version` changes. */
  createLabCodeResource(experimentId: Signal<string | null>, version: Signal<number>) {
    return httpResource<LabCodeView>(() => {
      version();
      const id = experimentId();
      return id ? `${this.baseUrl}${FACTORY_ENDPOINTS.labCode(id)}` : undefined;
    });
  }

  /** One changed file's diff; re-fetched when the file changes. */
  createLabDiffResource(
    file: Signal<{ readonly experimentId: string; readonly path: string } | null>
  ) {
    return httpResource<LabFileDiff>(() => {
      const chosen = file();
      return chosen
        ? `${this.baseUrl}${FACTORY_ENDPOINTS.labDiff(chosen.experimentId, chosen.path)}`
        : undefined;
    });
  }

  /** The Product preview serves an experiment's worktree, or main again. */
  serveExperiment(experimentId: string) {
    return this.http.post<PreviewStatus>(
      `${this.baseUrl}${FACTORY_ENDPOINTS.labServe(experimentId)}`,
      {}
    );
  }

  serveMain() {
    return this.http.post<PreviewStatus>(`${this.baseUrl}${FACTORY_ENDPOINTS.serveMain}`, {});
  }

  /** Where the lab's run analytics download from (JSON and CSV). */
  buildAnalyticsUrls(): { readonly json: string; readonly csv: string } {
    return {
      json: `${this.baseUrl}${FACTORY_ENDPOINTS.labAnalytics}`,
      csv: `${this.baseUrl}${FACTORY_ENDPOINTS.labAnalyticsCsv}`,
    };
  }

  /** Deletes an old experiment with its runs, worktree and branch. */
  deleteExperiment(experimentId: string) {
    return this.http.delete<LabView>(
      `${this.baseUrl}${FACTORY_ENDPOINTS.labExperiment(experimentId)}`
    );
  }

  stopLabStep(experimentId: string) {
    return this.http.post<LabExperimentView>(
      `${this.baseUrl}${FACTORY_ENDPOINTS.labStop(experimentId)}`,
      {}
    );
  }

  decide(taskId: string, decision: HumanDecisionRequest) {
    return this.http.post<Task>(`${this.baseUrl}${FACTORY_ENDPOINTS.decisions(taskId)}`, decision);
  }

  /** The brand card: three variants of one item, drawn by the designer while the brand waits. */
  requestBrandVariants(taskId: string, request: BrandVariantsRequest) {
    return this.http.post<Task>(
      `${this.baseUrl}${FACTORY_ENDPOINTS.brandVariants(taskId)}`,
      request
    );
  }

  /** The brand card: one variant in place of its item; the card as it is then. */
  chooseBrandVariant(taskId: string, choice: BrandVariantChoice) {
    return this.http.post<ApprovalView>(
      `${this.baseUrl}${FACTORY_ENDPOINTS.brandVariantChoice(taskId)}`,
      choice
    );
  }

  /** A task a person adds for one agent (same cycle as backlog tasks). */
  createTask(request: NewTaskRequest) {
    return this.http.post<Task>(`${this.baseUrl}${FACTORY_ENDPOINTS.tasks}`, request);
  }

  setPriority(taskId: string, priority: TaskPriority) {
    return this.http.post<Task>(`${this.baseUrl}${FACTORY_ENDPOINTS.priority(taskId)}`, {
      priority,
    });
  }

  /** Kinds of work per agent (rows of its stack's skill index): a new task needs one. */
  loadTaskKinds() {
    return this.http.get<Partial<Record<AgentRole, string[]>>>(
      `${this.baseUrl}${FACTORY_ENDPOINTS.taskKinds}`
    );
  }

  /** Approval cards of every task that waits for a person. */
  loadApprovals() {
    return this.http.get<ApprovalView[]>(`${this.baseUrl}${FACTORY_ENDPOINTS.approvals}`);
  }

  /** Brand assets the product owner provided (logo, favicon, photos). */
  loadAssets() {
    return this.http.get<BrandAsset[]>(`${this.baseUrl}${FACTORY_ENDPOINTS.assets}`);
  }

  /** Saves a brand asset; `name` replaces the file's own name (logo.png instead of my-logo-final.png). */
  uploadAsset(file: File, name = file.name) {
    return this.http.put<BrandAsset>(`${this.baseUrl}${FACTORY_ENDPOINTS.asset(name)}`, file, {
      headers: { 'content-type': file.type || 'application/octet-stream' },
    });
  }

  /** A photo of the home page's cards the owner provides (DEF-UI-04). */
  uploadCardPhoto(file: File, name: string) {
    return this.http.put<BrandAsset>(`${this.baseUrl}${FACTORY_ENDPOINTS.cardPhoto(name)}`, file, {
      headers: { 'content-type': file.type || 'application/octet-stream' },
    });
  }

  /** Address of an image of the product repository (a logo on an approval card). */
  buildWorkspaceFileUrl(path: string): string {
    return `${this.baseUrl}${FACTORY_ENDPOINTS.workspaceFile(path)}`;
  }

  buildAssetUrl(url: string): string {
    return `${this.baseUrl}${url.replace(/^\/api/, '')}`;
  }

  /** The running product: its dev servers, their state and logs. */
  loadPreview() {
    return this.http.get<PreviewStatus>(`${this.baseUrl}${FACTORY_ENDPOINTS.preview}`);
  }

  sendPreviewCommand(action: PreviewAction, service?: PreviewServiceName) {
    return this.http.post<PreviewStatus>(
      `${this.baseUrl}${FACTORY_ENDPOINTS.previewCommand(action)}`,
      service ? { service } : {}
    );
  }

  /** The product's API contract and its running backend (API docs, case 28). */
  loadContract() {
    return this.http.get<ContractView>(`${this.baseUrl}${FACTORY_ENDPOINTS.contract}`);
  }

  /** One request to the running backend, sent by the orchestrator. */
  tryRequest(request: ApiTryRequest) {
    return this.http.post<ApiTryResponse>(
      `${this.baseUrl}${FACTORY_ENDPOINTS.contractTry}`,
      request
    );
  }

  buildStreamUrl(): string {
    return `${this.baseUrl}${FACTORY_ENDPOINTS.stream}`;
  }
}
