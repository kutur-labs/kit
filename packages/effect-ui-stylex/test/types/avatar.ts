// An Avatar as an app writes it: compiles only while `AvatarStyle.styled` keeps `Avatar`'s call
// shape and each part's own.
import { Avatar } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { AvatarStyle, sx } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  avatar: {
    display: "inline-grid",
    placeItems: "center",
    inlineSize: 40,
    blockSize: 40,
    borderRadius: "50%",
    overflow: "hidden",
  },
  image: { inlineSize: "100%", blockSize: "100%", objectFit: "cover" },
  initials: { fontSize: 14, color: "dimgray" },
  failed: { backgroundColor: "mistyrose" },
});

const Face = AvatarStyle.styled(Avatar, {
  root: styles.avatar,
  image: styles.image,
  fallback: styles.initials,
});

export const Profile = Html.component({
  name: "Profile",
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) =>
    Face(h, {
      props: { src: "/ada.png", fallbackDelay: 600 },
      view: (avatar) =>
        // The load's status is a plain value, so the app styles by it with its own `sx`.
        avatar
          .root(h.span.class(sx(avatar.imageLoadingStatus === "error" && styles.failed)))
          .attr("title", "Ada Lovelace")
          .children(
            // Both parts are `undefined` while they are not drawn, and chain when they are.
            avatar.image(h.img.attr("alt", "Ada Lovelace"))?.class("photo"),
            avatar.fallback(h.span)?.children("AL"),
          ),
    }),
});
