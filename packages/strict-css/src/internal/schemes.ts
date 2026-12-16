// The schemes an app draws, as the build is told them: the option `schemes` of the plugin and
// `--schemes` of the command. The stylesheet states them on the root, and the checks of the
// whole app read these alone.

/** A color scheme. */
export type Scheme = "light" | "dark";

/** The schemes an app draws, each once, in the order `color-scheme` writes them. */
export type Schemes = ReadonlyArray<Scheme>;

/** Light and dark: the page follows the system, or the app's own choice. */
export const both: Schemes = ["light", "dark"];

/** The schemes given, in the order `color-scheme` writes them. */
export const schemesOf = (given: ReadonlyArray<Scheme> | undefined): Schemes =>
  given === undefined ? both : both.filter((scheme) => given.includes(scheme));

/** The value of `color-scheme` on the root: what the page draws is what the build read. */
export const rootScheme = (schemes: Schemes): string => schemes.join(" ");
