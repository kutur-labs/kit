// Runs in Chromium: a Form around a Fieldset as a user submits it, and the fieldset's legend as
// the browser lays it out: on the labels' edge, set off by weight, and readable while disabled.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Signup } from "../app/signup.ts";
import { colorOf, container, eventually } from "./page.ts";

const name = page.getByRole("textbox", { name: "Name" });

const email = page.getByRole("textbox", { name: "Email" });

const mounted = (props: typeof Signup.props.Type) =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Signup, props, root);

    return root;
  });

const reported = (root: Element) => root.querySelector("output")?.textContent;

const alerts = (root: Element) =>
  Array.from(root.querySelectorAll("[role=alert]"), (alert) => alert.textContent);

it.live("reports what was typed on submit, by the button and by Enter in a field", () =>
  Effect.gen(function* () {
    const root = yield* mounted({});

    yield* Effect.promise(() => name.fill("Ada Lovelace"));
    yield* Effect.promise(() => email.fill("ada@example.com"));
    expect(reported(root)).toBe("");
    yield* Effect.promise(() => page.getByRole("button", { name: "Sign up" }).click());
    yield* eventually(() => reported(root), "Signed up Ada Lovelace, ada@example.com");

    yield* Effect.promise(() => name.fill("Grace Hopper"));
    yield* Effect.promise(() => userEvent.keyboard("{Enter}"));
    yield* eventually(() => reported(root), "Signed up Grace Hopper, ada@example.com");
    // The submit stayed on the page: the form has no action for the browser to load.
    expect(location.pathname).not.toContain("?");
  }),
);

it.live("shows each field's error after a submit, and focuses the first invalid field", () =>
  Effect.gen(function* () {
    const root = yield* mounted({});

    yield* Effect.promise(() => email.fill("ada"));
    yield* Effect.promise(() => page.getByRole("button", { name: "Sign up" }).click());
    yield* eventually(() => alerts(root), ["Enter your name.", "Enter an email address."]);
    yield* eventually(() => document.activeElement === name.element(), true);

    // With the name given, the email is the first invalid field.
    yield* Effect.promise(() => name.fill("Ada"));
    yield* Effect.promise(() => userEvent.keyboard("{Enter}"));
    yield* eventually(() => alerts(root), ["Enter an email address."]);
    yield* eventually(() => document.activeElement === email.element(), true);
  }),
);

it.live("names the group by its legend, on the labels' edge and set off by weight alone", () =>
  Effect.gen(function* () {
    const root = yield* mounted({});
    const group = page.getByRole("group", { name: "Contact" }).element();
    const legend = page.getByText("Contact", { exact: true }).element();
    const label = page.getByText("Name", { exact: true }).element();

    expect(group.tagName).toBe("FIELDSET");
    expect(getComputedStyle(group).borderTopWidth).toBe("0px");
    expect(legend.getBoundingClientRect().left).toBe(group.getBoundingClientRect().left);
    expect(getComputedStyle(legend).paddingLeft).toBe(getComputedStyle(label).paddingLeft);
    expect([getComputedStyle(legend).fontSize, getComputedStyle(legend).fontWeight]).toEqual([
      getComputedStyle(label).fontSize,
      "500",
    ]);
    expect(getComputedStyle(legend).color).toBe(colorOf("fg"));
    // The fields stand further apart than a field's own parts.
    const fields = Array.from(group.children).slice(1);
    const [first, second] = fields.map((field) => field.getBoundingClientRect());

    expect((second?.top ?? 0) - (first?.bottom ?? 0)).toBe(20);
    expect(root.querySelector("form")?.noValidate).toBe(true);
  }),
);

it.live("disables every control of a disabled fieldset, and keeps its legend readable", () =>
  Effect.gen(function* () {
    yield* mounted({ disabled: true });

    expect(name.element()).toBeDisabled();
    expect(email.element()).toBeDisabled();
    expect(getComputedStyle(name.element()).opacity).toBe("0.5");
    expect(getComputedStyle(page.getByText("Contact", { exact: true }).element()).opacity).toBe(
      "1",
    );
  }),
);
