// Runs in Chromium: the Separator's hairline across its column, and as tall as the row it
// stands in.

import { it } from "@effect/vitest";
import { Effect } from "effect";
import { BrowserHost } from "effect/ui/html";
import { expect } from "vitest";

import { Editor } from "../app/editor.ts";
import { colorOf, container, media, systemColor } from "./page.ts";

it.live("draws a horizontal hairline across its column, with no margin", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Editor, { current: "#drafts" }, root);

    const line = root.querySelector<HTMLElement>("main > [role=separator]") ?? root;
    const column = line.parentElement?.getBoundingClientRect();
    const style = getComputedStyle(line);

    expect(line.getBoundingClientRect().height).toBe(1);
    expect(line.getBoundingClientRect().width).toBe(
      (column?.width ?? 0) -
        Number.parseFloat(getComputedStyle(line.parentElement ?? root).paddingLeft) * 2,
    );
    expect(style.marginTop).toBe("0px");
    expect(style.backgroundColor).toBe(
      media.forcedColors ? systemColor("GrayText") : colorOf("border"),
    );
  }),
);
