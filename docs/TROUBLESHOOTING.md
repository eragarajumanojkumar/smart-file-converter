# Troubleshooting

[User guide](USER_GUIDE.md) · [Local setup](../README.md#try-it-locally) · [Developer guide](DEVELOPER_GUIDE.md) · [Test report](../TESTING.md)

**Before refreshing, download any result you want to keep.** The current file selection lives in the tab. For a quick comparison, try the [sample JPG](examples/ridgeline.jpg) or [sample PDF](examples/four-pages.pdf) with the same tool. If a sample works, check the original file's type, dimensions, page count and size.

## Selecting a file

| Symptom | What to check | What to do |
| --- | --- | --- |
| “Choose a file before processing.” | A file must appear in the list before you run the action. | Select it again and wait for its size and dimensions or page count to appear. |
| Unsupported format | Images must be JPG, JPEG, PNG or WebP. Document tools require PDF. | Export a supported format in the original application. Renaming a file does not convert it. |
| Invalid or corrupted image | A file can have the expected extension but different bytes or incomplete data. | Open the original in a viewer. If readable, export a fresh copy and try again. |
| Corrupted or unsupported PDF | The editor needs to parse the document and read its pages. A browser preview alone may tolerate a damaged file. | Get a fresh copy from the source. If appropriate, export it again from the original application and check the result. |
| Password-protected PDF | The converter cannot open encrypted input. | Use an unlocked copy you are authorized to access. Do not send a password to the issue tracker. |
| A batch fails to appear | One failed item can prevent the new selection being added. | Add smaller groups to identify the file. Remove it and confirm that all intended inputs appear in the list. |
| “This is too large for the browser.” | File bytes and decoded pixel dimensions are separate limits. | Select fewer files, use a smaller source or lower the PDF export DPI. See [all limits](DEVELOPER_GUIDE.md#resource-limits-and-cancellation). |

## Size, appearance and quality

### The file fits here but a portal rejects it

1. Compare the **actual byte count** against the portal's rule. For a 50,000-byte cap, try 48 KB in the converter. An exact equality can also fail a strictly less-than rule.
2. Check whether the portal sets a minimum size. An unchanged file may be below it. Start from a higher-quality original if needed.
3. Check pixel dimensions, extension, allowed format, aspect ratio and any crop requirements. Use the [photo tool](USER_GUIDE.md#passport-photo-maker) if both pixel size and KB are mandatory.
4. Confirm you selected the new download when submitting. Some browsers add a number to repeated filenames.

### The image is too blurry or cropped

- Go back to the original. Repeatedly compressing a previous result can compound loss.
- Try a higher byte limit if allowed. For a fixed frame, choose a permitted format that fits the available space.
- Select **Fit entire image with padding** to retain the full picture. **Crop to fill** can remove edges. Check the preview at 100% zoom and reposition.
- If a signature is clipped, turn **Trim white space** off. On a transparent image, choose a background that keeps every stroke visible.

### The converted file got larger

Conversion changes the pixel encoding. A PNG version of a detailed JPG can be substantially larger. For a maximum file size, try **Compress Image** with an allowed output format. The app cannot reconstruct fine detail that an earlier conversion removed.

### A PNG misses a fixed size target

PNG encoding does not respond to the Canvas quality slider. Standard compression can shrink the pixel dimensions, but the passport and signature tools preserve the requested frame. If the receiving form accepts JPG, try that format and review the background. If PNG and the dimensions are both fixed, a more compact original may be necessary.

## PDFs

### The compressed PDF is nearly the same size

A PDF with compressed images or few redundant objects may leave little to optimize. Preserve the original if the content must stay searchable or signed. For a scan, read the [image-mode warning](USER_GUIDE.md#compress-pdf) before opting in. Verify page count, legibility and text search afterward.

### Text search, form fields or links disappeared

Return to the original. Leave **Allow image-based compression if needed** off and review a new result. Image-based copies capture page appearance and can discard interactive features. Merge and split can also lose document-level features. Keep signed originals and avoid relying on the signature of an edited copy.

### A page range is rejected or changes the expected order

- Count from the first physical page, starting with 1. Include the cover when counting.
- Use commas between entries and an ordinary hyphen for ranges. For a four-page document, `3-4, 1` works. `4-3` does not. Enter `4, 3` for reverse order.
- Remove trailing commas, zeros and numbers larger than the page count. Repeated pages are included only once. See [more examples](USER_GUIDE.md#page-selection-examples).

### The browser stalls while exporting pages

Start with one page at 72 DPI. Increase to 144 DPI only after confirming it works. Divide long documents into smaller selections and download each group before changing the range. The progress bar reflects countable steps. Cancel may need to wait for an encode, document save or archive operation to finish.

## Downloads and privacy

| Problem | Recovery |
| --- | --- |
| Nothing appears after Download | Check the browser's download panel, save prompts and available storage. Use a single file first. The page cannot confirm a completed disk write. |
| WebP download stalls | Choose **Download as ZIP**, extract the archive and open the WebP in a compatible viewer. |
| A ZIP is larger than the requested size | The limit applies to each image. Review the individual statuses and extract the files if the destination accepts images only. |
| The result disappeared | Settings changes invalidate the previous result. Run the tool again. After leaving the editor, select the original file again. |
| A document still contains private information | Compression is not redaction. An unchanged file can retain all original metadata. Review a copy before sharing. |

## Local development and GitHub Pages

| Symptom | Diagnostic | Fix |
| --- | --- | --- |
| Page opens but tools do nothing | Check whether the address starts with `file://`. | Start the [local HTTP server](../README.md#try-it-locally) in the folder containing `index.html`. |
| Local address does not respond | Check that the terminal is still running the server and that the port matches the URL. | Try `python -m http.server 8001 --bind 127.0.0.1` and visit `http://127.0.0.1:8001/`. |
| Home works but PDFs fail | Open the browser's Network panel and select the practice PDF. Look for requests ending in `pdf.min.mjs` and `pdf.worker.min.mjs`. | Serve both matching modules as JavaScript from `assets/vendor/pdfjs/`. Check filename case, status codes and any missing PDF resources. |
| Assets fail on the published site | Inspect the failed request path. A leading slash can skip the repository directory. | Use relative paths and confirm files are tracked. Check the branch and root in [deployment settings](../README.md#publish-on-github-pages). |
| A change is missing after a push | Compare `git log -1 --oneline` with the latest successful deployment in [Actions](https://github.com/eragarajumanojkumar/smart-file-converter/actions). | Wait for the matching build, then reload without the browser cache. Review the workflow log for a failed build. |
| Tests cannot find Playwright or a browser | The app runs without Node.js. The test runner needs separate packages and browser paths. | Follow the [test setup](../README.md#test-the-application) in the same terminal used for the tests. Run one suite at a time. |

## Report a reproducible problem

Use [GitHub Issues](https://github.com/eragarajumanojkumar/smart-file-converter/issues). Reports are public. Copy the outline below and replace the prompts. Use a practice file whenever possible. Leave out documents, names, screenshots of personal information, passwords and private URLs.

```text
Tool and browser version
Device and operating system
Input format, approximate size and dimensions or page count
Settings, including units and page range
Steps to reproduce
Expected result
Actual result and exact error text
Whether the same issue occurs with a practice file
```
