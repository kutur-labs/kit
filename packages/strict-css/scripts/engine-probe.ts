// What a browser engine is asked about the property table, and the function that asks it. The
// function runs in a page: scripts/engines.ts sends it to the three engines Playwright pins, and
// test/browser/engines.test.ts runs it in each to hold the committed answers to the engine.
//
// It closes over nothing, since Playwright sends its text.

/** One question: declarations as the stylesheet would have them, read if any of them is. */
export interface Question {
  /** `p|name` a property, `w|name|word` a keyword, `k|name|kind` a kind, `s|name|text` a sequence, `m|name` a list. */
  readonly id: string;
  readonly declarations: string;
}

/** Everything one engine is asked. */
export interface Asked {
  /** Every property name the W3C's data has. */
  readonly names: ReadonlyArray<string>;
  readonly questions: ReadonlyArray<Question>;
}

/** What one engine answered. */
export interface Answered {
  readonly agent: string;
  /** The names of `Asked.names` the engine reads. */
  readonly names: ReadonlyArray<string>;
  /** The ids of the questions one of whose declarations the engine kept. */
  readonly ids: ReadonlyArray<string>;
  /** A property the engine reads as several: the longhands it sets. */
  readonly sets: Readonly<Record<string, ReadonlyArray<string>>>;
  /** Unprefixed properties the engine reads that the data lacks. */
  readonly beyond: ReadonlyArray<string>;
  /** The ids where `CSS.supports` and the declaration read back disagree. */
  readonly lies: ReadonlyArray<string>;
}

/**
 * Asks the engine of the page it runs in. A declaration is read when a style it is written to
 * keeps it; `CSS.supports` is asked too, and where the two disagree the style decides.
 */
export const probe = (asked: Asked): Answered => {
  const holder = document.createElement("div");

  // WebKit keeps a shorthand whose longhands it does not list, so the text is asked and not the
  // count: `-webkit-line-clamp` is kept as `line-clamp` with no item.
  const read = (declarations: string): boolean => {
    holder.style.cssText = declarations;

    return holder.style.cssText !== "";
  };

  const kept = (declarations: string): ReadonlyArray<string> => {
    holder.style.cssText = declarations;

    return Array.from({ length: holder.style.length }, (_, index) => holder.style.item(index));
  };

  const supported = (declarations: string): boolean =>
    declarations.split(";").some((declaration) => {
      const colon = declaration.indexOf(":");

      return CSS.supports(declaration.slice(0, colon), declaration.slice(colon + 1));
    });

  const names = asked.names.filter((name) => read(`${name}:inherit`));
  const known = new Set(asked.names);
  const sets: Record<string, ReadonlyArray<string>> = {};

  for (const name of names) {
    const longhands = kept(`${name}:inherit`).filter((longhand) => longhand !== name);

    if (longhands.length > 0) sets[name] = [...longhands].sort();
  }

  const ids = new Set<string>();
  const lies = new Set<string>();

  for (const question of asked.questions) {
    const yes = read(question.declarations);

    if (yes) ids.add(question.id);

    // A string with `;` in it is no question here, so the declarations split on it.
    if (yes !== supported(question.declarations)) lies.add(question.id);
  }

  const own = new Set<string>();

  // An engine lists its properties on a style: in camel case, and Firefox in CSS's own spelling
  // beside it.
  // oxlint-disable-next-line typescript/no-for-in-array -- a style lists its properties where a loop over its indexes would list what is set, which is nothing
  for (const member in holder.style) {
    const name = member.replaceAll(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

    if (/^[a-z]+(?:-[a-z]+)*$/.test(name) && !known.has(name) && read(`${name}:inherit`)) {
      own.add(name);
    }
  }

  return {
    agent: navigator.userAgent,
    names,
    ids: [...ids],
    sets,
    beyond: [...own].sort(),
    lies: [...lies],
  };
};
