# Contributing to Smart File Converter

[Developer guide](docs/DEVELOPER_GUIDE.md) · [Test commands](README.md#test-the-application) · [Troubleshooting](docs/TROUBLESHOOTING.md#local-development-and-github-pages)

Start with a small, reproducible change. For a bug, record the input type, settings, expected behavior and actual output. Use the [practice files](docs/USER_GUIDE.md#practice-files) or synthetic data. Keep personal files, credentials and local tooling out of commits.

## Set up a working branch

If you have write access, clone this project. Otherwise fork it under your account and use the fork's clone URL. If you already have a local copy, use the existing project directory.

```sh
git clone https://github.com/eragarajumanojkumar/smart-file-converter.git
cd smart-file-converter
git rev-parse --show-toplevel
git status --short --branch
```

Check that the repository root ends in `smart-file-converter`. If the output lists edits you did not intend to include, leave them out of your commit. From an up-to-date main branch, create a branch with a descriptive name.

```sh
git switch -c docs/clarify-size-units
python -m http.server 8000 --bind 127.0.0.1
```

Visit [the local site](http://127.0.0.1:8000/). The server occupies that terminal. Open another terminal for Git and tests. Stop the server with **Ctrl+C** when finished.

## Example change · Add a 75 KB image preset

This example describes a possible change. The existing custom size field already accepts 75 KB.

1. In [editor.js](js/editor.js), find `sizeControls(pdf)`. Add `75` between `50` and `100` in the image size list. The PDF list is separate.
2. Open the image compressor and select the new preset. Verify the maximum field displays 75 and the unit is KB. The equivalent target is 76,800 bytes.
3. Open `http://127.0.0.1:8000/#compress-image?kb=75` directly. Verify that the preset, target and unit still agree.
4. Check **Bulk Image Compressor**, **Passport Photo Maker** and **Signature Resizer** because they use the same image preset list. Check that the PDF preset list is unchanged.
5. Use [ridgeline.jpg](docs/examples/ridgeline.jpg). Check the downloaded file's actual bytes, format and dimensions. Verify that a target miss never displays success.
6. Add a focused assertion in [tests/browser.cjs](tests/browser.cjs) and update the relevant guide if the user-facing behavior changes.

## Review checklist

Choose checks that match the change. Record which ones you ran.

| Change | Verification |
| --- | --- |
| Documentation or screenshots | Preview the rendered Markdown. Check relative links, heading anchors and sample downloads. Remove private details from screenshots. |
| Styling or navigation | Check 320, 375, 425, 768, 1024, 1440 and 1920 px. Test the hamburger menu, keyboard focus, wrapping and file list controls. Run [layout checks](tests/layout.cjs). |
| Image processing | Reopen the exported image. Check format, dimensions, transparency and target status. Test a very small target and an already-fitting file. |
| PDF processing | Check page count, order and text selection. Reject malformed ranges and locked documents. Keep image mode explicitly opt-in. |
| Multiple outputs | Try duplicate names, reordering, removal and cancellation. Extract the ZIP and compare its entries with the result list. |
| Dependencies or hosting | Check that asset URLs work at the repository subpath. Exercise the PDF worker and verify no new third-party requests occur during processing. Update notices and pinned versions. |

The [automated test instructions](README.md#test-the-application) include separate desktop and mobile-width runs. The [test report](TESTING.md) records browser-specific limitations. If a check could not run, describe what remains unverified.

## Keep changes easy to review

- Follow the existing HTML, Bootstrap and JavaScript module structure. Keep processing logic separate from form controls. See the [file map](docs/DEVELOPER_GUIDE.md#where-to-make-a-change).
- Treat filenames as untrusted text. Release temporary object URLs and check cancellation before publishing asynchronous results.
- Preserve the current local file-processing model. Discuss changes involving remote processing or collection of data before introducing them.
- For a documentation-only change, stage just the edited documents and their intended assets. Review any binary files by name and content because the text diff cannot show their details.

## Commit and submit

For a change limited to the user guide, the commands below show how to inspect and stage a single path. Replace the path, message and branch with those for your own change.

```sh
git diff -- docs/USER_GUIDE.md
git add -- docs/USER_GUIDE.md
git diff --cached --check
git diff --cached --stat
git status --short
git commit -m "Clarify how byte limits affect application uploads"
git push -u origin docs/clarify-size-units
```

Open a pull request against `main`. Include the reason for the change, a short reproduction or example, the tests run and any limitations. For UI changes, include a screenshot with synthetic data.

After merging, check the [Pages workflow](https://github.com/eragarajumanojkumar/smart-file-converter/actions) for the matching commit. Verify the changed behavior on the [live site](https://eragarajumanojkumar.github.io/smart-file-converter/) or open the published GitHub documentation and check the edited links.
