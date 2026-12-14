# Future development

These are proposals. Version 1 has no mobile app, machine learning model, ads, payment flow or remote file processing.

## Android with Flutter and Dart

1. Create a separate Flutter project with `flutter create --platforms=android smart_file_converter`. Run `flutter doctor`, select an Android device or emulator and launch with `flutter run`. Give the production app its own application ID. Reuse requirements, sample files and acceptance tests. Browser DOM, Canvas, Blob and PDF.js code will need new implementations.
2. Build a tool directory and a shared file-picker, preview, progress, cancellation and save flow. Use Android’s document picker and create-document intent to read and write user-selected files. Keep intermediate files in app cache and clear them after export or cancellation. Use a maintained picker plugin or a platform channel and [share_plus](https://pub.dev/packages/share_plus) for file sharing.
3. Implement image compression, resizing, format conversion, passport framing and signature trimming. Evaluate the Dart [image package](https://pub.dev/packages/image) and native Android codecs for supported formats, orientation, alpha and quality control. Process heavy work in an isolate. Port the measured-byte target search with separate tests for tiny sizes and fixed photo dimensions.
4. Use the Dart [pdf package](https://pub.dev/packages/pdf) to make PDFs from images. Evaluate [Android PdfRenderer](https://developer.android.com/reference/android/graphics/pdf/PdfRenderer) for PDF to image and explicit scan compression. Render a single page at a time and release it. Select a separately reviewed PDF editor for structure-preserving compression. Preserve warnings and test text, forms, signatures and password failures.
5. Run unit tests with `flutter test`. On devices, test low memory, rotation, returning from the picker, cancellation, offline mode, ZIP export and sharing. Compare actual dimensions, page order, bytes and readability with the website's fixtures.

### Distribute a test release

- Follow the [Flutter Android release guide](https://docs.flutter.dev/deployment/android) to configure release signing. Keep keys and passwords out of Git. Back up the signing key for upgrades. Increase the version and build number in `pubspec.yaml`.
- Run `flutter build apk --release` for a universal APK in `build/app/outputs/flutter-apk/`. For smaller architecture-specific downloads use `flutter build apk --release --split-per-abi`. Test a clean install and an upgrade on real devices.
- In the app repository open **Releases → Draft a new release**. Create a version tag, describe changes and attach signed APKs with architecture labels and SHA-256 checksums. Publish the release and download it again to verify the checksum and installation. See [GitHub Releases](https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository).
- Consider Google Play separately after reviewing developer registration, store policies and data disclosures.

## Optional browser AI and image improvements

Keep image and PDF processing independent of any model. Put experiments in separate modules loaded only after opt-in. Benchmark download size, RAM, latency, accessibility and false detections on lower-end phones. Verify model and runtime redistribution terms independently before bundling assets.

- Trial [Tesseract.js](https://tesseract.projectnaptha.com/) for local OCR on rendered document pages. Host language data locally and let users correct extracted text.
- Evaluate [MediaPipe face detection for web](https://ai.google.dev/edge/mediapipe/solutions/vision/face_detector/web_js) for an optional initial passport crop. Require preview and manual adjustment. Do not identify people or promise official compliance.
- Compare small segmentation models for background removal and conventional edge detection for document cropping. Add adjustable denoising and image enhancement with a before/after preview.
- Start compression recommendations with a few measured sample encodes. Only consider a model if it improves results in a reproducible benchmark.

## Optional commercial features

Keep the core conversion functions independent of plan or billing logic. Recheck the [hosting policy](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) and move to a suitable host before launching a commercial service. Revisit privacy, consent, security and retention before making any change.

Potential experiments include AdSense on informational pages, paid high-volume batch processing, advanced local photo tools, an ad-free plan and controlled business workflows. Keep third-party scripts away from file editors. Real subscriptions would need a separate trusted backend for entitlements, payments and access control. Any remote processing would need explicit consent, revised disclosures and a deletion policy.
