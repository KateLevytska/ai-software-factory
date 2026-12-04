/**
 * The one height of every PrimeNG field and button (DEF-DS-01, the generated \`h-control\`): set once
 * through PrimeNG's pass-through API, never by global \`.p-*\` overrides (FE-PRIME-02).
 */
const CONTROL = { root: { class: 'min-h-control' } };

export const CONTROL_PASS_THROUGH = {
  button: CONTROL,
  inputtext: CONTROL,
  select: CONTROL,
  multiselect: CONTROL,
  inputnumber: CONTROL,
  password: CONTROL,
  datepicker: CONTROL,
} as const;
