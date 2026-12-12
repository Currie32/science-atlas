# reports/

Reports from hosted sessions ([docs/CLOUD.md](../frontend/src/lib/explorer/docs/CLOUD.md)).
- One file per step: `reports/<step>.md`, in the report format of `docs/ADDING-A-LEVEL.md`, pushed on branch `cd-<step>`.
- Shots go in `reports/<step>/` only if they are small PNGs: at most 10 and 3 MB in all. Otherwise give paths in the report.
- Hosted agents never merge, deploy or push `main`; the main session reads the report, then merges.
- No home paths, names or emails in a report: the repo is public.
