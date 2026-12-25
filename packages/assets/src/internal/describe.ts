import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

// Tags, error names and codes, such as `NoSuchBucket`, `ECONNREFUSED` or
// `AWS::SigV4::CryptoError`. No slash or dot, so no URL or path passes. Every
// error is an `Error`, so that name tells nothing.
const Label = Schema.Union([
  Schema.Int,
  Schema.String.check(Schema.isPattern(/^(?!Error$)[A-Za-z][\w:]{0,63}$/u)),
]);

const Failure = Schema.Struct({
  _tag: Schema.optional(Schema.Unknown),
  name: Schema.optional(Schema.Unknown),
  code: Schema.optional(Schema.Unknown),
  status: Schema.optional(Schema.Unknown),
  response: Schema.optional(Schema.Unknown),
  reason: Schema.optional(Schema.Unknown),
  cause: Schema.optional(Schema.Unknown),
});

const failureOf = Schema.decodeUnknownOption(Failure);

const labelOf = Schema.decodeUnknownOption(Label);

const statusOf = Schema.decodeUnknownOption(Schema.Struct({ status: Schema.Int }));

// Errors wrap errors a few levels deep. The limit also ends cycles.
const maxDepth = 8;

/** What `describe` keeps of an error. */
export interface Description {
  readonly reason: string;
  readonly status?: number;
}

/**
 * What an unknown error can tell without its messages and other fields, which
 * can hold keys, URLs and paths: the tags and codes of it and its causes, and
 * the HTTP status one of them carries.
 */
export const describe = (cause: unknown): Description => {
  const found: Array<string> = [];
  let status = Option.none<{ readonly status: number }>();
  let failure = failureOf(cause);

  for (let depth = 0; depth < maxDepth && Option.isSome(failure); depth++) {
    const current = failure.value;
    const { _tag, name, code, response, reason, cause: next } = current;

    for (const label of [labelOf(_tag ?? name), labelOf(code)])
      if (Option.isSome(label) && found.at(-1) !== String(label.value))
        found.push(String(label.value));

    status = status.pipe(
      Option.orElse(() => statusOf(current)),
      Option.orElse(() => statusOf(response)),
    );

    // `HttpClientError` and `PlatformError` hold what happened as their
    // `reason`, which holds the cause.
    failure = Option.orElse(failureOf(reason), () => failureOf(next));
  }

  const reason = found.length === 0 ? "Unknown" : found.join(": ");

  return Option.match(status, {
    onNone: () => ({ reason }),
    onSome: ({ status: answered }) => ({ reason, status: answered }),
  });
};
