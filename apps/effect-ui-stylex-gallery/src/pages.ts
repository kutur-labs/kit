import { Array, type Option } from "effect";

import { groups, type Demo, type Group } from "./demo.ts";
import * as demos from "./demos/index.ts";

/** One component's page. */
export type Page = Readonly<{
  /** The @effect/ui-kit component, such as `RadioGroup`: the demo's name in src/demos/index.ts. */
  component: string;
  /** The page's path without the slash, such as `radio-group`: the demo's file name. */
  slug: string;
  demo: Demo;
}>;

/**
 * A component's name in kebab-case, as the theme and the core name its module: `RadioGroup` is
 * `radio-group` and `OTPField` is `otp-field`.
 */
export const slugOf = (component: string) =>
  component
    .replaceAll(/([A-Z]+)([A-Z][a-z])/g, "$1-$2")
    .replaceAll(/([a-z\d])([A-Z])/g, "$1-$2")
    .toLowerCase();

/** Every page, by component name. */
export const pages: ReadonlyArray<Page> = Object.entries(demos)
  .map(([component, demo]) => ({ component, slug: slugOf(component), demo }))
  .sort((first, second) => first.component.localeCompare(second.component));

/** The pages under each heading of the sidebar and the index; a group without pages is left out. */
export const pagesByGroup: ReadonlyArray<Readonly<{ group: Group; pages: ReadonlyArray<Page> }>> =
  groups.flatMap((group) => {
    const inGroup = pages.filter((page) => page.demo.group === group);

    return inGroup.length === 0 ? [] : [{ group, pages: inGroup }];
  });

/** The page at `/<slug>`. */
export const pageAt = (slug: string): Option.Option<Page> =>
  Array.findFirst(pages, (page) => page.slug === slug);
