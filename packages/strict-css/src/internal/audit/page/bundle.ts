// The entry of the script the Playwright host injects into every document: the registry under
// its key, once. It runs in every frame an init script reaches, and the audit reads the top
// document alone, so a frame gets none.
import { keyPrefix } from "../protocol.ts";
import { install } from "./entry.ts";

declare const STRICT_CSS_AUDIT_VERSION: string;

if (window === window.top) {
  const key = Symbol.for(`${keyPrefix}${STRICT_CSS_AUDIT_VERSION}`);

  if (!(key in globalThis)) Reflect.set(globalThis, key, install());
}
