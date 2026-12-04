import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';

/** The brand: black and white, square corners (decision sheet). */
export const YourChoicePreset = definePreset(Aura, {
  primitive: {
    borderRadius: { none: '0', xs: '0', sm: '0', md: '0', lg: '0', xl: '0' },
  },
  semantic: {
    primary: {
      50: '{neutral.50}',
      100: '{neutral.100}',
      200: '{neutral.200}',
      300: '{neutral.300}',
      400: '{neutral.400}',
      500: '{neutral.500}',
      600: '{neutral.600}',
      700: '{neutral.700}',
      800: '{neutral.800}',
      900: '{neutral.900}',
      950: '{neutral.950}',
    },
    focusRing: { width: '2px', style: 'solid', color: '{neutral.950}', offset: '2px' },
    colorScheme: {
      light: {
        surface: {
          0: '#ffffff',
          50: '{neutral.50}',
          100: '{neutral.100}',
          200: '{neutral.200}',
          300: '{neutral.300}',
          400: '{neutral.400}',
          500: '{neutral.500}',
          600: '{neutral.600}',
          700: '{neutral.700}',
          800: '{neutral.800}',
          900: '{neutral.900}',
          950: '{neutral.950}',
        },
        primary: {
          color: '{neutral.950}',
          contrastColor: '#ffffff',
          hoverColor: '{neutral.800}',
          activeColor: '{neutral.700}',
        },
        highlight: {
          background: '{neutral.950}',
          focusBackground: '{neutral.800}',
          color: '#ffffff',
          focusColor: '#ffffff',
        },
        mask: { background: 'rgba(10, 10, 10, 0.45)', color: '{surface.200}' },
      },
    },
  },
});
