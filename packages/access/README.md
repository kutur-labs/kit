# @kutur-kit/access

Permissions for Effect, defined as services. Each permission declares what it decides about, and its policy is a Layer. Checks are typed and traced, can be restricted per caller (for example to an agent token's scopes) and can be audited. A permission can also describe the targets it allows as a condition for list queries.

Tested with Effect 4.2.2.

```sh
pnpm add @kutur-kit/access@alpha effect
```

## Permissions

Define a permission with a key, an optional public `id` and the schema of its `target`. Declare the services its policy may read with `requires`:

```ts
import { Permission } from "@kutur-kit/access";
import { Schema } from "effect";

import { CurrentUser, Invoice, MembershipUnavailable } from "./domain.js";

export class ViewInvoice extends Permission.Service<ViewInvoice, { requires: CurrentUser }>()(
  "billing/ViewInvoice",
  { id: "invoices.view", target: Invoice, error: MembershipUnavailable },
) {}
```

The definition holds only schemas, so it can be shared with clients. Implement the policy with `toLayer`, usually in server-only code. A policy returns a `Decision`, directly or as an Effect, and may read the services declared in `requires`:

```ts
import { Decision } from "@kutur-kit/access";
import { Effect, Option } from "effect";

export const ViewInvoiceLayer = ViewInvoice.toLayer(
  Effect.gen(function* () {
    const memberships = yield* Memberships;

    return Effect.fn(function* (invoice) {
      const user = yield* CurrentUser;
      const role = yield* memberships.roleIn(user.id, invoice.orgId);

      return Option.isSome(role) ? Decision.allow() : Decision.deny();
    });
  }),
);
```

Services the Layer reads while it is built, such as `Memberships`, are requirements of the Layer. Services read inside the policy, such as `CurrentUser`, are requirements of every check.

| Method                        | Result                                                         |
| ----------------------------- | -------------------------------------------------------------- |
| `ViewInvoice.check(target)`   | The `Decision`. Fails only with the policy's own errors.       |
| `ViewInvoice.require(target)` | Succeeds when allowed; otherwise fails with `Decision.Denied`. |

Both are also available on the service itself (`const view = yield* ViewInvoice`), which is how other services and policies capture a permission when their Layer is built. A permission without a `target` takes no arguments.

`Decision.Denied` carries the refusing permission's `id` and encodes with HTTP status 403. Effect's error reporters ignore it, as they do Effect's own HTTP errors below 500, so `HttpApiBuilder` reports no refusals. A policy's other errors are reported unless they set `[ErrorReporter.ignore]` themselves. Each permission's `Denied` schema matches only its own refusals, so a caller can treat one refusal differently:

```ts
const approve = (invoice: Invoice) =>
  approvePayout
    .require(invoice)
    .pipe(Effect.catchIf(Schema.is(ViewInvoice.Denied), () => Effect.fail(new InvoiceNotFound())));
```

### Decisions

| Constructor                  | Meaning                                                     |
| ---------------------------- | ----------------------------------------------------------- |
| `Decision.allow()`           | Allowed.                                                    |
| `Decision.deny(reason?)`     | Refused by the policy.                                      |
| `Decision.restricted()`      | Refused by the caller's restriction, before the policy ran. |
| `Decision.unmet(permission)` | Refused because a permission the policy required refused.   |

`Deny.by` tells these apart: `"policy"`, `"restriction"` or `"requirement"`.

### Permissions that require others

A policy can require another permission. Declare that permission's refusals in `error`:

```ts
export class ApprovePayout extends Permission.Service<ApprovePayout, { requires: CurrentUser }>()(
  "billing/ApprovePayout",
  {
    id: "payouts.approve",
    target: Invoice,
    error: Schema.Union([ViewInvoice.Denied, MembershipUnavailable]),
  },
) {}

export const ApprovePayoutLayer = ApprovePayout.toLayer(
  Effect.gen(function* () {
    const view = yield* ViewInvoice;

    return Effect.fn(function* (invoice) {
      yield* view.require(invoice);
      // ...
    });
  }),
).pipe(Layer.provide(ViewInvoiceLayer));
```

When the required permission refuses, `check` answers `Decision.unmet("invoices.view")` and `require` fails with the required permission's refusal, so callers can still tell which one refused. Refusals never appear in a check's error type.

## Restrictions

Restrict the permissions a caller may use, for example to the scopes of an agent token. Every other permission refuses with `Decision.restricted()`, and restrictions only narrow when nested:

```ts
program.pipe(Permission.restrictTo([ViewInvoice, ApprovePayout]));
```

To store scopes, define the set of permissions a token may hold. Its schema decodes stored ids and drops ids of permissions that no longer exist:

```ts
export const AgentScopes = Permission.set([ViewInvoice, ApprovePayout]);

const asAgent = Effect.gen(function* () {
  const scopes = yield* Schema.decodeEffect(AgentScopes.schema)(token.scopes);

  return yield* program.pipe(AgentScopes.restrictTo(scopes));
});
```

Ids name permissions outside the code, so `Permission.set` rejects duplicates. Restrictions hold service keys, so two permissions that share an id still restrict separately.

## Lists

Checking every row of a list one by one runs the policy, and its lookups, once per row. A `PermissionFilter` instead states the permission's rule as a `Condition` that a query applies, so a list is one query and pages stay complete:

```ts
import { PermissionFilter } from "@kutur-kit/access";

export class ViewInvoiceFilter extends PermissionFilter.Service<ViewInvoiceFilter>()(ViewInvoice) {}

export const ViewInvoiceFilterLayer = ViewInvoiceFilter.toLayer(
  Effect.gen(function* () {
    const memberships = yield* Memberships;

    return Effect.fn(function* (where) {
      const user = yield* CurrentUser;

      return where.oneOf("orgId", yield* memberships.orgsOf(user.id));
    });
  }),
);
```

The filter takes its target, errors and requirements from the permission, which must have a target. Name it after the permission: its key is the permission's key with `/Filter`. Outside the caller's restriction its condition matches nothing.

`where` builds conditions over the target's fields: `eq`, `oneOf`, `and`, `or`, `not`, `all` and `none`. Fields and values are checked against the target's type. `Condition.matches(condition, target)` evaluates a condition in memory.

### PostgreSQL with Drizzle

`@kutur-kit/access/drizzle/postgres` translates a condition into a `where` clause:

```ts
import * as Drizzle from "@kutur-kit/access/drizzle/postgres";

const page = Effect.gen(function* () {
  const viewInvoiceFilter = yield* ViewInvoiceFilter;
  const condition = yield* viewInvoiceFilter.condition;

  return yield* database
    .select()
    .from(invoices)
    .where(and(Drizzle.where(invoices, condition), gt(invoices.id, cursor)))
    .orderBy(invoices.id)
    .limit(100);
});
```

The query selects exactly the rows `Condition.matches` accepts, including rows with `NULL` values. To keep that true, only columns whose SQL equality matches JavaScript's are accepted: `text`, `varchar`, enums, `uuid`, `smallint`, `integer`, `bigint`, their serial types, `boolean` and `double precision`. `numeric`, `real`, `char`, array and string-mode `bigint` columns are rejected.

Pass a table, an alias, a view, a materialized view, a subquery or a common table expression, or an object of their columns. A field that is an SQL expression, such as ``sql`lower(name)`.as("name")``, has no column and cannot be compared. Each column must fit the field it stands for, or the code does not compile. It must take every value of the field, so an enum column needs all of the field's literals and a column with `$type` the field's brand. A plain `text` column takes any brand or literals. Only a field that can be `null` takes a nullable column. A field whose values are of several kinds, such as `string | number`, takes no built-in column, since none holds both.

These checks read the column's type, so they hold for columns with the types Drizzle gives them. A type written by hand can hide which values the column takes. It is refused as far as it shows that it is not a column's own:

| Type of the column                                                                                                                             | Result                                                            |
| ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `Drizzle.Columns<T>`, `AnyPgColumn`, with or without its argument, and `PgColumn` without arguments                                            | Does not compile. Write `satisfies Drizzle.Columns<T>` instead.   |
| `PgColumn` whose configuration leaves the kind, a flag such as `hasDefault`, `enumValues`, `generated` or `identity` open, or has `any` values | Does not compile.                                                 |
| `PgColumn<ColumnType, …>` whose configuration states all of these as Drizzle does, and a cast                                                  | Compiles, also when the column has another brand or fewer values. |

At run time `where` looks at the column itself, whatever its type says. For a built-in column the query selects exactly the rows that `Condition.matches` accepts for the column it was given, or `where` throws. For a declared column this also depends on its `fromDriver`: `where` finds the losses of information that [Custom types](#custom-types) lists and no others. It cannot tell that a column stands for something else, such as another entity's ids.

A function that passes the columns of any target on to `where` takes them as `Drizzle.AcceptingColumns`:

```ts
const allowedIn = <T, C extends Drizzle.Columns<T>>(
  columns: Drizzle.AcceptingColumns<T, C>,
  condition: Condition.Condition<T>,
) => Drizzle.where<T, C>(columns, condition);
```

A value that a built-in column cannot hold, such as a fraction for an `integer`, matches no row. `where` throws for values it cannot compare exactly:

- `uuid` values that are not lowercase and canonical.
- Integers beyond `Number.MAX_SAFE_INTEGER` or its negative for a `bigint` or `bigserial` column in number mode. Drizzle rounds stored values beyond them, so one number can stand for several rows. Use `mode: "bigint"` for such columns.
- Values missing from the enum in your schema, as the database's enum can have more and rows can hold them.

Text compares byte by byte, whatever the column's collation: `Ada` does not match `ada` in a case-insensitive column. The query compares with the column's own collation as well, so an ordinary index on the column serves it. An index whose collation differs from the column's, `C` included, does not.

Pagination is the query's own: the condition combines with a cursor as above, or with `LIMIT` and `OFFSET`.

#### Custom types

Drizzle's types do not say what a `customType` column stores, so declare each one with `Drizzle.comparable` and its SQL type:

```ts
const entityId = <Id extends string>(fromUuid: Schema.Codec<Id, string>) =>
  customType<{ data: Id; driverData: string }>({
    dataType: () => "uuid",
    toDriver: Schema.encodeSync(fromUuid),
    fromDriver: Schema.decodeSync(fromUuid),
  })();

const invoices = pgTable("invoices", {
  id: entityId(InvoiceIdFromUuid).primaryKey(),
  orgId: entityId(OrgIdFromUuid).notNull(),
  amount: integer().notNull(),
});

const invoiceColumns = {
  ...getColumns(invoices),
  id: Drizzle.comparable(invoices.id, "uuid"),
  orgId: Drizzle.comparable(invoices.orgId, "uuid"),
};

Drizzle.where(invoiceColumns, condition);
```

Conditions hold application values. `where` encodes them with the column's `toDriver`, including each value of `oneOf`, and compares them as the declared type. Declare one column at a time, with the type its table gives it, as one SQL type: unions of either do not compile, nor do the wider column types that `where` refuses. The types accept these declarations when the column's `driverData` is as listed:

| SQL type                                  | `driverData` |
| ----------------------------------------- | ------------ |
| `text`, `varchar`, `uuid`                 | `string`     |
| `smallint`, `integer`, `double precision` | `number`     |
| `bigint`                                  | `bigint`     |
| `boolean`                                 | `boolean`    |

Declare a serial column as its integer type, such as `serial` as `integer`. The field must have exactly the column's values: a column of any string does not fit a branded field.

`comparable` throws when the column's `dataType` names another SQL type, such as `citext`, or its `codec` that of another type.

Declare only columns whose `fromDriver` reads different stored values as values that conditions tell apart. One that lowercases text, for example, makes stored `Ada` and `ada` match in memory while the query finds one of them. `where` throws instead of leaving out a row that could match, as `not` would then select it:

- When the SQL type cannot hold the encoded value, such as text longer than a `varchar(n)` or a fraction for an `integer`. A row may still read as that value, and only your `fromDriver` knows. This differs from built-in columns.
- When the encoded value does not read back as the value it was given.
- When a stored value next to the encoded one reads as the same value: the next number, the other boolean, a uuid or text with another first or last character (a Unicode code point), or the text in lowercase, in uppercase, with a space before or after it or with a minus sign. A `fromDriver` that cuts off a prefix must therefore check it. `where` does not detect other losses, such as normalized accents.

Conditions find `0` and `-0` equal. If `toDriver` writes them as different text, `where` compares with both. It throws for `0` in a `double precision` column whose `fromDriver` tells them apart, which PostgreSQL does not.

### Keeping filters and policies in agreement

A filter and its policy state the same rule twice. `PermissionTesting.assertFilterAgrees` from `@kutur-kit/access/testing` dies on the first target where they disagree:

```ts
it.effect("the invoice filter agrees with its policy", () =>
  PermissionTesting.assertFilterAgrees(ViewInvoice, ViewInvoiceFilter, invoices),
);
```

Run it in tests for each kind of user over representative targets.

## Audit

`@kutur-kit/access/audit` records a permission's decisions with [`@kutur-kit/audit`](https://github.com/kutur-labs/kit/tree/main/packages/audit):

```ts
import * as PermissionAudit from "@kutur-kit/access/audit";

export const ApprovePayoutLayer = ApprovePayout.toLayer(policy).pipe(
  PermissionAudit.record(ApprovePayout, {
    view: Schema.Struct({ id: InvoiceId, orgId: OrgId, amount: Schema.Int }),
  }),
);
```

By default, every `require` records an audit event named by the permission's id, with outcome `Allow` or `Deny`, the policy's reason and details of what refused. Checks only answer questions and are not recorded, nor are the requires their policies make. Writes are isolated from the caller's transaction, so refusals stay recorded when the request rolls back. The recorded Layer requires an `AuditLog`.

To record refusals only, for example for a permission that every read requires, choose the outcomes:

```ts
PermissionAudit.record(ViewInvoice, { outcomes: ["Deny"] });
```

Other decisions then write nothing and do not depend on the log being available.

`view` chooses what is recorded of the target, as for any audit event. Without it, the fields marked with `AuditKey.key` are recorded.

## Tracing

Checks run in spans named `<key>.check` and `<key>.require`, and conditions in `<key>/Filter.condition`. Spans carry `access.permission`, `access.decision`, `access.denied_by`, `access.reason` and `access.requirement`.

`Permission.tap(f)` returns a permission service that also runs `f` after each decision, for other kinds of recording.

## Requirements

- `effect` 4.2.2 or later 4.x.
- `@kutur-kit/access/audit` needs `@kutur-kit/audit`.
- `@kutur-kit/access/drizzle/postgres` needs `drizzle-orm` 1.0.0-rc.6.

## Limitations

- Conditions compare fields with values. They have no ranges, patterns, date fields, optional or nested fields and no conditions over other tables, so lists such as shared ids are passed as values.
- `Drizzle.where` needs a comparable column for every field of the target a condition could compare, even unused ones. Map columns with an object when the table's names differ.
- The SQL translation supports PostgreSQL only.
- `Drizzle.where` takes your Drizzle schema at its word: a column that the database has with another type, length or enum can compare differently.
- `Drizzle.where` assumes the column codecs of `drizzle-orm/effect-postgres`. It cannot see others passed to the database as `codecs`.
- TypeScript lets a column stand in for another one of its table whose type has more values, as in `isOther ? table.name : table.brandedId`, and shows only the wider type. Such a mistake compiles. The query still selects exactly the rows that match.
- A statement has at most 65,535 parameters, those of the rest of the query included. Each `eq` and each `oneOf` with one value uses one, and a longer `oneOf` one array however many values it has. On `text` and `varchar` columns they use two. Comparisons with `null` and empty lists use none. Prefer `oneOf` over many `eq`s.
- Translation and evaluation recurse once per level of nesting. SQL translation overflows the stack below 2,000 levels.
- Nothing enforces that a filter agrees with its policy except `assertFilterAgrees` in tests.
