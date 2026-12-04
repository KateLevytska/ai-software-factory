import { AgentRole } from '@contracts';

/**
 * How each agent role is shown: its name, a two-letter mark and an avatar colour.
 * The mark is always shown with the colour, so colour is never the only signal (FE-TEXT-02).
 */
export const AGENT_ROLE_PRESENTATION: Readonly<
  Record<AgentRole, { label: string; mark: string; avatarClass: string }>
> = {
  [AgentRole.ProductAnalyst]: {
    label: 'Product Analyst',
    mark: 'PA',
    avatarClass: 'bg-agent-analyst',
  },
  [AgentRole.SolutionArchitect]: {
    label: 'Solution Architect',
    mark: 'SA',
    avatarClass: 'bg-agent-architect',
  },
  [AgentRole.FrontendAgent]: {
    label: 'Frontend Agent',
    mark: 'FE',
    avatarClass: 'bg-agent-frontend',
  },
  [AgentRole.BackendAgent]: { label: 'Backend Agent', mark: 'BE', avatarClass: 'bg-agent-backend' },
  [AgentRole.QaAgent]: { label: 'QA Agent', mark: 'QA', avatarClass: 'bg-agent-qa' },
  [AgentRole.ReviewAgent]: { label: 'Review Agent', mark: 'RV', avatarClass: 'bg-agent-review' },
  [AgentRole.FrontendReviewer]: {
    label: 'Frontend Reviewer',
    mark: 'FR',
    avatarClass: 'bg-agent-frontend-reviewer',
  },
  [AgentRole.BackendReviewer]: {
    label: 'Backend Reviewer',
    mark: 'BR',
    avatarClass: 'bg-agent-backend-reviewer',
  },
  [AgentRole.QaReviewer]: { label: 'QA Reviewer', mark: 'QR', avatarClass: 'bg-agent-qa-reviewer' },
  [AgentRole.Designer]: { label: 'Designer', mark: 'DS', avatarClass: 'bg-agent-designer' },
};
