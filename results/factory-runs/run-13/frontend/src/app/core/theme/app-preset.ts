import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';

/**
 * PrimeNG preset read from the theme's tokens, never from colours of its own (FE-PRIME-01,
 * DEF-VAR-01): the generated block of styles.css sets them from the approved brand, so one change
 * of the brand reaches PrimeNG too. Fields and buttons take the product's corners and frame
 * (DEF-DS-01, DEF-DS-02); their one height is styles.css's.
 */
export const AppPreset = definePreset(Aura, {
  semantic: {
    primary: {
      50: 'color-mix(in oklab, var(--color-primary) 8%, white)',
      100: 'color-mix(in oklab, var(--color-primary) 16%, white)',
      200: 'color-mix(in oklab, var(--color-primary) 32%, white)',
      300: 'color-mix(in oklab, var(--color-primary) 48%, white)',
      400: 'color-mix(in oklab, var(--color-primary) 72%, white)',
      500: 'var(--color-primary)',
      600: 'var(--color-primary-hover)',
      700: 'color-mix(in oklab, var(--color-primary-hover) 80%, black)',
      800: 'color-mix(in oklab, var(--color-primary-hover) 64%, black)',
      900: 'color-mix(in oklab, var(--color-primary-hover) 48%, black)',
      950: 'color-mix(in oklab, var(--color-primary-hover) 32%, black)',
    },
    formField: {
      borderRadius: 'var(--radius-control)',
      borderColor: 'var(--color-border)',
      hoverBorderColor: 'var(--color-text-secondary)',
      focusBorderColor: 'var(--color-primary)',
      invalidBorderColor: 'var(--color-danger)',
      color: 'var(--color-text)',
      placeholderColor: 'var(--color-text-secondary)',
      background: 'var(--color-canvas)',
    },
  },
  components: {
    button: {
      root: {
        borderRadius: 'var(--radius-control)',
      },
    },
  },
});
