# Redact Pen

True pixel-destroying blackout and mosaic redaction for screenshots — **100% local in your browser**, zero uploads, no accounts, and offline-ready.

> **Planned live URL (pending GH Publisher deployment):** `https://peterkuo.github.io/redaction-pen/`
>
> **Public directory:** `https://peterkuo.github.io/webApps/`

## Why Redact Pen?

Built-in mobile highlighter pens and soft blur filters often leave underlying text recoverable by raising exposure, contrast, or running deconvolution. **Redact Pen** destroys underlying pixel values directly in your browser and re-encodes a flattened image:

- **Solid Mask (strongest):** Hard-edged 100% opaque black or white pixel overwrite with zero transparency or anti-aliasing bleed.
- **True Mosaic:** Replaces every pixel inside each block (`8–48 px`) with a single averaged RGB value — optionally applying deterministic **anti-recovery quantization**. No reversible blur.
- **Hard-Edged Brush:** Solid opaque round-disc strokes (`16–80 px`) without feathering.
- **Metadata Stripped:** Exporting PNG or JPG re-encodes from a fresh flattened canvas, stripping EXIF, GPS, ICC, and camera metadata.
- **Ready Out of the Box:** Opens with a synthetic fictional screenshot so you can test dragging, masking, comparing, and undoing immediately.

## Key Features & Privacy

- **Zero uploads:** Images are opened via file picker, drag-and-drop, or clipboard paste (`Ctrl+V` / `⌘V`) and stay strictly in memory. Screenshots are never stored in browser storage.
- **Mobile & iOS Safari safe:** Automatically downscales oversized images (`> 2800 px` long edge or `> 6 MP`) to prevent mobile canvas memory crashes, and stores lightweight operation lists for Undo/Redo instead of full bitmap snapshots.
- **Shortcuts:** `Ctrl/⌘+Z` Undo · `Ctrl/⌘+Shift+Z` / `Ctrl/⌘+Y` Redo · `Ctrl/⌘+V` Paste screenshot · `Ctrl/⌘+S` Download offline HTML.
- **Preferences backup (JSON):** Export/import tool preferences (mode, block size, brush width, ink, export format) inside Help (`?`) — screenshots are never included.
- **18 languages:** Interface, directory names, and Help translations default to English with automatic browser primary-language detection (including Arabic RTL layout).
- **Offline HTML & PWA:** Works offline via Service Worker caching and provides a single self-contained `offline.html` download. Installed Home Screen apps update only when you manually tap **Check for updates and install** inside Help (`?`).

## Add to Home Screen

- **iPhone / iPad (Safari):** Tap **Share** → **Add to Home Screen** → **Add**.
- **Android (Chrome):** Open **⋮** → **Install** or **Add to Home screen**.

## Analytics

Only online page visits to the canonical GitHub Pages URL (`https://peterkuo.github.io/redaction-pen/`) send a single cookieless view ping to [GoatCounter](https://www.goatcounter.com/help/pixel) (`https://taione.goatcounter.com/count`, fixed path `/redaction-pen/`). No URL parameters, image data, inputs, or offline/local uses are tracked.

## Limitations

- Mosaic visually obscures text; for critical secrets (passwords, IDs, private keys, bank numbers), always use **Solid Mask**.
- Very large images are proportionally resized for mobile Safari stability.
- Clipboard image copy/paste buttons depend on browser clipboard permissions (`Ctrl+V`/`⌘V` and **Save redacted** always work).

## Local Development & Verification

Requires Node.js 22.15+ (tested on Node 24) and Git.

```sh
node tools/icons.mjs              # Generate app icons (180/192/512 PNG)
node tools/prepare-preview.mjs    # Sync release version and rebuild offline.html
node --test tools/verify.mjs      # Run static, offline, i18n, and pixel-destruction tests
node tools/preview.mjs            # Start local preview at http://127.0.0.1:4173
```

## Author & License

Written under the pen name **TaiOne** (sounds like Taiwan — if these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart).

Released under the [MIT License](LICENSE).
