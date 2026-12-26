import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

import { Reason, reasons } from "./reasons.ts";

const Failure = Schema.Struct({
  _tag: Schema.optional(Schema.Unknown),
  name: Schema.optional(Schema.Unknown),
  code: Schema.optional(Schema.Unknown),
  status: Schema.optional(Schema.Unknown),
  response: Schema.optional(Schema.Unknown),
  reason: Schema.optional(Schema.Unknown),
  names: Schema.optional(Schema.Unknown),
  cause: Schema.optional(Schema.Unknown),
});

const failureOf = Schema.decodeUnknownOption(Failure);

const statusOf = Schema.decodeUnknownOption(
  Schema.Struct({ status: Schema.Int.check(Schema.isBetween({ minimum: 100, maximum: 599 })) }),
);

// Errors wrap errors a few levels deep. The limit also ends cycles.
const maxDepth = 8;

const namesOf = Schema.decodeUnknownOption(Schema.NonEmptyArray(Reason));

/** What `describe` keeps of an error. */
export interface Description {
  /** The tags, names and codes it knows of the error and its causes, outermost first. */
  readonly names: ReadonlyArray<Reason>;
  readonly status?: number;
}

const read = (cause: unknown): Description => {
  let found: Array<Reason> = [];
  let status = Option.none<{ readonly status: number }>();
  let failure = failureOf(cause);

  for (let depth = 0; depth < maxDepth && Option.isSome(failure); depth++) {
    const current = failure.value;
    const { _tag, name, code, response, reason, names, cause: next } = current;
    status = status.pipe(
      Option.orElse(() => statusOf(current)),
      Option.orElse(() => statusOf(response)),
    );

    const told = _tag === "AssetBucketError" ? namesOf(names) : Option.none();

    // It was made of what failed, and has all names already.
    if (Option.isSome(told)) {
      found = [...told.value];
      break;
    }

    // A tagged error has its tag as its name too.
    for (const label of [reasons.get(_tag) ?? reasons.get(name), reasons.get(code)])
      if (label !== undefined && found.at(-1) !== label) found.push(label);

    // `HttpClientError` and `PlatformError` hold what happened as their
    // `reason`, which holds the cause.
    failure = Option.orElse(failureOf(reason), () => failureOf(next));
  }

  return Option.match(status, {
    onNone: () => ({ names: found }),
    onSome: ({ status: answered }) => ({ names: found, status: answered }),
  });
};

// Reading a field runs its getter, which can throw.
const attempt = Option.liftThrowable(read);

/**
 * What an unknown error can tell without its messages and other fields, which
 * can hold keys, URLs and paths: the tags, names and codes of it and its
 * causes that are listed as a `Reason`, and the HTTP status one of them
 * carries.
 */
export const describe = (cause: unknown): Description =>
  Option.getOrElse(attempt(cause), () => ({ names: [] }));
