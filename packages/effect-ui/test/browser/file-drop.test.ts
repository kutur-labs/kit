// Runs in Chromium: FileDrop as the browser tells a page that files were dragged over it and
// dropped, and its zone's look in each state.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Upload } from "../app/upload.ts";
import { colorOf, container, eventually, media } from "./page.ts";

type Props = typeof Upload.props.Type;

type Dropped = Readonly<{ name: string; type: string }>;

const mounted = (props: Props) =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Upload, props, root);

    return root;
  });

// The zone is the trigger's parent: @effect/ui-kit gives it no role.
const zoneOf = (root: Element) => {
  const zone = root.querySelector("button")?.parentElement;

  if (zone === null || zone === undefined) throw new Error("The page draws no zone.");

  return zone;
};

const transfer = (files: ReadonlyArray<Dropped>) => {
  const data = new DataTransfer();

  for (const { name, type } of files) data.items.add(new File(["scan"], name, { type }));

  return data;
};

// Drags files over a zone and drops them. Returns whether the page kept the browser from
// opening them.
const drop = (zone: Element, files: ReadonlyArray<Dropped>) => {
  const dataTransfer = transfer(files);

  for (const type of ["dragenter", "dragover"]) {
    zone.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer }));
  }

  const dropped = new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer });
  zone.dispatchEvent(dropped);

  return dropped.defaultPrevented;
};

const names = (root: Element) =>
  Array.from(root.querySelectorAll("li"), (item) => item.textContent);

const png = { name: "page-1.png", type: "image/png" };

it.live("lists the files dropped on the zone, and adds the next drop to them", () =>
  Effect.gen(function* () {
    const root = yield* mounted({});

    drop(zoneOf(root), [png, { name: "letter.pdf", type: "application/pdf" }]);
    yield* eventually(() => names(root), ["page-1.png", "letter.pdf"]);
    drop(zoneOf(root), [{ name: "page-2.png", type: "image/png" }]);
    yield* eventually(() => names(root), ["page-1.png", "letter.pdf", "page-2.png"]);
  }),
);

it.live("rejects a type it does not take, and says so until the next files come", () =>
  Effect.gen(function* () {
    const root = yield* mounted({});
    const status = () => root.querySelector("[role=status]")?.textContent;

    drop(zoneOf(root), [{ name: "notes.txt", type: "text/plain" }]);
    yield* eventually(status, "That type is not taken here.");
    expect(names(root)).toEqual([]);
    drop(zoneOf(root), [png]);
    yield* eventually(status, "");
  }),
);

it.live("turns its dashed edge solid in the accent while files are dragged over it", () =>
  Effect.gen(function* () {
    const root = yield* mounted({});
    const zone = zoneOf(root);
    const dataTransfer = transfer([png]);
    const edge = () => getComputedStyle(zone).borderTopStyle;

    // The one border of the library: a real one, which forced colors keep.
    expect(edge()).toBe("dashed");
    expect(Number.parseFloat(getComputedStyle(zone).borderTopWidth)).toBeGreaterThan(0);
    zone.dispatchEvent(new DragEvent("dragenter", { bubbles: true, dataTransfer }));
    yield* eventually(edge, "solid");

    if (!media.forcedColors) expect(getComputedStyle(zone).borderTopColor).toBe(colorOf("ring"));
    zone.dispatchEvent(new DragEvent("dragleave", { bubbles: true, dataTransfer }));
    yield* eventually(edge, "dashed");
  }),
);

it.live("draws the zone's text quiet, at the size of a control's, centred under the icon", () =>
  Effect.gen(function* () {
    const root = yield* mounted({});
    const zone = zoneOf(root);
    const computed = getComputedStyle(zone);
    const icon = zone.querySelector("svg")?.getBoundingClientRect();
    const { left, width } = zone.getBoundingClientRect();

    expect([computed.fontSize, computed.fontWeight]).toEqual(["14px", "360"]);

    if (!media.forcedColors) expect(computed.color).toBe(colorOf("fgMuted"));
    expect(Math.round((icon?.left ?? 0) + (icon?.width ?? 0) / 2)).toBe(
      Math.round(left + width / 2),
    );
  }),
);

it.live(
  "takes neither a press nor a drag while disabled, and still keeps a drop from opening",
  () =>
    Effect.gen(function* () {
      const root = yield* mounted({ disabled: true });
      const zone = zoneOf(root);

      expect(page.getByRole("button", { name: "Choose files" }).element()).toBeDisabled();
      expect(getComputedStyle(zone).cursor).toBe("not-allowed");
      expect(drop(zone, [png])).toBe(true);
      expect(zone.hasAttribute("data-drag-over")).toBe(false);
      expect(names(root)).toEqual([]);
    }),
);
