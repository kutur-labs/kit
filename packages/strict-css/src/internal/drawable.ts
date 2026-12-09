// What `Drawing.make` draws: a look or a recipe `Look.make` or `Recipe.make` made, or one a
// compiled module declares. A list a program wrote is none, though its type can be read as one:
// TypeScript lets `Array<typeof card>` be read as `Array<typeof card | ReadonlyArray<string>>`, so
// a list pushed into the wider one is read back as a recipe. What tells them is held here, in a
// map no program reaches: TypeScript has no index of `globalThis` by a symbol, and
// `kit/strict-css-in-place` refuses the global object read by a computed key. It is shared by
// every copy of the package in the realm, as a value of `globalThis`: Vite's dev server can bundle
// the binding and a compiled module's import of `Drawing` into two copies, and a library may bring
// one of its own.
//
// Under each is the copy of its lists `Drawing.make` reads, made where it is first drawn:
// `undefined` until then. One map for both is the smaller runtime.
interface Realm {
  [slot: symbol]: WeakMap<object, unknown> | undefined;
}

// SAFETY: the slot is this package's own, under a name no other code writes.
const realm = globalThis as typeof globalThis & Realm;

export const drawn = (realm[Symbol.for("@kutur-kit/strict-css/drawn")] ??= new WeakMap());

// What a look or a recipe holds: text, numbers, flags, expressions, `undefined`, and lists and
// records of these.
type Held =
  | string
  | number
  | boolean
  | RegExp
  | undefined
  | ReadonlyArray<Held>
  | { readonly [name: string]: Held };

// A value, and every list and record in it, frozen. An expression is left as it is:
// `Drawing.matches` matches it by `RegExp.prototype.exec` itself, which reads nothing a view can
// write to one, and a frozen expression is matched by a browser's slow path.
const holds = (value: Held): value is ReadonlyArray<Held> | { readonly [name: string]: Held } =>
  Object(value) === value && !(value instanceof RegExp);

const whole = (value: Held): void => {
  if (holds(value)) for (const member of Object.values<Held>(Object.freeze(value))) whole(member);
};

/** Freezes a look or a recipe whole and marks it as one `Drawing.make` draws. */
export const mark = <Value extends Held & object>(value: Value): Value => {
  whole(value);
  drawn.set(value, undefined);

  return value;
};

/** Whether `Drawing.make` draws a value: a look or a recipe made or compiled, and no other. */
// SAFETY: a map of objects answers `false` for any other value, and is asked of any.
export const isMarked = (value: unknown): value is object => drawn.has(value as object);
