import * as Geometry from "@kutur-kit/strict-css/Geometry";

export const layout = Geometry.group({
  axis: "row",
  gap: "2px",
  inset: "4px",
  radius: "9px",
  corners: "concentric",
});

export const axis: "row" = layout.audit.axis;
