// Which module made what. A dev server compiles a style module again when a file it reads
// changes, and only then: what the module made before must leave the store with it, and what
// every other module made must stay, or a name two modules give two contents would stop being
// refused once one of them was edited. A host that runs modules one inside another says which
// one is running; with no such host nothing is noted and nothing is withdrawn.

const slot: unique symbol = Symbol.for("@kutur-kit/strict-css/running/1");

const ranSlot: unique symbol = Symbol.for("@kutur-kit/strict-css/ran/1");

interface Realm {
  [slot]?: () => string | undefined;
  [ranSlot]?: Set<string>;
}

// SAFETY: the slot is this package's own: it is empty or holds the function `runningBy` put.
const realm = globalThis as typeof globalThis & Realm;

/** Says how the running module is read. One reader for the realm: the host that runs modules. */
export const runningBy = (read: () => string | undefined): void => {
  realm[slot] = read;
};

/** The file of the module whose body is running, where a host says. */
export const running = (): string | undefined => realm[slot]?.();

/** Notes that a host ran a module's body: a surface written in its file is named by it. */
export const ran = (file: string): void => {
  (realm[ranSlot] ??= new Set()).add(file);
};

/** Whether a host ran the module of a file. A test's table runs functions, and no file. */
export const hasRun = (file: string): boolean => realm[ranSlot]?.has(file) ?? false;

/** The modules that made each entry of a table, by the entry's key. */
export type Makers = Map<string, Set<string>>;

/** Notes the running module as a maker of an entry. */
export const noted = (makers: Makers, key: string): void => {
  const by = running();

  if (by === undefined) return;

  const held = makers.get(key);

  if (held === undefined) makers.set(key, new Set([by]));
  else held.add(by);
};

/** Takes modules out of a table's makers, and returns the keys no module makes any more. */
export const withdrawn = (makers: Makers, modules: ReadonlySet<string>): ReadonlyArray<string> => {
  const left: Array<string> = [];

  for (const [key, by] of makers) {
    for (const module of modules) by.delete(module);

    if (by.size === 0) {
      makers.delete(key);
      left.push(key);
    }
  }

  return left;
};
