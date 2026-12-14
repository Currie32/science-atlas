# Step remove-disease: take everything about diseases out of the explorer

The owner (14 Dec 2026, chat): "Add to the plan to remove anything related to diseases. We'll get to that later". Disease layers and medicines were already paused (CLAUDE.md, Content rules); this step removes what is still shown or built. **Not started**: tracker item `remove-disease`, queued after the whole-body items. One subagent turn, about an hour. Re-check the file list below when the step is next (numbers checked 14 Dec).

## The owner's answer (14 Dec 2026, chat)
"Take it off the site, but keep the data and code". So: nothing about diseases is shown or reachable on the site, but the disease data files, sources, code paths and tests stay in the repo, ready to switch back on later (e.g. one flag, off by default, that hides the Diseases card section, the Disease layer toggle and the disease links; disease words removed from the place text, or kept in the data behind the same flag). Do not delete disease data, sources or code.

## What is there today (grep "disease", 14 December 2026)
- On screen: the part card's **Diseases** list (`src/components/explorer/PartLinks.jsx`, e.g. the brain's card shows Alzheimer's disease and stroke); the **Disease layer** toggle (`src/components/explorer/LayerToggle.jsx`, the Layers "side by side" healthy/disease view in the engine); disease words in place text (e.g. `places/brain.js` hippocampus: "one of the first regions affected in Alzheimer's disease"; also `places/neuronCell.js`).
- Data and code: `src/knowledge/index.js`, `src/knowledge/atlas-index.json`, `src/knowledge/parts/hippocampus.json`, `parts/transport.json`, `src/lib/explorer/xrefs.js` (the diseases links), `levels/hippocampus/bake.js`, disease sources in `src/knowledge/sources.json`, `public/data/*` graph export.
- Tracker: queue item `disease` ("Disease layers") stays as the later item that turns it back on.

## Acceptance (to fill in with the plan)
The disease data, sources and code are unchanged except for the flag (a test that with the flag on, the brain card shows its Diseases list again). No disease name, layer, toggle or card section anywhere on the site (search the built `dist/` for "disease" and the disease names); every place still loads (`check-places-load.mjs`); labels at both sizes on the places whose text changed; `check:explorer` after the merge.
