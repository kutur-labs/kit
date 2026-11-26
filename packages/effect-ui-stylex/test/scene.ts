// Reads of a Scene's view, which is data: no runtime and no DOM. A Scene expands a headless child
// from its `init` Model, or from the one `givenChild` sets, and runs every `forward` hook.
import type { Locator } from "@effect/ui/testing";

import { Schema } from "effect";

import { sx, type SxStyles } from "../src/sx.ts";

/** An element's class tokens, sorted. */
export const classesOf = (element: Locator.Node): ReadonlyArray<string> =>
  (element.attrs?.["class"] ?? "").split(" ").filter(Boolean).sort();

/** The class tokens StyleX gives these styles, sorted, so tests never hard-code a hash. */
export const tokensOf = (...styles: ReadonlyArray<SxStyles>): ReadonlyArray<string> =>
  sx(...styles)
    .split(" ")
    .filter(Boolean)
    .sort();

/**
 * What @effect/ui-kit wrote on one part over the renders a drift test adds: each `data-*` attribute
 * with the values it took, the properties of its inline style, camel-cased as StyleX names them,
 * and the custom properties in it. `data-testid` is the test's own. `also` names the other
 * attributes a State is read from, such as `aria-expanded`.
 */
export const observed = (also: ReadonlyArray<string> = []) => {
  const data = new Map<string, Set<string>>();
  const inline = new Set<string>();
  const custom = new Set<string>();

  return {
    add: (element: Locator.Node) => {
      for (const [name, value] of Object.entries(element.attrs ?? {})) {
        const read = (name.startsWith("data-") && name !== "data-testid") || also.includes(name);

        if (read && value !== undefined) {
          data.set(name, (data.get(name) ?? new Set()).add(value));
        }
      }

      for (const declaration of (element.attrs?.["style"] ?? "").split(";")) {
        const property = declaration.split(":")[0]?.trim() ?? "";

        if (property.startsWith("--")) custom.add(property);
        else if (property !== "") {
          inline.add(
            property.replace(/-([a-z])/g, (_dash: string, letter: string) => letter.toUpperCase()),
          );
        }
      }
    },
    data: () =>
      Object.fromEntries(
        [...data]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([name, values]) => [name, [...values].sort()]),
      ),
    inline: () => [...inline].sort(),
    custom: () => [...custom].sort(),
  };
};

/**
 * The Model a headless component starts from for `props`, as a record to spread changes over
 * before `given` or `givenChild` takes it. @effect/ui-kit keeps each Model's type private.
 */
export const initialModel = <Props>(
  component: Readonly<{ init: (props: Props) => Readonly<{ model: unknown }> }>,
  props: Props,
): Readonly<Record<string, Schema.Json>> =>
  Schema.decodeUnknownSync(Schema.Record(Schema.String, Schema.Json))(component.init(props).model);
