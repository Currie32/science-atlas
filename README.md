# Science Atlas

The Science Atlas explores how the human body works, from whole organs down to molecules. Its first part is the **Body Explorer**: a zoomable 3D body, like a map you can fly into. All geometry is made by the project's own code, and every part is cited to its sources.

The Body Explorer is live at https://science-atlas-32.web.app.

## Run it

```bash
cd frontend
npm install
npm run dev     # bakes the level packages first, then serves http://127.0.0.1:5173
```

The site opens on the whole body. Open another place directly with a hash, for example `/#brain` or `/#synapse`.

## Test

```bash
cd frontend
npm test        # bakes the level packages, then runs Vitest
npm run lint
npm run build
```

## Docs

Everything is under `frontend/src/lib/explorer/`: the how-to and working rules in `docs/`, the engine spec in `SPEC.md`, the roadmap in `ROADMAP.md`, and step plans in `plans/`.

## Working on it

Steps are built in their own worktrees made from `main` (`scripts/new-step.sh <step> <port>`); the main checkout's dev server uses port 5231. See `frontend/src/lib/explorer/docs/WORKFLOW.md`.

## Licence

MIT, see `LICENSE`.
