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

The interface uses [Glisse](https://github.com/0kzh/glisse) 1.0.2, an MIT-licensed implementation of Apple's Liquid Glass for React, as the material and control layer. The fixed iridescent wallpaper in [`src/liquid.css`](src/liquid.css) gives the glass something to refract; `Glass`, `Button`, `SearchField`, `SegmentedControl`, `Select`, `Modal`, `Progress`, and `Spinner` are used across the shell, panels, filters, and upload flow. The sidebar, top bar, hero, and document drawer use dedicated Glisse material layers so their layout can stay unchanged.

The layout and typography still follow the earlier Apple pass: [naplesblue/apple-design-skill](https://github.com/naplesblue/apple-design-skill) for hierarchy and [emilkowalski/skills](https://github.com/emilkowalski/skills) `apple-design` for motion principles. Corners use a compact 4–16px radius scale. [`src/apple.css`](src/apple.css) carries those overrides; Glisse is imported first in [`src/main.tsx`](src/main.tsx), followed by the project layers. The Glisse agent skill itself is at [`skills/glisse`](https://github.com/0kzh/glisse/tree/main/skills/glisse).

Native data rows, the graph canvas, the question textarea, and the upload drop zone stay custom because Glisse has no matching parts; they sit on Glisse glass. The right-side document drawer uses a dedicated `Glass` layer because Glisse's `Sheet` is bottom-anchored.

## Checks

```powershell
pnpm build
pnpm lint
```
