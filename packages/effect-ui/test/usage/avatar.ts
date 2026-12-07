// Avatar: a picture in a circle as tall as a control, with initials while the picture loads or
// where there is none. `AvatarGroup` stacks several.

import type { Html } from "effect/ui/html";

import { Avatar, AvatarContent, AvatarGroup } from "@kutur-kit/effect-ui/avatar";

interface Person {
  readonly name: string;
  readonly initials: string;
  readonly src?: string | undefined;
}

export const Editors = <Msg>(h: Html.H<Msg>, people: ReadonlyArray<Person>) =>
  AvatarGroup(h, { stacked: true })
    .attrs({ role: "group", "aria-label": "Editors" })
    .children(
      people.map((person) =>
        Avatar(h, {
          key: person.name,
          props: { src: person.src },
          view: (avatar) =>
            AvatarContent(h, avatar, {
              label: person.name,
              fallback: person.initials,
              stacked: true,
            }),
        }),
      ),
    );
