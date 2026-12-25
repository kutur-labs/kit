---
"@kutur-kit/access": minor
---

Compares custom Drizzle columns, records only the outcomes you choose and stops reporting refusals as faults.

- `Drizzle.comparable(column, sqlType)` declares a `customType` column, such as a prefixed id over `uuid`, so conditions can compare it. `Drizzle.where` encodes the values with the column's `toDriver`, also inside `oneOf`. It throws when a value does not read back as itself, or when a value next to it, or its text in another case or with a space at an end, reads as the same value. It also throws for zero in a `double precision` column that tells `-0` from `0`. `comparable` throws for a column whose `codec` is another type's. The column must have exactly the field's values and nullability, and the SQL type must be one literal, not a union.
- `Drizzle.where` selects only rows that `Condition.matches` accepts for values a column cannot hold. `oneOf` with a string longer than a `varchar(n)` column, or a fraction for an `integer` or `bigint` column, selected rows holding the truncated or rounded value. Such a value now matches no row. It is never passed to a custom column's `fromDriver`, which may refuse it, and the length of a custom `varchar(n)` counts.
- `Drizzle.where` accepts `smallserial`, `serial` and `bigserial` columns, which the types took and it threw for. Declare custom columns of these types as `smallint`, `integer` or `bigint`.
- `Drizzle.where` and `Drizzle.Columns` refuse at compile time a column that does not fit its field: one of another kind of value, a nullable one for a field that is never `null`, an array and a column of another database. `where` also refuses an enum column that lacks some of the field's literals, a `$type` column with another brand and columns annotated as `Drizzle.Columns<T>`, which hides both: use `satisfies`. A plain `text` column still takes any brand or literals. A function that passes on the columns of any target takes them as `Drizzle.AcceptingColumns`.
- `Drizzle.where` throws for values it cannot compare exactly: integers beyond `Number.MAX_SAFE_INTEGER` for a `bigint` column in number mode, whose stored values Drizzle rounds, and values missing from the schema's enum. Negated, such conditions selected rows that `Condition.matches` refuses.
- Text and `varchar` columns compare byte by byte, whatever their collation. A case-insensitive collation selected rows that differ in case. Ordinary indexes on the column still serve the query. Each text comparison takes two parameters.
- `oneOf` works with integers next to fractions, integers of different sizes and enums whose name needs quotes. These queries failed.
- `real` columns are refused by type and at run time, since PostgreSQL rounds what they are compared with. Use `double precision`.
- `PermissionAudit.record` takes `outcomes`: `["Deny"]` records refusals only. Decisions left out write nothing and do not depend on the log being available.
- `Decision.Denied` sets `[ErrorReporter.ignore]`, so Effect's error reporters and `HttpApiBuilder` no longer report a refusal as a fault.
