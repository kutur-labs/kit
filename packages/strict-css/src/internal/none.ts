/**
 * A record that holds nothing, for what was left out: options, props, a recipe's defaults. One
 * for the runtime's modules, which read it and write to none.
 */
export const none: { readonly [name: string]: undefined } = {};
