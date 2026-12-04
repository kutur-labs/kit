// What a call threw, as text a test compares: the error's tag and the field that says which
// refusal it is. Errors are matched by tag, as an app matches them: `instanceof` is false across
// two copies of the package.
import { Predicate } from "effect";

const fields = ["where", "key", "token", "named", "reason"] as const;

/**
 * `"StyleViolation Sealed"`, `"InvalidValue Css.mix"`, `"Unreachable opacity"`; `"nothing"` when
 * the call returned, and the error's text when it has no tag.
 */
export const thrown = (run: () => void): string => {
  try {
    run();
  } catch (cause) {
    if (!Predicate.hasProperty(cause, "_tag")) return String(cause);

    for (const name of fields) {
      if (Predicate.hasProperty(cause, name)) return `${String(cause._tag)} ${String(cause[name])}`;
    }

    return String(cause._tag);
  }

  return "nothing";
};
