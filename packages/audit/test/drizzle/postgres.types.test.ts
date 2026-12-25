import type * as Postgres from "../../src/drizzle/postgres.ts";
import type * as PgClient from "@effect/sql-pg/PgClient";
import type { EffectPgDatabase } from "drizzle-orm/effect-postgres";

import { expectTypeOf, it } from "vitest";

it("takes the database of a client that can open another pool", () => {
  expectTypeOf<
    EffectPgDatabase & { readonly $client: (typeof PgClient.PgClient)["Service"] }
  >().toExtend<Postgres.Database>();

  // PGlite has one connection, held by an open transaction. Its config has these fields too.
  expectTypeOf<
    EffectPgDatabase & {
      readonly $client: { readonly config: { readonly transformJson?: boolean } };
    }
  >().not.toExtend<Postgres.Database>();
});
