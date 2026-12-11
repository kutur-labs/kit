// What a run checks. The type is the schema's, so what a test passes and what the request
// encodes cannot differ.
import * as Schema from "effect/Schema";

import { RuleName, UnmeasuredWhat } from "./finding.ts";

const Selectors = Schema.Array(Schema.String);

/** An attribute's name, as `data-entering`: no brackets, no value. */
export const attributeName = /^[A-Za-z_][\w.:-]*$/;

const Attributes = Schema.Array(Schema.String.pipe(Schema.check(Schema.isPattern(attributeName))));

export const OptionsSchema = Schema.Struct({
  root: Schema.optional(Schema.String),
  exclude: Schema.optional(Schema.String),
  level: Schema.optional(Schema.Literals(["strict", "AA"])),
  rules: Schema.optional(Schema.Array(RuleName)),
  hairline: Schema.optional(Schema.String),
  settling: Schema.optional(Attributes),
  states: Schema.optional(Attributes),
  disabled: Schema.optional(Schema.String),
  inline: Schema.optional(
    Schema.Struct({
      sometimes: Schema.optional(Schema.Record(Schema.String, Selectors)),
    }),
  ),
  checkedByEye: Schema.optional(Schema.Record(Schema.String, Schema.Array(UnmeasuredWhat))),
});

/**
 * What a run checks. Every field is optional; a run starts from the options `Audit.Defaults`
 * holds and merges a call's over them with `Audit.merge`.
 *
 * - `root`: selector of the elements to check, with the panels they name in `aria-controls` or
 *   `aria-owns`, which an app may draw elsewhere. Default `body`.
 * - `exclude`: subtrees no rule checks, such as a payment frame. They still cover what lies under
 *   them.
 * - `level`: `"strict"` (default) asks for 24px targets with no spacing exception and 44px under
 *   a coarse pointer, 2px focus outlines, a focus change read in pixels over a 2px perimeter's
 *   area by 3:1, and no movement under reduced motion (WCAG 2.5.8, 2.5.5, 2.4.13, 2.3.3). `"AA"`
 *   checks WCAG 2.2 AA alone.
 * - `rules`: the rules to run, by the tag of what each finds. Default: all.
 * - `hairline`: selector of text fields that rest at a faint edge on a fill of their own. Outside
 *   forced colors the Edge rule asks such a field for a fill of 1.05:1 against what is behind it.
 *   It may name a box that frames an input drawn without a box of its own: every rule then
 *   measures the input as that box.
 * - `settling`: attributes that mark an element entering or leaving. The run waits until none is
 *   on the page, except on a panel that is `hidden="until-found"`.
 * - `states`: attributes that carry a state, beside `aria-checked`, `aria-selected`,
 *   `aria-pressed` and `aria-current`. Under forced colors the State rule holds each to a look of
 *   its own.
 * - `disabled`: selector of elements a state marks disabled, beside `[disabled]` and
 *   `[aria-disabled="true"]`. No rule checks them.
 * - `inline.sometimes`: properties a class may declare on the elements a selector matches,
 *   although their style attribute declares them now, because it does so in some states only:
 *   `{ "[role=listbox]": ["max-block-size"] }`. Named as the class declares them.
 * - `checkedByEye`: what a person checked by eye where the audit cannot measure, by selector:
 *   `{ "#hero .cta": ["edge"] }`, of `edge`, `mark`, `focus`, `text` and `flashes`. No
 *   `Unmeasured` finding is raised for it.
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

// Two records of lists by selector, their lists united.
const bySelector = <A extends string>(
  a: Readonly<Record<string, ReadonlyArray<A>>> | undefined,
  b: Readonly<Record<string, ReadonlyArray<A>>> | undefined,
): Readonly<Record<string, ReadonlyArray<A>>> | undefined =>
  a === undefined || b === undefined
    ? (a ?? b)
    : Object.fromEntries(
        [...new Set([...Object.keys(a), ...Object.keys(b)])].map((selector) => [
          selector,
          [...new Set([...(a[selector] ?? []), ...(b[selector] ?? [])])],
        ]),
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
