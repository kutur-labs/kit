// The part of css-tree the generator uses: the parser of the grammars CSS specifications are
// written in. The package ships no declarations.
declare module "css-tree" {
  export namespace definitionSyntax {
    interface Range {
      readonly type: "Range";
      readonly min: number | string | null;
      readonly max: number | string | null;
    }

    type DSNode =
      | { readonly type: "Keyword"; readonly name: string }
      | { readonly type: "Type"; readonly name: string; readonly opts: Range | null }
      | { readonly type: "Property"; readonly name: string }
      | { readonly type: "Function"; readonly name: string }
      | { readonly type: "Token"; readonly value: string }
      | { readonly type: "Comma" }
      | { readonly type: "String"; readonly value: string }
      | { readonly type: "AtKeyword"; readonly name: string }
      | {
          readonly type: "Group";
          readonly terms: ReadonlyArray<DSNode>;
          readonly combinator: " " | "|" | "||" | "&&";
          readonly disallowEmpty: boolean;
          readonly explicit: boolean;
        }
      | {
          readonly type: "Multiplier";
          readonly comma: boolean;
          readonly min: number;
          readonly max: number;
          readonly term: DSNode;
        };

    function parse(source: string): DSNode;

    function generate(node: DSNode): string;
  }
}
