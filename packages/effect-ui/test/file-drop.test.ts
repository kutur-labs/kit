// FileDrop on the server, with no browser: the zone around its trigger and its text.
import { HtmlServer } from "@effect/ui/html";
import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import { Upload } from "./app/upload.ts";
import { elements, withText } from "./html.ts";

type Props = typeof Upload.props.Type;

const page = (props: Props) =>
  Effect.map(HtmlServer.renderToHtml(Upload, props), ({ html }) => {
    const all = elements(html);
    const trigger = withText(all, "Choose files");

    return { trigger, zone: trigger.ancestors[0] };
  });

describe("FileDrop", () => {
  it.effect("draws the trigger, a Button, in the zone", () =>
    Effect.gen(function* () {
      const { trigger, zone } = yield* page({});

      expect(trigger.tag).toBe("button");
      expect(trigger.classes).not.toEqual([]);
      expect(zone?.tag).toBe("div");
      expect(zone?.classes).not.toEqual([]);
    }),
  );

  it.effect("changes the zone's look and disables the trigger while the zone is disabled", () =>
    Effect.gen(function* () {
      const enabled = yield* page({});
      const disabled = yield* page({ disabled: true });

      expect(disabled.trigger.attributes.has("disabled")).toBe(true);
      expect(disabled.zone?.classes).not.toEqual(enabled.zone?.classes);
      expect(disabled.trigger.classes).not.toEqual(enabled.trigger.classes);
    }),
  );
});
