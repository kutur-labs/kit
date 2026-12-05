// What a call threw, as text a test compares: the error's tag and the sentence its author reads.
// Errors are matched by tag, as an app matches them: `instanceof` is false across two copies of
// the package. The sentence is compared whole: two refusals of one constructor differ in it
// alone, and a test that held the tag and the constructor passed with either.
import { Predicate } from "effect";

/**
 * `"InvalidValue Css.mix: … is not taken. …"`, `'StyleError NotBare {"tag":"div"}'`; `"nothing"`
 * when the call returned, and the error's text when it has no tag.
 */
export const thrown = (run: () => void): string => {
  try {
    run();
  } catch (cause) {
    if (!(cause instanceof Error)) return String(cause);

    return Predicate.hasProperty(cause, "_tag") && Predicate.isString(cause._tag)
      ? `${cause._tag} ${cause.message}`
      : cause.message;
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
