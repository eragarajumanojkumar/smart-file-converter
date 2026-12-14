# Smart File Converter user guide

[Project home](../README.md) · [Open all tools](https://eragarajumanojkumar.github.io/smart-file-converter/#tools) · [Troubleshooting](TROUBLESHOOTING.md) · [Privacy](../PRIVACY.md)

The converter works in the current browser tab. Pick a tool, select files, adjust the settings and save your result. On a phone, scroll below the file preview for settings. **Download before switching tools, refreshing or changing settings.** The page clears the previous result when you make a change.

## Choose a tool

| I need to… | Use |
| --- | --- |
| Meet a maximum size in KB or MB | [Compress Image](#compress-image) or [Compress PDF](#compress-pdf) |
| Change width and height or scale a photo | [Resize Image](#resize-image) |
| Switch between JPG, PNG and WebP | [Convert Image](#convert-image) |
| Meet both a size limit and exact dimensions | [Passport Photo Maker](#passport-photo-maker) or [Signature Resizer](#signature-resizer) |
| Shrink several photos at once | [Bulk Image Compressor](#bulk-image-compressor) |
| Combine photos or scans into a single document | [Image to PDF](#image-to-pdf) |
| Turn selected pages into pictures | [PDF to Image](#pdf-to-image) |
| Combine documents in order | [Merge PDF](#merge-pdf) |
| Keep, reorder or separate specific pages | [Split PDF](#split-pdf) |

## Practice files

Download the [landscape JPG](examples/ridgeline.jpg) and the [four-page PDF](examples/four-pages.pdf) to follow the examples. If GitHub previews a file, use **Download raw file**. In a local copy of the repository both files are in `docs/examples/`. The samples contain only generated artwork and numbered practice pages.

## Compress Image

**Example goal** · Make the landscape JPG small enough for a 50 KB limit.

1. [Open Compress Image with 50 KB selected](https://eragarajumanojkumar.github.io/smart-file-converter/#compress-image?kb=50).
2. Click **Choose file** and select `ridgeline.jpg`, or drag the JPG into the drop area.
3. Check that **Maximum file size** reads **50** and the unit is **KB**. Leave **Output format** on **Same as original**.
4. Select **Compress Image**. Compare the original and result, especially the fine edges of the trees.
5. Select **Download**. Open `ridgeline-compressed.jpg` and check its dimensions and file size.

![Compression result for the practice JPG showing two previews, an 84.4 percent reduction and a 49,796-byte download](images/image-result.png)

This Chrome run reduced the file from 318,875 to 49,796 bytes and kept all 1440 × 900 pixels. A different browser can produce a different size. The **quality setting** describes the encoder input. Judge appearance by opening the actual download at full size.

For a different limit, choose **Custom size**, enter the amount and select KB or MB. **Compress Again** lets you try different settings with the same original. If the image already fits and you keep its format, the converter can return the original bytes.

### Read the size message

| Message | Meaning | Next step |
| --- | --- | --- |
| Within target | Actual bytes are at or below the selected maximum. | Check the receiving site's dimension, format and minimum-size rules too. |
| Target missed | None of the attempted outputs fit. | Review the smallest candidate before downloading. Try another allowed format or reduce dimensions if permitted. |
| The original already fits | No new encoding was needed. | Use the original unless another requirement calls for a change. |
| The original was the smallest file | Rewriting the file did not improve its size. | Avoid repeatedly compressing the same result. Try another allowable setting on the original. |

The app uses 1 KB = 1,024 bytes and 1 MB = 1,024 KB. A 50 KB target allows **51,200 bytes**. If a portal requires **strictly below 50,000 bytes**, try **48 KB** (49,152 bytes) and check the exact output. A maximum does not guarantee a minimum. The converter never adds filler.

## Resize Image

[Open Resize Image](https://eragarajumanojkumar.github.io/smart-file-converter/#resize). Select a file, then choose a preset or enter width and height in whole pixels. For a proportional change, enter **50** in **Scale original (%)** to halve both original sides. The practice image becomes **720 × 450**.

**Maintain aspect ratio** links the two dimension fields using the current frame's ratio. To enter two independent values, clear the checkbox and edit both. The frame setting controls how the picture fits inside those dimensions.

| Frame option | Example with a landscape picture in a square |
| --- | --- |
| Fit entire image with padding | Keeps both sides of the landscape. Space appears above and below it. |
| Crop to fill | Fills the square and cuts the sides. Move the horizontal slider to keep the important area. |

Check **Frame preview**, choose the output format and select **Resize Image**. If you also need an exact pixel frame and maximum KB, use the photo maker directly to avoid a second resizing pass.

## Convert Image

[Open Convert Image](https://eragarajumanojkumar.github.io/smart-file-converter/#convert). Choose a JPG, PNG or WebP, then select a different format. Pick image quality where available and select **Convert Image**.

- **JPG** suits many photos. It cannot preserve transparency. Pick the background color to fill transparent areas.
- **PNG** can keep transparency and sharp edges. File size can increase. The quality selector disappears for PNG.
- **WebP** can keep transparency. Check that the destination accepts WebP before using it.

Changing an extension by hand leaves the file contents unchanged. Use the tool to create the new format. Work with still images because an animated input can lose its animation.

## Passport Photo Maker

[Open the custom photo editor](https://eragarajumanojkumar.github.io/smart-file-converter/#passport?custom=1). Check the application notice for the accepted format, dimensions, maximum size and framing requirements. The presets are examples.

1. Choose a photo. Enter the required width and height. Clear **Maintain aspect ratio** first if editing one field changes the other unexpectedly.
2. Choose **Crop to fill**. Use zoom and the position controls to keep the required area inside the frame. If a slider has no effect, there may be no excess image on that axis.
3. Enter the maximum file size and choose the required output format. Background color fills transparent areas. It cannot erase an existing background.
4. Choose **Create Photo**. Compare the result with every requirement, including face position and image clarity.

A fixed frame stays at the specified dimensions. If the result misses the limit, the editor reports it instead of silently changing the pixel size.

## Signature Resizer

[Open Signature Resizer at 20 KB](https://eragarajumanojkumar.github.io/smart-file-converter/#signature?kb=20). Select the signature image, then inspect **Trim white space** in the preview. Turn trimming off if faint strokes disappear. For a wide frame, use **Fit entire image with padding** to preserve the ends of the signature.

Choose the required dimensions, maximum size and JPG or PNG. Select **Resize Signature** and open the download at full size. Check the first and last strokes and the space around the signature. Avoid sharing signatures in public bug reports.

## Bulk Image Compressor

[Open Bulk Image Compressor](https://eragarajumanojkumar.github.io/smart-file-converter/#bulk). Select multiple files or add more with **Add files**. Use the trash icon to remove one entry. **Clear all files** empties the list.

Choose one limit and the output format, then select **Compress Images**. A 100 KB target applies to **each image**. Check every status, including warnings, before selecting **Download all as ZIP**. The archive can be larger than 100 KB and can include images that missed their targets. Repeated filenames receive numeric suffixes.

## Compress PDF

[Open Compress PDF](https://eragarajumanojkumar.github.io/smart-file-converter/#compress-pdf). Keep a separate copy of the original, especially for signed or interactive documents. Any PDF edit can invalidate a digital signature.

1. Choose the PDF and verify its page count. Select the compression level first. It sets a suggested maximum. Editing the maximum switches to **Custom target size**.
2. Leave **Allow image-based compression if needed** unchecked for the first pass. Select **Compress PDF**. The converter tries to reduce document overhead while keeping the text.
3. If a scan still exceeds the limit, review the warning before enabling the optional image pass. The converter uses it only when the earlier result misses the target.
4. Download, count the pages, enlarge small print and search for a known word. Check links, annotations and form fields if you rely on them.

> [!WARNING]
> An image-based copy can lose searchable and selectable text, hyperlinks, interactive forms and annotations. It can also reduce readability. Keep the source if you need those features.

## Image to PDF

[Open Image to PDF](https://eragarajumanojkumar.github.io/smart-file-converter/#image-pdf). Add one or more images. Each becomes one page in list order.

1. Use the up and down arrows to order the pages. Remove duplicates with the trash icon.
2. Choose **A4** or **Letter** and select portrait or landscape. **Fit to image size** instead follows each image's dimensions, so the orientation control is hidden.
3. Choose a margin and quality. Transparent pixels become white when the app encodes each image as JPG.
4. Enter a filename, select **Create PDF** and download it. Check the page order and that no important edges were lost.

## PDF to Image

[Open PDF to Image](https://eragarajumanojkumar.github.io/smart-file-converter/#pdf-image). Use the four-page sample, enter `2, 4`, select PNG and choose **144 DPI**. Select **Convert Pages**. Expect two images, one for each selected page, each **864 × 1152 px** for this sample. Download either image or the ZIP.

Leave the page field blank for all pages. Choose 72 DPI for small previews and increase the resolution for fine print. Doubling DPI produces about four times as many pixels. Lower it or select fewer pages if the browser runs short of memory.

## Merge PDF

[Open Merge PDF](https://eragarajumanojkumar.github.io/smart-file-converter/#merge). Choose at least two PDFs. Move whole documents up or down, give the combined file a name and select **Merge PDF**. The pages inside each document keep their order. To change the order of individual pages, first use **Split PDF** with a custom page list.

After downloading, check the first and last page of each input at the boundaries. Verify form fields and bookmarks separately because document-level features may not carry across.

## Split PDF

**Example goal** · Make a three-page document containing pages 3, 4 and 1, in that order.

1. [Open Split PDF](https://eragarajumanojkumar.github.io/smart-file-converter/#split) and choose [four-pages.pdf](examples/four-pages.pdf).
2. Leave **Save each page as a separate PDF** unchecked. Enter `3-4, 1`.
3. Select **Split PDF** and download the result. Open it and check the large labels **03**, **04**, **01**.
4. To create separate documents, return to settings, check the separate-pages box and run the tool again. Choose the ZIP option for a single download.

![Split PDF with the four-page sample, the separate-pages box clear and the page list set to 3-4, 1](images/split-settings.png)

### Page selection examples

The same rules apply to PDF to Image. Numbers refer to positions starting at 1, even if a printed page number differs.

| Entry for a four-page file | Output |
| --- | --- |
| Blank | 1, 2, 3, 4 |
| `2` | 2 |
| `1-3, 2, 4` | 1, 2, 3, 4. Repeated pages appear once. |
| `4, 2, 1` | 4, 2, 1 |
| `4-2`, `0`, `5` or `1,` | Invalid. Use ascending ranges and valid page numbers without a trailing comma. |

[Back to the tool list](#choose-a-tool) · [Resolve a problem](TROUBLESHOOTING.md) · [Technical details](DEVELOPER_GUIDE.md)
