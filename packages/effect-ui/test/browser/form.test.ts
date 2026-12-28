// A form of a server's page, sent before its component is live: the browser alone answers that
// submit. A form that it sends loads another page into the tests' frame, and Vitest then stops this
// file with "Cannot connect to the iframe", not with a failed assertion. So the case has a file of
// its own.

import { it } from "@effect/vitest";
import { Effect } from "effect";
import { HtmlHydrate, HtmlServer } from "effect/ui/html";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Signup } from "../app/signup.ts";
import { container, eventually } from "./page.ts";

it.live("keeps what was typed in a form sent before it is live, and reports the next submit", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const { html, state } = yield* HtmlServer.renderToHtml(Signup, {});

    // oxlint-disable-next-line kit/no-unsafe-html -- mounts server-rendered HTML to test hydration
    root.innerHTML = html;

    const email = page.getByRole("textbox", { name: "Email" });
    const submit = page.getByRole("button", { name: "Sign up" });

    yield* Effect.promise(() => page.getByRole("textbox", { name: "Name" }).fill("Ada"));
    yield* Effect.promise(() => email.fill("ada@example.com"));
    yield* Effect.promise(() => userEvent.keyboard("{Enter}"));
    yield* Effect.promise(() => submit.click());

    const instance = yield* HtmlHydrate.hydrateEffect(Signup, {}, root, state);

    yield* instance.adopted;
    yield* Effect.promise(() => expect.element(email).toHaveValue("ada@example.com"));
    // Neither submit is repeated, so the press below is what the form reports.
    expect(root.querySelector("output")?.textContent).toBe("");

    yield* Effect.promise(() => submit.click());
    yield* eventually(
      () => root.querySelector("output")?.textContent,
      "Signed up Ada, ada@example.com",
    );
  }),
);
