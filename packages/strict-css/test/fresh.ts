// A store of its own for a test that reads the whole stylesheet: the looks made before it are
// in the store that was the realm's, and stay drawn by it. Tokens, dynamic properties and
// keyframes made earlier are read through: `Sheet.css` brings in what the new looks read.
import { empty, swap } from "../src/internal/registry.ts";

export const fresh = (): void => {
  swap(empty());
};
