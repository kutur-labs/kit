---
"@kutur-kit/strict-css": patch
"@kutur-kit/ui": patch
---

Add Playwright checks for tab and toggle group keyboard navigation, selection and focus. Check scroll position, surrounding layout, text collisions, baselines, visible indicators, fill contrast and overlap during animations. Test container widths independently of the viewport. Fix false hit reports on touching edges in Chromium and WebKit.

Enable keyboard and interaction checks in the Kutur UI ToggleGroup and segmented tabs presets. These checks can change focus and selection on the test page.
