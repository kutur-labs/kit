// A token group's id as text: its label, `~` and a hash of its definition (`groupId` in
// names.ts). A label is letters and digits, and `~` stands beside one in no path or sentence, so a
// sentence's text can be read for ids. This module imports nothing: every refusal's message reads
// it.

/** How many base-36 digits of the hash a group's id holds. */
export const groupDigits = 8;

/**
 * A token's id as a pattern's source: `<label>~<hash>.<name>`. The hash may be missing: a test
 * spelt by hand with the label alone is read as one of a token, and refused as one no group made.
 */
export const tokenIdSource = String.raw`[a-z][\dA-Za-z]*(?:~[\da-z]{${groupDigits}})?\.[a-z][\dA-Za-z]*`;

const idIn = new RegExp(
  String.raw`(?<![\dA-Za-z])([a-z][\dA-Za-z]*)~[\da-z]{${groupDigits}}(?![\dA-Za-z])`,
  "g",
);

/** Text with every group's id in it printed by the group's label: `palette.bg`, `palette`. */
export const shownToken = (text: string): string => text.replace(idIn, "$1");
