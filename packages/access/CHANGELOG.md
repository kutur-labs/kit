# @kutur-kit/access

## 0.2.0

### Minor Changes

- 63e6ec4: Simplify `@kutur-kit/audit/drizzle/postgres` by removing per-write catalog inspection, `SET CONSTRAINTS ... IMMEDIATE`, pre-commit `repair`/`verify` round trips, and the `UnsupportedTable` and `SharedConstraint` reasons. Writes now execute `INSERT ... ON CONFLICT (id) DO NOTHING RETURNING id` with a primary-key comparison only when no row is returned, while keeping `ownConnection`, `isolatedTimeout`, `followTransactions`, and lean `isolated: "afterRollback"`.

  Simplify `@kutur-kit/access/drizzle/postgres` by removing `fromDriver` neighboring-value probing (`Stored.near`). SQL type bounds checks and `fromDriver(toDriver(value))` round-trip validation remain.

### Patch Changes

- Updated dependencies [63e6ec4]
  - @kutur-kit/audit@0.2.0

## 0.1.0

### Minor Changes

- eb82a90: First stable version: permissions for Effect, defined as services. Install it with `pnpm add @kutur-kit/access effect`.

  - `Permission` defines a permission, with a typed target if it needs one. Its policy is a Layer, and `check` and `require` are typed and traced. `Permission.restrictTo` limits a caller to some permissions, for example to the scopes of an agent token.
  - `PermissionFilter` states the targets a permission allows as a `Condition` for list queries. `@kutur-kit/access/drizzle/postgres` translates it to SQL for PostgreSQL.
  - `@kutur-kit/access/audit` records decisions of `require` with `@kutur-kit/audit`: those with the outcomes you choose, which is every one by default. It records none of `check`, and none of a `require` that the policy of a `check` calls.
  - `@kutur-kit/access/testing` checks that a filter agrees with its policy on the targets you give it.

  It requires Effect 4.2.2 or later 4.x. The Drizzle adapter requires `drizzle-orm` 1.0.0-rc.6, and `/audit` requires `@kutur-kit/audit` 0.1.0 or later 0.1.x.

  This is `0.1.0-alpha.10` made stable. If you installed `@kutur-kit/access@alpha`, install it again without the tag: `alpha` gets no new versions. A minor version below 1.0, such as 0.2.0, can break an API, and `^0.1.0` does not take it.

### Patch Changes

- Updated dependencies [eb82a90]
  - @kutur-kit/audit@0.1.0

## 0.1.0-alpha.10

### Patch Changes

- Updated dependencies [6c0dfb5]
  - @kutur-kit/audit@0.1.0-alpha.10

## 0.1.0-alpha.9

### Patch Changes

- Updated dependencies [2bd0007]
  - @kutur-kit/audit@0.1.0-alpha.9

## 0.1.0-alpha.8

### Minor Changes

- a170e6e: Compares custom Drizzle columns, records only the outcomes you choose and stops reporting refusals as faults.

  - `Drizzle.comparable(column, sqlType)` declares a `customType` column, such as a prefixed id over `uuid`, so conditions can compare it. `Drizzle.where` encodes the values with the column's `toDriver`, also inside `oneOf`. It throws when the column cannot hold the encoded value, as a stored value may still read as it, and when a value does not read back as itself. It also throws when one of these stored values next to the encoded one reads as the same value: the next number, the other boolean, a uuid or text with another first or last character (a Unicode code point), or text in another case, with a space at an end or with a minus sign. A `fromDriver` that cuts off a prefix must check it. `0` and `-0` that `toDriver` writes as different text are both compared, and a `double precision` column that tells them apart is refused. `comparable` throws for a column whose `codec` is another type's. It takes one column at a time, with the type its table gives it, and one SQL type. The column must have exactly the field's values and nullability.
  - `Drizzle.where` selects only rows that `Condition.matches` accepts for values a built-in column cannot hold. `oneOf` with a string longer than a `varchar(n)` column, or a fraction for an `integer` or `bigint` column, selected rows holding the truncated or rounded value. Such a value now matches no row.
  - `Drizzle.where` accepts `smallserial`, `serial` and `bigserial` columns, which the types took and it threw for. Declare custom columns of these types as `smallint`, `integer` or `bigint`.
  - `Drizzle.where` and `Drizzle.Columns` refuse at compile time a column that does not fit its field: one of another kind of value, a nullable one for a field that is never `null`, an array and a column of another database. `where` also refuses an enum column that lacks some of the field's literals, a `$type` column with another brand and a column type written by hand that shows it is not a column's own, alone or in a union: `Drizzle.Columns<T>`, `AnyPgColumn` or a `PgColumn` that leaves its kind or any of its flags open. Use `satisfies`. A `PgColumn` type that states everything Drizzle does still compiles, and so does a cast. A plain `text` column still takes any brand or literals. A function that passes on the columns of any target takes them as `Drizzle.AcceptingColumns`.
  - A field with values of several kinds, such as `string | number`, takes no built-in column. Declare a custom column for it.
  - `Drizzle.where` takes views, materialized views, their aliases, subqueries and common table expressions. The types took them and it threw that their fields have no column.
  - `Drizzle.where` throws for values it cannot compare exactly: integers beyond `Number.MAX_SAFE_INTEGER` for a `bigint` column in number mode, whose stored values Drizzle rounds, and values missing from the schema's enum. Negated, such conditions selected rows that `Condition.matches` refuses.
  - Text and `varchar` columns compare byte by byte, whatever their collation. A case-insensitive collation selected rows that differ in case. Ordinary indexes on the column still serve the query. Each text comparison takes two parameters.
  - `oneOf` works with integers next to fractions, integers of different sizes and enums whose name needs quotes. These queries failed.
  - `real` columns are refused by type and at run time, since PostgreSQL rounds what they are compared with. Use `double precision`.
  - `PermissionAudit.record` takes `outcomes`: `["Deny"]` records refusals only. Decisions left out write nothing and do not depend on the log being available.
  - `Decision.Denied` sets `[ErrorReporter.ignore]`, so Effect's error reporters and `HttpApiBuilder` no longer report a refusal as a fault.

### Patch Changes

- Updated dependencies [a170e6e]
  - @kutur-kit/audit@0.1.0-alpha.8

## 0.1.0-alpha.7

### Minor Changes

- e3a0a2f: Requires Effect 4.2.2 or later: the `effect` peer range is now `^4.2.2`. The PostgreSQL adapter requires `drizzle-orm` 1.0.0-rc.6.

### Patch Changes

- Updated dependencies [e3a0a2f]
  - @kutur-kit/audit@0.1.0-alpha.7

## 0.1.0-alpha.6

### Patch Changes

- afef502: Requires Effect 4.2.0 or later: the `effect` peer range is now `^4.2.0`.
- Updated dependencies [afef502]
  - @kutur-kit/audit@0.1.0-alpha.6

## 0.1.0-alpha.5

### Patch Changes

- e0a1733: `@kutur-kit/audit/drizzle/postgres` accepts the database of `drizzle-orm/effect-postgres` on Effect 4.1.3 and later, where `PgClient` no longer extends `SqlClient`. Tested with Effect 4.1.4.
- Updated dependencies [e0a1733]
  - @kutur-kit/audit@0.1.0-alpha.5

## 0.1.0-alpha.4

### Patch Changes

- e6b2d2b: Imports Effect modules by subpath, so unbundled runs and esbuild bundles load only the modules the package uses.
- Updated dependencies [e6b2d2b]
  - @kutur-kit/audit@0.1.0-alpha.4

## 0.1.0-alpha.3

### Minor Changes

- 829c058: Requires Effect 4.1. Audit entry ids come from Effect's `SecureRandom` service when the app provides one, else Web Crypto; Effect 4.1 replaced the `Crypto` service.

### Patch Changes

- Updated dependencies [829c058]
  - @kutur-kit/audit@0.1.0-alpha.3

## 0.1.0-alpha.2

### Minor Changes

- 38d99e2: The Drizzle adapters require `drizzle-orm` 1.0.0-rc.5, which supports Effect 4 without a patch. Remove the `drizzle-orm@1.0.0-rc.4` patch from `patchedDependencies` when upgrading.

### Patch Changes

- Updated dependencies [38d99e2]
  - @kutur-kit/audit@0.1.0-alpha.2

## 0.1.0-alpha.1

### Patch Changes

- Updated dependencies [c6b3838]
  - @kutur-kit/audit@0.1.0-alpha.1

## 0.1.0-alpha.0

### Minor Changes

- 9ff8769: First alpha release.

### Patch Changes

- Updated dependencies [9ff8769]
  - @kutur-kit/audit@0.1.0-alpha.0
