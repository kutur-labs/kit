import { Avatar } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { AvatarStyle } from "../../src/index.ts";
import { classesOf, tokensOf } from "../scene.ts";

// Each part's style sets its own property, so a part that got another part's styles shows.
const s = stylex.create({
  root: { borderRadius: 8 },
  image: { objectFit: "cover" },
  fallback: { color: "gray" },
});

const look = { root: s.root, image: s.image, fallback: s.fallback } satisfies AvatarStyle.Styles;

const Face = AvatarStyle.styled(Avatar, look);

// A second styles object that sets, on each part, the property the first sets there.
const later = stylex.create({
  root: { borderRadius: 16 },
  image: { objectFit: "contain" },
  fallback: { color: "black" },
});

const Relooked = AvatarStyle.styled(Avatar, look, {
  root: later.root,
  image: later.image,
  fallback: later.fallback,
});

const Props = Schema.Struct({ src: Schema.String, fallbackDelay: Schema.optional(Schema.Finite) });

const profile = (Styled: typeof Face) =>
  Html.component({
    name: "Profile",
    props: Props,
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) =>
      Styled(h, {
        props: h.props,
        view: (avatar) =>
          // The app's own classes: one on the builder it passes in, replaced by one chained after.
          avatar
            .root(h.span.class("before").attr("data-testid", "root"))
            .class("after")
            .children(
              avatar.image(h.img.attr("data-testid", "image")),
              avatar.fallback(h.span.attr("data-testid", "fallback"))?.children("AL"),
            ),
      }),
  });

const Profile = profile(Face);

const src = "/ada.png";

// The Model once the image subscription reported that `src` loaded.
const loaded = { report: { source: { src }, status: "loaded" }, delayElapsed: true };

const classes = (scene: Scene.Steps.Any, id: string) => classesOf(scene.get(Locator.testId(id)));

describe("AvatarStyle.styled", () => {
  it("styles the root and the fallback while the image loads, and draws no image", () => {
    const scene = Scene.start(Profile, { src });

    expect(classes(scene, "root")).toEqual(["after", ...tokensOf(s.root)].sort());
    expect(classes(scene, "fallback")).toEqual(tokensOf(s.fallback));
    expect(scene.query(Locator.testId("image"))).toBeUndefined();
  });

  it("styles the image once it has loaded, and draws no fallback", () => {
    const scene = Scene.start(Profile, { src }).givenChild(Avatar, loaded);

    expect(classes(scene, "image")).toEqual(tokensOf(s.image));
    expect(scene.query(Locator.testId("fallback"))).toBeUndefined();
  });

  it("draws neither the image nor the fallback until the fallback's delay has passed", () => {
    const scene = Scene.start(Profile, { src, fallbackDelay: 600 });

    expect(scene.query(Locator.testId("image"))).toBeUndefined();
    expect(scene.query(Locator.testId("fallback"))).toBeUndefined();
    expect(classes(scene, "root")).toEqual(["after", ...tokensOf(s.root)].sort());
  });

  it("lets a later styles object win property by property on each part", () => {
    const loading = Scene.start(profile(Relooked), { src });
    const shown = Scene.start(profile(Relooked), { src }).givenChild(Avatar, loaded);

    expect(classes(loading, "root")).toEqual(["after", ...tokensOf(later.root)].sort());
    expect(classes(loading, "fallback")).toEqual(tokensOf(later.fallback));
    expect(classes(shown, "image")).toEqual(tokensOf(later.image));

    // Each later style sets only the property the first sets, so it replaces that class.
    for (const part of ["root", "image", "fallback"] as const) {
      expect(tokensOf(s[part], later[part])).toEqual(tokensOf(later[part]));
      expect(tokensOf(later[part])).not.toEqual(tokensOf(s[part]));
    }
  });
});
