// The page's look, for the root component's `head`. The server renders both classes, so the first
// paint has them, and what the top layer holds inherits them.

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import { page } from "@kutur-kit/ui/looks";

// The two rules a look cannot express: an element with `hidden` and a closed popover stay
// hidden whatever class sets their `display`. Import it once, here or in the app's own CSS.
import "@kutur-kit/ui/reset.css";

/** `<html>` takes the page's colors and typeface, `<body>` its text size. */
export const head = [Style.htmlClass(page.root), Style.bodyClass(page.body)];
