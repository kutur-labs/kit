// A border with no style is invisible. Its width defaults to medium.
export const markPaints = new Map<string, ReadonlyArray<string>>([
  ["fill", []],
  ["stroke", ["strokeWidth"]],
  ...["BlockStart", "BlockEnd", "InlineStart", "InlineEnd"].map(
    (side) => [`border${side}Color`, [`border${side}Width`, `border${side}Style`]] as const,
  ),
]);

export const paintOf = (id: string): string | undefined => {
  const name = id.startsWith("::") ? id.slice(id.lastIndexOf(".") + 1) : id;

  return markPaints.has(name) ? name : undefined;
};
