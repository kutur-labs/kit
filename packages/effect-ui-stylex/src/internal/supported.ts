import type { PartName } from "./part.ts";
import type { Unstyled } from "./styled.ts";

// "Section.key" for each key this package reads that the installed @effect/ui-kit lacks, or whose
// type no longer fits how this package reads it, and "Section" for one that is gone as a whole:
// the parts of a headless component that became a view function are `never`, which has every key.
type Missing<Has, Reads> = {
  [Section in keyof Reads & string]: Section extends keyof Has
    ? [Has[Section]] extends [never]
      ? Section
      : {
          [Key in keyof Reads[Section] & string]-?: Key extends keyof Has[Section]
            ? Has[Section][Key] extends Reads[Section][Key]
              ? never
              : `${Section}.${Key}`
            : `${Section}.${Key}`;
        }[keyof Reads[Section] & string]
    : Section;
}[keyof Reads & string];

/**
 * `Component` while the installed @effect/ui-kit still has everything this package reads from it
 * (`Has` names its types, `Reads` what this package needs of them), otherwise a message. Every
 * @effect/ui-kit snapshot is version 0.0.0, so the peer range cannot keep an app from installing a
 * commit this release has not seen; a renamed part, one applied another way or an enumerated
 * attribute with a new value then fails where `styled` is called instead of passing through
 * unstyled. It checks types only: test/drift checks the attributes, which have none.
 *
 * `Reads` has a section for each kind of thing a module reads: `Parts` (build it with
 * `PartReads`), `Values` for the enumerated attributes its State types hold, and for a view
 * function `Helper` and `Options`.
 */
export type Supported<Name extends string, Has, Reads, Component> = [Missing<Has, Reads>] extends [
  never,
]
  ? Component & Unstyled
  : `This @kutur-kit/effect-ui-stylex release does not support the installed @effect/ui-kit: ${Name} changed ${Missing<Has, Reads>}. Install the @effect/ui and @effect/ui-kit snapshot this release's README names, or update @kutur-kit/effect-ui-stylex once a release supports yours.`;

// A builder as `Reads` names it. It fits the constraint of every headless part that takes a
// builder, `View.PartTarget` with or without `key`, and no options object.
type Builder = Readonly<{ attr: never; key: never }>;

// What a part returns, which is a builder, or nothing while the part is not drawn.
type Applied = object | undefined;

/** In `Reads`: a headless part applied as `part(builder)`. */
export type Positional = (element: Builder) => Applied;

/**
 * In `Reads`: a headless part applied as `part({ element, ...rest })`, with the keys of `rest`.
 * `Builders` names the keys that hold a second builder this package also hooks, such as `input`
 * in `Slider.thumb({ element, input, index })`: `WithOptions<"index", "input">`.
 */
export type WithOptions<Rest extends string = never, Builders extends string = never> = (
  options: Readonly<{ element: Builder } & Record<Builders, Builder> & Record<Rest, never>>,
) => Applied;

/**
 * In `Reads`: a part applied as `part(builder)` whose builder has a type of its own, not
 * `View.PartTarget`, as the parts of a view function have: `Typed<SwitchButton<never>>`. Naming
 * that type is what tells a builder from an options object here.
 */
export type Typed<Element> = (element: Element) => Applied;

/**
 * `Reads["Parts"]` for a module: every part its `Styles` names, read as `Positional` unless
 * `Others` reads it another way. It follows `Styles`, so a part that gets a class cannot be
 * missing from what `Supported` checks. Leave a `Styles` key out with `Omit` where it is no part
 * of @effect/ui-kit's, such as the key for the second builder of a part that takes two.
 */
export type PartReads<
  Styles,
  Others extends {
    readonly [Part in keyof Others]: Part extends PartName<Styles> ? unknown : never;
  } = Readonly<Record<never, never>>,
> = Readonly<{
  [Part in PartName<Styles>]: Part extends keyof Others ? Others[Part] : Positional;
}>;
