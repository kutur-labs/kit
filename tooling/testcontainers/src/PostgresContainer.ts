import * as PgClient from "@effect/sql-pg/PgClient";
import { PostgreSqlContainer } from "@testcontainers/postgresql";
import { Config, Context, Effect, Layer, Option, Redacted } from "effect";
import { SecureRandom } from "effect/crypto";
import * as Reactivity from "effect/reactivity/Reactivity";

export const image =
  "postgres:19.0-alpine3.25@sha256:6b82e2d3451fb17269ec8993e3aaad8e02f8d729c8c207a0a3cb83a3e938b6b8";

/**
 * The reused container shared by every process and run, started if needed.
 * `TESTCONTAINERS_REUSE_ENABLE=false` gives the scope its own.
 */
const startedWith = Effect.gen(function* () {
  const reuse = yield* Effect.orDie(
    Config.Boolean("TESTCONTAINERS_REUSE_ENABLE").pipe(Config.withDefault(true)),
  );

  const container = new PostgreSqlContainer(image).withReuse();

  // Other processes, such as Stryker's workers, may still use a shared container.
  const started = yield* Effect.acquireRelease(
    Effect.promise(() => container.start()),
    (running) => (reuse ? Effect.void : Effect.promise(() => running.stop())),
  );

  return { url: Redacted.make(started.getConnectionUri()) };
});

/** A PostgreSQL server for tests, reached through its connection URL. */
export class PostgresContainer extends Context.Service<
  PostgresContainer,
  { readonly url: Redacted.Redacted<string> }
>()("@kutur-kit/testcontainers/PostgresContainer") {
  /** Uses `TEST_POSTGRES_URL` when set, such as a CI service, and a container otherwise. */
  static readonly layer = Layer.effect(
    PostgresContainer,
    Effect.gen(function* () {
      const configured = yield* Effect.orDie(Config.option(Config.Redacted("TEST_POSTGRES_URL")));

      if (Option.isSome(configured)) return { url: configured.value };

      return yield* startedWith;
    }),
  );
}

// Test processes share the server. Web Crypto keeps their names apart even when
// a test provides a seeded SecureRandom.
const uniqueId = SecureRandom.SecureRandom.use((random) => random.uuidV4()).pipe(
  Effect.provide(SecureRandom.layerWebCrypto),
);

/**
 * Creates an empty database on the server and drops it when the scope closes,
 * so tests sharing one server stay isolated.
 */
export const database = Effect.gen(function* () {
  const { url } = yield* PostgresContainer;
  const admin = yield* PgClient.make({ url }).pipe(Effect.provide(Reactivity.layer));
  const name = `test_${(yield* uniqueId).replaceAll("-", "")}`;

  yield* Effect.acquireRelease(admin.unsafe(`CREATE DATABASE "${name}"`), () =>
    Effect.ignore(admin.unsafe(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`)),
  );

  const created = new URL(Redacted.value(url));
  created.pathname = `/${name}`;

  return Redacted.make(created.toString());
});
