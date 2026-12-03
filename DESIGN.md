# Buon — Wardrobe Wear Tracker

_Design record. Last condensed 2026-12-01._

## Purpose

Record how many times each piece of clothing or pair of shoes is worn, and keep a virtual inventory of the whole wardrobe. Main target: iPhone.

## Core concepts

- **Item**: one clothing piece or pair of shoes.
- **Wear**: a date on which an item was worn. Wear count = number of Wear records.

## Screens

1. **Closet (home)**: grid of item photos with wear-count badges. Filter by category (tops, bottoms, outerwear, shoes, …). Sort by most worn, least worn, or not worn for 90+ days.
2. **Add item**: take a photo or upload one (including shopping-site screenshots), then choose a category. Name, brand, price in AUD, and purchase date are optional. Automatic background removal starts in Milestone 2.
3. **Item detail**: photo, total count, last-worn date, newest-first wear history, and “Wore it today” with an option to pick a past date. Milestone 1 uses a list to make sparse histories easy to scan on a phone.
4. **Log today**
   - **Manual**: multi-select the items being worn from the closet grid, then Save (an outfit, not one item).
   - **Selfie**: take a mirror selfie, get suggestions, confirm, then Save.
5. **Insights**: most and least worn, cost per wear (price ÷ wears), never worn, wears per month.

## Selfie recognition: on-device only (privacy)

No photo leaves the device.

1. Segment the person from the background.
2. Use pose landmarks (shoulders, hips, ankles) to crop regions: **top**, **bottom**, **shoes**.
3. Match each region **only against items in the same category**, using:
   - **Colour**: 2–3 dominant colours, which quickly rule out mismatches.
   - **Shape and texture**: an image embedding / feature vector, compared by cosine similarity.
4. Show the top 3 suggestions per region, plus **"Not in closet +"**.
5. "Not in closet" creates a new item from the crop (background removed, category pre-filled, today's wear logged).
6. **Self-improving**: each confirmed match stores the crop's embedding as an extra reference for that item. No model training is needed.

Rule: **suggest, then confirm.** Never log automatically.
Known weak spots: layered clothing, items cut off by the frame, near-identical items. The confirm step handles all three.

## Data model

- `Item`: id, photo, cutout, category, name?, brand?, price?, purchaseDate?, archived, embedding, dominantColors, createdAt
- `ReferenceImage`: id, itemId, image, embedding (from confirmed selfie crops)
- `Wear`: itemId, date (local YYYY-MM-DD), source (manual | selfie). IndexedDB uses `[itemId+date]` as the primary key so concurrent logs cannot create duplicates.

## Decisions

- One wear per item per day; logging the same day again does nothing.
- Given-away items are **archived** so their history is kept. **Delete** (after a confirm) permanently removes an item and its wears, for mistakes and duplicates.
- Items can be edited after the fact (photo, category, name, brand, price, purchase date). Single wears can be removed from the item's history.
- Edit and delete add no fields, so the version 1 backup format is unchanged and older backups still import.
- Store compressed images (cutouts ~300–500 KB), not full-size originals.
- Recognition stays on-device.
- Keeping selfies as an "outfit diary": undecided; default to not keeping them.

## Platform

### Current direction: web app (PWA) prototype first

The app is installed on the iPhone via Safari → "Add to Home Screen". It can be built and tested on the Windows laptop, needs no Mac or developer fee, and also works on Android.

- **Storage:** IndexedDB on the device. Settings shows the browser's origin storage estimate and lets the user request persistent storage. WebKit uses heuristics such as whether Buon was launched from the Home Screen when deciding whether to grant it. Export and import use a single versioned JSON backup with embedded photos. Export builds the file one item at a time; import still reads the whole file into memory, so very large closets (hundreds of photos) may need a streamed or zip format later. In the Home Screen app, export uses the share sheet (Save to Files) instead of a download link; in a browser tab it downloads. [WebKit storage policy](https://webkit.org/blog/14403/updates-to-storage-policy/)
- **Sync options for later:** CloudKit JS (the user's private iCloud database, Apple ID sign-in, needs the Apple Developer membership) or a custom backend (avoid: accounts, hosting cost and privacy responsibility).
- **Recognition in the browser:** colour from canvas pixels; person segmentation and pose via MediaPipe (WASM/WebGPU); item background removal via a segmentation model; embeddings via a small model (for example MobileNet / CLIP-small through transformers.js or onnxruntime-web). Expect a one-time model download (rough guess 10–50 MB) and slower inference than native.
- **Testing:** Use the production preview over local HTTPS on the iPhone to exercise the camera flow, installation, and offline use. The local CA is name-constrained to `localhost` and private IPv4 ranges and lasts one year, so trusting it on the iPhone cannot expose public sites. [Local preview instructions](README.md)
- **Code structure:** `data.ts` (database and wear rules), `backup.ts`, `images.ts`, and pure view logic (`closetView.ts`, `insights.ts`) carry no UI and are unit-tested. Each screen in `src/screens/` owns its own UI state and receives data and callbacks as props. `App.tsx` handles only navigation, messages, and the busy state.
- **Loses versus native:** App Store listing, widgets, some polish. Push notifications only for home-screen web apps (iOS 16.4+).

### Later option: native iOS (SwiftUI)

SwiftUI + SwiftData with CloudKit sync (no sign-in screen; uses the device's iCloud account and the user's private database). Vision for item cutout (`VNGenerateForegroundInstanceMaskRequest`), person segmentation, body pose and `VNGenerateImageFeaturePrintRequest`. SwiftData + CloudKit rules: every property optional or defaulted, no unique constraints, optional relationships. Needs a Mac with Xcode, an iPhone and the Apple Developer Program. The design and data model above carry over from the web version.

## Hardware notes (for the native path)

- **Windows laptop** (Lenovo Legion 82WM: Ryzen 7 7745HX, 32 GB, RTX 4070 Laptop, 512 GB SSD, 18 TB external HDD): main development machine. It also does CampNou's simulation and data work.
- **Mac:** only needed for Xcode. A **MacBook Air with 16–24 GB and 512 GB** is enough. Avoid 8 GB models (for example the MacBook Neo): developer forums call 16 GB the minimum and 24 GB comfortable, and heavy swapping slows the Mac and adds SSD writes.
- **Daughter's MacBook Air:** school-managed. Don't use it (installs blocked; possible school-policy issues).
- **iPad 8th gen** (A12, 3 GB, 1.2 MP front camera): runs iPadOS 26 and Swift Playgrounds, but slowly. Not useful for selfie testing. Fine as a second test device for the web app.

## v1 scope (web prototype)

- [x] Closet grid, add item (photo/upload, category), item detail, manual multi-select logging
- [x] Wear counts, history, cost per wear
- [x] Export/import backup
- [ ] Automatic background removal on add
- [ ] Selfie suggestions (colour + embedding), confirm, "Not in closet +"
- [x] PWA manifest, Home Screen icons, and offline app shell
- [ ] Tested on a real iPhone over HTTPS
