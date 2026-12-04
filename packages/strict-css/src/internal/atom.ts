// From a key and what is written for it to an atom: one class that holds the key's whole
// cascade. `Look.make`, `Look.pseudo` and `Token.theme` all build theirs here.

import type { When } from "../Cond.ts";
import type { Frames } from "../Css.ts";
import type { Step } from "./registry.ts";
import type { Spec } from "./table.ts";
import type { Single, Tree } from "./value.ts";

import * as Predicate from "effect/Predicate";

import { isWhen, sameAs, whereOf, type Where } from "./cond.ts";
import { InvalidValue, Unreachable } from "./errors.ts";
import { emitter, valueId } from "./names.ts";
import { putAtom, putLook } from "./registry.ts";
import { read, Ref, wholeOf } from "./value.ts";

const framesKey = "~strict-css/frames";

interface Framed {
  readonly [framesKey]: string;
}

/** Keyframes as a look's value: the id the stylesheet's writer names them by. */
export const framed = (id: string): Framed => Object.freeze({ [framesKey]: id });

const isFramed = (value: Single): value is Frames<string> & Framed =>
  Predicate.isObject(value) && Predicate.hasProperty(value, framesKey);

/** What is written for a key: the value at rest, or a list of it and then each condition's. */
export type Entry = Single | ReadonlyArray<Single | When<Single, string>>;

/** A cascade as it was read: its steps, and the facts of a part they read. */
export interface Cascade {
  readonly steps: ReadonlyArray<Step>;
  readonly reads: ReadonlyArray<string>;
}

const isList = (entry: Entry): entry is ReadonlyArray<Single | When<Single, string>> =>
  Array.isArray(entry);

/**
 * Reads what is written for a key. `allows` says which conditions a step may be under: it
 * returns why a condition is refused.
 */
export const cascade = (
  where: string,
  spec: Pick<Spec, "kinds" | "words" | "frames" | "range">,
  written: Entry,
  allows: (under: Where) => string | undefined = () => undefined,
): Cascade => {
  const list = isList(written) ? written : [written];
  const reads = new Set<string>();
  const seen = new Set<string>();

  const valueOf = (input: Single): Tree => {
    if (isFramed(input)) {
      if (spec.frames) return [Ref.Frames({ id: input[framesKey] })];

      throw new InvalidValue({
        where,
        value: "keyframes",
        takes: "Keyframes are a value of animationName.",
      });
    }

    const value = read(where, spec, input);

    for (const fact of value.reads) reads.add(fact);

    return wholeOf(value);
  };

  if (list.length === 0) {
    throw new InvalidValue({
      where,
      value: "[]",
      takes: "A cascade is a value at rest, values under conditions, or both.",
    });
  }

  const steps = list.map((entry, index): Step => {
    if (!isWhen(entry)) {
      if (index === 0) return { at: [], own: [], around: [], value: valueOf(entry) };

      throw new InvalidValue({
        where,
        value: "a second value at rest",
        takes: "Every value after the first is under a condition: [rest, Cond.hover(other)].",
      });
    }

    const under = whereOf(entry);
    const refused = allows(under);

    if (refused !== undefined) {
      throw new InvalidValue({ where, value: "a value under a condition", takes: refused });
    }

    const same = sameAs(under);

    if (seen.has(same)) {
      throw new Unreachable({
        key: where,
        reason: "one condition is in its cascade twice, and the later step replaces the earlier.",
      });
    }

    seen.add(same);

    for (const fact of under.reads) reads.add(fact);

    return { at: under.at, own: under.own, around: under.around, value: valueOf(entry.value) };
  });

  return { steps, reads: [...reads] };
};

/** What an atom draws, as the text its class is the hash of. */
export const encode = (parts: {
  readonly rank: "own" | "group";
  readonly property: Tree;
  readonly pseudo: string;
  readonly steps: ReadonlyArray<Step>;
}): string =>
  JSON.stringify([
    emitter,
    parts.rank,
    parts.property,
    parts.pseudo,
    parts.steps.map((step) => [step.at, step.own, step.around, step.value]),
  ]);

/** The class of a key's atom: the key, then the hash of what the atom draws. */
export const classOf = (key: string, encoding: string): string => `${key}${valueId(encoding)}`;

/**
 * Makes the atom of a key and returns its class: the key, then the hash of what the atom draws.
 */
export const atom = (
  key: string,
  parts: {
    readonly rank: "own" | "group";
    readonly property: Tree;
    readonly pseudo: string;
    readonly steps: ReadonlyArray<Step>;
  },
): string => {
  const encoding = encode(parts);

  const className = classOf(key, encoding);

  putAtom({ className, encoding, ...parts });

  return className;
};

/** A look's tokens as one string, with a marker for each fact it reads. */
export const tokens = (classes: ReadonlyArray<string>, reads: Iterable<string>): string =>
  putLook([...classes, ...[...new Set(reads)].sort().map((fact) => `?${fact}`)].join(" "));
