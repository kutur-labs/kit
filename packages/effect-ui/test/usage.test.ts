// The examples the documentation shows, one file per component in test/usage. `typecheck`
// compiles them; this draws each on the server with the state an app would hold, its popup open
// where it has one, and holds that it draws what it names, with the package's looks on it.
import type * as View from "@effect/ui/View";

import { readdirSync } from "node:fs";
import path from "node:path";

import { UiSchema } from "@effect/ui";
import { Html, HtmlServer } from "@effect/ui/html";
import { describe, expect, it } from "@effect/vitest";
import { DateTime, Effect, Redacted, Schema } from "effect";

import { elements } from "./html.ts";
import { Questions } from "./usage/accordion.ts";
import { Discard } from "./usage/alert-dialog.ts";
import { Tag } from "./usage/autocomplete.ts";
import { Editors } from "./usage/avatar.ts";
import { Actions } from "./usage/button.ts";
import { Visit } from "./usage/calendar.ts";
import { Topics } from "./usage/checkbox-group.ts";
import { Terms } from "./usage/checkbox.ts";
import { Details } from "./usage/collapsible.ts";
import { City } from "./usage/combobox.ts";
import { Birthday } from "./usage/date-field.ts";
import { Due } from "./usage/date-picker.ts";
import { Rename } from "./usage/dialog.ts";
import { Filters } from "./usage/drawer.ts";
import { Email } from "./usage/field.ts";
import { Address } from "./usage/fieldset.ts";
import { Scans } from "./usage/file-drop.ts";
import { Invite } from "./usage/form.ts";
import { Search } from "./usage/input.ts";
import { Actions as MenuActions } from "./usage/menu.ts";
import { EditorBar } from "./usage/menubar.ts";
import { Storage } from "./usage/meter.ts";
import { Pages } from "./usage/navigation-menu.ts";
import { Seats } from "./usage/number-field.ts";
import { Code } from "./usage/otp-field.ts";
import { Share } from "./usage/popover.ts";
import { Author } from "./usage/preview-card.ts";
import { Upload } from "./usage/progress.ts";
import { Plan } from "./usage/radio-group.ts";
import { Dates } from "./usage/range-calendar.ts";
import { Notes } from "./usage/scroll-area.ts";
import { Region } from "./usage/select.ts";
import { Account } from "./usage/separator.ts";
import { Volume } from "./usage/slider.ts";
import { Notifications } from "./usage/switch.ts";
import { Sections } from "./usage/tabs.ts";
import { Opening } from "./usage/time-field.ts";
import { Notices } from "./usage/toast.ts";
import { Alignment } from "./usage/toggle-group.ts";
import { Bold } from "./usage/toggle.ts";
import { Formatting } from "./usage/toolbar.ts";
import { Add } from "./usage/tooltip.ts";
import { Issues } from "./usage/virtual-list.ts";

const Message = UiSchema.TaggedEnum({ Did: {} });

type Message = typeof Message.Type;

const did = Message.Did();

const done = () => did;

const today = DateTime.makeUnsafe("2026-11-08T00:00:00Z");

const month = DateTime.makeUnsafe("2026-11-01T00:00:00Z");

type Case = Readonly<{
  /** The example's file, which has the name of its component's module. */
  name: string;
  draw: (h: Html.H<Message>) => View.Content<Message, never>;
  /** Text the example draws, inside its popup where it has one. */
  shows: string;
}>;

const cases: ReadonlyArray<Case> = [
  {
    name: "accordion",
    draw: (h) => Questions(h, ["returns"], done),
    shows: "Within thirty days, unworn.",
  },
  {
    name: "alert-dialog",
    draw: (h) => Discard(h, true, { asked: did, kept: did, discarded: did }),
    shows: "Discard this draft?",
  },
  {
    name: "autocomplete",
    draw: (h) => Tag(h, { open: true, text: "d" }, { opened: did, closed: did, updated: done }),
    shows: "docs",
  },
  {
    name: "avatar",
    draw: (h) => Editors(h, [{ name: "Ada Lovelace", initials: "AL" }]),
    shows: "AL",
  },
  {
    name: "button",
    draw: (h) => Actions(h, { saved: did, added: did, dismissed: did }),
    shows: "Save changes",
  },
  {
    name: "calendar",
    draw: (h) => Visit(h, { date: today, month, today }, { picked: done, turned: done }),
    shows: "November",
  },
  { name: "checkbox", draw: (h) => Terms(h, true, done), shows: "I accept the terms" },
  { name: "checkbox-group", draw: (h) => Topics(h, ["releases"], done), shows: "Security notices" },
  { name: "collapsible", draw: (h) => Details(h, true, done), shows: "Built in 41 seconds" },
  {
    name: "combobox",
    draw: (h) =>
      City(
        h,
        { open: true, cities: [], text: "" },
        { opened: did, closed: did, picked: done, typed: done },
      ),
    shows: "Lisbon",
  },
  { name: "date-field", draw: (h) => Birthday(h, null, done), shows: "Birthday" },
  {
    name: "date-picker",
    draw: (h) =>
      Due(
        h,
        { date: null, open: true, month, today },
        { picked: done, opened: did, closed: did, turned: done },
      ),
    shows: "November",
  },
  {
    name: "dialog",
    draw: (h) => Rename(h, true, { opened: did, closed: did, saved: did }),
    shows: "Rename the project",
  },
  {
    name: "drawer",
    draw: (h) => Filters(h, true, { opened: did, closed: did, applied: did }),
    shows: "Open drafts only, newest first.",
  },
  {
    name: "field",
    draw: (h) => Email(h, { email: "", invalid: true }, done),
    shows: "Enter an email address.",
  },
  {
    name: "fieldset",
    draw: (h) => Address(h, { street: "", city: "", locked: false }, done),
    shows: "Street",
  },
  { name: "file-drop", draw: (h) => Scans(h, done), shows: "Choose files" },
  {
    name: "form",
    draw: (h) => Invite(h, "", { typed: done, submitted: did }),
    shows: "Send invite",
  },
  {
    name: "input",
    draw: (h) => Search(h, "spring", { typed: done, cleared: did }),
    shows: "Clear the search",
  },
  {
    name: "menu",
    draw: (h) => MenuActions(h, true, { opened: did, closed: did, picked: done }),
    shows: "Duplicate",
  },
  {
    name: "menubar",
    draw: (h) => EditorBar(h, "file", { opened: done, closed: done, picked: done }),
    shows: "Open…",
  },
  { name: "meter", draw: (h) => Storage(h, 6), shows: "6 of 10 GB" },
  { name: "navigation-menu", draw: (h) => Pages(h, "/settings"), shows: "Deployments" },
  { name: "number-field", draw: (h) => Seats(h, 2, done), shows: "Seats" },
  {
    name: "otp-field",
    draw: (h) => Code(h, Redacted.make("123"), { updated: done, completed: did }),
    shows: "Verification code",
  },
  {
    name: "popover",
    draw: (h) => Share(h, true, { opened: did, closed: did }),
    shows: "Share the draft",
  },
  {
    name: "preview-card",
    draw: (h) => Author(h, true, { opened: did, closed: did }),
    shows: "Wrote the first program",
  },
  { name: "progress", draw: (h) => Upload(h, 40), shows: "Uploading poems.zip" },
  { name: "radio-group", draw: (h) => Plan(h, "pro", done), shows: "Hobby" },
  {
    name: "range-calendar",
    draw: (h) => Dates(h, { stay: null, month, today }, { picked: done, turned: done }),
    shows: "November",
  },
  { name: "scroll-area", draw: (h) => Notes(h, h.p.children("Version 2.4")), shows: "Version 2.4" },
  {
    name: "select",
    draw: (h) =>
      Region(h, { open: true, region: "fra1" }, { opened: did, closed: did, picked: done }),
    shows: "Washington, D.C.",
  },
  { name: "separator", draw: (h) => Account(h, { signedOut: did }), shows: "Sign out" },
  { name: "slider", draw: (h) => Volume(h, 40, done), shows: "40%" },
  { name: "switch", draw: (h) => Notifications(h, true, done), shows: "Notifications" },
  { name: "tabs", draw: (h) => Sections(h, "logs", done), shows: "No errors in the last hour." },
  { name: "time-field", draw: (h) => Opening(h, null, done), shows: "Opens at" },
  { name: "toast", draw: (h) => Notices(h, h.p.children("The page")), shows: "The page" },
  { name: "toggle", draw: (h) => Bold(h, true, done), shows: "Bold" },
  { name: "toggle-group", draw: (h) => Alignment(h, ["left"], done), shows: "Centre" },
  { name: "toolbar", draw: (h) => Formatting(h, { undone: did, redone: did }), shows: "Undo" },
  {
    name: "tooltip",
    draw: (h) => Add(h, true, { opened: did, closed: did, added: did }),
    shows: "Add a page",
  },
  { name: "virtual-list", draw: (h) => Issues(h, 1000), shows: "Issues" },
];

// One example at a time, as a page of its own: several components of one kind in one view would
// each need a key.
const Example = Html.component({
  name: "Example",
  props: Schema.Struct({ name: Schema.String }),
  model: Schema.Struct({ presses: Schema.Int }),
  message: Message,
}).make({
  init: () => ({ presses: 0 }),
  update: { Did: ($) => $.evolve({ presses: (presses) => presses + 1 }) },
  view: (h) => h.main.children(cases.find(({ name }) => name === h.props.name)?.draw(h)),
});

describe("the examples", () => {
  it("are one per file of test/usage", () => {
    expect(cases.map(({ name }) => name).sort()).toEqual(
      readdirSync(path.join(import.meta.dirname, "usage"))
        .map((file) => path.basename(file, ".ts"))
        .sort(),
    );
  });

  it.effect.each(cases.map(({ name, shows }) => [name, shows] as const))(
    "%s draws what it names, with a look",
    ([name, shows]) =>
      Effect.gen(function* () {
        const { html } = yield* HtmlServer.renderToHtml(Example, { name });
        const drawn = elements(html).filter(({ tag }) => tag !== "main");

        expect(html).toContain(shows);
        // StyleX compiled the looks: an example drawn bare would have no class at all.
        expect(drawn.some(({ classes }) => classes.length > 0)).toBe(true);
      }),
  );
});
