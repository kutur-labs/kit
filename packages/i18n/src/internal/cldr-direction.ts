/**
 * Static CLDR text-direction table. Avoids runtime variance across browsers that lack
 * `Intl.Locale#getTextInfo()` while staying consistent with Node 26 ICU.
 */

export type Direction = "ltr" | "rtl";

export const RTL_SCRIPTS: ReadonlySet<string> = new Set([
  "Adlm",
  "Arab",
  "Armi",
  "Avst",
  "Chrs",
  "Cprt",
  "Elym",
  "Gara",
  "Hatr",
  "Hebr",
  "Hung",
  "Khar",
  "Lydi",
  "Mand",
  "Mani",
  "Mend",
  "Merc",
  "Mero",
  "Narb",
  "Nbat",
  "Nkoo",
  "Orkh",
  "Ougr",
  "Palm",
  "Phli",
  "Phlp",
  "Phnx",
  "Prti",
  "Rohg",
  "Samr",
  "Sarb",
  "Sidt",
  "Sogd",
  "Sogo",
  "Syrc",
  "Thaa",
  "Yezi",
]);

export const RTL_LANGUAGES: ReadonlySet<string> = new Set([
  "ar",
  "arc",
  "ckb",
  "dv",
  "fa",
  "he",
  "iw",
  "khw",
  "ks",
  "ps",
  "sd",
  "ug",
  "ur",
  "yi",
]);

const scriptSubtagPattern = /^[A-Za-z]{4}$/;

const titleCaseScript = (script: string): string =>
  `${script.slice(0, 1).toUpperCase()}${script.slice(1).toLowerCase()}`;

const maximizedScript = (locale: string): string | undefined => {
  try {
    return new Intl.Locale(locale).maximize().script;
  } catch {
    return undefined;
  }
};

/**
 * Resolves reading direction from a BCP-47 locale tag using `Intl.Locale#maximize()` to infer
 * region-implied and language-default scripts against Unicode RTL scripts. Falls back to an
 * explicit script subtag or `RTL_LANGUAGES` for malformed tags.
 */
export const directionOfTag = (locale: string): Direction => {
  const trimmed = locale.trim();
  const script = maximizedScript(trimmed);

  if (script !== undefined) {
    return RTL_SCRIPTS.has(titleCaseScript(script)) ? "rtl" : "ltr";
  }

  const parts = trimmed.split("-");
  const primary = (parts[0] ?? "").toLowerCase();
  const maybeScript = parts[1];

  if (maybeScript !== undefined && scriptSubtagPattern.test(maybeScript)) {
    return RTL_SCRIPTS.has(titleCaseScript(maybeScript)) ? "rtl" : "ltr";
  }

  return RTL_LANGUAGES.has(primary) ? "rtl" : "ltr";
};
