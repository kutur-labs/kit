// Runs in Chromium: the themed Separator's line, which keys on the `orientation` state.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";

import { Editor } from "../app/editor.ts";
import { container, isClear } from "./page.ts";

it.live("draws a hairline across its container, and down the row it stands in when vertical", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Editor, { orientation: "horizontal", disabled: false }, root);

    // The page's own two: one between the toolbar and the row under it, one inside that row.
    const main = root.querySelector("main") ?? root;
    const across = root.querySelector("main > [role=separator]")?.getBoundingClientRect();
    const down = root.querySelector("#saved")?.previousElementSibling;
    // The button before it, which is as tall as the line of the row both stand in.
    const beside = down?.previousElementSibling?.getBoundingClientRect();
    const stroke = down?.getBoundingClientRect();
    const { paddingLeft, paddingRight } = getComputedStyle(main);

    // The page aligns its items to the start, which would leave a line without a length.
    expect(across?.height).toBe(1);
    expect(across?.width).toBe(
      main.getBoundingClientRect().width -
        Number.parseFloat(paddingLeft) -
        Number.parseFloat(paddingRight),
    );
    expect(across?.width).toBeGreaterThan(1);
    expect(stroke?.width).toBe(1);
    expect(stroke?.height).toBe(beside?.height);
    expect(stroke?.height).toBeGreaterThan(1);
    expect(isClear(getComputedStyle(down ?? root).backgroundColor)).toBe(false);
  }),
);
