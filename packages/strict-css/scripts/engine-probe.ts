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
  /**
   * Keywords to try on every property the engine reads: discovery. A specification proposes
   * them, and so does each engine by the values its properties compute to. Left out, nothing is
   * discovered.
   */
  readonly pool?: ReadonlyArray<string>;
  /** Texts that stand for the kinds a property is tried with, by the kind. */
  readonly kinds?: Readonly<Record<string, ReadonlyArray<string>>>;
}

/** What an engine was found to read of one property that nobody told it to be asked. */
export interface Found {
  /** What a declaration of `inherit` sets: the property alone, its longhands, or the name it is an alias of. */
  readonly sets: ReadonlyArray<string>;
  /** The keywords of the pool the engine keeps as written. */
  readonly words: ReadonlyArray<string>;
  /** The kinds of the question whose text the engine keeps. */
  readonly kinds: ReadonlyArray<string>;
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
  /** Properties the engine lists that the data lacks, a prefixed one among them. */
  readonly beyond: ReadonlyArray<string>;
  /** Every property the engine lists on a style or computes for an element. */
  readonly listed: ReadonlyArray<string>;
  /** The identifiers in the value each property computes to on an element nothing styles. */
  readonly initials: ReadonlyArray<string>;
  /** What discovery found, by the property: for each the engine reads, of the data or beyond it. */
  readonly found: Readonly<Record<string, Found>>;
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

  // An engine lists its properties on a style: in camel case (`webkitTextSecurity`,
  // `MozOsxFontSmoothing`), and Firefox in CSS's own spelling beside it.
  const members = (): ReadonlyArray<string> => {
    const all: Array<string> = [];

    // oxlint-disable-next-line typescript/no-for-in-array -- a style lists its properties where a loop over its indexes would list what is set, which is nothing
    for (const member in holder.style) {
      const dashed = member.replaceAll(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

      all.push(/^(?:webkit|moz|ms|epub)-/.test(dashed) ? `-${dashed}` : dashed);
    }

    return all.filter((name) => /^-?[a-z]+(?:-[a-z0-9]+)*$/.test(name));
  };

  // And it computes each longhand for an element nothing styles: the names as CSS spells them,
  // each with the identifiers in its value.
  const computedOf = (): ReadonlyArray<readonly [string, ReadonlyArray<string>]> => {
    document.body.append(holder);
    holder.style.cssText = "";

    const computed = getComputedStyle(holder);

    const all = Array.from({ length: computed.length }, (_, index) => computed.item(index))
      .filter((name) => !name.startsWith("--"))
      .map(
        (name) =>
          [
            name,
            computed.getPropertyValue(name).match(/(?<![\w#.(-])-?[a-z][a-z0-9-]*(?![\w(-])/g) ??
              [],
          ] as const,
      );

    holder.remove();

    return all;
  };

  const computed = computedOf();

  const listed = new Set(
    [...members(), ...computed.map(([name]) => name)].filter((name) => read(`${name}:inherit`)),
  );

  const initials = new Set(computed.flatMap(([, words]) => words));
  const own = new Set([...listed].filter((name) => !known.has(name)));
  const pool = asked.pool ?? [];

  // A keyword every color property takes is a color's name, which `Css.named` writes.
  const colors = new Set(pool.filter((word) => CSS.supports("color", word)));

  // Whether the engine keeps a keyword as it is written: one it keeps as another text is a
  // legacy name of that one.
  const keeps = (name: string, word: string): boolean => {
    holder.style.cssText = `${name}:${word}`;

    const text = holder.style.getPropertyValue(name).toLowerCase();

    return holder.style.cssText !== "" && (text === word || text === "");
  };

  const discover = (name: string): Found => {
    // A property that keeps a word nobody defined takes a name of the author's: an identifier,
    // which is no keyword.
    const free = CSS.supports(name, "zz-no-such-word");
    const colored = CSS.supports(name, "#102030");

    return {
      sets: kept(`${name}:inherit`),
      words: (free ? [] : pool).filter(
        (word) => CSS.supports(name, word) && !(colored && colors.has(word)) && keeps(name, word),
      ),
      kinds: Object.entries(asked.kinds ?? {}).flatMap(([kind, texts]) =>
        texts.some((text) => read(`${name}:${text}`)) ? [kind] : [],
      ),
    };
  };

  const found = Object.fromEntries(
    (asked.pool === undefined ? [] : [...names, ...own]).map((name) => [name, discover(name)]),
  );

  return {
    agent: navigator.userAgent,
    names,
    ids: [...ids],
    sets,
    beyond: [...own].sort(),
    listed: [...listed].sort(),
    initials: [...initials].sort(),
    found,
    lies: [...lies],
  };
};
