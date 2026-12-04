import {
  Component,
  DestroyRef,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import {
  listBrandItems,
  type ApprovalBrand,
  type ApprovalBrandVariants,
  type BrandFontChoice,
  type BrandFonts,
  type BrandVariantChoice,
  type BrandVariantsRequest,
  type PhotoRules,
} from '@contracts';
import { HARMONY_SCHEMES, type HarmonyScheme } from '@contracts/colour';
import { readBrandColours } from '@shared/utils/read-brand-colours.util';
import type { BrandFileView, BrandUploads } from '@shared/models/approval.model';
import { BRAND_FILE_TYPES, BRAND_TEXT } from '@shared/models/brand.constants';
import { describeFileLimits } from '@shared/utils/describe-file-limits.util';
import { BrandMockup } from '@shared/ui/brand-mockup/brand-mockup';
import { BrandFontsPicker } from '@shared/ui/brand-fonts/brand-fonts';
import { toFontStacks } from '@shared/utils/to-font-stacks.util';
import { ImagePreview } from '@shared/ui/image-preview/image-preview';
import { omitKey } from '@shared/utils/omit-key.util';
import { buildPaletteChange } from '@shared/utils/build-palette-change.util';
import { adviseBrandColours } from '@shared/utils/advise-brand-colours.util';
import { ApproveTick } from '@shared/ui/approve-tick/approve-tick';
import { BrandIcon } from '@shared/ui/brand-icon/brand-icon';
import { BrandFileRow } from '@shared/ui/brand-file-row/brand-file-row';
import { BrandVariants } from '@shared/ui/brand-variants/brand-variants';
import { attachBrandVariants, groupBrandVariants } from '@shared/utils/attach-brand-variants.util';
import { BrandTicks } from './brand-ticks';
import { ChosenFiles, PHOTOS, type BrandFile } from './chosen-files';

/** What the person changed on the brand: colours (only the changed ones) and own files. */
export interface BrandReviewChange {
  /** The product's new name, or null when she kept the designer's. */
  readonly name: string | null;
  /** The colour scheme she chose, or null when she kept the designer's. */
  readonly scheme: HarmonyScheme | null;
  /** The heading and body fonts she chose from the Factory's list, or null when she kept the designer's. */
  readonly fonts: BrandFonts | null;
  readonly palette: Readonly<Record<string, string>>;
  readonly uploads: BrandUploads;
  /** Changed colours that break a pair or the scheme; the card asks to change or keep them first. */
  readonly colourConflicts: number;
  /** The person saw why and keeps them: the designer adapts the rest of the brand. */
  readonly keepsConflicts: boolean;
  /** The items the person ticked, as they are now (run-8 BUG-38). */
  readonly approvedItems: readonly string[];
  /** Every item ticked: the brand may be approved. */
  readonly allApproved: boolean;
  /** A photo of hers is being compressed: approving now would send the card without it. */
  readonly compressing: boolean;
}

const OWN_FILE_KINDS = (uploads: BrandUploads): ReadonlySet<string> =>
  new Set(Object.keys(uploads).filter(kind => kind !== 'cardPhotos'));

/** The logo's colours that become the brand's: the first is the main colour, the second the accent. */
const LOGO_ROLES = ['primary', 'accent'] as const;

/** The designer's file of a kind: the logo or favicon, or the photo of that slot (none yet when absent). */
function findBrandFile(brand: ApprovalBrand, kind: BrandFile): string | undefined {
  if (kind === 'logo' || kind === 'favicon') return brand[kind];
  return brand.photos?.find(photo => photo.use === kind)?.file;
}

/**
 * The designer's brand on its approval card, in the order the person decides it (run-8
 * BUG-38): the logo (hers, traced into an SVG when it is a picture, and its colours offered),
 * the colours as pickers with their samples, the favicon, the icons as the product shows them,
 * the photos — each with her tick and, but for the photos, a prompt for three variants — and a
 * mock-up of the product that redraws with every change (thesis 2.5.3).
 */
@Component({
  selector: 'fc-brand-review',
  imports: [
    ApproveTick,
    BrandFileRow,
    BrandFontsPicker,
    BrandIcon,
    BrandMockup,
    BrandVariants,
    ImagePreview,
  ],
  templateUrl: './brand-review.html',
})
export class BrandReview {
  readonly brand = input.required<ApprovalBrand>();
  /** Turns a repository path into the address of its picture. */
  readonly fileUrl = input<(path: string) => string>(path => path);
  /** Where this card's ticks are kept in the browser (the task's id); empty keeps none. */
  readonly ticksKey = input('');
  /** The variants the person asked for on this card (run-8 BUG-38). */
  readonly variants = input<readonly ApprovalBrandVariants[]>([]);
  /** How her own photos are sent (DEF-IMG-01); without them the server's limit decides. */
  readonly photoRules = input<PhotoRules | null>(null);
  /** The fonts of the Factory's list she may choose (DEF-DS-08); without them the card names the designer's. */
  readonly fontChoice = input<BrandFontChoice | null>(null);
  readonly changed = output<BrandReviewChange>();
  readonly variantsAsked = output<BrandVariantsRequest>();
  readonly variantChosen = output<BrandVariantChoice>();

  protected readonly text = BRAND_TEXT;
  protected readonly limits = computed(() => describeFileLimits(this.photoRules()));
  private readonly palette = signal<Readonly<Record<string, string>>>({});
  /** The name she wrote; empty keeps the designer's (run-9: the card could not rename the product). */
  private readonly newName = signal('');
  protected readonly shownName = computed(() => this.newName() || this.brand().name);
  /** The fonts she chose; none keeps the designer's. */
  private readonly newFonts = signal<BrandFonts | null>(null);
  protected readonly shownFonts = computed(() => this.newFonts() ?? this.brand().fonts);
  /** The mock-up draws with the stacks the product will have. */
  protected readonly mockupFonts = computed(() =>
    toFontStacks(this.shownFonts(), this.fontChoice()?.options ?? [])
  );
  protected readonly files = new ChosenFiles();

  protected readonly colours = computed(() =>
    readBrandColours(this.brand().palette, this.palette())
  );
  /** Every item the person approves one by one, as it is now: a changed one needs a new tick. */
  protected readonly items = computed(() =>
    listBrandItems({
      brand: this.brand(),
      palette: this.palette(),
      ownFiles: OWN_FILE_KINDS(this.files.uploads()),
    })
  );
  private readonly ticks = new BrandTicks(this.items, this.ticksKey);
  protected readonly ticksText = computed(() =>
    this.text.ticks(this.ticks.ticked().length, this.items().length)
  );
  private readonly variantsByItem = computed(() => groupBrandVariants(this.variants()));
  protected readonly colourRows = computed(() =>
    this.colours().map(colour => this.describeRow(`colour:${colour.name}`, colour))
  );
  /** The scheme the card checks against: hers when she chose one, else the designer's. */
  private readonly newScheme = signal<HarmonyScheme | null>(null);
  protected readonly schemes = computed(() => {
    const current = this.newScheme() ?? this.brand().harmony?.scheme ?? null;
    return HARMONY_SCHEMES.map(scheme => ({
      scheme,
      label: this.text.advice.schemes[scheme],
      selected: scheme === current,
    }));
  });
  /** The brand as the card checks it: with the scheme she chose. */
  private readonly checkedBrand = computed(() => {
    const brand = this.brand();
    const scheme = this.newScheme();
    return scheme && brand.harmony ? { ...brand, harmony: { ...brand.harmony, scheme } } : brand;
  });
  /** What each changed colour breaks and a colour near it that fits (run-6). */
  protected readonly advice = computed(() =>
    adviseBrandColours(this.checkedBrand(), this.colours())
  );
  protected readonly adviceByColour = computed(
    () => new Map(this.advice().map(advice => [advice.name, advice]))
  );
  protected readonly keepsConflicts = signal(false);
  protected readonly shownPalette = computed(() =>
    Object.fromEntries(this.colours().map(colour => [colour.name, colour.value]))
  );
  protected readonly logoRow = computed(() => this.describeFile('logo'));
  protected readonly faviconRow = computed(() => this.describeFile('favicon'));
  protected readonly photoRows = computed(() => PHOTOS.map(kind => this.describeFile(kind)));
  protected readonly logoUrl = computed(() => this.logoRow().url || null);
  /** Her own logo as the card shows it: the picture beside its trace, and whether it came out rough. */
  protected readonly chosenLogo = computed(() => {
    const logo = this.files.logo();
    return {
      originalUrl: logo?.originalUrl ?? '',
      traced: logo?.analysis.traced ?? false,
      rough: logo?.analysis.rough ?? false,
    };
  });
  /** Her logo's colours as the brand's main colour and accent, when it has them (run-8 BUG-38). */
  protected readonly logoColours = computed(() => {
    const colours = this.files.logo()?.analysis.colours ?? [];
    const named = LOGO_ROLES.filter(role => role in this.brand().palette);
    return { colours, oneColour: colours.length === 1, roles: named.slice(0, colours.length) };
  });
  /** The icon set (run-3, case 46): what each icon marks, its PrimeIcons name or the picture of an own SVG. */
  protected readonly icons = computed(() =>
    (this.brand().icons ?? []).map(icon =>
      this.describeRow(`icon:${icon.use}`, {
        use: icon.use,
        name: icon.primeIcon ?? this.text.ownIcon,
        primeIcon: icon.primeIcon ?? null,
        url: icon.file ? this.fileUrl()(icon.file) : null,
      })
    )
  );

  constructor() {
    // Ticks kept from before a reload count at once: the card learns whether all are given.
    afterNextRender(() => this.emit());
    inject(DestroyRef).onDestroy(() => this.files.releaseAll());
  }

  /** The person ticks an item, or takes the tick back; the browser keeps the ticks. */
  protected tick(item: string, approved: boolean): void {
    this.ticks.toggle(item, approved);
    this.emit();
  }

  /** Another scheme; the designer's own is no change. */
  protected chooseScheme(value: string): void {
    const scheme = HARMONY_SCHEMES.find(option => option === value) ?? null;
    this.newScheme.set(scheme === this.brand().harmony?.scheme ? null : scheme);
    this.emit();
  }

  /** Her fonts; the designer's own are no change. */
  protected chooseFonts(fonts: BrandFonts): void {
    const { heading, body } = this.brand().fonts;
    this.newFonts.set(fonts.heading === heading && fonts.body === body ? null : fonts);
    this.emit();
  }

  protected rename(value: string): void {
    this.newName.set(value);
    this.emit();
  }

  protected pick(name: string, value: string): void {
    this.palette.update(all => ({ ...all, [name]: value }));
    this.emit();
  }

  /** Her logo's colours become the main colour and the accent; the card checks them as any of hers. */
  protected useLogoColours(): void {
    const { colours, roles } = this.logoColours();
    this.palette.update(all => ({
      ...all,
      ...Object.fromEntries(roles.map((role, index) => [role, colours[index] ?? ''])),
    }));
    this.emit();
  }

  /** The person keeps colours that do not fit, having read why. */
  protected keep(kept: boolean): void {
    this.keepsConflicts.set(kept);
    this.emit();
  }

  protected undo(name: string): void {
    this.palette.update(all => omitKey(all, name));
    this.emit();
  }

  /** The card learns at once that a file is being prepared, and again when it is ready. */
  protected async choose(kind: string, file: File): Promise<void> {
    const chosen = this.files.choose(kind as BrandFile, file, this.photoRules());
    this.emit();
    await chosen;
    this.emit();
  }

  protected remove(kind: string): void {
    this.files.remove(kind as BrandFile);
    this.emit();
  }

  /** Takes the chosen card photos in their order; one too large refuses them all. */
  protected async chooseCards(event: Event): Promise<void> {
    const picker = event.target as HTMLInputElement;
    const files = Array.from(picker.files ?? []);
    picker.value = '';
    if (!files.length) return;
    const chosen = this.files.chooseCards(files, this.photoRules());
    this.emit();
    await chosen;
    this.emit();
  }

  protected removeCards(): void {
    this.files.removeCards();
    this.emit();
  }

  protected ask(item: string, prompt: string): void {
    this.variantsAsked.emit({ item, prompt });
  }

  /** A file of the card as its row shows it: hers or the designer's, her tick, its variants. */
  private describeFile(kind: BrandFile): BrandFileView {
    const path = findBrandFile(this.brand(), kind);
    const preview = this.files.previews()[kind];
    return this.describeRow(kind, {
      kind,
      label: this.text[kind],
      url: preview ?? (path ? this.fileUrl()(path) : ''),
      own: Boolean(preview),
      accept: PHOTOS.includes(kind) ? this.limits().photoTypes : BRAND_FILE_TYPES,
    });
  }

  /** A row with its item's tick and the variants asked for it. */
  private describeRow<T extends object>(key: string, row: T) {
    return attachBrandVariants(key, this.ticks.attach(key, row), this.variantsByItem());
  }

  private emit(): void {
    const colourConflicts = this.advice().length;
    if (!colourConflicts) this.keepsConflicts.set(false);
    const name = this.newName().trim();
    this.changed.emit({
      name: name && name !== this.brand().name ? name : null,
      scheme: this.newScheme(),
      fonts: this.newFonts(),
      palette: buildPaletteChange(this.colours()),
      uploads: this.files.uploads(),
      colourConflicts,
      keepsConflicts: this.keepsConflicts(),
      approvedItems: this.ticks.ticked(),
      allApproved: this.ticks.allTicked(),
      compressing: this.files.busy(),
    });
  }
}
