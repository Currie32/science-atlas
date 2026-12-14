# Step remove-disease: take everything about diseases out of the explorer

The owner (14 Dec 2026, chat): "Add to the plan to remove anything related to diseases. We'll get to that later". Disease layers and medicines were already paused (CLAUDE.md, Content rules); this step removes what is still shown or built. **Not started**: tracker item `remove-disease`, queued after the whole-body items. One subagent turn, about an hour. Re-check the file list below when the step is next (numbers checked 14 Dec).

## Ask the owner before building (open)
- Delete the disease data and code from the repo, or only take it off the site (hidden, kept for later)? "We'll get to that later" may mean the diseases come back. Put the question in `tracker.json` `questions` if it is still open when the step is next.

## What is there today (grep "disease", 14 December 2026)
- On screen: the part card's **Diseases** list (`src/components/explorer/PartLinks.jsx`, e.g. the brain's card shows Alzheimer's disease and stroke); the **Disease layer** toggle (`src/components/explorer/LayerToggle.jsx`, the Layers "side by side" healthy/disease view in the engine); disease words in place text (e.g. `places/brain.js` hippocampus: "one of the first regions affected in Alzheimer's disease"; also `places/neuronCell.js`).
- Data and code: `src/knowledge/index.js`, `src/knowledge/atlas-index.json`, `src/knowledge/parts/hippocampus.json`, `parts/transport.json`, `src/lib/explorer/xrefs.js` (the diseases links), `levels/hippocampus/bake.js`, disease sources in `src/knowledge/sources.json`, `public/data/*` graph export.
- Tracker: queue item `disease` ("Disease layers"): keep as the later item, or remove, by the owner's answer.

## Acceptance (to fill in with the plan)
No disease name, layer, toggle or card section anywhere on the site (search the built `dist/` for "disease" and the disease names); every place still loads (`check-places-load.mjs`); labels at both sizes on the places whose text changed; `check:explorer` after the merge.
