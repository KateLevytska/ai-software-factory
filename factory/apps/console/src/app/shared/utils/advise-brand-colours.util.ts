import type { ApprovalBrand } from '@contracts';
import {
  checkDangerDistinction,
  checkHarmony,
  checkSurfaceContrast,
  listFittingSchemes,
  suggestColour,
  type ContrastFinding,
  type DistinctionFinding,
  type HarmonyFinding,
} from '@contracts/colour';
import type { BrandColourViewModel, ColourAdviceViewModel } from '@shared/models/approval.model';
import { BRAND_TEXT } from '@shared/models/brand.constants';

const describeContrast = (finding: ContrastFinding): string =>
  BRAND_TEXT.advice.contrast({
    role: BRAND_TEXT.advice.roles[finding.role],
    surface: finding.surface,
    ratio: finding.ratio,
    required: finding.required,
  });

const describeHarmony = (finding: HarmonyFinding): string =>
  BRAND_TEXT.advice.harmony(finding.hueOffset, BRAND_TEXT.advice.schemes[finding.scheme]);

const describeDanger = (finding: DistinctionFinding): string =>
  BRAND_TEXT.advice.danger(finding.hueDistance, finding.required);

/**
 * What the owner's colours break, colour by colour, and the nearest colour that fits: the card
 * says it at once, as the owner picks (DEF-UI-04, run-6). Colours left as proposed get no advice;
 * the designer's own colours passed the gate.
 */
export function adviseBrandColours(
  brand: ApprovalBrand,
  colours: readonly BrandColourViewModel[]
): ColourAdviceViewModel[] {
  const palette = Object.fromEntries(colours.map(colour => [colour.name, colour.value]));
  const surfaces = brand.surfaces ?? [];
  const contrast = checkSurfaceContrast(palette, surfaces);
  const harmony = brand.harmony ? checkHarmony(palette, brand.harmony) : [];
  const danger = checkDangerDistinction(palette);
  return colours
    .filter(colour => colour.changed)
    .map(colour => ({
      name: colour.name,
      problems: [
        ...contrast.filter(finding => finding.colours.includes(colour.name)).map(describeContrast),
        ...harmony.filter(finding => finding.colour === colour.name).map(describeHarmony),
        ...danger.filter(finding => finding.colour === colour.name).map(describeDanger),
      ],
      offScheme: harmony.some(finding => finding.colour === colour.name),
    }))
    .filter(advice => advice.problems.length)
    .map(({ offScheme, ...advice }) => ({
      ...advice,
      suggestion: suggestColour(palette, surfaces, brand.harmony, advice.name),
      // Her colour may fit another scheme as it is (run-9: a blue accent beside a red primary).
      schemes: offScheme ? listFittingSchemes(palette, [advice.name]) : [],
    }));
}
