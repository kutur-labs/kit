// Keyframes as `Motion.keyframes` makes them: each stop's declarations, read as a look's are, kept
// in the registry under an id of their content. A frame takes no key a constructor writes, and no
// text size: the check reads the states an element is drawn in, not the frames between them.

import * as Predicate from "effect/Predicate";

import { contentHeld, zoomHeld } from "./access.ts";
import { framed, isColor, isTinted } from "./branches.ts";
import { Clash, InvalidValue, shown } from "./errors.ts";
import { narrowed } from "./look.ts";
import { contentId } from "./names.ts";
import { putKeyframes, store } from "./registry.ts";
import { constructedBy, group, kebab, longhand } from "./table.ts";
import { framesOf, read, wholeOf, type Loose, type Single } from "./value.ts";

// What a constructor writes, said of a frame that writes it: a fill is a surface's state, and a
// mask that changes is a scroller's fade.
const unframed = (name: string, by: string): string =>
  /^background(?:Color|Image)$/.test(name)
    ? 'Keyframes change no fill: a fill that changes is a Surface\'s state, its fill by condition, with Motion.fade("backgroundColor", t).'
    : name.startsWith("mask")
      ? "A mask that changes is Surface.scrollFade({ axis, size }), which fades a scroller's edges by its scroll."
      : `${by.replace(/^"[^"]*" /, "It ")}, never by keyframes.`;

/**
 * The keyframes of a record of stops, in the registry: the value `animationName` names. `where`
 * names the constructor in a refusal, and `noFlash` is the reason `Motion.noFlash` states of
 * them, which names them too.
 */
export const keyframesOf = (
  where: string,
  frames: Loose,
  noFlash?: string,
  masks = false,
): object => {
  if (!Predicate.isObject(frames) || Array.isArray(frames) || framesOf(frames) !== undefined) {
    throw new InvalidValue({
      where,
      value: shown(frames),
      takes:
        'It takes a record of stops, "from", "to" or a percentage, each with a value of each key it sets.',
    });
  }

  const animates = new Set<string>();
  let colored = false;
  // SAFETY: `CheckedFrames` holds the frames to more than this says, or is the sentence for
  // none at all; each is read again below.
  const written = Object.entries<object | undefined>(frames as never);

  // `from` is 0% and `to` is 100%. Two frames of one stop are both in the rule, and which one a
  // browser draws is their order.
  const twin = ["from", "0%"].every((stop) => Object.hasOwn(frames, stop))
    ? 'a frame for "from" and one for "0%"'
    : ["to", "100%"].every((stop) => Object.hasOwn(frames, stop))
      ? 'a frame for "to" and one for "100%"'
      : undefined;

  if (written.length === 0 || twin !== undefined) {
    throw new InvalidValue({
      where,
      value: twin ?? "keyframes with no stop",
      takes:
        twin === undefined
          ? 'Keyframes have a stop: "from", "to" or a percentage from 0% to 100%.'
          : "They are one stop: write one.",
    });
  }

  const stops = written.map(([stop, frame]) => {
    // A stop past 100% is no part of an animation: a browser drops the frame.
    if (
      !/^(?:from|to|100%|(?:0|[1-9]\d?)(?:\.\d*[1-9])?%)$/.test(stop) ||
      !Predicate.isObject(frame) ||
      Object.keys(frame).length === 0
    ) {
      throw new InvalidValue({
        where,
        value: shown(stop),
        takes:
          'A stop is "from", "to" or a percentage from 0% to 100%, with an object of at least one key and its value.',
      });
    }

    return {
      stop,
      declarations: Object.entries<unknown>({ ...frame }).flatMap(([name, given]) => {
        // SAFETY: `read` refuses what is no value of the key.
        const written = given as Single;
        const at = `${where}: ${stop}: ${name}`;
        const own = longhand(name);
        const shared = own === undefined ? group(name) : undefined;
        const spec = own ?? shared;
        // A frame of a mask is Surface.scrollFade's alone, which fades a scroller's edges by its
        // scroll: a mask that changes otherwise fades text at a moment the build does not know.
        const by = masks && /^mask(?!Border)/.test(name) ? undefined : constructedBy(name);

        // A frame of a fill or a scheme: the build reads a fill and a scheme as a constructor
        // writes them, and an animation is none.
        if (by !== undefined) {
          throw new InvalidValue({
            where,
            value: `the key ${JSON.stringify(name)}`,
            takes: unframed(name, by),
          });
        }

        // A text size is a state's: an element whose text grows and shrinks by keyframes is read
        // at no size the check knows.
        if (name === "fontSize") {
          throw new InvalidValue({
            where,
            value: `the key ${JSON.stringify(name)}`,
            takes:
              "Keyframes change no text size: the check reads the sizes an element is drawn in. Change it by a condition, with a size of a type scale in each branch.",
          });
        }

        if (spec === undefined) {
          throw new InvalidValue({
            where,
            value: `the key ${JSON.stringify(name)}`,
            takes: "It is not a property a look sets.",
          });
        }

        if (Predicate.isObject(given) && !Object.hasOwn(given, "tree")) {
          throw new InvalidValue({
            where: at,
            value: "branches",
            takes:
              "A frame holds values, never branches: a condition has no meaning inside an animation.",
          });
        }

        const value = read(at, spec, written);

        // A frame draws its value as the key would: generated text and a text size are held
        // as on the key.
        if (name === "content") contentHeld(at, written);

        if (name === "zoom" || name === "scale") {
          zoomHeld(at, written, name);
        }

        narrowed(at, name, written);

        if (isColor(written) || isTinted(written)) colored = true;

        if (value.reads.length > 0) {
          throw new InvalidValue({
            where: at,
            value: `a value that reads ${value.reads.join(", ")}`,
            takes: "A frame reads no fact of a part.",
          });
        }

        for (const member of shared?.longhands ?? [name]) animates.add(member);

        return [{ property: kebab(name), value: wholeOf(value) }];
      }),
    };
  });

  // Keyframes stated with `Motion.noFlash` are named by the statement too: the same frames made
  // with no statement are other keyframes, which the statement does not answer for (round
  // gemini1: a blink of 10 a second was taken beside a stated twin that no element ran).
  const encoding = JSON.stringify(stops);
  const id = contentId(noFlash === undefined ? encoding : `${encoding}\nnoFlash:${noFlash}`);
  const held = store().keyframes.get(id);

  if (held !== undefined && JSON.stringify(held.stops) !== encoding) {
    throw new Clash({
      named: `the keyframes ${id}`,
      first: JSON.stringify(held.stops),
      second: encoding,
      hashed: true,
    });
  }

  putKeyframes({ id, stops, animates: [...animates], colored });

  // SAFETY: Frames is opaque. Its type holds what the keyframes animate; a field takes the id
  // back by the key `framed` set.
  return framed(id);
};
