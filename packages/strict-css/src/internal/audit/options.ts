// What a run checks. The type is the schema's, so what a test passes and what the request
// encodes cannot differ.
import * as Schema from "effect/Schema";

import { RuleName, UnmeasuredWhat } from "./finding.ts";

// A list that names nothing does nothing: `rules: []` would run no rule and pass every page.
const Properties = Schema.NonEmptyArray(Schema.String);

/** An attribute's name, as `data-entering`: no brackets, no value. */
export const attributeName = /^[A-Za-z_][\w.:-]*$/;

const Attributes = Schema.Array(Schema.String.pipe(Schema.check(Schema.isPattern(attributeName))));

export const OptionsSchema = Schema.Struct({
  root: Schema.optional(Schema.String),
  exclude: Schema.optional(Schema.String),
  level: Schema.optional(Schema.Literals(["strict", "AA"])),
  rules: Schema.optional(Schema.NonEmptyArray(RuleName)),
  hairline: Schema.optional(Schema.String),
  settling: Schema.optional(Attributes),
  states: Schema.optional(Attributes),
  disabled: Schema.optional(Schema.String),
  inline: Schema.optional(
    Schema.Struct({
      sometimes: Schema.optional(Schema.Record(Schema.String, Properties)),
    }),
  ),
  checkedByEye: Schema.optional(Schema.Record(Schema.String, Schema.NonEmptyArray(UnmeasuredWhat))),
});

/**
 * What a run checks. Every field is optional; a run starts from the options `Audit.Defaults`
 * holds and merges a call's over them with `Audit.merge`.
 *
 * - `root`: selector of the elements to check, with the panels they name in `aria-controls` or
 *   `aria-owns`, which an app may draw elsewhere. Default `body`.
 * - `exclude`: subtrees no rule checks, such as a payment frame. They still cover what lies under
 *   them. Each selector of a call's own `exclude` must match an element, or the run fails with
 *   `MatchesNothing`; one of `defaults` may match nothing, as a preset serves many pages.
 * - `level`: `"strict"` (default) asks for 24px targets with no spacing exception and 44px under
 *   a coarse pointer, 2px focus outlines, a focus change read in pixels over a 2px perimeter's
 *   area by 3:1, and no movement under reduced motion (WCAG 2.5.8, 2.5.5, 2.4.13, 2.3.3). `"AA"`
 *   checks WCAG 2.2 AA alone. There a focus change read in pixels must reach 3:1 over a 1px line
 *   24px long, or as long as the box's shorter side where that is shorter: WCAG 2.2 AA sets no
 *   area, and this is the audit's own floor for a change people see.
 * - `rules`: the rules to run, by the tag of what each finds, one or more. Default: all.
 * - `hairline`: selector of text fields that rest at a faint edge on a fill of their own. Outside
 *   forced colors the Edge rule asks such a field for a fill of 1.05:1 against what is behind it.
 *   It may name a box that frames an input drawn without a box of its own: every rule then
 *   measures the input as that box.
 * - `settling`: attributes that mark an element entering or leaving. The run waits until none is
 *   on the page, except on a panel that is `hidden="until-found"`.
 * - `states`: attributes that carry a state, beside `aria-checked`, `aria-selected`,
 *   `aria-pressed` and `aria-current`. Under forced colors the State rule holds each to a look of
 *   its own.
 * - `disabled`: selector of elements a state marks disabled, beside a form control's
 *   `:disabled` and `aria-disabled="true"` on an element whose role supports it, with what each
 *   holds. Focus still checks ARIA-disabled controls in the tab order or a composite
 *   widget with roving focus.
 * - `inline.sometimes`: properties a class may declare on the elements a selector matches,
 *   although their style attribute declares them now, because it does so in some states only:
 *   `{ "[role=listbox]": ["max-block-size"] }`, one or more. Named as the class declares them.
 * - `checkedByEye`: what a person checked by eye where the audit cannot measure, by selector:
 *   `{ "#hero .cta": ["edge"] }`, one or more of `edge`, `mark`, `focus`, `text` and `flashes`.
 *   No `Unmeasured` finding is raised for it, and no `Edge` of reason `NoMark` for a `mark`.
 *   Each selector of a call's own must match an element, or the run fails with
 *   `MatchesNothing`; one of `defaults` may match nothing.
 *
 * Selectors are checked before measuring, and `settling` and `states` are attribute names: a
 * value the audit cannot use fails the run with `InvalidOption`.
 */
export interface Options extends Schema.Schema.Type<typeof OptionsSchema> {}

const joined = (first: string | undefined, second: string | undefined): string | undefined =>
  first === undefined ? second : second === undefined ? first : `${first}, ${second}`;

const united = (
  first: ReadonlyArray<string> | undefined,
  second: ReadonlyArray<string> | undefined,
): ReadonlyArray<string> | undefined =>
  first === undefined ? second : second === undefined ? first : [...new Set([...first, ...second])];

type NonEmpty<A> = readonly [A, ...ReadonlyArray<A>];

// Two lists united, in order, the first's first item first.
const both = <A>(first: NonEmpty<A>, second: ReadonlyArray<A>): NonEmpty<A> => [
  first[0],
  ...[...new Set([...first, ...second])].slice(1),
];

// Two records of lists by selector, their lists united.
const bySelector = <A extends string>(
  a: Readonly<Record<string, NonEmpty<A>>> | undefined,
  b: Readonly<Record<string, NonEmpty<A>>> | undefined,
): Readonly<Record<string, NonEmpty<A>>> | undefined =>
  a === undefined || b === undefined
    ? (a ?? b)
    : Object.fromEntries(
        [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((selector) => {
          const [first, second] = [a[selector], b[selector]];

          return first === undefined
            ? second === undefined
              ? []
              : [[selector, second]]
            : [[selector, both(first, second ?? [])]];
        }),
      );

/**
 * Two options as one: `root`, `level` and `rules` the second one's where it has them; `exclude`,
 * `hairline` and `disabled` joined with ", "; `settling` and `states` united; `inline.sometimes`
 * and `checkedByEye` by selector, their lists united. A key neither has stays undefined.
 */
export const merge = (first: Options, second: Options): Options => {
  const sometimes = bySelector(first.inline?.sometimes, second.inline?.sometimes);

  return {
    root: second.root ?? first.root,
    exclude: joined(first.exclude, second.exclude),
    level: second.level ?? first.level,
    rules: second.rules ?? first.rules,
    hairline: joined(first.hairline, second.hairline),
    settling: united(first.settling, second.settling),
    states: united(first.states, second.states),
    disabled: joined(first.disabled, second.disabled),
    inline: sometimes === undefined ? undefined : { sometimes },
    checkedByEye: bySelector(first.checkedByEye, second.checkedByEye),
  };
};
