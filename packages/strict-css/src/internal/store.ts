// The shape of what the style modules of a realm have made, apart from the realm's store, so the
// stylesheet writer reads it without the store that writes stylesheets.

import type { Kind } from "../Css.ts";
import type { Slot } from "./look.ts";
import type { Makers } from "./makers.ts";
import type { Defined, GroupMade, Made } from "./statement.ts";
import type { RuleKind, Tree } from "./value.ts";

/** One branch of a field as a rule: where it applies, and the value there. */
export interface Rule {
  readonly at: ReadonlyArray<Tree>;
  readonly own: Tree;
  readonly around: ReadonlyArray<Tree>;
  /** The states of the pseudo-element itself, written after it: `::scroll-marker:target-current`. */
  readonly self?: Tree | undefined;
  readonly value: Tree;
}

/** One key with all of its branches under one class. */
export interface Atom {
  readonly className: string;
  /** A recipe's or a look's, or a caller's override: the layer its rules stand in. */
  readonly layer: "sc" | "so";
  /** The property, as CSS spells it: a name, or a token's custom property. */
  readonly property: Tree;
  readonly pseudo: string;
  /** In the order written: a branch that says more after one that says less. */
  readonly rules: ReadonlyArray<Rule>;
  readonly encoding: string;
}

/** A token: a custom property with its default. */
export interface Variable {
  readonly id: string;
  readonly kind: Kind;
  /** The default at rest, then its values under conditions of the page. */
  readonly steps: ReadonlyArray<{ readonly at: ReadonlyArray<string>; readonly value: Tree }>;
  /** The literals of each step's condition, for the build's check of contrast. */
  readonly lits?: ReadonlyArray<ReadonlyArray<string>> | undefined;
  /** Declared once at the root. A default that reads a token is a fallback where it is read. */
  readonly rooted: boolean;
  /**
   * Registered as a property that does not inherit: a theme of it stays on the element it is set
   * on. Its default is a fallback where it is read, since a declaration at the root would stay
   * there too.
   */
  readonly local: boolean;
  /** The default as an author reads it, for the message of two contents under one name. */
  readonly shown?: string | undefined;
  /** Made by `Token.consts`: no theme sets it, so it is what its default says on every element. */
  readonly fixed?: boolean | undefined;
  /**
   * Made by `Token.registered`: the syntax of its kind, as `@property` registers it. Its value
   * is computed where it is set and inherited as computed, and a transition interpolates it.
   */
  readonly syntax?: string | undefined;
  readonly encoding: string;
}

/** A custom property a view sets inline, registered so a wrong value falls back. */
export interface Dynamic {
  readonly name: string;
  readonly syntax: string;
  readonly initial: string;
  readonly encoding: string;
}

export interface Keyframes {
  readonly id: string;
  readonly stops: ReadonlyArray<{
    readonly stop: string;
    readonly declarations: ReadonlyArray<{ readonly property: string; readonly value: Tree }>;
  }>;
  /** The longhands the frames set: keys of the look that names them. */
  readonly animates: ReadonlyArray<string>;
  /** A frame sets a color, or a value that carries one (`Css.TintRead`). */
  readonly colored: boolean;
}

/** One declaration of a named rule: a descriptor or a property, and its value. */
export interface Declaration {
  readonly property: string;
  readonly value: Tree;
}

/** One block of a named rule: `@page name:first{…}`, a face of a family, the old image of a transition. */
export interface Block {
  /** What stands between the rule's name and its brace: a page's `:first`, a transition's part. */
  readonly prelude: string;
  readonly declarations: ReadonlyArray<Declaration>;
  /** Rules inside the block: the margin boxes of a page, by `@top-center`. */
  readonly nested: ReadonlyArray<{
    readonly at: string;
    readonly declarations: ReadonlyArray<Declaration>;
  }>;
}

/**
 * A rule a value names: the faces of a font family, a counter style, a fallback of a position, a
 * page, a view transition. Named by its content, as keyframes are, and written to a stylesheet
 * whose classes read it.
 */
export interface NamedRule {
  readonly kind: RuleKind;
  readonly id: string;
  readonly blocks: ReadonlyArray<Block>;
  readonly encoding: string;
}

/** The key of a named rule in a store: its kind and its content's id. */
export const ruleKey = (kind: RuleKind, id: string): string => `${kind}:${id}`;

/** A rule its author named, as it was made: one name made twice with other content is a clash. */
export interface AuthorNamed {
  readonly encoding: string;
  readonly shown: string;
}

export interface Store {
  readonly atoms: Map<string, Atom>;
  readonly variables: Map<string, Variable>;
  /** The letters of each token group in its keys, to the group's id. */
  readonly groups: Map<string, string>;
  /**
   * Every definition of each token group, by the hash of its definition (its id less the label),
   * in the order of their places: one per place, label and module. More than one is a copy unless
   * a package boundary parts them.
   */
  readonly groupDefinitions: Map<string, ReadonlyArray<GroupMade>>;
  /** Each token's custom property, to the token. */
  readonly customs: Map<string, string>;
  /** By the custom property each is written to. */
  readonly dynamics: Map<string, Dynamic>;
  readonly keyframes: Map<string, Keyframes>;
  /** The rules values name, by `ruleKey`. */
  readonly rules: Map<string, NamedRule>;
  /** The rules an author names, by `ruleKey` of the name, to their content: a view transition. */
  readonly ruleNames: Map<string, AuthorNamed>;
  /** The dynamic properties a recipe lists, by name: registered whether or not a look reads one. */
  readonly listed: Set<string>;
  /** Each mark made, by name, to where it was made: a second place under one name is a `Clash`. */
  readonly marks: Map<string, string>;
  /** Each key letters of a custom property, to the token it is of. */
  readonly customKeys: Map<string, string>;
  /**
   * The surfaces made, by id: the hash of each one's definition as written, to the first of its
   * definitions by place.
   */
  readonly surfaces: Map<string, Made>;
  /**
   * Every definition of each surface id, in the order of their places: one per place, label and
   * module. More than one is a copy unless a package boundary parts them. A dev server takes an
   * edited module's out with the module, so its surfaces are made anew.
   */
  readonly definitions: Map<string, ReadonlyArray<Made>>;
  /**
   * The modules that made each entry a second content is refused under, by table and key. A dev
   * server takes an edited module's entries out with `withdraw`.
   */
  readonly makers: Makers;
  /**
   * The keys of the contracts each override was made for, by its text, each with the narrowings
   * of the contracts of that key it was made for (the class keys a wrapper's own override set,
   * joined by spaces; "" for a contract no wrapper narrowed). The build joins it to the rows of
   * every recipe of each key, and an override made for a narrowed contract with the overrides of
   * that narrowing's keys alone (`composable`): one look made for two narrowed contracts is two
   * overrides, each joined by its own (round contracts1).
   */
  readonly overrideKeys: Map<string, ReadonlyMap<string, ReadonlySet<string>>>;
  /**
   * Every override made, by its text: the key it was made for, where, and its slots with what it
   * states beside its classes (`on`, `Contrast.*`). The build reads an override for each key by
   * that key's: one text made for two components may state apart, as each is drawn over its own
   * recipes. Two of one text and one key that state apart are refused (`OverridesAlike`): an
   * element drawn with either holds the same classes. Two made at one place are two (a helper's
   * two calls); a dev server withdraws a module's with the module before it runs again.
   */
  readonly overrideStatements: Map<string, ReadonlyArray<OverrideMade>>;
  /** Every place `Part.make` was given each key: one key at two places is `DuplicateKey`. */
  readonly keyDefinitions: Map<string, ReadonlyArray<Defined>>;
}

/** Where an override was made, for which key, and what it states beside its classes. */
export interface OverrideMade extends Defined {
  /** The key of the contract it was made for. */
  readonly key: string;
  /** Its statements, as text: the same for two overrides that state the same. */
  readonly statements: string;
  /** Its slots: its classes' and its statements', with the places a refusal is placed at. */
  readonly slots: ReadonlyArray<Slot>;
}

/** A class of a stylesheet, and what it declares: what `Sheet.classes` lists. */
export interface Listed {
  readonly className: string;
  readonly property: string;
  readonly pseudo: string;
  readonly override: boolean;
}

/** The values a named rule holds: what its declarations read is in the stylesheet with it. */
export const treesOf = (rule: NamedRule | undefined): ReadonlyArray<Tree> =>
  (rule?.blocks ?? []).flatMap((block) => [
    ...block.declarations.map((declaration) => declaration.value),
    ...block.nested.flatMap((inner) => inner.declarations.map((declaration) => declaration.value)),
  ]);
