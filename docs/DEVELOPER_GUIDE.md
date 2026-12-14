# Developer guide

[Project home](../README.md) · [Contribution workflow](../CONTRIBUTING.md) · [User guide](USER_GUIDE.md) · [Test evidence](../TESTING.md)

## Read the application in execution order

Start with [index.html](../index.html). The tool cards provide the tool identifiers, labels, descriptions and icons. The browser loads Bootstrap, pdf-lib and JSZip from the repository and starts [main.js](../js/main.js) as an ES module. PDF.js and its worker load on demand when a PDF needs inspection or rendering.

```mermaid
flowchart TD
    A["Tool card or bookmarked URL"] --> B["main.js · navigate and openTool"]
    B --> C["editor.js · createEditor and bindSettings"]
    C --> D["Check file bytes, dimensions or page count"]
    D --> E["editor.js · readOptions"]
    E --> F{"Requested output"}
    F -->|Image editing| G["image-tools.js · Canvas and Blob"]
    F -->|PDF operations| H["pdf-tools.js · pdf-lib and PDF.js"]
    H -->|Photos and rendered pages| G
    G --> I["main.js · showResults"]
    H --> I
    I --> J["Download link"]
    I --> K["JSZip archive"]
```

All conversion work happens in the browser. The host serves static resources. There is no application server endpoint, file database or secret to configure. A local HTTP server is still required for modules and workers. See the [local setup](../README.md#try-it-locally).

## Where to make a change

| Change | Entry point | Related checks |
| --- | --- | --- |
| Tool name, card, menu, contact link or page metadata | [index.html](../index.html) | Check both menus, mobile collapse and the tool heading. |
| Colors, spacing, upload area or image previews | [css/style.css](../css/style.css) | Run [layout.cjs](../tests/layout.cjs) and inspect narrow screens. |
| Tool routing, upload queue, status, filenames or downloads | [main.js](../js/main.js) | Try replace, remove, cancel, navigate away and download. |
| Settings, presets, validation or crop preview | [editor.js](../js/editor.js) | Check both direct links and manual input. |
| Supported images, limits, encoding or trimming | [image-tools.js](../js/image-tools.js) | Check signature bytes, output dimensions, real size and alpha. |
| Page selection, PDF compression or rendering | [pdf-tools.js](../js/pdf-tools.js) | Reopen PDFs, extract text and verify page order. |
| Browser tests and synthetic inputs | [browser.cjs](../tests/browser.cjs) | Run with a local server and inspect the assertions. |

## Routing and settings

A route such as [`#signature?kb=20`](https://eragarajumanojkumar.github.io/smart-file-converter/#signature?kb=20) is a fragment on the main page. `navigate()` separates the tool identifier from the preset parameters and finds the matching link inside `#cards`. The route needs no server rewrite. Keep both the question mark and the settings **after** the hash.

| Fragment | Accepted input | Processing path |
| --- | --- | --- |
| `#compress-image` | One image | `processImage` with a byte target |
| `#resize` | One image | `processImage` with explicit width and height |
| `#convert` | One image | `processImage` with another format |
| `#passport` | One image | Fixed frame, positioning, background and target |
| `#signature` | One image | Optional edge trimming, fixed frame and target |
| `#bulk` | Several images | Sequential calls to `processImage` |
| `#image-pdf` | One or more images | `photosToPdf` |
| `#pdf-image` | One PDF | `exportImages` and `render` |
| `#compress-pdf` | One PDF | `compressPdf`, optionally `rasterCopy` |
| `#merge` | At least two PDFs | `join` |
| `#split` | One PDF | `split` |

Tools with a maximum file size read `kb` as a number of kilobytes. For example, `#compress-pdf?kb=1024` displays 1 MB. `#passport?custom=1` selects the custom dimension option. These links only initialize settings. They never contain selected files. Keep private identifiers out of shared URLs.

`createEditor()` builds the form, including `data-tool` for the active editor. `bindSettings()` connects dependent fields, updates the crop preview and invalidates stale output. `readOptions()` validates the form and translates values into the units used by the processors. For example, 50 KB becomes 51,200 bytes and 130% zoom becomes 1.3.

## File lifecycle

1. **Select.** The file picker and drag area both call `addFiles()`. Single-file tools reject multiple inputs. Multi-file tools count the old and new selections together before appending a batch.
2. **Inspect.** `validateFile()` rejects empty or oversized files and compares the extension with a header in the first 1,024 bytes. A decoder or PDF parser then checks the actual data. A valid header alone cannot prove that the entire file is readable.
3. **Preview.** `inspectImage()` decodes the original, checks dimensions and generates a PNG thumbnail with a longest side of at most 720 px. `inspectPdf()` checks the page count with both PDF libraries and opens the first page. The app adds the new selection only after all files in that selection pass inspection.
4. **Process.** `run()` owns one active `AbortController` per editor. It disables the inputs, reports work and restores the controls in a `finally` block. The processor returns output objects before the results appear.
5. **Download.** `showResults()` builds links from temporary Blob URLs. Duplicate names receive numeric suffixes before archiving. `zipFiles()` creates the archive only on request. Compressed input and output sizes come from the files and Blobs.
6. **Release.** `invalidate()` revokes the previous result URLs. Removing an item revokes its thumbnail URL. `closeEditor()` marks the session disposed, aborts the active task and releases its references. The browser decides when to reclaim memory.

### Data passed between modules

| Value | Main fields | Example |
| --- | --- | --- |
| Image entry | `file`, `format`, `width`, `height`, `thumbnail`, optional `trimmed` | Original JPG, 1440 × 900, with a smaller preview |
| PDF entry | `file`, `format`, `pages` | Practice PDF with four pages |
| Settings | Tool-specific values such as `format`, `target`, `width`, `height`, `pages`, `raster` | `target: 51200` means 50 KB |
| Result | `blob`, `name`, `format`, dimensions or page count, optional `quality`, `original`, `unchanged`, `note` | `ridgeline-compressed.jpg` with actual size in `blob.size` |

When debugging, inspect metadata such as dimensions, counts and byte lengths. Avoid logging personal file contents or filenames.

## Image processing

### Frame geometry

`drawImage()` works from the source rectangle, including the normalized region returned by `inkBounds()` for trimmed signatures. Keeping the coordinates relative lets the preview and full-resolution export use the same crop.

For an image of width `w` and height `h` inside a frame `W × H`, Fit uses `min(W/w, H/h)` and centers the picture. Crop uses `max(W/w, H/h) × zoom` and positions the excess using the horizontal and vertical sliders. For a 1440 × 900 picture inside 200 × 200, Fit draws a 200 × 125 picture with padding. At 100% zoom, Crop draws a 320 × 200 picture and clips 120 horizontal pixels in total.

`inkBounds()` scans the thumbnail for visible marks. It ignores pixels with alpha below 30 and very light pixels whose three color channels are all above 235. It keeps a small margin around the detected bounds. If no marks remain, the full source is available. This is why the user can turn trimming off.

### Target-size search

- `readOptions()` multiplies the requested size by 1,024 or 1,048,576 and rounds down to a whole byte. It rejects values smaller than one byte and unsafe integers.
- `processImage()` can reuse the input when the format stays unchanged, a target exists and no fixed frame is required. This preserves bytes when the original already fits.
- For JPG or WebP compression, try 96% first. If it misses, test 42%. When the lower setting fits, perform seven binary-search steps, retaining the highest fitting quality sampled.
- For PNG, the Canvas encoder receives no quality value. The algorithm can reduce dimensions when the tool allows it.
- If necessary, estimate a smaller linear scale from the square root of the target-to-current byte ratio. Each step redraws from the source. Stop at a longest side of 64 px, or the original longest side if smaller. Fixed photo and signature frames never shrink to satisfy a target.
- `encode()` checks the actual returned MIME type. `showResults()` checks `blob.size <= target` before reporting success. If the search misses, the smallest candidate found is still available.

In the [worked JPG example](USER_GUIDE.md#compress-image), the reduction is `(318875 − 49796) / 318875 × 100 ≈ 84.4%`. The reduction percentage and encoder quality describe different quantities.

## PDF processing

### Document editing and rendering

[pdf-tools.js](../js/pdf-tools.js) uses pdf-lib to load, copy, create and save PDF objects. `withRenderer()` loads PDF.js dynamically, configures its local worker and resource directories, runs the page operation and destroys the loading task. Keep the PDF.js module and worker on matching versions.

`pageNumbers()` validates comma-separated numbers and ascending ranges. A JavaScript `Set` preserves first appearance and removes duplicates. PDF.js reads page numbers starting at 1. When copying pages, pdf-lib uses indexes starting at 0. For `3-4, 1` the requested pages are `[3, 4, 1]` and the copy indexes are `[2, 3, 0]`.

`photosToPdf()` embeds JPEGs on a white background and uses proportional scaling inside the chosen margins. PDF dimensions use points. For fit-to-image pages, the code takes the image's pixel counts as point dimensions and adds the margins. The output does not preserve a camera's print DPI metadata.

`render()` uses the PDF.js viewport scale `dpi / 72` and rounds canvas sides up. A 432 × 576 point practice page at 144 DPI becomes 864 × 1152 pixels. Rendered pages are processed sequentially, then the canvas and page resources are released.

### Compression passes

`compressPdf()` first keeps an already-fitting source. For larger files, `optimizeStreams()` considers unfiltered raw streams of at least 128 bytes with only a length key. It applies Flate compression where the resulting stream is smaller. The app saves with object streams and compares the entire saved PDF with the original.

The table lists the **optional** image passes in execution order. Each pair shows DPI and JPEG quality. Only an explicitly enabled image pass can run, and only after structural processing misses the target.

| Level | Suggested maximum | Image passes |
| --- | --- | --- |
| High quality | 2 MB | 180 / 90%, 144 / 82% |
| Balanced compression | 500 KB | 144 / 80%, 108 / 68%, 86 / 57% |
| Maximum compression | 100 KB | 96 / 65%, 72 / 50%, 54 / 38% |
| Custom target size | User input | 160 / 86%, 120 / 74%, 96 / 60%, 72 / 48%, 54 / 38% |

Each pass renders the original PDF and builds a candidate. The app stops at the first fitting result or returns the smallest available candidate. Keep the warning beside the opt-in control. Rasterizing a document can remove interactive features and text selection. Any rewrite can invalidate a signature.

## Resource limits and cancellation

| Limit | Current value | Location |
| --- | --- | --- |
| Image file | 20 MB | `limits.imageMB` in image-tools.js |
| PDF file | 50 MB | `limits.pdfMB` in image-tools.js |
| Number of inputs | 30 | `limits.files` in image-tools.js |
| Combined input or generated output budget | 100 MB | `limits.batchMB` and checks in main.js and pdf-tools.js |
| Pixel dimensions | 8,192 per side and 16,000,000 total | `checkDimensions()` in image-tools.js |
| PDF pages per source or merged job | 150 | `maxPages` in pdf-tools.js |

These are separate limits. A small file can decode to a large bitmap. A single 4,000 × 4,000 RGBA buffer alone needs 64,000,000 bytes, before encoding, thumbnails or browser overhead. Test on low-memory devices before raising limits.

Cancellation is cooperative. The app checks the abort signal between files and encoding attempts. It can interrupt an active PDF.js render. An ongoing save or ZIP operation may need to finish before the abort takes effect. Check for cancellation before displaying a result from any new asynchronous path.

## Maintenance principles

- Keep asset paths relative so the app runs in a repository subdirectory. Keep the worker, standard fonts, character maps, color profiles and codecs together when updating PDF.js.
- Put untrusted text, including filenames, into DOM nodes using `textContent`. Use fixed application labels for templates. Never interpolate selected files into executable content.
- Keep the library versions and their license notices together. Update the [stack description](../README.md#stack-and-privacy) after a dependency change.
- Check the [privacy policy](../PRIVACY.md) before adding any remote service. The current file processing paths need no remote converter.
- Use the [contribution checklist](../CONTRIBUTING.md) to test both a successful output and a failure case before publishing a change.
