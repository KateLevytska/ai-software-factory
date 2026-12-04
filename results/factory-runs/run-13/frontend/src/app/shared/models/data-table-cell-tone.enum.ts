/** How a body cell of the design system's data table is drawn: the colour of its words, as the template's `bodyCell` draws it. */
export enum DataTableCellTone {
  /** The text colour: a name, an e-mail, a role. */
  Default = 'default',
  /** The secondary text colour: a date, and the dash or the words of a missing value. */
  Secondary = 'secondary',
  /** No colour of its own: a cell that holds a component with its own colours, a badge. */
  Plain = 'plain',
}
