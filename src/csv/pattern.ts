const SPECIAL_CHARACTERS = /[\\^$.*+?()[\]{}|/-]/g;

/** The character escaped to be read literally inside a `RegExp`, also inside a character class. */
export function escapeRegExp(text: string): string {
  return text.replace(SPECIAL_CHARACTERS, "\\$&");
}
