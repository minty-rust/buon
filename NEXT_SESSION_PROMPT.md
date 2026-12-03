Build the first working version of **Buon**, a wardrobe wear-tracker web app (PWA), in this folder (`C:\Users\zhili\Documents\My_Project\buon`). This machine is Windows; use PowerShell.

Read `DESIGN.md` first. It is the agreed design: screens, data model, on-device recognition approach and decisions. Follow it, and if you need to depart from it, say why and update `DESIGN.md`.

## Context

- The target is iPhone Safari, installed via "Add to Home Screen". It must also work in desktop Chrome for development.
- There is no Mac. Everything is built and tested here, then on a real iPhone over HTTPS.
- Privacy: photos never leave the device. No backend and no accounts in this version.

## Stack (unless you find a clear reason to change it; if so, say why)

- Vite + TypeScript + React
- IndexedDB via Dexie for items, wears and image blobs
- vite-plugin-pwa for the manifest and service worker (offline use)
- Vitest for unit tests

## Build in this order, and stop after each milestone to show me it running

**Milestone 1: manual tracker (no ML)**
- Closet grid with wear-count badges, a category filter, and sorting (most worn, least worn, not worn in 90+ days)
- Add item: camera (`<input type="file" accept="image/*" capture>`) or upload. Downscale and compress images (about 1024 px on the long side, JPEG/WebP). Category required; name, brand, price and purchase date optional.
- Item detail: count, last worn, history list or calendar, "Wore it today", log a past date, archive
- "Log today": multi-select from the grid, then Save. One wear per item per day.
- Insights: most and least worn, cost per wear, never worn
- Export/import backup as a single file (JSON with embedded images, or a zip). Importing replaces the current data after a confirmation.
- Ask for persistent storage with `navigator.storage.persist()`, and show storage used.
- Unit tests for the data layer (the one-wear-per-day rule, counts, cost per wear, export/import round trip)

**Milestone 2: background removal on add item**
- Run in the browser (for example a MediaPipe image segmenter or a small ONNX segmentation model). Store both the original and the cutout.
- Report the model's download size and the time it takes per image on desktop.

**Milestone 3: selfie suggestions**
- Person segmentation plus pose landmarks (MediaPipe), cropped into top, bottom and shoes regions
- Per region: dominant colours plus an image embedding (a small model via transformers.js or onnxruntime-web), compared by cosine similarity against items in the same category only. Compute and store item embeddings when an item is added.
- Review screen: top 3 suggestions per region, plus "Not in closet +", which creates a new item from the crop and logs today's wear
- Each confirmed match stores the crop's embedding as an extra reference for that item.
- Never log automatically.

## Testing on the iPhone

The camera needs HTTPS. Set up the simplest way to open the dev or preview build on an iPhone on the same Wi-Fi (for example a trusted local HTTPS certificate, or a free static deploy such as Cloudflare Pages or GitHub Pages). Explain the steps briefly, and ask before deploying anything publicly.

## Working style

- Keep the UI simple and mobile-first: thumb-sized targets and as few taps as possible for the daily "log today" flow.
- Back technical claims (Safari limits, model sizes, API support) with sources or measurements, not assumptions.
- Be concise. Update `DESIGN.md` when a decision changes.
