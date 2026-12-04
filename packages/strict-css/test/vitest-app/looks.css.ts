// A style module of the project under test.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Token from "@kutur-kit/strict-css/Token";

export const ink = Token.vars("vitestInk", { fg: "#102030" });

export const card = Look.make({ color: ink.fg, display: "block" });

export const half = Look.make({ opacity: 0.5 });

export const fill = Part.allow(Part.plain, ["opacity"]);
