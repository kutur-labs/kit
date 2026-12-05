// What every copy of the package in one realm shares. A build runs style modules in a module
// runner while the compiler is loaded by Node, and a library may bring a copy of its own: a look
// one copy made is a look to every other, because what tells them is held here and not in a
// module's own scope.

/** What a slot holds: a map or a set of what was made, by what both have. */
interface Held {
  readonly has: (key: never) => boolean;
}

interface Realm {
  [slot: symbol]: Held | undefined;
}

// SAFETY: the slots are this package's own, under names no other code writes.
const realm = globalThis as typeof globalThis & Realm;

/**
 * The value under a name of this package's, made when first asked for. Raise the number in a
 * name when what is held under it changes shape, so two versions on one page keep apart.
 */
export const shared = <A extends Held>(name: string, make: () => A): A => {
  const slot = Symbol.for(`@kutur-kit/strict-css/${name}`);

  // SAFETY: the slot is empty or was filled by `make` of the same name, here or in another copy
  // of this module of the same version.
  return (realm[slot] ??= make()) as A;
};
