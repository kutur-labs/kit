// Runs in each engine: a button that its own press disables keeps the keyboard's focus. A browser
// takes the focus from a button that turns `disabled` as it next renders, not as the attribute is
// written, so each case waits for two frames before it reads the focus.

import { it } from "@effect/vitest";
import { Deferred, Effect } from "effect";
import { BrowserHost } from "effect/ui/html";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { closable, Invited } from "../app/invited.ts";
import { Stay } from "../app/stay.ts";
import { Trip } from "../app/trip.ts";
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

// Presses an arrow of a calendar with the keyboard and holds that it reached its bound's month.
const reaches = (root: Element, arrow: string, month: string) =>
  Effect.gen(function* () {
    const heading = () => root.querySelector("h2")?.textContent;
    const button = named(arrow);

    yield* focusByKeyboard(button);
    yield* press("{Enter}");
    yield* eventually(heading, month);
    yield* keepsFocus(button);
    // The press at the bound turned no month.
    yield* settle;
    expect(heading()).toBe(month);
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
    yield* Effect.promise(() => page.getByRole("textbox", { name: "Name" }).fill("Ada"));

    const button = named("Save");

    yield* focusByKeyboard(button);
    yield* press("{Enter}");
    yield* keepsFocus(button);
    // The button stopped the second press.
    expect(submits).toBe(1);

    // A submit that passes the button by reaches the form, and starts no second save.
    form?.requestSubmit();
    expect(submits).toBe(2);
    yield* settle;
    expect(saves).toEqual(["Ada"]);

    yield* Deferred.succeed(finished, undefined);
    yield* eventually(() => root.querySelector("output")?.textContent, "Saved as Ada.");
    yield* press("{Enter}");
    yield* eventually(() => saves, ["Ada", "Ada"]);
  }),
);

it.live("keeps the focus on a calendar's arrow that reaches the month of max", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Visit, { value: null, max: "2026-12-18" }, root);
    yield* reaches(root, "Next month", "December 2026");
  }),
);

it.live("keeps the focus on a range calendar's arrow that reaches the month of min", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Stay, { value: null, min: "2026-10-05" }, root);
    yield* reaches(root, "Previous month", "October 2026");
  }),
);

it.live("keeps the focus on a date picker's arrow that comes back to the month of min", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Trip, { back: null, due: null, open: false }, root);
    yield* Effect.promise(() => page.getByRole("button", { name: "Choose the due date" }).click());
    yield* eventually(() => root.querySelector("[popover]")?.matches(":popover-open"), true);
    yield* Effect.promise(() => page.getByRole("button", { name: "Next month" }).click());
    yield* eventually(() => root.querySelector("h2")?.textContent, "December 2026");
    yield* reaches(root, "Previous month", "November 2026");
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
