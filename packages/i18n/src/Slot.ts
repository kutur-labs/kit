import * as Data from "effect/Data";

export type SlotKind = "node" | "text" | "wrap";

export type AnySlotDef = Data.TaggedEnum<{
  readonly SlotDef: { readonly kind: SlotKind };
}>;

export interface SlotDef<out Kind extends SlotKind = SlotKind> {
  readonly _tag: "SlotDef";
  readonly kind: Kind;
}

export type SlotMap = Readonly<Record<string, SlotDef>>;

export type SlotHandler<D, Out> =
  D extends SlotDef<"node">
    ? Out
    : D extends SlotDef<"text">
      ? (label: string) => Out
      : D extends SlotDef<"wrap">
        ? (children: ReadonlyArray<string | Out>) => Out
        : never;

export type SlotsInput<S extends SlotMap, Out> = {
  readonly [K in keyof S]: SlotHandler<S[K], Out>;
};

export type HasSlots<S extends SlotMap> = (S extends unknown ? keyof S : never) extends never
  ? false
  : true;

const makeSlot = Data.taggedEnum<AnySlotDef>().SlotDef;

/** Standalone inline node slot. Callers supply a rendered value directly. */
// SAFETY: tagged descriptor carries exact literal SlotKind.
export const node: SlotDef<"node"> = Object.freeze(makeSlot({ kind: "node" })) as SlotDef<"node">;

/** Leaf wrapping slot. Translators pass text or interpolated params without nested slots. */
// SAFETY: tagged descriptor carries exact literal SlotKind.
export const text: SlotDef<"text"> = Object.freeze(makeSlot({ kind: "text" })) as SlotDef<"text">;

/** Rich wrapping slot. Translators may nest other slots inside it. */
// SAFETY: tagged descriptor carries exact literal SlotKind.
export const wrap: SlotDef<"wrap"> = Object.freeze(makeSlot({ kind: "wrap" })) as SlotDef<"wrap">;
