// Form on the server, with no browser: the form, its fields and its row of actions.
import { describe, expect, it } from "@effect/vitest";
import { Form, FormRoot } from "@kutur-kit/ui/form";
import { Effect } from "effect";

import { did, done, drawn } from "./draw.ts";
import { valueOf, withText } from "./html.ts";
import { Invite } from "./usage/form.ts";

const invite = drawn((h) =>
  Invite(h, { name: "Ada", email: "ada@example.com" }, { typed: () => did, submitted: did }),
);

describe("Form", () => {
  it.effect("draws a <form> the browser does not validate, around its fields and its actions", () =>
    Effect.gen(function* () {
      const all = yield* invite;
      const form = all.find(({ tag }) => tag === "form");
      const submit = withText(all, "Send invite");
      const actions = submit.ancestors[0];

      expect(form?.attributes.has("novalidate")).toBe(true);
      expect(submit.attributes.get("type")).toBe("submit");
      expect(actions?.ancestors[0]).toBe(form);
      // Two fields side by side, each with its key: one without a key leaves the form out.
      expect(withText(all, "Name").ancestors[1]).toBe(form);
      expect(withText(all, "Email").ancestors[1]).toBe(form);
    }),
  );

  it.effect("has the method dialog", () =>
    Effect.gen(function* () {
      const form = withText(yield* invite, "Email").ancestors[1];

      expect(form?.attributes.get("method")).toBe("dialog");
    }),
  );

  it.effect("leaves the method to the caller", () =>
    Effect.gen(function* () {
      const all = yield* drawn((h) =>
        Form(h, {
          onEmit: done,
          view: (form) =>
            FormRoot(h, form).attrs({ method: "get", action: "/search" }).children("Search"),
        }),
      );

      expect(withText(all, "Search").attributes.get("method")).toBe("get");
    }),
  );

  it.effect("stands the fields in a column, a step further apart than a field's parts", () =>
    Effect.gen(function* () {
      const all = yield* invite;
      const form = withText(all, "Email").ancestors[1];
      const field = withText(all, "Email").ancestors[0];

      expect(form === undefined ? undefined : valueOf(form, "display")).toBe("grid");
      expect(form === undefined ? undefined : valueOf(form, "gap")).toBe("1.25rem");
      expect(form === undefined ? undefined : valueOf(form, "margin-block")).toBe("0");
      expect(field === undefined ? undefined : valueOf(field, "gap")).toBe(".375rem");
    }),
  );

  it.effect("lays the actions in a row that wraps", () =>
    Effect.gen(function* () {
      const actions = withText(yield* invite, "Send invite").ancestors[0];

      expect(actions === undefined ? undefined : valueOf(actions, "display")).toBe("flex");
      expect(actions === undefined ? undefined : valueOf(actions, "flex-wrap")).toBe("wrap");
      expect(actions === undefined ? undefined : valueOf(actions, "align-items")).toBe("center");
    }),
  );
});
