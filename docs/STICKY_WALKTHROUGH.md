# Sticky product walkthrough

The landing-page walkthrough keeps a curated gym request beside three ordinary
document sections: Review, Brief and Client questions. Source-quote controls
highlight exact wording and announce the highlight. Native anchor links reach
each focusable stage and the original request. The hero's secondary action now
links directly to this walkthrough. The separate interactive preview remains
below it, sharing the same example data rather than duplicating those fixtures.

The source card uses CSS `position: sticky` only when the viewport is at least
901px wide and 700px tall and reduced motion is not requested. Its parent stays
in normal document flow with no overflow container or fixed-height scroll scene.
At mobile widths, source and stages stack vertically. Short windows and reduced
motion retain a static source card. All stage content is present without scroll
JavaScript; existing landing heading reveals still respect reduced motion.

There are no scroll/wheel/touch handlers, automatic tab changes, forced scrolling,
new dependencies or AI calls. The walkthrough is labelled as a curated example.

Validation: all 27 frontend tests pass, including stage reading order, native
anchor targets, source highlighting, no HTTP requests and existing preview,
review and error-recovery checks. TypeScript and production build pass. Vite's
existing main-chunk advisory remains (approximately 506 kB minified, 158 kB gzip).
Build artifacts are staged locally and checked for detected credentials.

Visual checks of actual sticky positioning, breakpoint behavior and browser
animation remain pending: the session's in-app browser previously timed out on
localhost and native Brave access was not approved. DOM tests do not establish
rendered geometry. Review at desktop, mobile, a short desktop window and with
reduced motion before publishing. Nothing is pushed or deployed by this task.
