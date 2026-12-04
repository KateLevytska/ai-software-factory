/** Some bytes a picture's file holds at a place, written in hex: they start at the byte `offset`. */
export interface PhotoSignatureMark {
  readonly offset: number;
  readonly hex: string;
}

/** The first bytes that tell a picture's type, whatever its file is called (DEF-IMG-01): all its marks must be there. */
export interface PhotoSignature {
  readonly type: string;
  readonly marks: readonly PhotoSignatureMark[];
}
