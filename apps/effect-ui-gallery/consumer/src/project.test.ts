// The components README's dialog as a Scene: its view is data, so this needs no browser. It runs
// the packed packages through Vitest, which compiles their styles with effectUiStylex().
import { DialogEvents, Dialog as UiDialog } from "@effect/ui-kit";
import { HtmlScene } from "@effect/ui/html/testing";
import { Locator } from "@effect/ui/testing";
import { expect, it } from "@effect/vitest";
import { Effect } from "effect";

import { Project } from "./ui/project.ts";

// By text: a role query leaves out what a dialog's portal holds until the browser shows it, which no
// Scene does.
const title = Locator.text("Delete the project?", { exact: true });

const button = (name: string) => Locator.text(name, { exact: true });

it.effect("draws the dialog once it is asked to open, and closes it on Delete", () =>
  Effect.gen(function* () {
    const scene = yield* HtmlScene.make(Project, { open: false });

    scene.expect(title).toBeAbsent();

    const open = scene.childEmit(UiDialog, DialogEvents.RequestedOpen({ triggerId: null }));

    open.expect(title).toExist();

    const classOf = (name: string) => open.get(button(name)).attrs?.["class"] ?? "";

    // The look is a class on each drawn element, and the solid variant changes it.
    expect(classOf("Cancel")).toMatch(/\S/);
    expect(classOf("Delete")).not.toBe(classOf("Cancel"));

    open.click(button("Delete")).expect(title).toBeAbsent();
  }),
);
