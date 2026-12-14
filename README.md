# Smart File Converter

[Open the website](https://eragarajumanojkumar.github.io/smart-file-converter/) · [Browse the code](https://github.com/eragarajumanojkumar/smart-file-converter) · [Report an issue](https://github.com/eragarajumanojkumar/smart-file-converter/issues)

A free static website for compressing, resizing and converting images and PDFs. Use it to prepare an application photo, reduce an attachment or rearrange document pages. Everything runs in your browser. There is no backend, account, database, API key, subscription or ad network.

[![Smart File Converter homepage with shortcuts for image and PDF compression](docs/images/home.png)](https://eragarajumanojkumar.github.io/smart-file-converter/)

## Documentation

| I want to… | Start here |
| --- | --- |
| Try the converter without personal documents | [Compress a sample JPG to 50 KB](docs/USER_GUIDE.md#compress-image) or [reorder pages in a practice PDF](docs/USER_GUIDE.md#split-pdf) |
| Prepare an application photo, signature or scan | [Step-by-step guide to all 11 tools](docs/USER_GUIDE.md) |
| Fix a rejected file, missed target or failed download | [Troubleshooting](docs/TROUBLESHOOTING.md) |
| Understand how the code works | [Architecture, file lifecycle and algorithms](docs/DEVELOPER_GUIDE.md) |
| Make a change and verify it | [Contribution guide](CONTRIBUTING.md) · [Test commands](#test-the-application) · [Test report](TESTING.md) |
| Publish a copy or update the live site | [Git and GitHub](#git-and-github) · [GitHub Pages](#publish-on-github-pages) · [Alternative hosting](#alternative-hosting) |
| Check data handling or future plans | [Privacy](PRIVACY.md) · [Roadmap](ROADMAP.md) · [License](LICENSE) |

**First visit?** [Open the live site](https://eragarajumanojkumar.github.io/smart-file-converter/#tools), choose a tool and select a file. Save your output before changing tools. The editor clears the previous session when you leave it.

## Try it locally

If you already have the project folder, skip the clone. Otherwise, open a terminal in the directory where you keep projects and run the following commands.

```sh
git clone https://github.com/eragarajumanojkumar/smart-file-converter.git
cd smart-file-converter
```

1. Open Visual Studio Code and select **File → Open Folder**. Pick the folder called `smart-file-converter` that contains `index.html`. Open only that folder.
2. Choose **Terminal → New Terminal**. Run the command below from that folder. On Windows you can also use `py` in place of `python`.

```sh
python -m http.server 8000 --bind 127.0.0.1
```

3. Visit [the local website](http://127.0.0.1:8000/). Keep the terminal open. Stop the server with **Ctrl+C**. If 8000 is busy, use 8001 in both places.

The shorter command `python -m http.server 8000` also serves [localhost](http://localhost:8000/), and can listen on other network interfaces. Use the loopback version above for development on one computer. Opening the HTML file directly can block JavaScript modules and the PDF worker.

**Using Live Server instead** — In VS Code press **Ctrl+Shift+X**, search for **Live Server** by Ritwick Dey, install the extension, open `index.html` and click **Go Live**. To stop it, click the port number in the status bar. Use a normal HTTP server if a preview extension injects code that the site's content security policy blocks.

No package manager or build command is needed to use the app. The optional automated tests have separate dependencies.

## Use the tools

Start at **All Tools** or use a navigation menu. Choose a file or drop it into the upload area. Check the filename, size and dimensions or page count. Adjust settings, run the action and review the output before downloading. Changing settings clears the old result. Moving to a different tool releases the selected files, so download results first.

| Tool | How to use it |
| --- | --- |
| Compress Image | Choose a size such as 20, 50 or 100 KB, or enter a custom KB or MB value. Keep the format or choose JPG, PNG or WebP. |
| Resize Image | Choose a preset, edit width and height, or scale the original by percentage. Unlock the frame ratio to change one side independently. Fit adds space and Crop fills the frame. |
| Convert Image | Select a different format. Choose the background for transparent pixels when exporting JPG. |
| Passport Photo Maker | Set the required frame dimensions, adjust crop zoom and position, select a background and enter the maximum size. |
| Signature Resizer | Trim near-white margins, set a frame and size limit, then check that no strokes were lost. You can disable trimming. |
| Bulk Image Compressor | Add multiple images, use one target per file and download individually or as a ZIP. Duplicate output names get numbered. |
| Compress PDF | Start with structural optimization. Review the warning before enabling image mode for scans. |
| Image to PDF | Reorder photos using the arrows. Choose A4, Letter or fit to image, then choose orientation where applicable, margins, JPEG quality and filename. Transparent areas become white. |
| PDF to Image | Leave pages blank for all, or enter a list such as `1-3, 5, 8-10`. Choose DPI and JPG or PNG. Save individual pages or a ZIP. |
| Merge PDF | Select two or more PDFs, reorder, enter the filename and merge. |
| Split PDF | Select pages for one document or check the separate-files box. Leave the list blank to extract all. Repeated pages are included once in first-requested order. |

The **Government Application Tools** links preselect common targets. For example, `#signature?kb=20` opens the signature editor at 20 KB. Photo and signature presets are examples. Always check the official application notice for pixel dimensions, aspect ratio, format and byte limit.

## How compression works

**Size units.** One KB means 1,024 bytes. One MB means 1,024 KB. The app rounds the requested byte limit down to a whole byte. A portal using decimal KB may require a smaller setting. The result compares actual bytes with the limit, independently of the rounded display. The reduction percentage is `(original − output) ÷ original × 100`. Negative values mean a larger file.

**Images.** For simple compression the app returns an existing image unchanged if its format matches and it already fits. Otherwise Canvas encodes the image. JPG and WebP try high quality, then a lower bound of 42%. When that fits, up to seven binary search steps find a higher setting within budget. When it does not fit, the app estimates a smaller pixel area and tries again. It stops at a longest side of 64 px or the original if smaller. PNG uses dimension reduction because the Canvas quality argument does not control PNG compression. Explicit photo and signature dimensions stay fixed. A missed target gives a warning and the smallest candidate found. Files are never padded. The encoder setting estimates compression strength and is not a visual quality score.

**PDFs.** An already small file can be returned unchanged. Otherwise pdf-lib tries Flate compression on eligible plain streams and saves with object streams. The original is kept if smaller. A PDF with already compressed images may barely change. High quality, Balanced and Maximum select example targets of 2 MB, 500 KB and 100 KB. Custom accepts your own limit. The levels also determine the optional image passes.

Only when enabled and still over target, PDF.js renders one page at a time and pdf-lib rebuilds the pages with JPEG images at progressively lower resolutions and quality. The first fitting candidate or smallest result is offered. This can remove text search, text selection, links, forms and annotations, invalidate signatures and reduce detail. Any edit, including structural optimization, may invalidate a digital signature. Keep the original. Copying pages is intended for page content and may omit document-level bookmarks, interactive form relationships or other features.

## Files and important functions

```text
smart-file-converter/
  index.html
  css/style.css
  js/
    main.js
    editor.js
    image-tools.js
    pdf-tools.js
  assets/
    icons/logo.svg
    images/conversion.svg
    vendor/
  tests/
    browser.cjs
    layout.cjs
  docs/
    USER_GUIDE.md
    DEVELOPER_GUIDE.md
    TROUBLESHOOTING.md
    examples/
    images/
  robots.txt
  sitemap.xml
  .nojekyll
  .gitignore
  README.md
  CONTRIBUTING.md
  PRIVACY.md
  TESTING.md
  ROADMAP.md
  LICENSE
```

- **index.html** contains the Bootstrap navigation, homepage, tool directory, information sections, editor container and footer. Edit the Issues URL here to change the contact destination.
- **css/style.css** adds the palette, typography, responsive spacing, cards, drag area and previews on top of Bootstrap.
- **docs** contains illustrated instructions, synthetic practice files, technical notes and recovery steps. **CONTRIBUTING.md** explains how to test a change and submit it for review.
- **js/main.js** connects the page. `navigate` reads the hash, `openTool` creates a session, `addFiles` validates a batch, `run` handles progress and cancellation, `showResults` compares bytes, `zipFiles` packages outputs and `closeEditor` releases URLs.
- **js/editor.js** contains form construction and validation. `createEditor` builds the current form, `bindSettings` updates dependent inputs and previews, and `readOptions` translates user entries into processing settings.
- **js/image-tools.js** holds configurable limits, signature checks, decoding, thumbnails and Canvas processing. `inkBounds` finds signature edges, `drawImage` places an image, `encode` verifies the Blob type and `processImage` manages the size search.
- **js/pdf-tools.js** loads the local renderer in `withRenderer`. `pageNumbers` validates ranges, `render` creates a page image, `join` and `split` copy pages, `photosToPdf` lays out photos, and `compressPdf` compares alternative PDF files.
- **assets** holds the original SVG logo and homepage illustration. **vendor** contains local browser distributions, worker code, PDF fonts, character maps and codecs. The bundled files have their own notices in `assets/vendor/licenses` and PDF resource folders.
- **robots.txt** directs crawlers to **sitemap.xml**. The app uses one HTML page with section fragments. **.nojekyll** requests direct publishing of static files. **.gitignore** omits local tools, editor settings and generated files.
- **tests** contains optional Playwright checks. [TESTING.md](TESTING.md) documents results and gaps. [PRIVACY.md](PRIVACY.md) explains data handling. [ROADMAP.md](ROADMAP.md) covers future work. [LICENSE](LICENSE) covers the original project code.

## Stack and privacy

HTML5, Bootstrap 5.3.9, Bootstrap Icons 1.13.2, Inter from @fontsource-variable/inter 5.3.2, CSS and plain JavaScript modules. Processing uses FileReader, Image, Canvas, Blob, PDF.js 5.7.284 (legacy module build), pdf-lib 1.17.1 and JSZip 3.10.1. The PDF.js worker and main library must stay on the same version. Retest browser downloads and PDF rendering after upgrading any dependency.

Files stay in browser memory. The site downloads code and assets from its own origin, including fonts and PDF resources. It neither uploads selected files nor stores them in a database. The host can log visits. Downloads remain on your device. Do not post personal files to the public issue tracker.

## Practical limits

- Current settings allow 20 MB per image, 50 MB per PDF, 30 inputs, 100 MB of inputs per batch, and up to 150 PDF pages per job. Output batches are also limited to 100 MB. Image and rendered page dimensions are limited to 8,192 px per side and 16 million pixels. Lower DPI or split large jobs on phones.
- The limits reduce memory pressure but cannot prevent every browser memory failure. Cancel stops between steps and interrupts active PDF page renders where possible. A running encode, save or ZIP step may need to finish first.
- Use still images. Canvas may flatten animation, strip metadata or change color profiles. Automatic white trimming uses a thumbnail and may miss very faint strokes. Always review the preview.
- Encrypted, damaged and unsupported PDFs may need to be re-exported first. No OCR or background removal is included. Never treat compression as redaction.
- Browser encoders and downloads vary. If a WebP download is interrupted use the ZIP option. A web page cannot check whether a browser finished writing a download to disk.

## Test the application

Start the local server first. Manually try a large JPG at 50 KB, a PNG at 100 KB and a two-page PDF. Open downloaded files in a second viewer, inspect sizes and compare text and page order. Try an impossible 0.001 KB target to check the warning.

For automation install Node.js and the optional test dependencies in a separate, ignored directory. These commands are for PowerShell in the project root. Chrome and Edge use existing system browsers. Playwright Firefox and WebKit are separate test builds.

```powershell
npm.cmd install --prefix .work --no-save playwright@1.66.0 @axe-core/playwright@4.14.1 pdf-lib@1.17.1 jszip@3.10.1
$env:NODE_PATH = "$PWD\.work\node_modules"
$env:PLAYWRIGHT_BROWSERS_PATH = "$PWD\.work\browsers"
.\.work\node_modules\.bin\playwright.cmd install firefox webkit
node tests/browser.cjs chrome
node tests/browser.cjs firefox
$env:MOBILE = "1"
node tests/browser.cjs msedge
node tests/browser.cjs webkit
node tests/layout.cjs
```

The functional suite generates synthetic images and PDFs in memory. If you place a synthetic encrypted PDF in `.work/locked.pdf`, it also checks password rejection. To test a hosted copy set `$env:BASE_URL` to its complete URL with a trailing slash first. The script opens that site and uses the same synthetic inputs. Run browsers one at a time for a small local web server.

## Git and GitHub

The [source repository](https://github.com/eragarajumanojkumar/smart-file-converter) belongs to **eragarajumanojkumar**. For a new machine, [install Git](https://git-scm.com/downloads), use `git --version` to check it and configure your name and a verified or GitHub-provided private commit email using `git config user.name` and `git config user.email` inside the repository. If needed, [create a GitHub account](https://github.com/signup), choose a username, verify your email and sign in. Use your browser or Git Credential Manager for GitHub authentication. Never put credentials in URLs, project files or commits.

For an existing project, clone the repository or open the current folder and skip the initialization steps. For a fresh copy, create an empty public GitHub repository named **smart-file-converter** with no initial README or license. Run these commands only from the project folder.

```sh
git init
git add .
git commit -m "Initial Smart File Converter project"
git branch -M main
git remote add origin https://github.com/eragarajumanojkumar/smart-file-converter.git
git push -u origin main
```

1. `git init` creates a local repository for this folder. Confirm `git rev-parse --show-toplevel` points to the project before staging files.
2. `git add .` stages changes excluding ignored files. Check `git status` for accidental private files.
3. `git commit` records a snapshot with a description.
4. `git branch -M main` names the initial branch main.
5. `git remote add origin` connects the local copy to the GitHub repository.
6. `git push -u origin main` uploads the commits and sets the default branch to push to.

## Publish on GitHub Pages

1. In the GitHub repository go to **Settings → Pages**. Under **Build and deployment**, select **Deploy from a branch**.
2. Choose **main**, **/(root)** and **Save**. Leave **Enforce HTTPS** on. No build command, credit card or paid service is required for this public static project.
3. Wait for the Pages job under **Actions**. Then open **Visit site** in Pages settings. The project URL has the form `https://eragarajumanojkumar.github.io/smart-file-converter/`.
4. Confirm the logo and menus load, try a conversion and open the saved result. Exercise a PDF tool to check worker loading at the repository subpath. Run the hosted tests above. If a new URL is used, update the canonical link, Open Graph URL, sitemap, robots file and contact links.

Use relative paths for project assets. Keep `index.html` at the repository root. If a change is missing, inspect the latest workflow log, check branch and filename case, and reload without the browser cache. GitHub Pages serves static files. A future server API needs another host. Read the [Pages publishing guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) and [usage limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) before using the project commercially.

### Update the live site

After testing your edits, review `git status` and `git diff`. Then run the following from the project root.

```sh
git add .
git commit -m "Updated website features"
git push origin main
```

This stages the changes, creates a commit and sends it to the publishing branch. GitHub Pages automatically starts a deployment. Check **Actions → pages build and deployment**, wait for success, then verify the live page and download an output again.

### Alternative hosting

**Netlify.** [Sign up](https://app.netlify.com/signup) and check the [Free plan](https://www.netlify.com/pricing/) and current usage limits. Select **Add new project → Import an existing project**, choose GitHub, connect only the intended repository and select it. Use branch `main`, leave the base and build command empty, and set the publish directory to `.`. Start deployment and open the generated HTTPS `.netlify.app` address in the project overview. With Git integration enabled, pushes to main create production deploys. Check **Deploys** for the latest result or trigger a redeploy. See the [repository deployment guide](https://docs.netlify.com/start/quickstarts/deploy-from-repository/).

**Vercel.** [Sign up](https://vercel.com/signup), check [Hobby plan eligibility](https://vercel.com/docs/plans/hobby) and import the repository using **Add New → Project → Import Git Repository**. Select **Other** for the framework, use the repository root, leave the build command empty and use `.` as the output directory. Deploy and open the generated HTTPS `.vercel.app` address. Check **Deployments** after pushing to the production branch. See the [static build configuration guide](https://vercel.com/docs/builds/configure-a-build).

These alternatives are optional. Check the current provider terms, commercial-use restrictions and limits before deploying. Leave paid features disabled. Do not deploy a local folder that includes private test files.

## Future enhancements

See the [development roadmap](ROADMAP.md) for Flutter and Android APK distribution, browser OCR, photo assistance and options for future commercial features. These do not affect the current converter.
