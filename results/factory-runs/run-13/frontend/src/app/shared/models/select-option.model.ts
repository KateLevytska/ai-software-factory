/** One choice of a closed list (DEF-FORM-01): what the form holds, what the person reads, an icon and a group. */
export interface SelectOption {
  readonly value: string;
  readonly label: string;
  /** The name of an icon of the brand's folder drawn before the label. */
  readonly icon?: string;
  /** The heading it is listed under; a list with none is flat. */
  readonly group?: string;
}

/** The options of one heading, as the library lists them. */
export interface SelectOptionGroup {
  readonly label: string;
  readonly items: readonly SelectOption[];
}
