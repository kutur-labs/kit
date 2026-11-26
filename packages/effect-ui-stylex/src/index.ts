// First, so it runs before any module of this package that defines styles.
import "./internal/compiled.ts";

export { sx, type SxStyles } from "./sx.ts";

export * as ButtonStyle from "./button-style.ts";

export * as DialogStyle from "./dialog-style.ts";

export * as SwitchStyle from "./switch-style.ts";

export * as TabsStyle from "./tabs-style.ts";
