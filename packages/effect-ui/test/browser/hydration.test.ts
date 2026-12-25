// Runs in Chromium: a page the server rendered with its Dialog and its Select open, hydrated in
// the document. `DialogContent` and `SelectContent` put the caller's children on an element
// inside the one they return, through Effect UI's `forward`: this holds that the client's first
// render draws the same tree, so hydration adopts the server's elements and builds none.

import { it } from "@effect/vitest";
import { Effect } from "effect";
import { HtmlHydrate, HtmlServer } from "effect/ui/html";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Account } from "../app/account.ts";
import { City } from "../app/city.ts";
import { Code } from "../app/code.ts";
import { Discard } from "../app/discard.ts";
import { Document } from "../app/document.ts";
import { EditorBar } from "../app/editor-bar.ts";
import { Editor } from "../app/editor.ts";
import { Faq, gifts, questions } from "../app/faq.ts";
import { Filters } from "../app/filters.ts";
import { Meeting } from "../app/meeting.ts";
import { Notices } from "../app/notices.ts";
import { People } from "../app/people.ts";
import { Preferences } from "../app/preferences.ts";
import { Profile } from "../app/profile.ts";
import { Project } from "../app/project.ts";
import { Region } from "../app/region.ts";
import { Seats } from "../app/seats.ts";
import { Sections } from "../app/sections.ts";
import { Share } from "../app/share.ts";
import { Signup } from "../app/signup.ts";
import { Stay } from "../app/stay.ts";
import { Tags } from "../app/tags.ts";
import { Tips } from "../app/tips.ts";
import { Trip } from "../app/trip.ts";
import { Upload } from "../app/upload.ts";
import { Usage } from "../app/usage.ts";
import { Visit } from "../app/visit.ts";
import { container, eventually } from "./page.ts";

// Puts the server's HTML in the page, and returns what became of its elements once `adopted`
// has run: the ones that left the page, and the ones in the page that the server did not send.
const sentTo = (root: Element, html: string) => {
  // oxlint-disable-next-line kit/no-unsafe-html -- mounts server-rendered HTML to test hydration
  root.innerHTML = html;

  const sent = [...root.querySelectorAll("*")];
  const shown = (element: Element) => element.outerHTML.slice(0, 80);

  return () => ({
    discarded: sent.flatMap((element) => (element.isConnected ? [] : [shown(element)])),
    created: Array.from(root.querySelectorAll("*")).flatMap((element) =>
      sent.includes(element) ? [] : [shown(element)],
    ),
  });
};

it.live("adopts an open Dialog as the server drew it, and its buttons then answer", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const props = { open: true };
    const { html, state } = yield* HtmlServer.renderToHtml(Project, props);

    // The server's HTML held the whole dialog, not a shell the client filled in.
    expect(html).toContain("Delete the project?");

    const changes = sentTo(root, html);
    const instance = yield* HtmlHydrate.hydrateEffect(Project, props, root, state);

    yield* instance.adopted;
    expect(changes()).toEqual({ discarded: [], created: [] });

    // The dialog the server drew is the one the browser opened, and the popup leaves its first
    // frame.
    yield* eventually(
      () => root.querySelector("[data-dialog-portal]")?.matches(":popover-open, [open]"),
      true,
    );
    const popup = root.querySelector("[data-dialog-portal] [id$=-popup]");
    expect.assert(popup);
    yield* Effect.promise(() =>
      expect.poll(() => getComputedStyle(popup).opacity, { timeout: 10_000 }).toBe("1"),
    );

    yield* Effect.promise(() => page.getByRole("button", { name: "Delete", exact: true }).click());
    yield* eventually(() => root.querySelector("[data-dialog-portal]"), null);
    expect(root.querySelector("output")?.textContent).toBe("Deleted.");
  }),
);

it.live("adopts an open Select as the server drew it, and its items then answer", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const props = { open: true, value: "fra1", aligned: false };
    const { html, state } = yield* HtmlServer.renderToHtml(Region, props);

    expect(html).toContain('role="listbox"');

    const changes = sentTo(root, html);
    const instance = yield* HtmlHydrate.hydrateEffect(Region, props, root, state);

    yield* instance.adopted;
    expect(changes()).toEqual({ discarded: [], created: [] });

    yield* eventually(() => root.querySelector("[popover]")?.matches(":popover-open"), true);
    yield* eventually(
      () => getComputedStyle(root.querySelector("[role=listbox]") ?? root).opacity,
      "1",
    );

    yield* Effect.promise(() => page.getByRole("option", { name: "Paris" }).click());
    yield* Effect.promise(() =>
      expect.element(page.getByRole("combobox", { name: "Region" })).toHaveTextContent("Paris"),
    );
    yield* eventually(() => root.querySelector("[popover]")?.matches(":popover-open"), false);
    yield* Effect.promise(() => userEvent.keyboard("{Escape}"));
  }),
);

// `Input` draws its box around the input through `forward` too, with the adornments beside it.
it.live("adopts a Field as the server drew it, and its input and clear button then answer", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const props = { email: "ada@example.com" };
    const { html, state } = yield* HtmlServer.renderToHtml(Account, props);

    expect(html).toContain('value="ada@example.com"');

    const changes = sentTo(root, html);
    const instance = yield* HtmlHydrate.hydrateEffect(Account, props, root, state);

    yield* instance.adopted;
    expect(changes()).toEqual({ discarded: [], created: [] });

    const input = page.getByRole("textbox", { name: "Email" });

    yield* Effect.promise(() => page.getByRole("button", { name: "Clear the email" }).click());
    yield* Effect.promise(() => expect.element(input).toHaveValue(""));
    yield* Effect.promise(() => input.fill("grace@example.com"));
    yield* Effect.promise(() => expect.element(input).toHaveValue("grace@example.com"));
  }),
);

// The check sees a difference: a server that sent another element than the client draws.
it.live("reports an element of the server's that the client does not draw", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const props = { open: true };
    const { html, state } = yield* HtmlServer.renderToHtml(Project, props);
    const changes = sentTo(root, html.replace(/<h2([^>]*)>([^<]*)<\/h2>/, "<h3$1>$2</h3>"));
    const instance = yield* HtmlHydrate.hydrateEffect(Project, props, root, state);

    yield* instance.adopted;

    const { discarded, created } = changes();

    expect(discarded.some((element) => element.startsWith("<h3"))).toBe(true);
    expect(created.some((element) => element.startsWith("<h2"))).toBe(true);
  }),
);

// A slider writes its thumbs' places into their `style`, and a checkbox and a switch put a form
// input after their children: the client's first render draws the same.
it.live("adopts checkboxes, radios, a switch, toggles and sliders as the server drew them", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const props = { checked: true };
    const { html, state } = yield* HtmlServer.renderToHtml(Preferences, props);

    expect(html).toContain("--slider-thumb-position:40%");

    const changes = sentTo(root, html);
    const instance = yield* HtmlHydrate.hydrateEffect(Preferences, props, root, state);

    yield* instance.adopted;
    expect(changes()).toEqual({ discarded: [], created: [] });

    const terms = page.getByRole("checkbox", { name: "I accept the terms" });

    yield* Effect.promise(() => terms.click());
    yield* eventually(() => terms.element().getAttribute("aria-checked"), "false");
    yield* Effect.promise(() => page.getByRole("radio", { name: "Team" }).click());
    yield* eventually(
      () => page.getByRole("radio", { name: "Team" }).element().getAttribute("aria-checked"),
      "true",
    );
    page.getByRole("slider", { name: "Volume" }).element().focus();
    yield* Effect.promise(() => userEvent.keyboard("{ArrowRight}"));
    yield* eventually(() => page.getByText("41%").elements().length, 1);
  }),
);

// `ComboboxContent` puts the list in its positioner through `forward`, as `SelectContent` does.
it.live(
  "adopts an open Combobox as the server drew it, with its chips, and its items then answer",
  () =>
    Effect.gen(function* () {
      const root = yield* container();
      const props = { open: true, values: ["gdansk"], text: "", multiple: true };
      const { html, state } = yield* HtmlServer.renderToHtml(City, props);

      expect(html).toContain("data-combobox-chip");

      const changes = sentTo(root, html);
      const instance = yield* HtmlHydrate.hydrateEffect(City, props, root, state);

      yield* instance.adopted;
      expect(changes()).toEqual({ discarded: [], created: [] });

      yield* eventually(() => root.querySelector("[popover]")?.matches(":popover-open"), true);
      yield* Effect.promise(() => page.getByRole("option", { name: "Kraków" }).click());
      yield* eventually(
        () => Array.from(root.querySelectorAll("[data-combobox-chip]"), (chip) => chip.textContent),
        ["Gdańsk", "Kraków"],
      );
      yield* Effect.promise(() => userEvent.keyboard("{Escape}"));
    }),
);

it.live("adopts a NumberField as the server drew it, and its buttons then step", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const props = { value: 3 };
    const { html, state } = yield* HtmlServer.renderToHtml(Seats, props);
    const changes = sentTo(root, html);
    const instance = yield* HtmlHydrate.hydrateEffect(Seats, props, root, state);

    yield* instance.adopted;
    expect(changes()).toEqual({ discarded: [], created: [] });

    yield* Effect.promise(() => page.getByRole("button", { name: "Increase" }).click());
    yield* eventually(() => root.querySelector("output")?.textContent, "4 of 5 seats");
  }),
);

// `DateFieldInput` and `DatePickerInput` draw the input's box through `forward`, around the
// wrapper effect/ui/kit draws with the form's hidden input.
it.live(
  "adopts a DateField and an open DatePicker as the server drew them, which then answer",
  () =>
    Effect.gen(function* () {
      const root = yield* container();
      const props = { back: "2026-11-18", due: "2026-11-20", open: true };
      const { html, state } = yield* HtmlServer.renderToHtml(Trip, props);

      expect(html).toContain('role="grid"');

      const changes = sentTo(root, html);
      const instance = yield* HtmlHydrate.hydrateEffect(Trip, props, root, state);

      yield* instance.adopted;
      expect(changes()).toEqual({ discarded: [], created: [] });

      yield* eventually(() => root.querySelector("[popover]")?.matches(":popover-open"), true);
      yield* Effect.promise(() =>
        page.getByRole("button", { name: "Tuesday, 24 November 2026", exact: true }).click(),
      );
      yield* eventually(() => root.querySelector("output")?.textContent, "2026-11-24");
      yield* eventually(() => root.querySelector("[popover]")?.matches(":popover-open"), false);
      yield* Effect.promise(() => userEvent.keyboard("{Escape}"));
    }),
);

// `TimeFieldInput` draws the input's box through `forward`, around the wrapper effect/ui/kit
// draws with the form's hidden input.
it.live("adopts a TimeField as the server drew it, which then commits a typed time", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const props = { start: "14:30", clock: true };
    const { html, state } = yield* HtmlServer.renderToHtml(Meeting, props);

    expect(html).toContain('value="14:30"');

    const changes = sentTo(root, html);
    const instance = yield* HtmlHydrate.hydrateEffect(Meeting, props, root, state);

    yield* instance.adopted;
    expect(changes()).toEqual({ discarded: [], created: [] });

    const input = page.getByRole("textbox", { name: "Starts at" });

    yield* Effect.promise(() => input.fill("16:45"));
    yield* Effect.promise(() => userEvent.keyboard("{Enter}"));
    yield* eventually(() => root.querySelector("output")?.textContent, "16:45");
  }),
);

// The disclosure triggers put their chevron after the caller's label through `forward`.
it.live("adopts an open Accordion and Collapsible as the server drew them, which then answer", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const props = { open: ["shipping"], gifts: true };
    const { html, state } = yield* HtmlServer.renderToHtml(Faq, props);

    expect(html).toContain(gifts.answer);

    const changes = sentTo(root, html);
    const instance = yield* HtmlHydrate.hydrateEffect(Faq, props, root, state);

    yield* instance.adopted;
    expect(changes()).toEqual({ discarded: [], created: [] });

    const [, returns] = questions;

    yield* Effect.promise(() => page.getByRole("button", { name: returns.title }).click());
    yield* eventually(
      () =>
        page.getByRole("button", { name: returns.title }).element().getAttribute("aria-expanded"),
      "true",
    );
    // The panels move the next button while they grow and shrink, from a frame after the attribute
    // on: pressed in between, it can be elsewhere by the time the press ends.
    yield* eventually(() => {
      const panel = Array.from(root.querySelectorAll<HTMLElement>("[role=region]")).find(
        ({ textContent }) => textContent === returns.answer,
      );

      return (
        panel && [
          getComputedStyle(panel).opacity,
          panel.style.getPropertyValue("--collapsible-panel-height"),
        ]
      );
    }, ["1", "auto"]);
    yield* eventually(() => root.getAnimations({ subtree: true }).length, 0);
    yield* Effect.promise(() => page.getByRole("button", { name: gifts.title }).click());
    yield* eventually(
      () => page.getByRole("button", { name: gifts.title }).element().getAttribute("aria-expanded"),
      "false",
    );
  }),
);

// The browser measures the active tab and shows the indicator after hydration.
it.live("adopts Tabs as the server drew them, and measures the indicator after", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const props = { value: "activity", indicator: true };
    const { html, state } = yield* HtmlServer.renderToHtml(Sections, props);
    const changes = sentTo(root, html);
    const instance = yield* HtmlHydrate.hydrateEffect(Sections, props, root, state);

    yield* instance.adopted;
    expect(changes()).toEqual({ discarded: [], created: [] });
    yield* eventually(
      () => root.querySelector("[role=presentation]")?.hasAttribute("hidden"),
      false,
    );
  }),
);

// A toolbar's input is an Input, which draws its box around it through `forward`.
it.live("adopts a NavigationMenu and a Toolbar as the server drew them, which then answer", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const props = { current: "#drafts" };
    const { html, state } = yield* HtmlServer.renderToHtml(Editor, props);
    const changes = sentTo(root, html);
    const instance = yield* HtmlHydrate.hydrateEffect(Editor, props, root, state);

    yield* instance.adopted;
    expect(changes()).toEqual({ discarded: [], created: [] });

    yield* Effect.promise(() => page.getByRole("button", { name: "Bold" }).click());
    yield* eventually(() => root.querySelector("output")?.textContent, "Last: Bold");
  }),
);

// The overlays' composites put the caller's children inside what they draw through `forward` too.
it.live("adopts an open Popover as the server drew it, and its buttons then answer", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const props = { open: true };
    const { html, state } = yield* HtmlServer.renderToHtml(Share, props);

    expect(html).toContain("Share the draft");

    const changes = sentTo(root, html);
    const instance = yield* HtmlHydrate.hydrateEffect(Share, props, root, state);

    yield* instance.adopted;
    expect(changes()).toEqual({ discarded: [], created: [] });

    yield* Effect.promise(() => page.getByRole("button", { name: "Copy link" }).click());
    yield* eventually(() => root.querySelector("[data-dialog-portal]"), null);
    expect(root.querySelector("output")?.textContent).toBe("Copied 1");
  }),
);

it.live("adopts an open Drawer as the server drew it, around its content", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const props = { open: "right" as const };
    const { html, state } = yield* HtmlServer.renderToHtml(Filters, props);
    const changes = sentTo(root, html);
    const instance = yield* HtmlHydrate.hydrateEffect(Filters, props, root, state);

    yield* instance.adopted;
    expect(changes()).toEqual({ discarded: [], created: [] });

    yield* Effect.promise(() => page.getByRole("button", { name: "Apply" }).click());
    yield* eventually(() => root.querySelector("[data-dialog-portal]"), null);
    expect(root.querySelector("output")?.textContent).toBe("Applied 1");
  }),
);

it.live("adopts an open Menu and a Tooltip's label as the server drew them", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const props = { open: "actions" as const };
    const { html, state } = yield* HtmlServer.renderToHtml(Document, props);
    const changes = sentTo(root, html);
    const instance = yield* HtmlHydrate.hydrateEffect(Document, props, root, state);

    yield* instance.adopted;
    expect(changes()).toEqual({ discarded: [], created: [] });

    yield* Effect.promise(() => page.getByRole("menuitem", { name: /^Duplicate/ }).click());
    yield* eventually(() => root.querySelector("output")?.textContent, "Chose Duplicate.");

    const tips = yield* container();
    const tipProps = { open: "bold" as const, arrow: true };
    const rendered = yield* HtmlServer.renderToHtml(Tips, tipProps);
    const tipChanges = sentTo(tips, rendered.html);
    const tipInstance = yield* HtmlHydrate.hydrateEffect(Tips, tipProps, tips, rendered.state);

    yield* tipInstance.adopted;
    expect(tipChanges()).toEqual({ discarded: [], created: [] });
  }),
);

// What became of the server's elements once the client has adopted them, in a root of its own.
const adoption = <State, E, R>(
  render: Effect.Effect<{ readonly html: string; readonly state: State }, E, R>,
  hydrate: (
    root: Element,
    state: State,
  ) => Effect.Effect<{ readonly adopted: Effect.Effect<unknown> }, E, R>,
) =>
  Effect.gen(function* () {
    const root = yield* container();
    const { html, state } = yield* render;
    const changes = sentTo(root, html);
    const instance = yield* hydrate(root, state);

    yield* instance.adopted;

    return changes();
  });

// The pages with no case above, each with its popup open where it has one: every composite draws
// the same elements on the client's first render. A ScrollArea and a VirtualList are left out,
// since they measure in their mount and draw their scrollbars and rows then.
it.live("adopts the other overlays as the server drew them, open", () =>
  Effect.gen(function* () {
    const open = { open: true };
    const typed = { open: true, text: "b" };

    expect(
      yield* adoption(HtmlServer.renderToHtml(Discard, open), (root, state) =>
        HtmlHydrate.hydrateEffect(Discard, open, root, state),
      ),
    ).toEqual({ discarded: [], created: [] });
    expect(
      yield* adoption(HtmlServer.renderToHtml(Profile, open), (root, state) =>
        HtmlHydrate.hydrateEffect(Profile, open, root, state),
      ),
    ).toEqual({ discarded: [], created: [] });
    expect(
      yield* adoption(HtmlServer.renderToHtml(Tags, typed), (root, state) =>
        HtmlHydrate.hydrateEffect(Tags, typed, root, state),
      ),
    ).toEqual({ discarded: [], created: [] });
    expect(
      yield* adoption(HtmlServer.renderToHtml(Notices, {}), (root, state) =>
        HtmlHydrate.hydrateEffect(Notices, {}, root, state),
      ),
    ).toEqual({ discarded: [], created: [] });
  }),
);

it.live("adopts a form, a code field and a drop zone as the server drew them", () =>
  Effect.gen(function* () {
    const code = { value: "123" };

    expect(
      yield* adoption(HtmlServer.renderToHtml(Signup, {}), (root, state) =>
        HtmlHydrate.hydrateEffect(Signup, {}, root, state),
      ),
    ).toEqual({ discarded: [], created: [] });
    expect(
      yield* adoption(HtmlServer.renderToHtml(Code, code), (root, state) =>
        HtmlHydrate.hydrateEffect(Code, code, root, state),
      ),
    ).toEqual({ discarded: [], created: [] });
    expect(
      yield* adoption(HtmlServer.renderToHtml(Upload, {}), (root, state) =>
        HtmlHydrate.hydrateEffect(Upload, {}, root, state),
      ),
    ).toEqual({ discarded: [], created: [] });
  }),
);

it.live("adopts a menubar, avatars, bars and calendars as the server drew them", () =>
  Effect.gen(function* () {
    const bar = { open: null };
    const usage = { used: 6.2, uploaded: null };
    const visit = { value: "2026-03-14" };
    const stay = { value: { start: "2026-03-14", end: "2026-03-18" } };

    expect(
      yield* adoption(HtmlServer.renderToHtml(EditorBar, bar), (root, state) =>
        HtmlHydrate.hydrateEffect(EditorBar, bar, root, state),
      ),
    ).toEqual({ discarded: [], created: [] });
    expect(
      yield* adoption(HtmlServer.renderToHtml(People, {}), (root, state) =>
        HtmlHydrate.hydrateEffect(People, {}, root, state),
      ),
    ).toEqual({ discarded: [], created: [] });
    expect(
      yield* adoption(HtmlServer.renderToHtml(Usage, usage), (root, state) =>
        HtmlHydrate.hydrateEffect(Usage, usage, root, state),
      ),
    ).toEqual({ discarded: [], created: [] });
    expect(
      yield* adoption(HtmlServer.renderToHtml(Visit, visit), (root, state) =>
        HtmlHydrate.hydrateEffect(Visit, visit, root, state),
      ),
    ).toEqual({ discarded: [], created: [] });
    expect(
      yield* adoption(HtmlServer.renderToHtml(Stay, stay), (root, state) =>
        HtmlHydrate.hydrateEffect(Stay, stay, root, state),
      ),
    ).toEqual({ discarded: [], created: [] });
  }),
);
