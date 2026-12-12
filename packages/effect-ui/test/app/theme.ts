// An app's theme in its head: the class of `<html>` and of `<body>`.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { body, html } from "./theme.css.ts";

/** The scheme an app stores: the system's, or one the user chose. */
export type Scheme = NonNullable<Recipe.Props<typeof html>["scheme"]>;

/**
 * Entries for the document's head: the page's colors, the scheme and the brand. A root component
 * whose model stores the scheme reads it from `$`: `head: ($) => [...head($.model.scheme)]`.
 */
export const head = (scheme: Scheme) => [Style.htmlClass(html, { scheme }), Style.bodyClass(body)];
