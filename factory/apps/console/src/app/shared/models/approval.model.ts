import { HumanDecisionKind } from '@contracts';
import type {
  ApprovalBrandVariants,
  BrandChanges,
  BrandVariantChoice,
  BrandVariantsRequest,
  HumanAnswer,
} from '@contracts';
import type { HarmonyScheme } from '@contracts/colour';

/** Files a person chose on the brand card, uploaded before the approval is sent. */
export interface BrandUploads {
  readonly logo?: File;
  readonly favicon?: File;
  readonly 'auth-background'?: File;
  readonly 'hero-background'?: File;
  readonly 'profile-background'?: File;
  readonly 'resource-background'?: File;
  /** The owner's photos of the home page's cards, in card order (DEF-UI-04). */
  readonly cardPhotos?: readonly File[];
}

/** A decision taken on an approval card. */
export interface ApprovalDecision {
  readonly taskId: string;
  readonly kind: HumanDecisionKind.Approve | HumanDecisionKind.Correct;
  readonly comment?: string;
  readonly answers?: readonly HumanAnswer[];
  /** Brand gate: colours the person changed. */
  readonly brand?: BrandChanges;
  /** Brand gate: a logo or favicon of the person's own, instead of the designer's. */
  readonly uploads?: BrandUploads;
  /** Brand gate: every item the person ticked, as it is now (`listBrandItems`, run-8 BUG-38). */
  readonly approvedItems?: readonly string[];
}

/** The brand card's prompt: three variants of one item of a brand task. */
export interface BrandVariantsAsk {
  readonly taskId: string;
  readonly request: BrandVariantsRequest;
}

/** The brand card: one variant taken in place of its item. */
export interface BrandVariantPick {
  readonly taskId: string;
  readonly choice: BrandVariantChoice;
}

/** A colour of the brand on the card: the designer's value and the one shown now. */
export interface BrandColourViewModel {
  readonly name: string;
  /** What the colour is for, in the person's words: "Page background" for `background`; else its name. */
  readonly label: string;
  readonly proposed: string;
  readonly value: string;
  readonly changed: boolean;
}

/** What an owner's colour breaks on the brand and the nearest colour that fits (null: none of its hue). */
export interface ColourAdviceViewModel {
  readonly name: string;
  readonly problems: readonly string[];
  readonly suggestion: string | null;
  /** The schemes her colour fits as it is, when it leaves the palette's scheme. */
  readonly schemes: readonly HarmonyScheme[];
}

/** A question of an approval card as it is shown. */
export interface QuestionViewModel {
  readonly id: string;
  readonly text: string;
  readonly answer: string;
  readonly options: readonly { readonly option: string; readonly chosen: boolean }[];
  /** What the ids in the text refer to, from the facts of the card. */
  readonly mentions: readonly string[];
}

export interface QuestionAnswer {
  readonly questionId: string;
  readonly value: string;
}

/** A file of the brand card (logo, favicon, a photo) as its row shows it. */
export interface BrandFileView {
  /** `BrandFile`: logo, favicon, auth-background… */
  readonly kind: string;
  readonly label: string;
  /** The picture shown: hers when she chose one, else the designer's (empty: none yet). */
  readonly url: string;
  readonly own: boolean;
  /** The file types the picker offers. */
  readonly accept: string;
  /** The item she ticks (`listBrandItems`); null: nothing to approve here. */
  readonly item: string | null;
  readonly isTicked: boolean;
  /** The item's key for a prompt of three variants; null: no variants (a photo). */
  readonly variantsKey: string | null;
  readonly drawn: readonly ApprovalBrandVariants[];
}
