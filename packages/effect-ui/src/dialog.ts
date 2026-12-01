import type { Dialog } from "@effect/ui-kit/Dialog";
// Dialog: the elements of @effect/ui-kit's Dialog, drawn. Each takes the view's `h` and the parts
// `Dialog` hands its view, applies its own part and returns the builder, for the caller to chain
// its children on.
import type * as Component from "@effect/ui/Component";
import type { Html } from "@effect/ui/html";
import type { Not, Styled } from "@kutur-kit/effect-ui-stylex/style";

import * as stylex from "@stylexjs/stylex";

import { Button } from "./button.ts";
import { Cross } from "./icons.ts";
import { motion, surface, text } from "./looks.ts";
import { size, space } from "./tokens.stylex.ts";

// The component itself is @effect/ui-kit's: its props, events, `Story.parts` and Scenes apply as
// its documentation says.
export { Dialog, DialogTrigger } from "@effect/ui-kit/Dialog";

/** What `Dialog`'s view gets: its parts, and its state as plain values. */
export type DialogParts = Component.Headless.Parts<typeof Dialog>;

const s = stylex.create({
  // @effect/ui-kit resets the <dialog> to an empty box in the viewport's corner, so the layers
  // inside it position themselves. Centres the popup, with room around it on a small screen.
  viewport: {
    position: "fixed",
    inset: 0,
    display: "grid",
    placeItems: "center",
    paddingBlock: space.x4,
    paddingInline: space.x4,
  },
  // Positioned, for the corner button. A popup taller than the viewport scrolls inside it, and
  // scrolling to its end leaves the page still.
  popup: {
    position: "relative",
    display: "grid",
    gap: space.x4,
    inlineSize: "100%",
    maxBlockSize: "100%",
    paddingBlock: space.x6,
    paddingInline: space.x6,
    // oxlint-disable-next-line kit/effect-ui-look-level -- DialogPopup's `style` excludes overflow, so a popup taller than the viewport always scrolls
    overflowY: "auto",
    overscrollBehavior: "contain",
  },
  // The title and the description, clear of the corner button.
  // oxlint-disable-next-line kit/effect-ui-look-level -- DialogHeader's `style` excludes paddingInline
  header: { display: "grid", gap: space.x1, paddingInlineEnd: space.x8 },
  // The actions, the main one last; they wrap under each other where they do not fit.
  footer: { display: "flex", flexWrap: "wrap-reverse", justifyContent: "flex-end", gap: space.x2 },
  // The cross centres on the title's first line, and its end edge meets the popup's padding: the
  // button's own box hangs its cap into it.
  corner: {
    position: "absolute",
    // oxlint-disable-next-line kit/effect-ui-look-level -- DialogClose takes no `style`, so no caller's inset meets these
    insetBlockStart: space.x6,
    // oxlint-disable-next-line kit/effect-ui-look-level -- DialogClose takes no `style`, so no caller's inset meets these
    insetInlineEnd: `calc(${space.x6} - ${size.cap})`,
  },
});

const widths = stylex.create({
  sm: { maxInlineSize: "24rem" },
  md: { maxInlineSize: "32rem" },
  lg: { maxInlineSize: "44rem" },
});

/** The name of a width of `DialogPopup`: 24, 32 or 44rem at most. */
export type DialogWidth = keyof typeof widths;

// The backdrop covers the page, so a caller sets what it paints and nothing of its box: StyleX's
// allow-list form of a style prop.
type Paint = Readonly<{
  style?:
    | stylex.StyleXStyles<{ backgroundColor?: string; backdropFilter?: string; opacity?: number }>
    | undefined;
}>;

/** The dimmed layer behind the popup. `undefined` in a nested dialog. */
export const DialogBackdrop = <Msg>(
  h: Html.H<Msg>,
  dialog: Pick<DialogParts, "backdrop" | "transitionStatus">,
  options: Paint = {},
) =>
  dialog.backdrop(
    h.div.attrs(
      stylex.attrs(
        surface.scrim,
        motion.pop,
        motion.slow,
        dialog.transitionStatus !== null && [motion.away, motion.unscaled],
        options.style,
      ),
    ),
  );

/** The layer that centres the popup on the page. */
export const DialogViewport = <Msg>(
  h: Html.H<Msg>,
  dialog: Pick<DialogParts, "viewport">,
  options: Styled = {},
) => dialog.viewport(h.div.attrs(stylex.attrs(s.viewport, options.style)));

/** What `DialogPopup` and `DialogContent` take. The popup scrolls, so `overflow` stays its own. */
export type DialogPopupOptions = Styled<Not<"overflow" | "overflowX" | "overflowY">> &
  Readonly<{
    /** `md` when left out. */
    width?: DialogWidth | undefined;
  }>;

/**
 * The panel. It fades and grows in and leaves faster, and @effect/ui-kit closes the dialog when
 * its transition ends.
 */
export const DialogPopup = <Msg>(
  h: Html.H<Msg>,
  dialog: Pick<DialogParts, "popup" | "transitionStatus">,
  options: DialogPopupOptions = {},
) =>
  dialog.popup(
    h.div.attrs(
      stylex.attrs(
        surface.raised,
        surface.modal,
        motion.pop,
        motion.slow,
        s.popup,
        widths[options.width ?? "md"],
        dialog.transitionStatus !== null && motion.away,
        options.style,
      ),
    ),
  );

/** A `<div>` for the title and the description. Its end padding is the corner button's room. */
export const DialogHeader = <Msg>(h: Html.H<Msg>, options: Styled<Not<"paddingInline">> = {}) =>
  h.div.attrs(stylex.attrs(s.header, options.style));

/** The `<h2>` that names the dialog. */
export const DialogTitle = <Msg>(
  h: Html.H<Msg>,
  dialog: Pick<DialogParts, "title">,
  options: Styled = {},
) => dialog.title(h.h2.attrs(stylex.attrs(text.title, options.style)));

/** The `<p>` that describes the dialog. */
export const DialogDescription = <Msg>(
  h: Html.H<Msg>,
  dialog: Pick<DialogParts, "description">,
  options: Styled = {},
) => dialog.description(h.p.attrs(stylex.attrs(text.muted, options.style)));

/** A `<div>` for the actions, at the popup's end. */
export const DialogFooter = <Msg>(h: Html.H<Msg>, options: Styled = {}) =>
  h.div.attrs(stylex.attrs(s.footer, options.style));

/** A quiet button with a cross in the popup's corner, named `label`. */
export const DialogClose = <Msg>(
  h: Html.H<Msg>,
  dialog: Pick<DialogParts, "close">,
  options: Readonly<{ label?: string | undefined }> = {},
) =>
  dialog
    .close(Button(h, { variant: "ghost", size: "sm", icon: "only", style: s.corner }))
    .attr("aria-label", options.label ?? "Close")
    .children(Cross(h));

/**
 * The whole dialog: chain the popup's children on it, and it draws the portal, the backdrop and
 * the viewport around the popup and a close button in its corner. `undefined` while the dialog
 * is closed. Compose the elements above yourself for another anatomy.
 */
export const DialogContent = <Msg>(
  h: Html.H<Msg>,
  dialog: Pick<
    DialogParts,
    "portal" | "backdrop" | "viewport" | "popup" | "close" | "transitionStatus"
  >,
  options: DialogPopupOptions &
    Readonly<{
      /** The name of the corner button. `"Close"` when left out, and `null` draws none. */
      closeLabel?: string | null | undefined;
    }> = {},
) => {
  const portal = dialog.portal(h.dialog);

  if (portal === undefined) return undefined;

  // `forward` puts the caller's children on the popup, inside the portal this draws around it.
  return DialogPopup(h, dialog, options).forward((popup) =>
    portal.children(
      DialogBackdrop(h, dialog),
      DialogViewport(h, dialog).children(
        popup.children(
          options.closeLabel !== null &&
            DialogClose(h, dialog, { label: options.closeLabel ?? undefined }),
        ),
      ),
    ),
  );
};
