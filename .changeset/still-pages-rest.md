---
"@kutur-kit/strict-css": patch
---

An audit that read a page's pixels answers once the page has drawn as the run put it back. Chromium drew the first frame after the run scrolled back without what it had to paint again while that was out of view, such as a card's `box-shadow`, so the page screenshot of `Audit.layerArtifactsFile` and `Audit.layerArtifactsMemory`, taken straight after the run, was sometimes one of two images of the same page. A run that reads pixels takes two frames longer.
