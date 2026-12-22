# Interactive preview and review cards

## What changed

The landing-page example is now an interactive desk with two curated requests:
a vague gym website request and a more explicit three-page website request.
Visitors can inspect Review, Brief and Client questions tabs. Clicking a quote
highlights its exact occurrence in the original message. Changing examples clears
the previous highlight and updates every output, including the workspace link.
These are explicitly labelled samples and make no AI or API calls.

Workspace summary cards count only included items and open the corresponding
review filter. Evidence blocks separate exact wording from interpretation;
human decisions retain their original label and undo action. Mobile cards use
wrapped controls and touch targets. A small pointer spotlight is restricted to
fine pointers with hover and without a reduced-motion preference. Preview panel
entrances also respect reduced motion.

## Design references

- [21st feature showcase](https://dev.21st.dev/@ruixen.ui/components/feature-showcase):
  a source panel beside tabbed product output, implemented with the project's
  existing Radix Tabs and shadcn buttons. No third-party component source copied.
- [React Bits Spotlight Card](https://reactbits.dev/components/spotlight-card):
  inspiration for a restrained pointer-following highlight on summary cards.
  The small CSS/custom-property implementation is independent; no React Bits
  source or runtime was installed. This avoids a new animation dependency.

The existing cream, forest-green and muted amber palette is retained.

## Verification

- 17 existing frontend unit tests and seven DOM interaction tests passed.
- New tests cover switching sample outputs without HTTP calls, quote highlighting,
  handoff links, counts excluding dismissed items, source selection and undo.
- Existing error recovery, edit preservation and decision retry tests still pass.
- TypeScript and the Vite production build passed.
- No new package dependencies, AI calls, pushes or deployments.

Visual browser verification remains pending: the in-app browser timed out reaching
localhost, and native Brave access was not approved. DOM checks do not establish
pixel layout, actual touch behavior or assistive-technology behavior. Review the
landing example and workspace at desktop and mobile widths before publishing.
