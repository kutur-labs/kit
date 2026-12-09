// A mark while styles are built: its name, and the facts of the part its element has.

import type { Entry } from "./branches.ts";
import type { Stated } from "./part.ts";

import * as Predicate from "effect/Predicate";

import { InvalidValue, shown } from "./errors.ts";
import { factsIn } from "./part.ts";
import { shared } from "./realm.ts";
import { putMark } from "./registry.ts";

/** The key a mark holds its name under. */
export const MarkTypeId = "~strict-css/Cond/Mark";

const promised = "~strict-css/Cond/Mark/facts";

/** A mark: its name, and the facts it promises its readers. */
export interface Marked {
  readonly [MarkTypeId]: string;
  readonly [promised]: ReadonlyArray<string>;
}

// Every mark made, by name, with the facts it promises. A condition is text, so one that reads
// a mark holds only its name: what is typed by hand is held here to a mark that was made, and
// to a state its element has, as `Cond.within` holds its arguments in the types.
const marks = shared("marks/1", () => new Map<string, ReadonlyArray<string>>());

/** The name of every mark made. */
export const markNames = (): ReadonlyArray<string> => [...marks.keys()];

/** The facts the mark of a name promises, or `undefined` where no mark has the name. */
export const promisedTo = (name: string): ReadonlyArray<string> | undefined => marks.get(name);

// The package's own frames, as source and as built, and Node's.
const own = /[/\\]strict-css[/\\](?:src|dist)[/\\]|\bnode:/;

// Where a mark was made: the first frame of a stack that is not this package's. It tells two
// marks of one name apart, in every host: a second place under the name is another mark.
const madeAt = (stack: string | undefined): string | undefined => {
  for (const line of (stack ?? "").split("\n").slice(1)) {
    const place = /\(?((?:[a-z]+:\/\/)?[^\s()]+:\d+:\d+)\)?\s*$/.exec(line)?.[1];

    if (place !== undefined && !own.test(place)) return place;
  }

  return undefined;
};

/** A mark, from a name and the facts of the part its element has. */
export const markFrom = (name: string, facts?: Stated): Marked => {
  if (!Predicate.isString(name) || !/^[a-z][\dA-Za-z]{0,255}$/.test(name)) {
    throw new InvalidValue({
      where: "Cond.mark",
      value: shown(name),
      takes: "A mark is named in at most 256 letters and digits, a lowercase letter first.",
    });
  }

  const promises = facts === undefined ? [] : factsIn("Cond.mark", facts).facts;

  // Before the name is held for these facts: a second mark of it made elsewhere is refused.
  putMark(name, madeAt(new Error("at").stack));
  // The last one made: a style module that is run again makes its marks again.
  marks.set(name, promises);

  return Object.freeze({ [MarkTypeId]: name, [promised]: promises });
};

/** Whether what a look's `mark` holds is a mark. */
export const isMarked = (given: Entry | Marked): given is Marked =>
  Predicate.isObject(given) &&
  Predicate.hasProperty(given, MarkTypeId) &&
  Predicate.hasProperty(given, promised);

/** A mark's name and the facts it promises, or `InvalidValue` for what is no mark. */
export const markOf = (given: Entry | Marked): Marked => {
  if (!isMarked(given)) {
    throw new InvalidValue({
      where: "mark",
      value: shown(given),
      takes: "It takes a mark made by Cond.mark.",
    });
  }

  return given;
};

/** A mark's name. */
export const nameOf = (mark: Marked): string => mark[MarkTypeId];

/** The facts a mark promises. */
export const promisedBy = (mark: Marked): ReadonlyArray<string> => mark[promised];
