// The page's look, for the root component's `head`. The server renders both classes, so the first
// paint has them, and what the top layer holds inherits them.

import { page } from "@kutur-kit/effect-ui-stylex/looks";
import * as stylex from "@stylexjs/stylex";

/** The class of `<html>`: the page's colors and typeface, in the system's scheme. */
export const htmlClass = stylex.attrs(page.root).class ?? "";

/** The class of `<body>`: the size of the page's text. */
export const bodyClass = stylex.attrs(page.body).class ?? "";
