import { describe, it, expect } from 'vitest';
import type { ApprovalBrand } from '@contracts';
import { ColourRole, HarmonyScheme, ThemeMode, checkSurfaceContrast } from '@contracts/colour';
import { adviseBrandColours } from './advise-brand-colours.util';
import { readBrandColours } from './read-brand-colours.util';

const brand: ApprovalBrand = {
  name: 'Hotel Booking',
  palette: { primary: '#1f4e79', accent: '#c9822b', neutral: '#292929' },
  fonts: { heading: 'Montserrat', body: 'Inter' },
  logo: 'frontend/public/brand/logo.svg',
  favicon: 'frontend/public/brand/favicon.svg',
  surfaces: [
    {
      name: 'page',
      theme: ThemeMode.Light,
      background: '#ffffff',
      colours: {
        [ColourRole.Text]: 'neutral',
        [ColourRole.Primary]: 'primary',
        [ColourRole.TextInverse]: '#ffffff',
      },
    },
  ],
  harmony: { scheme: HarmonyScheme.Complementary },
};

const advise = (changes: Record<string, string>) =>
  adviseBrandColours(brand, readBrandColours(brand.palette, changes));

describe('adviseBrandColours', () => {
  it('says nothing about colours left as proposed or changed to one that fits', () => {
    expect(advise({})).toEqual([]);
    expect(advise({ primary: '#1a4570' })).toEqual([]);
  });

  it('explains why a pale primary is unreadable and offers a colour of its hue that passes', () => {
    const [advice] = advise({ primary: '#9cc3e6' });
    expect(advice?.name).toBe('primary');
    expect(advice?.problems).toContain(
      'The label of the main button on “page” reads at 1.84:1; it needs at least 4.5:1 to stay readable (WCAG 2.2 AA).'
    );
    const suggestion = advice?.suggestion ?? '';
    expect(suggestion).toMatch(/^#[0-9a-f]{6}$/);
    const palette = { ...brand.palette, primary: suggestion };
    expect(checkSurfaceContrast(palette, brand.surfaces ?? [])).toEqual([]);
  });

  it('explains a hue that leaves the palette’s scheme', () => {
    const [advice] = advise({ accent: '#16a34a' });
    expect(advice?.problems[0]).toMatch(/its hue is \d+° away from the complementary scheme/);
  });
});
