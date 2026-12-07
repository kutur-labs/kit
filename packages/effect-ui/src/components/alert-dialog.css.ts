// A style module: everything AlertDialog's elements can be drawn with, a recipe each. Its parts
// are a Dialog's, so it is drawn with the Dialog's looks and contracts: the two read as one
// family.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import { free, modal, modalWidths, motion, surface, text } from "../design/looks.css.ts";
import {
  backdrop as dialogBackdrop,
  popup as dialogPopup,
  viewport as dialogViewport,
} from "./dialog.css.ts";

/** The dimmed layer behind the popup. A scrim fades and does not shrink. */
export const backdrop = Recipe.make(Recipe.part(dialogBackdrop), {
  base: Look.merge(surface.scrim, motion.slow),
  variants: {
    /** Leaving, or not yet in. */
    away: Recipe.flag(Look.mergeAll(motion.hidden, motion.unscaled, motion.brisk)),
  },
});

/** The layer that centres the popup on the page. */
export const viewport = Recipe.make(Recipe.part(dialogViewport), { base: modal.viewport });

/** The panel, as a Dialog's: a raised surface over the scrim. */
export const popup = Recipe.make(Recipe.part(dialogPopup), {
  base: Look.mergeAll(surface.modal, motion.slow, modal.popup),
  variants: {
    /** The panel's width: 24 (default), 32 or 44rem at most. A question and its answers. */
    width: Recipe.withDefault(modalWidths, "sm"),
    /** Leaving, or not yet in. */
    away: Recipe.flag(Look.mergeAll(motion.hidden, motion.shrunk, motion.brisk)),
  },
});

/** The title over the description. No corner button stands beside them. */
export const header = Recipe.make(free, { base: modal.header });

export const title = Recipe.make(free, { base: text.title });

export const description = Recipe.make(free, { base: text.muted });

/** The answers, the main one last; they wrap under each other where they do not fit. */
export const footer = Recipe.make(free, { base: modal.footer });
