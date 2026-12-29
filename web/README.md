# WikiMemory Frontend (Mock Demo)

React + TypeScript + Vite frontend for reviewing the layout and interaction model before backend integration.

## Run

```powershell
pnpm install
pnpm dev --host 127.0.0.1 --port 5173
```

Open <http://127.0.0.1:5173/>.

![Wireframe overview](screenshots/overview.png)

The `screenshots/` folder contains wireframe snapshots of the overview and ask views. They are generated from the mock app and can be removed or refreshed when the visual design changes.

## Demo routes

| Route | What to review |
|---|---|
| `#/overview` | dashboard, compiler pipeline, knowledge graph, review queue |
| `#/documents` | source library, filters, document drawer |
| `#/wiki` | page index, compiled page, backlinks, graph view |
| `#/ask` | question/answer flow, selectable citations, evidence panel |
| `#/review` | conflict comparison and resolution actions |

All data is local mock data in [`src/data/mock.ts`](src/data/mock.ts). There is no backend call yet.

Mock interactions that work:

- upload a file and simulate the five-stage compile pipeline;
- open a document and inspect its claims and generated pages;
- click graph nodes to open the linked wiki page;
- ask preset questions and inspect linked evidence;
- resolve a conflict in the review queue.

## Wireframe mode

The current UI is deliberately monochrome: no colour, no rounded corners, dashed borders. The wireframe overrides live in [`src/wireframe.css`](src/wireframe.css) and are imported after the base styles in [`src/main.tsx`](src/main.tsx). Remove that import when moving back to the visual design layer.

## Checks

```powershell
pnpm build
pnpm lint
```
