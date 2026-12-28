// What an app's own code sees of the element that brings a popup's trigger into view: nothing. A
// scene of the app's component names no mount of the package's, and the popup's and the
// positioner's one `onMount` stay the app's.
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { HtmlScene } from "effect/ui/html/testing";
import { Locator } from "effect/ui/testing";

import { Note, Watch } from "./app/note.ts";

it.effect("leaves a popup's mounts to the app, and none for its scene to account for", () =>
  Effect.gen(function* () {
    const scene = yield* HtmlScene.make(Note, { popup: "popover" });
    const popup = Locator.text("Remember the milk.");

    scene.click("Note").expect(popup).toExist().mounted(Watch);
    // A step that removed a mount no step named would throw.
    scene.click("Note").expect(popup).toBeAbsent();
  }),
);
