// Runs in each engine: a button that its own press disables keeps the keyboard's focus. A browser
// takes the focus from a button that turns `disabled` as it next renders, not as the attribute is
// written, so each case waits for two frames before it reads the focus.

import { it } from "@effect/vitest";
import { Cause, Deferred, Effect, Predicate } from "effect";
import { BrowserHost } from "effect/ui/html";
import * as MessageLog from "effect/ui/MessageLog";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Detached } from "../app/detached.ts";
import { closable, Invited } from "../app/invited.ts";
import { Upload } from "../app/upload.ts";
import { Visit } from "../app/visit.ts";
import { triggered, Waiting } from "../app/waiting.ts";
import { Profile, SaveName } from "../guide/saving.ts";
import { container, eventually, focusByKeyboard, htmlElement, settle } from "./page.ts";

const press = (key: string) => Effect.promise(() => userEvent.keyboard(key));

const named = (name: string) => htmlElement(page.getByRole("button", { name, exact: true }));

// Waits until the button is disabled, in either way, and holds that it is still the keyboard's
// place: it has the focus, and the next key arrives at it.
const keepsFocus = (button: HTMLElement) =>
  Effect.gen(function* () {
    yield* eventually(() => button.matches(':disabled, [aria-disabled="true"]'), true);
    yield* settle;
    expect(document.activeElement).toBe(button);

    const keys: Array<string> = [];

    button.addEventListener("keydown", ({ key }) => keys.push(key), { once: true });
    yield* press("{Enter}");
    expect(keys).toEqual(["Enter"]);
  });

it.live("keeps the focus on a form's button while the form saves, and sends it again after", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const saves: Array<string> = [];
    const finished = yield* Deferred.make<void>();

    // The first save ends when the test says so, and a later one at once.
    const save = SaveName.toLayer(({ name }) =>
      Effect.suspend(() => {
        saves.push(name);

        return Effect.as(Deferred.await(finished), { _tag: "Saved" as const, name });
      }),
    );

    yield* BrowserHost.mountEffect(Profile, {}, root).pipe(Effect.provide(save));

    const form = root.querySelector("form");
    let submits = 0;

    form?.addEventListener("submit", () => (submits += 1));

    const field = htmlElement(page.getByRole("textbox", { name: "Name" }));

    yield* Effect.promise(() => userEvent.fill(field, "Ada"));

    const button = named("Save");

    yield* focusByKeyboard(button);
    yield* press("{Enter}");
    yield* keepsFocus(button);
    // The button stopped the second press.
    expect(submits).toBe(1);
    // The field takes no text while the name is on its way, and stays enabled.
    expect(field.matches(":read-only:enabled")).toBe(true);

    // A submit that passes the button by reaches the form, and starts no second save.
    form?.requestSubmit();
    expect(submits).toBe(2);
    yield* settle;
    expect(saves).toEqual(["Ada"]);

    yield* Deferred.succeed(finished, undefined);
    yield* eventually(() => root.querySelector("output")?.textContent, "Saved as Ada.");
    expect(field.matches(":read-write")).toBe(true);
    yield* press("{Enter}");
    yield* eventually(() => saves, ["Ada", "Ada"]);
  }),
);

it.live("keeps the focus on a file drop's trigger as a choice disables its zone", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Upload, { room: 1 }, root);

    const trigger = named("Choose files");
    const dataTransfer = new DataTransfer();

    dataTransfer.items.add(new File(["scan"], "page-1.png", { type: "image/png" }));
    yield* focusByKeyboard(trigger);
    // The trigger's own picker is the browser's window, which a test cannot use: a drop on the
    // zone ends in the same message.
    trigger.parentElement?.dispatchEvent(
      new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer }),
    );
    yield* eventually(() => root.querySelector("li")?.textContent, "page-1.png");
    yield* keepsFocus(trigger);
  }),
);

it.live.each(triggered)("keeps the focus on a waiting trigger of %s, and asks once", (of) =>
  Effect.gen(function* () {
    const root = yield* container();
    const asked = () => root.querySelector("output")?.textContent;

    yield* BrowserHost.mountEffect(Waiting, { of }, root);

    const trigger = named("Open");

    yield* focusByKeyboard(trigger);
    yield* press("{Enter}");
    yield* eventually(asked, "Asked 1");
    // It presses Enter again, which the part has to refuse: the button cancels its own press alone.
    yield* keepsFocus(trigger);
    yield* settle;
    expect(asked()).toBe("Asked 1");
  }),
);

// Presses a detached trigger once, and gives it with the count of its requests and with whether the
// button has cancelled each click so far: it cancels those that come while it waits, whatever the
// trigger has made of its attributes.
const pressedDetached = (props: typeof Detached.props.Type) =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Detached, props, root);

    const trigger = named("Open");
    const cancelled: Array<boolean> = [];

    trigger.addEventListener("click", (event) => cancelled.push(event.defaultPrevented));
    yield* focusByKeyboard(trigger);
    yield* press("{Enter}");

    return { root, trigger, cancelled, asked: () => root.querySelector("output")?.textContent };
  });

it.live("keeps the focus on a waiting DialogTrigger that has no onPress, and asks once", () =>
  Effect.gen(function* () {
    const { trigger, asked } = yield* pressedDetached({ of: "DialogTrigger" });

    yield* eventually(asked, "Asked 1");
    yield* keepsFocus(trigger);
    yield* settle;
    expect(asked()).toBe("Asked 1");
  }),
);

// The next three hold what the README warns about for detached triggers. Once one of them fails,
// its warning can go.
it.live.each(["DialogTrigger", "MenuTrigger"] as const)(
  "draws no page once a waiting %s has an onPress",
  (of) =>
    Effect.gen(function* () {
      const failures: Array<string> = [];

      const log: MessageLog.MessageLog = {
        enabled: true,
        record: (entry) => {
          if (Predicate.isTagged(entry, "Failed")) {
            failures.push(`${entry.in}: ${Cause.pretty(entry.cause)}`);
          }
        },
      };

      const { root } = yield* pressedDetached({ of, keepsPress: true }).pipe(
        Effect.provideService(MessageLog.MessageLog, log),
      );

      yield* eventually(() => failures.length, 1);
      expect(failures[0]).toContain(`view: Error: ${of}: the element already handles`);
      expect(root.childElementCount).toBe(0);
    }),
);

it.live.each(["MenuTrigger", "PopoverTrigger"] as const)(
  "takes aria-disabled off a waiting %s",
  (of) =>
    Effect.gen(function* () {
      const { trigger, asked, cancelled } = yield* pressedDetached({ of });

      yield* eventually(asked, "Asked 1");
      yield* settle;
      expect(trigger.matches("[aria-disabled], :disabled")).toBe(false);
      // It waits all the same.
      yield* press("{Enter}");
      expect(cancelled).toEqual([false, true]);
    }),
);

it.live.each(["MenuTrigger", "PopoverTrigger"] as const)(
  "loses the focus from a waiting %s that is disabled itself",
  (of) =>
    Effect.gen(function* () {
      const { trigger, cancelled } = yield* pressedDetached({ of, disabled: true });

      yield* eventually(() => trigger.matches(":disabled"), true);
      yield* settle;
      expect(document.activeElement).toBe(document.body);
      // It waits all the same. A person can no longer click it, so the test sends the click, which
      // a button that is not told to keep the focus would not cancel.
      trigger.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
      expect(cancelled).toEqual([false, true]);
    }),
);

// Presses a popup's waiting button twice and holds how many answers the popup's owner gets.
const answers = (of: (typeof closable)[number], onClose: boolean, count: number) =>
  Effect.gen(function* () {
    const root = yield* container();
    const answered = () => root.querySelector("output")?.textContent;

    yield* BrowserHost.mountEffect(Invited, { of, onClose }, root);
    yield* eventually(() => page.getByRole("button", { name: "Accept" }).elements().length, 1);

    const button = named("Accept");

    yield* focusByKeyboard(button);
    yield* press("{Enter}");
    yield* eventually(answered, "Answered 1");
    yield* keepsFocus(button);
    yield* settle;
    expect(answered()).toBe(`Answered ${count}`);
  });

it.live.each(closable)("keeps the focus on a waiting button in %s, and answers once", (of) =>
  answers(of, false, 1),
);

// The limit the README states. Once the part refuses the press, the README's advice can go.
it.live.each(closable)("sends a waiting button's press through the close part of %s", (of) =>
  answers(of, true, 2),
);

// A limit the README states: effect/ui/kit disables the arrow natively. Once this fails, the
// README's "A calendar's month arrow loses the focus" can go.
it.live("loses the focus from a calendar's arrow that reaches the month of max", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Visit, { value: null, max: "2026-12-18" }, root);
    yield* focusByKeyboard(named("Next month"));
    yield* press("{Enter}");
    yield* eventually(() => root.querySelector("h2")?.textContent, "December 2026");
    yield* settle;
    expect(document.activeElement).toBe(document.body);
  }),
);
