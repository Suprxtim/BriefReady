# Landing and workspace migration

The local build now separates the introduction (`/`) from the review workspace (`/workspace`). The cream and forest-green theme is shared across both pages. The homepage includes an illustrative product preview, three-step workflow, example comparison, product principles, privacy note, FAQ and workspace links. No accounts or hosted database were added.

shadcn/ui components provide buttons, badges, cards, textareas, the FAQ accordion, mobile navigation sheet and confirmation dialog. Components are checked into source and use shared Tailwind theme tokens. Existing evidence, label and brief composition logic remains in place.

## Checks performed

- Production frontend builds; 14 frontend tests and 39 backend tests pass.
- Homepage CTAs enter the workspace. The example CTA prefills text without submitting it to Gemini.
- Direct workspace routes serve the app; unknown API endpoints retain their 404 response. Automated API coverage exercises `/`, `/workspace` and `/workspace/`.
- Desktop (1440px) and phone (375px) layouts checked in the browser. Mobile sheet links close the sheet; the FAQ expands; neither page has horizontal overflow at 375px.
- Navigating home with unsaved text opens the app confirmation. Escape keeps the draft; accepting returns home. Cancel receives initial focus.
- A saved synthetic QA draft restores, including Unicode manual edits and checklist completion. Saving the unchanged draft succeeds.
- Download creates Markdown; clipboard denial opens the selectable manual-copy dialog. Review corrections and undo update counts while preserving manual edits. ArrowRight changes the selected workspace tab.
- No browser console warnings or errors observed during these flows.

The workflow checks used the separate loopback QA harness and recorded synthetic responses, without additional Gemini calls. Validation was performed locally before committing; no deployment was performed. Phone viewport checks do not replace testing on physical devices or with a screen reader.
