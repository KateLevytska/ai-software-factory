/** One action of an `ht-menu`: its words, its icon (a file of the brand's folder) and whether it destroys. */
export interface MenuAction {
  /** What the menu reports when the action is chosen. */
  readonly key: string;
  readonly label: string;
  /** The name of the icon in the brand's folder (`phone`, `ban`). */
  readonly icon: string;
  /** The destroying action is in the danger colour. */
  readonly danger?: boolean;
}
