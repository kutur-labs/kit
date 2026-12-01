// Runs in Chromium: a page the server rendered with its Dialog and its Select open, hydrated in
// the document. `DialogContent` and `SelectContent` put the caller's children on an element
// inside the one they return, through Effect UI's `forward`: this holds that the client's first
// render draws the same tree, so hydration adopts the server's elements and builds none.
import { HtmlHydrate, HtmlServer } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Account } from "../app/account.ts";
import { Project } from "../app/project.ts";
import { Region } from "../app/region.ts";
import { container, eventually } from "./page.ts";

// Puts the server's HTML in the page, and returns what became of its elements once `adopted`
// has run: the ones that left the page, and the ones in the page that the server did not send.
const sentTo = (root: Element, html: string) => {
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
    yield* eventually(() => root.querySelector("dialog")?.matches(":popover-open, [open]"), true);
    yield* eventually(
      () => getComputedStyle(root.querySelector("dialog [id$=-popup]") ?? root).opacity,
      "1",
    );

    yield* Effect.promise(() => page.getByRole("button", { name: "Delete", exact: true }).click());
    yield* eventually(() => root.querySelector("dialog"), null);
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
