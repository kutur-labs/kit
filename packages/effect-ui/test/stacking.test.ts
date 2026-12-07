// Parts and drawn elements on one element, and another anatomy from a component's elements, in
// test/app: the server draws each, so a part the seal would refuse fails here.
import type { Html } from "effect/ui/html";

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import { Dialog } from "../src/components/dialog.ts";
import { Sheet } from "./app/sheet.ts";
import { Dismiss, OpenSettings, Region } from "./app/stacking.ts";
import { did, done, drawn, type Message } from "./draw.ts";
import { properties, valueOf, withAttribute, withText } from "./html.ts";

describe("parts on drawn elements", () => {
  it.effect("keep the drawn button's look under a detached trigger and a tooltip's", () =>
    Effect.gen(function* () {
      const all = yield* drawn((h: Html.H<Message>) =>
        h.div.children(OpenSettings(h, true, did), Dismiss(h, false, done)),
      );

      const settings = withText(all, "Settings");
      const dismiss = withAttribute(all, "aria-label", "Dismiss");

      expect(settings.attributes.get("aria-expanded")).toBe("true");
      expect(properties(settings)).toContain("box-shadow");
      expect(dismiss.tag).toBe("button");
      expect(properties(dismiss)).toContain("box-shadow");
    }),
  );

  it.effect("put a field's part under a select's trigger", () =>
    Effect.gen(function* () {
      const all = yield* drawn((h: Html.H<Message>) =>
        Region(h, false, [{ value: "fra1", label: "Frankfurt" }], {
          open: did,
          close: did,
          picked: done,
        }),
      );

      const trigger = withAttribute(all, "role", "combobox");

      expect(trigger.tag).toBe("button");
      expect(properties(trigger)).toContain("box-shadow");
    }),
  );

  it.effect("draw a sheet from a Dialog's elements, each with the app's override", () =>
    Effect.gen(function* () {
      const all = yield* drawn((h: Html.H<Message>) =>
        Dialog(h, {
          props: { open: true },
          onEmit: { RequestedOpen: done, RequestedClose: done, Settled: () => undefined },
          view: (dialog) => h.div.children(Sheet(h, dialog)?.children(h.p.children("Filters"))),
        }),
      );

      const portal = withText(all, "Filters").ancestors[0];
      const popup = all.find((element) => element.attributes.get("id")?.endsWith("-popup"));
      const viewport = popup?.ancestors[0];

      expect(portal?.attributes.has("data-dialog-portal")).toBe(true);
      expect(popup?.ancestors).toContain(portal);
      expect(popup === undefined ? undefined : valueOf(popup, "max-inline-size")).toBe("none");
      expect(viewport === undefined ? undefined : valueOf(viewport, "align-items")).toBe("end");
    }),
  );
});
