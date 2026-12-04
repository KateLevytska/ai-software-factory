/** What an `<img>` of a photo needs: its source, the `srcset` of the three renditions and the `sizes` the place gives it. */
export interface PhotoImage {
  readonly src: string;
  readonly srcset: string;
  readonly sizes: string;
}
