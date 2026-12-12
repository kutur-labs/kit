// A style module: everything Dialog's elements can be drawn with, a recipe each.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import * as Facts from "../design/facts.css.ts";
import { modal, modalWidths, motion, surface, text, themes } from "../design/looks.css.ts";
import { parts as buttonParts } from "./button.css.ts";

export const parts = {
  // The backdrop covers the page, so a caller sets what it paints and nothing of its box.
  backdrop: Part.make("@kutur-kit/effect-ui/Dialog.backdrop", Facts.backdrop, {
    allow: ["backgroundColor", "backdropFilter", "opacity"],
    tokens: themes,
  }),
  // The popup scrolls what does not fit.
  popup: Part.make("@kutur-kit/effect-ui/Dialog.popup", Facts.dialog.popup, {
    deny: ["overflowInline", "overflowBlock"],
    tokens: themes,
  }),
  viewport: Part.make("@kutur-kit/effect-ui/Dialog.viewport", Facts.dialog.viewport, {
    tokens: themes,
  }),
  // Its end is kept clear of the close button.
  header: Part.make("@kutur-kit/effect-ui/Dialog.header", Part.noFacts, {
    deny: ["paddingInlineStart", "paddingInlineEnd"],
    tokens: themes,
  }),
  title: Part.make("@kutur-kit/effect-ui/Dialog.title", Part.noFacts, { tokens: themes }),
  description: Part.make("@kutur-kit/effect-ui/Dialog.description", Part.noFacts, {
    tokens: themes,
  }),
  footer: Part.make("@kutur-kit/effect-ui/Dialog.footer", Part.noFacts, { tokens: themes }),
};

/** The dimmed layer behind the popup. A scrim fades and does not shrink. */
export const backdrop = Recipe.make(parts.backdrop, {
  base: Look.merge(surface.scrim, motion.slow),
  variants: {
    /** Leaving, or not yet in. */
    away: Recipe.flag(Look.merge(motion.hidden, motion.unscaled, motion.brisk)),
  },
});

/** The layer that centres the popup on the page. */
export const viewport = Recipe.make(parts.viewport, { base: modal.viewport });

/** The panel: a raised surface over the scrim, rounder and farther off the page than a popup. */
export const popup = Recipe.make(parts.popup, {
  base: Look.merge(surface.modal, motion.slow, modal.popup),
  variants: {
    /** The panel's width: 24, 32 (default) or 44rem at most. */
    width: Recipe.withDefault(modalWidths, "md"),
    /** Leaving, or not yet in. */
    away: Recipe.flag(Look.merge(motion.hidden, motion.shrunk, motion.brisk)),
  },
});

/** The title over the description, clear of the corner button. */
export const header = Recipe.make(parts.header, { base: Look.merge(modal.header, modal.clear) });

export const title = Recipe.make(parts.title, { base: text.title });

export const description = Recipe.make(parts.description, { base: text.muted });

/** The actions, the main one last; they wrap under each other where they do not fit. */
export const footer = Recipe.make(parts.footer, { base: modal.footer });

/** The close button's place: the popup's corner. An override of a `Button`. */
export const corner = Part.override(buttonParts.button, modal.corner);
