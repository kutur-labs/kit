import * as ErrorReporter from "effect/ErrorReporter";
import * as Schema from "effect/Schema";

/**
 * Raised when a locale tag is malformed, uses extensions/private-use subtags or names an
 * umbrella tag (`mul`, `und`, `zxx`).
 */
export class InvalidLocaleTag extends Schema.TaggedError<
  InvalidLocaleTag,
  { readonly brand: unique symbol }
>()("I18nInvalidLocaleTag", {
  tag: Schema.String,
  reason: Schema.String,
}) {
  override readonly [ErrorReporter.ignore] = true;
}

/**
 * Raised when a catalog or message definition fails validation at construction time.
 * Never includes parameter values.
 */
export class CatalogDefinitionError extends Schema.TaggedError<
  CatalogDefinitionError,
  { readonly brand: unique symbol }
>()("I18nCatalogDefinitionError", {
  catalog: Schema.String,
  key: Schema.optionalKey(Schema.String),
  locale: Schema.optionalKey(Schema.String),
  reason: Schema.String,
}) {}

/**
 * Raised when parsing, validating or importing MessageFormat 2 content fails.
 */
export class MessageFormatError extends Schema.TaggedError<
  MessageFormatError,
  { readonly brand: unique symbol }
>()("I18nMessageFormatError", {
  catalog: Schema.optionalKey(Schema.String),
  key: Schema.optionalKey(Schema.String),
  locale: Schema.optionalKey(Schema.String),
  line: Schema.optionalKey(Schema.Int),
  column: Schema.optionalKey(Schema.Int),
  reason: Schema.String,
}) {}

/**
 * Raised when runtime formatting fails. Never includes parameter values or secrets.
 */
export class FormattingError extends Schema.TaggedError<
  FormattingError,
  { readonly brand: unique symbol }
>()("I18nFormattingError", {
  locale: Schema.String,
  param: Schema.optionalKey(Schema.String),
  reason: Schema.String,
}) {}

/**
 * Raised when loading a locale-specific lazy module fails.
 */
export class LocalizedModuleError extends Schema.TaggedError<
  LocalizedModuleError,
  { readonly brand: unique symbol }
>()("I18nLocalizedModuleError", {
  locale: Schema.String,
  reason: Schema.String,
}) {}

export type I18nError =
  | InvalidLocaleTag
  | CatalogDefinitionError
  | MessageFormatError
  | FormattingError
  | LocalizedModuleError;
