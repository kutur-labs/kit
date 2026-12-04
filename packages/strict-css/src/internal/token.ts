// The texts `Style` reads, by their form. `Style` is the runtime: it imports this module and no
// other of the package, so a compiled bundle holds these expressions and nothing of the authoring
// modules.

/**
 * A look's token: an atom (a key, then a value id that starts with a digit), a tombstone (a key
 * and `!`) or a marker (`?` and a fact). The key is the first group.
 */
export const token = /^(?:([a-zA-Z]+)(?:\d[\da-z]*|!)|\?[\w=-]+)$/;

/** A state's name, as its `data-*` attribute spells it. */
export const stateName = /^[a-z][\da-z]*(?:-[\da-z]+)*$/;

/** A state's value. */
export const stateValue = /^[\w-]+$/;
