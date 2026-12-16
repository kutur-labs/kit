// Avatar on the server, with no browser: the server cannot load a picture, so each avatar draws
// its fallback, in the HTML an app's first paint has.
import type { Html } from "effect/ui/html";

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import {
  Avatar,
  AvatarContent,
  AvatarGroup,
  type AvatarRootOptions,
} from "../src/components/avatar.ts";
import { drawn, type Message } from "./draw.ts";
import { properties, rules, valueOf, withAttribute, within, type Rendered } from "./html.ts";

const people = [
  { name: "Ada Lovelace", initials: "AL" },
  { name: "Grace Hopper", initials: "GH" },
  { name: "Alan Turing", initials: "AT" },
] as const;

const group = (
  options: AvatarRootOptions & { readonly named?: boolean; readonly stacked?: boolean } = {},
) =>
  Effect.map(
    drawn((h: Html.H<Message>) =>
      AvatarGroup(h, { stacked: options.stacked })
        .id("people")
        .children(
          people.map((person) =>
            Avatar(h, {
              key: person.name,
              props: { src: "/people/picture.png" },
              view: (avatar) =>
                AvatarContent(h, avatar, {
                  size: options.size,
                  label: options.named === true ? person.name : undefined,
                  fallback: person.initials,
                }),
            }),
          ),
        ),
    ),
    (all) => {
      const root = withAttribute(all, "id", "people");

      return { all, root, avatars: all.filter((element) => element.ancestors[0] === root) };
    },
  );

const first = (avatars: ReadonlyArray<Rendered>) => {
  const [avatar] = avatars;

  if (avatar === undefined) throw new Error("The group holds no avatar.");

  return avatar;
};

describe("Avatar", () => {
  it.effect("draws the initials in a circle for each person, and no picture", () =>
    Effect.gen(function* () {
      const { all, avatars } = yield* group();

      expect(avatars.map(({ tag }) => tag)).toEqual(["span", "span", "span"]);
      expect(all.some((element) => element.tag === "img")).toBe(false);
      expect(avatars.map((avatar) => within(all, avatar).map(({ text }) => text))).toEqual([
        ["AL"],
        ["GH"],
        ["AT"],
      ]);

      for (const avatar of avatars) {
        const [initials] = within(all, avatar);

        expect(valueOf(avatar, "border-radius")).toBe("9999px");
        expect(valueOf(avatar, "overflow")).toBe("hidden");
        expect(initials?.attributes.get("aria-hidden")).toBe("true");
        expect(properties(initials ?? avatar)).toContain("font-weight");
      }
    }),
  );

  it.effect("hides an avatar beside its name, and names one that stands alone", () =>
    Effect.gen(function* () {
      const beside = first((yield* group()).avatars);
      const alone = first((yield* group({ named: true })).avatars);

      expect(beside.attributes.get("aria-hidden")).toBe("true");
      expect(beside.attributes.has("role")).toBe(false);
      expect(alone.attributes.get("role")).toBe("img");
      expect(alone.attributes.get("aria-label")).toBe("Ada Lovelace");
      expect(alone.attributes.has("aria-hidden")).toBe(false);
    }),
  );

  it.effect(
    "overlaps each avatar but the first in a stacked group, with no option of its own",
    () =>
      Effect.gen(function* () {
        const apart = yield* group();
        const stacked = yield* group({ stacked: true });
        const avatar = first(stacked.avatars);

        // What an avatar's classes declare for a property, under the conditions each holds in.
        const drawnFor = (property: string) =>
          rules(avatar).filter(({ declares }) =>
            declares.some((declared) => declared.startsWith(`${property}:`)),
          );

        // The classes the stacked group has and the other has not: one of them is its mark,
        // which every rule of the overlap reads, so an avatar outside such a group draws none.
        const marks = stacked.root.classes.filter((name) => !apart.root.classes.includes(name));

        const inStack = (when: string) => marks.some((mark) => when.includes(`:where(.${mark} *)`));

        expect(drawnFor("margin-inline-start").map(({ when }) => inStack(when))).toEqual([
          true,
          true,
        ]);
        expect(drawnFor("mask-image").every(({ when }) => inStack(when))).toBe(true);
        expect(
          drawnFor("margin-inline-start")
            .filter(({ when }) => when.includes(":first-child"))
            .flatMap(({ declares }) => declares),
        ).toEqual(["margin-inline-start:0"]);
        // A mask cuts each back around the avatar that overlaps it, and the last is whole.
        expect(
          drawnFor("mask-image")
            .filter(({ when }) => !when.includes(":dir(rtl)") && !when.includes(":last-child"))
            .flatMap(({ declares }) => declares),
        ).toEqual([
          expect.stringMatching(
            /^mask-image:radial-gradient\(circle at calc\(\(100% \+ .+ 50%,transparent /,
          ),
        ]);
        expect(
          drawnFor("mask-image")
            .filter(({ when }) => when.includes(":last-child"))
            .flatMap(({ declares }) => declares),
        ).toEqual(["mask-image:none", "mask-image:none"]);
        // One recipe draws both: the group says which, and the avatar takes no option for it.
        expect(avatar.classes).toEqual(first(apart.avatars).classes);
        expect(valueOf(apart.root, "gap")).not.toBe("0");
        expect(valueOf(stacked.root, "gap")).toBe("0");
      }),
  );
  it.effect("sets the size it is given, and none where it is left out", () =>
    Effect.gen(function* () {
      const classesOf = (size: AvatarRootOptions["size"]) =>
        Effect.map(group({ size }), ({ avatars }) => first(avatars).classes.join(" "));

      const plain = yield* classesOf(undefined);
      const sized = yield* Effect.forEach(["sm", "md", "lg"] as const, classesOf);

      expect(new Set([plain, ...sized]).size).toBe(4);
      // A size is a theme of the box: more classes, and the circle's own stay.
      expect(sized.every((classes) => plain.split(" ").every((own) => classes.includes(own)))).toBe(
        true,
      );
    }),
  );
});
