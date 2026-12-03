// An app's page: Buttons in several variants, a Select, a Dialog, one-off restyles, a variant of
// the app's own and a themed region.

import { Button, buttonStyles, type ButtonOptions } from "@kutur-kit/effect-ui-stylex/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@kutur-kit/effect-ui-stylex/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectLabel,
  SelectTrigger,
} from "@kutur-kit/effect-ui-stylex/select";
import { color, space, tone } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { Head, UiSchema } from "effect/ui";
import { Html, HtmlHead } from "effect/ui/html";

import { bodyClass, htmlClass, roomy, soft } from "./theme.ts";

const regions = [
  { value: "fra1", label: "Frankfurt" },
  { value: "iad1", label: "Washington, D.C." },
  { value: "hnd1", label: "Tokyo", disabled: true },
] as const;

const s = stylex.create({
  form: {
    display: "grid",
    gap: space.x4,
    maxInlineSize: "28rem",
    paddingBlock: space.x6,
    paddingInline: space.x6,
  },
  field: { display: "grid", gap: space.x1 },
  row: { display: "flex", flexWrap: "wrap", gap: space.x2 },
  // One-offs: each replaces properties of the element it is passed to.
  wide: { inlineSize: "100%" },
  sheet: {
    alignSelf: { default: null, "@media (max-width: 40rem)": "end" },
    borderEndStartRadius: { default: null, "@media (max-width: 40rem)": 0 },
    borderEndEndRadius: { default: null, "@media (max-width: 40rem)": 0 },
  },
  // A tone of the app's own: every variant draws with it, hover included.
  violet: {
    [tone.base]: "light-dark(oklch(0.5 0.22 300), oklch(0.72 0.17 300))",
    [tone.on]: "#ffffff",
  },
  // A variant of the app's own, over the ghost button.
  link: {
    paddingInline: 0,
    textDecorationLine: {
      default: "none",
      ":hover": { default: null, "@media (hover: hover)": "underline" },
    },
    backgroundColor: "transparent",
    color: color.ring,
  },
  // A value known only at runtime: StyleX sets it as a custom property on the element.
  measured: (inlineSize: number) => ({ inlineSize }),
});

/** The app's own button: the library's, with one more look. A function, as the library's is. */
const LinkButton = <Msg, R = never>(h: Html.H<Msg>, options: ButtonOptions<Msg, R> = {}) =>
  Button(h, { ...options, variant: "ghost", style: [s.link, options.style] });

const Message = UiSchema.TaggedEnum({
  OpenedRegions: {},
  ClosedRegions: {},
  PickedRegion: { region: Schema.String },
  AskedToDelete: {},
  DismissedDelete: {},
  ConfirmedDelete: {},
  PressedSave: {},
  PressedSignOut: {},
});

export const Settings = Html.component({
  name: "Settings",
  model: Schema.Struct({
    regionsOpen: Schema.Boolean,
    region: Schema.String,
    deleteOpen: Schema.Boolean,
    deleting: Schema.Boolean,
  }),
  message: Message,
}).make({
  init: () => ({ regionsOpen: false, region: "fra1", deleteOpen: false, deleting: false }),

  update: {
    OpenedRegions: ($) => $.evolve({ regionsOpen: true }),
    ClosedRegions: ($) => $.evolve({ regionsOpen: false }),
    PickedRegion: ($, { region }) => $.evolve({ region }),
    AskedToDelete: ($) => $.evolve({ deleteOpen: true }),
    DismissedDelete: ($) => $.evolve({ deleteOpen: false }),
    ConfirmedDelete: ($) => $.evolve({ deleting: true }),
    PressedSave: ($) => $.evolve({}),
    PressedSignOut: ($) => $.evolve({}),
  },

  head: () => [
    Head.title("Settings"),
    HtmlHead.lang("en"),
    HtmlHead.htmlClass(htmlClass("system")),
    HtmlHead.bodyClass(bodyClass),
  ],

  view: (h, model) =>
    h.main.attrs(stylex.attrs(s.form)).children(
      Select(h, {
        props: { open: model.regionsOpen, value: model.region, items: regions, name: "region" },
        onEmit: {
          RequestedOpen: () => Message.OpenedRegions(),
          RequestedClose: () => Message.ClosedRegions(),
          Picked: ({ value }) => Message.PickedRegion({ region: String(value) }),
          Settled: () => undefined,
        },
        view: (select) =>
          h.div.attrs(stylex.attrs(s.field)).children(
            SelectLabel(h, select).children("Region"),
            // The one-off restyle: the library's trigger, this page's width.
            SelectTrigger(h, select, { size: "lg", style: s.wide }),
            SelectContent(h, select).children(
              regions.map((region) => SelectItem(h, select, region)),
            ),
          ),
      }),

      // A region with two themes: its controls, and the dialog drawn inside it, are rounder and
      // larger. The brand on <html> still reaches it.
      h.section.attrs(stylex.attrs(soft, roomy, s.row)).children(
        Dialog(h, {
          props: { open: model.deleteOpen },
          onEmit: {
            RequestedOpen: () => Message.AskedToDelete(),
            RequestedClose: () => Message.DismissedDelete(),
            Settled: () => undefined,
          },
          view: (dialog) =>
            h.div.children(
              // The trigger is behaviour only: it takes any drawn button. This one keeps its
              // hover look while the dialog is open, from a typed value of effect/ui/kit's.
              dialog
                .trigger(Button(h, { variant: "ghost", tone: "danger", active: dialog.open }))
                .children("Delete project…"),
              DialogContent(h, dialog, { width: "sm", style: s.sheet })?.children(
                DialogHeader(h).children(
                  DialogTitle(h, dialog).children("Delete the project?"),
                  DialogDescription(h, dialog).children("Its deployments and domains go with it."),
                ),
                DialogFooter(h).children(
                  dialog.close(Button(h)).children("Cancel"),
                  Button(h, {
                    variant: "solid",
                    tone: "danger",
                    props: { disabled: model.deleting, focusableWhenDisabled: true },
                    onPress: Message.ConfirmedDelete(),
                  }).children(model.deleting ? "Deleting…" : "Delete"),
                ),
              ),
            ),
        }),
        LinkButton(h, { onPress: Message.PressedSignOut() }).children("Sign out"),
      ),

      h.div.attrs(stylex.attrs(s.row)).children(
        Button(h, {
          variant: "solid",
          tone: "accent",
          size: "lg",
          props: { type: "submit" },
          onPress: Message.PressedSave(),
        }).children("Save changes"),
        Button(h, { variant: "soft", style: s.violet }).children("Upgrade"),
        Button(h, { variant: "outline", style: s.measured(160) }).children("Syncing"),
        // The button's look on a link: the styles are a value.
        h.a
          .attrs({ href: "/docs", ...stylex.attrs(buttonStyles({ variant: "ghost", size: "sm" })) })
          .children("Docs"),
      ),
    ),
});
