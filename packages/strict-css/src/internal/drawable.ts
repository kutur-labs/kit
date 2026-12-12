// What `Drawing.make` draws: a look or a recipe `Look.make` or `Recipe.make` made, or one a
// compiled module declares. A list a program wrote is none, though its type can be read as one:
// TypeScript lets `Array<typeof card>` be read as `Array<typeof card | ReadonlyArray<string>>`, so
// a list pushed into the wider one is read back as a recipe with no cast. Neither the types nor a
// build can tell the two apart, so each value made is marked under a symbol of the realm's
// registry. Every copy of the package reads the same symbol: Vite's dev server can bundle the
// binding and a compiled module's import of `Drawing` into two copies, and a library may bring one
// of its own. A symbol every copy shares is one a program can name, so a program that writes
// the mark onto a list of its own needs no reflection: the `/strict-css` preset of
// @kutur-kit/oxc reports `Symbol.for` given this key (`kit/strict-css-realm-key`).
export const marked = Symbol.for("strict-css");

/** What is marked, or not: a read of the mark off anything. */
export interface Marked {
  readonly [marked]?: 1;
}

/**
 * Marks a look or a recipe as one `Drawing.make` draws. The mark is not enumerable: a copy of the
 * value's members, and a comparison of two values by their members, leave it out.
 */
export const mark = <Value extends object>(value: Value): Value =>
  Object.defineProperty(value, marked, { value: 1 });
