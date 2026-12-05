// What a call threw, as text a test compares: the error's tag and the field that says which
// refusal it is. Errors are matched by tag, as an app matches them: `instanceof` is false across
// two copies of the package.
import { Predicate } from "effect";

import * as Style from "../src/Style.ts";

const fields = ["where", "key", "token", "named", "variants"] as const;

const refusal = (cause: Error): string => {
  if (!Predicate.hasProperty(cause, "_tag") || !Predicate.isString(cause._tag)) {
    return cause.message;
  }

  for (const name of fields) {
    if (Predicate.hasProperty(cause, name)) return `${cause._tag} ${String(cause[name])}`;
  }

  return cause._tag;
};

/**
 * `"InvalidValue Css.mix"`, `"Ambiguous Look.make: color"`, `'StyleError NotBare {"tag":"div"}'`;
 * `"nothing"` when the call returned, and the error's text when it has no tag.
 */
export const thrown = (run: () => void): string => {
  try {
    run();
  } catch (cause) {
    // The message is what effect/ui logs for a view that threw: it names the reason and what
    // it is about.
    if (Style.isStyleError(cause)) return `StyleError ${cause.message}`;

    return cause instanceof Error ? refusal(cause) : String(cause);
  }

  return "nothing";
};

/** What a call threw, as the sentence its author reads; `"nothing"` when the call returned. */
export const said = (run: () => void): string => {
  try {
    run();
  } catch (cause) {
    return cause instanceof Error ? cause.message : String(cause);
  }

  return "nothing";
};
