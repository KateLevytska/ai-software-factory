/** Whether the fields show their labels (`PRODUCT_CONFIG.brand.fieldLabels`, DEF-DS-04). */
export enum FieldLabels {
  Visible = 'visible',
  /** No field shows its label: the placeholder names it (a number with its unit); the label is for screen readers only. */
  Hidden = 'hidden',
}
