# Functional testing report

Tested 14 December 2026 on Windows. The automated checks use generated noise images, transparent images, a synthetic ink mark, PDFs with known text and page sizes, an encrypted sample and damaged byte sequences. No personal documents are needed. The measured sizes below are examples from Chrome. Different encoders and source content produce different files.

## Verified public deployment

[Smart File Converter on GitHub Pages](https://eragarajumanojkumar.github.io/smart-file-converter/) was served over HTTPS from the root of the main branch. GitHub reported a successful build with HTTPS enforced. The homepage, JavaScript modules, CSS, SVGs, robots.txt, sitemap and PDF.js module and worker returned HTTP 200 and matched the local files byte for byte.

The public site at application commit [d50217e](https://github.com/eragarajumanojkumar/smart-file-converter/commit/d50217e) passed the end-to-end tests for all 11 tools in Chrome 158 at 1366 × 850 and Edge 159 at 375 × 850. The public Chrome layout and navigation checks passed at all seven requested widths. No third-party HTTP or non-GET requests were observed by the page checks during conversion. The host still receives normal requests for the site.

## Functional results

| Scenario | Result | Evidence |
| --- | --- | --- |
| Approx. 5 MB JPG to 50 KB | Pass | 5,260,171 → 50,397 bytes. The downloaded JPG decoded at 446 × 334. The limit was 51,200 bytes. |
| Approx. 2 MB PNG to 100 KB | Pass | 2,201,641 → 87,839 bytes. PNG decoded at 200 × 150. The limit was 102,400 bytes. |
| Resize and scaling | Pass | 180 × 120 became 200 × 200 using Fit, then 90 × 60 at 50%. |
| Convert formats | Pass | JPG, PNG and WebP in all six directions. File signatures checked and each output decoded at 180 × 120. |
| Alpha and drop area | Pass | A dropped transparent PNG with markup in its name remained plain text. The selected red JPG background was checked by sampling pixels. |
| Photo maker | Pass | Invalid width blocked. Custom crop, zoom and position produced a 160 × 220 JPG within 50 KB. |
| Signature | Pass | Near-white margin trimming moved the ink into the expected pixels of a 140 × 60 PNG. |
| Bulk compression | Pass | Three images with duplicate names met 10 KB individually. Checked ZIP CRCs, entry count, individual decoding and Clear all. |
| Image to PDF | Pass | Reordered two images, exported named landscape Letter PDF and reopened both 792-point-wide pages. |
| PDF to image | Pass | Selected pages 1, 2 and 4 exported to JPG at 144 DPI. Page 1 decoded at 420 × 600, page 4 at 480 × 600 in the ZIP. All four pages also exported as PNG. |
| Merge | Pass | Reordered two documents. Reopened the five-page PDF and checked the ordered page widths. |
| Split | Pass | Pages 3–4, 1 preserved the requested order. Four individual PDFs opened from the ZIP. Descending and out-of-bounds ranges rejected. |
| Text-preserving PDF optimization | Pass | 107,245 → about 2,272 bytes on a deliberately repetitive sample. Reopened four pages and extracted “Chapter 1” from the first page. This is not a typical savings estimate. |
| Optional scan compression | Pass | A 638,530-byte image PDF missed 100 KB in structural mode. Enabling the image pass yielded about 78,800 bytes. Reopened as a one-page PDF. |
| Bad input | Pass | No file, unsupported extension, corrupted image, corrupted PDF, password-protected PDF, negative size and invalid dimensions produced messages. |
| Target extremes | Pass | 0.001 KB showed “Target missed”. An already small PNG was byte-identical after processing. |
| Cancellation | Pass | Cancelled a batch before completion. No stale results appeared, and the action was available again. |
| Application shortcuts | Pass | Checked all nine destinations, eight size presets and custom photo dimensions. |

## Browser and layout coverage

- Chrome desktop, Edge at 375 CSS pixels and Playwright WebKit at 375 CSS pixels ran the core image, PDF, archive and application-tool cases. Firefox testing included Playwright Firefox and a separate installed Firefox 160 check.
- Chrome checked the homepage and every editor at 320, 375, 425, 768, 1024, 1440 and 1920 CSS pixels. Checked horizontal overflow, navigation, mobile collapse and all three filters. An automated axe scan of the homepage, image compressor, PDF compressor, passport and split pages reported no violations under the selected WCAG 2.0/2.1 A and AA rules after a link-label fix. This is not a full accessibility certification.
- The suite checks download events, file signatures, byte counts, decoded images, PDF structure or text and ZIP entries. It flags third-party HTTP requests and non-GET requests.

## Issues and coverage gaps

- The first concurrent local runs overloaded the development server and failed to fetch some dependencies. Rerunning with a larger request queue resolved those errors. For manual development run a single browser suite at a time.
- Playwright Firefox 162 on Windows timed out on some repeated download events in a combined run. The image cases passed and a separate process completed the PDF, passport, signature, bulk and interaction checks. To repeat just that second group in PowerShell, set `$env:PDF_ONLY="1"`, run `node tests/browser.cjs firefox`, then clear the variable with `Remove-Item Env:PDF_ONLY`. Playwright uses the ZIP option for WebP in Firefox. A separate Selenium run on installed Firefox 160 downloaded a direct WebP, which Pillow reopened at 320 × 200.
- One concurrent WebKit rerun timed out waiting for an upload. The entire suite passed in a standalone WebKit 27.2 run at 375 × 850. Test automation now waits for the specific editor before selecting files.
- Physical iPhone Safari and Android devices were unavailable. WebKit on Windows is a browser-engine test, not a device test. Browser download decisions, low-storage failures, very large PDFs, every possible font, signed forms, every preset combination and screen-reader behavior were not exhaustively tested. Netlify, Vercel, Flutter and future AI features were outside the active deployment.
- See [README.md](README.md) for setup and repeatable commands. Review actual outputs before using personal documents.
