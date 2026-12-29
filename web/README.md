# WikiMemory Frontend

React + TypeScript + Vite frontend for reviewing the layout and interaction model before backend integration.

## Run

```powershell
pnpm install
pnpm dev --host 127.0.0.1 --port 5173
```

Open <http://127.0.0.1:5173/>.

![Overview](screenshots/overview.png)

The `screenshots/` folder contains snapshots of the overview and ask views. They are generated from the frontend and can be refreshed when the design changes.

## Demo routes

| Route | What to review |
|---|---|
| `#/overview` | dashboard, compiler pipeline, knowledge graph, review queue |
| `#/documents` | source library, filters, document drawer |
| `#/wiki` | page index, compiled page, backlinks, graph view |
| `#/ask` | question/answer flow, selectable citations, evidence panel |
| `#/review` | conflict comparison and resolution actions |

All data is local sample data in [`src/data/mock.ts`](src/data/mock.ts). Backend integration is next.

Interactions that work:

- upload a file and simulate the five-stage compile pipeline;
- open a document and inspect its claims and generated pages;
- click graph nodes to open the linked wiki page;
- ask preset questions and inspect linked evidence;
- resolve a conflict in the review queue.

## Visual direction

The Apple-style visual pass follows [naplesblue/apple-design-skill](https://github.com/naplesblue/apple-design-skill) for layout and Liquid Glass discipline, and [emilkowalski/skills](https://github.com/emilkowalski/skills) `apple-design` for interaction and motion principles. Corners use a compact 4–16px radius scale, with the typography, surface hierarchy, hairlines, generous gutters, and materials remaining Apple-inspired. The theme tokens and overrides live in [`src/apple.css`](src/apple.css) and are imported after the base layout styles in [`src/main.tsx`](src/main.tsx).

## Checks

```powershell
pnpm build
pnpm lint
```
