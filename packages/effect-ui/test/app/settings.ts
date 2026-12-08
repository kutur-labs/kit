// An app's page: Buttons in several variants, a Select, a Dialog, one-off restyles, a variant of
// the app's own and a themed region.

import type * as Part from "@kutur-kit/strict-css/Part";

import { Button, type ButtonOptions } from "@kutur-kit/effect-ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@kutur-kit/effect-ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectLabel,
  SelectTrigger,
} from "@kutur-kit/effect-ui/select";
import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import * as Override from "@kutur-kit/strict-css/Override";
import { Schema } from "effect";
import { Head, UiSchema } from "effect/ui";
import { Html, HtmlHead } from "effect/ui/html";

import {
  field,
  form,
  link,
  type linkPart,
  measured,
  region,
  row,
  violet,
  wide,
} from "./settings.css.ts";
import { head } from "./theme.ts";

import { button } from "@kutur-kit/effect-ui/button.css";

const regions = [
  { value: "fra1", label: "Frankfurt" },
  { value: "iad1", label: "Washington, D.C." },
  { value: "hnd1", label: "Tokyo", disabled: true },
] as const;

/**
 * The app's own button: the library's, with one more look. A function, as the library's is. Its
 * caller's override is made for the contract the look narrowed.
 */
const LinkButton = <Msg, R = never>(
  h: Html.H<Msg>,
  options: Omit<ButtonOptions<Msg, R>, "style" | "variant"> & {
    readonly style?: Part.OverrideOf<typeof linkPart>;
  } = {},
) => Button(h, { ...options, variant: "ghost", style: Override.compose(link, options.style) });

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

  head: () => [Head.title("Settings"), HtmlHead.lang("en"), ...head("system")],

  view: (h, model) =>
    Style.on(h, "main", form).children(
      Select(h, {
        props: { open: model.regionsOpen, value: model.region, items: regions, name: "region" },
        onEmit: {
          RequestedOpen: () => Message.OpenedRegions(),
          RequestedClose: () => Message.ClosedRegions(),
          Picked: ({ value }) => Message.PickedRegion({ region: String(value) }),
          Settled: () => undefined,
        },
        view: (select) =>
          Style.on(h, "div", field).children(
            SelectLabel(h, select).children("Region"),
            // The one-off restyle: the library's trigger, this page's width.
            SelectTrigger(h, select, { size: "lg", style: wide }),
            SelectContent(h, select).children(
              regions.map((region) => SelectItem(h, select, region)),
            ),
          ),
      }),

      // A region with two themes: its controls, and the dialog drawn inside it, are rounder and
      // larger. The brand on <html> still reaches it.
      Style.on(h, "section", region).children(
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
              DialogContent(h, dialog, { width: "sm" })?.children(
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

      Style.on(h, "div", row).children(
        Button(h, {
          variant: "solid",
          tone: "accent",
          size: "lg",
          props: { type: "submit" },
          onPress: Message.PressedSave(),
        }).children("Save changes"),
        Button(h, { variant: "soft", style: violet }).children("Upgrade"),
        Button(h, { variant: "outline", style: measured }).children("Syncing"),
        // The button's look on a link: the recipe draws another element, every prop named.
        Style.on(h, "a", button, {
          props: {
            variant: "ghost",
            tone: undefined,
            size: "sm",
            icon: undefined,
            active: undefined,
            disabled: undefined,
          },
        })
          .attr("href", "/docs")
          .children("Docs"),
      ),
    ),
});
