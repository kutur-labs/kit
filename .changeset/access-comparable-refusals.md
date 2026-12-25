---
"@kutur-kit/access": minor
---

Compares custom Drizzle columns, records only the outcomes you choose and stops reporting refusals as faults.

- `Drizzle.comparable(column, sqlType)` declares a `customType` column, such as a prefixed id over `uuid`, so conditions can compare it. `Drizzle.where` encodes the values with the column's `toDriver`, also inside `oneOf`. It throws when a value does not read back as itself, or when a value next to it, or its text in another case or with a space at an end, reads as the same value. It also throws for zero in a `double precision` column that tells `-0` from `0`. `comparable` throws for a column whose `codec` is another type's.
- `Drizzle.where` selects only rows that `Condition.matches` accepts for values a column cannot hold. `oneOf` with a string longer than a `varchar(n)` column, or a fraction for an `integer` or `bigint` column, selected rows holding the truncated or rounded value. Such a value now matches no row.
- `Drizzle.where` throws for values it cannot compare exactly: integers beyond `Number.MAX_SAFE_INTEGER` for a `bigint` column in number mode, whose stored values Drizzle rounds, and values missing from the schema's enum. Negated, such conditions selected rows that `Condition.matches` refuses.
- Text and `varchar` columns compare byte by byte, whatever their collation. A case-insensitive collation selected rows that differ in case. Ordinary indexes on the column still serve the query. Each text comparison takes two parameters.
- `oneOf` works with integers next to fractions, integers of different sizes and enums whose name needs quotes. These queries failed.
- `real` columns are refused by type and at run time, since PostgreSQL rounds what they are compared with. Use `double precision`.
- `PermissionAudit.record` takes `outcomes`: `["Deny"]` records refusals only. Decisions left out write nothing and do not need the log.
- `Decision.Denied` sets `[ErrorReporter.ignore]`, so Effect's error reporters and `HttpApiBuilder` no longer report a refusal as a fault.
