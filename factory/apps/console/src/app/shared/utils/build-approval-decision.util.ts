import { HumanDecisionKind, type BrandChanges, type BrandFonts, type BrandLook } from '@contracts';
import type { HarmonyScheme } from '@contracts/colour';
import type { ApprovalDecision, BrandUploads } from '@shared/models/approval.model';

/** What an approval card knows when the person approves. */
export interface ApprovalDraft {
  readonly taskId: string;
  readonly comment: string;
  readonly questions: readonly { readonly id: string; readonly answer: string }[];
  readonly brand: {
    /** The product's new name, null when she kept the designer's. */
    readonly name?: string | null;
    /** The colour scheme she chose, null when she kept the designer's. */
    readonly scheme?: HarmonyScheme | null;
    /** The fonts she chose from the Factory's list, null when she kept the designer's. */
    readonly fonts?: BrandFonts | null;
    readonly palette: Readonly<Record<string, string>>;
    readonly uploads: BrandUploads;
    readonly approvedItems: readonly string[];
  } | null;
  /** Brand gate: the look she changed on the card, none when she kept the product's. */
  readonly look?: BrandLook | null;
}

/** The name, the scheme and the fonts she chose: each only when she changed it. */
function collectOwnerChoices(brand: ApprovalDraft['brand']): BrandChanges {
  const name = brand?.name;
  const scheme = brand?.scheme;
  const fonts = brand?.fonts;
  return {
    ...(name ? { name } : {}),
    ...(scheme ? { scheme } : {}),
    ...(fonts ? { fonts } : {}),
  };
}

/** The brand's changes she made: the name, her colours, her fonts and her look; nothing when she kept them. */
function collectBrandChanges(draft: ApprovalDraft): Pick<ApprovalDecision, 'brand'> {
  const palette = draft.brand?.palette ?? {};
  const changes = {
    ...collectOwnerChoices(draft.brand),
    ...(Object.keys(palette).length ? { palette } : {}),
    ...(draft.look ? { look: draft.look } : {}),
  };
  return Object.keys(changes).length ? { brand: changes } : {};
}

/** The approval: the answers, and a comment, changed colours and own files only when there are any. */
export function buildApprovalDecision(draft: ApprovalDraft): ApprovalDecision {
  const comment = draft.comment.trim();
  const uploads = draft.brand?.uploads ?? {};
  return {
    taskId: draft.taskId,
    kind: HumanDecisionKind.Approve,
    ...(comment ? { comment } : {}),
    answers: draft.questions.map(question => ({
      questionId: question.id,
      answer: question.answer.trim(),
    })),
    ...collectBrandChanges(draft),
    ...(Object.keys(uploads).length ? { uploads } : {}),
    ...(draft.brand ? { approvedItems: draft.brand.approvedItems } : {}),
  };
}
