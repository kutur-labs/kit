import * as Drawing from "@kutur-kit/strict-css/Drawing";

import { stack } from "./intro.css.ts";

export function createStack() {
  const element = document.createElement("div");
  const [classes] = Drawing.make(stack);

  element.className = classes;

  return element;
}
