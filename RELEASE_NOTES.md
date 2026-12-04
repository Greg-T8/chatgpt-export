# Release notes

## 0.6.71 (2026-12-04)

### Changed

- Convert paired `CodeBlock` components to fenced code blocks.
- Render supported object-backed checklists as static snapshots.

### Validation

- A focused parser check passed for the reported checklist pattern. Browser regression checks and a live export remain unverified.

## 0.6.70 (2026-12-04)

### Added

- Export editable Word transcripts from the toolbar or conversation picker. The extension creates documents locally using the dumpme Word design.
- Embed available images, preserve links, tables, lists, code, and turn boundaries, and identify unavailable images in the transcript.
- Export alternate branches as separate documents. Batch exports and exports with companion files use ZIP archives.

### Fixed

- Preserve spaces between adjacent inline components and preserve code-block tabs in Word exports.

### Validation

- Headless Chrome passed 18 Word, 78 rich-content, and 67 SVG regression checks using local fixtures. The packaged popup's Word actions passed with a stubbed extension API.
- Microsoft Word opened a synthetic document and exported it to PDF. A live ChatGPT export and visual inspection of the rendered document remain unverified.

### Limitations

- If the conversation API is unavailable, the Word export uses the open page and identifies that limited scope in the document.
- Available fonts affect the final appearance. Unavailable images are marked in the document.

## 0.6.68 (2026-12-03)

### Changed

- Recover unsupported rich-content fragments independently so neighboring prose and supported components remain rendered.
- Extend diagnostics with bounded issue scope, category, and component summaries. Rich-render diagnostics omit source text and are included in the export diagnostic log when applicable.
- Render supported chart data as a static table when the chart component itself cannot be rendered.

### Validation

- Browser regression checks passed: 74 rich-content checks and 67 SVG checks.
- Local replay of supplied conversations verified component, chart, and diagram recovery while preserving surrounding content. A live export with version 0.6.68 remains unverified.

### Limitations

- The renderer supports a bounded markup and expression subset; unsupported constructs may remain in explicit fallback form.
- The separate HTTP 403 failures for document page-image downloads remain unresolved.

## 0.6.67 (2026-12-03)

### Fixed

- Keep Markdown tables intact when cells contain styled text components. Preserve status colors in HTML and HTML-enabled Markdown.
- Resolve supported source link bindings when an exact URL is available. Preserve the label and mark the link unavailable when it cannot be resolved uniquely.
- Render column and badge components, filled check icons, and network icons. Unknown icons use a compact fallback in HTML.
- Render favicon components as neutral local site symbols. Preserve their adjacent source links without guessing an icon URL.
- Make explicit, safe HTTP and HTTPS Markdown links clickable in user messages while retaining other user text as literal content.

### Validation

- Browser regression checks passed: 68 rich-content checks and 67 SVG checks.
- Local replays of supplied conversations verified the affected tables, links, icons, and diagrams. A live export with version 0.6.67 remains unverified.

### Limitations

- Site symbols are generic, not branded favicons. An unresolved source binding retains its label but has no link.
- The separate HTTP 403 failures for document page-image downloads remain unresolved.

## 0.6.66 (2026-12-02)

### Changed

- Replace separate SVG-only expansion and component-flattening paths with shared expression, template, and component parsers in [rich-content.js](src/rich-content.js).
- Expand complete document templates before extracting SVG assets. Loops around cards or diagrams retain their variable scope and generate every state.
- Replace the older `Array.from(...)` summary shortcuts with explicit preservation of unsupported source. The renderer does not match example labels, diagram names, or domain-specific field names.

### Fixed

- Render XML-style writing blocks as document containers, preserving Markdown headings, lists, front matter, and literal code. Legacy writing syntax uses the same renderer.
- Render card, row, box, text, caption, title, list, and supported icon components structurally. Dynamic palette colors and descriptions remain visible.
- Support bounded conditional branches, ternary expressions, boolean logic, comparisons, and arithmetic through the shared template grammar.
- Preserve fenced and inline code during template evaluation. Literal SVG examples remain code instead of becoming diagram assets.
- Normalize component indentation without turning later generated headings into code. Preserve significant indentation in ordinary Markdown.
- Load the shared parser in both manifest-based and popup-based page injection.

### Validation

- All 120 browser checks passed in headless Chrome with local fixtures: 77 SVG/legend checks and 43 rich-document checks.
- The supplied answer retains its complete writing block, all seven palette swatches and descriptions, and all three recovery-state diagrams. It produces five SVG and five PNG files.
- Renamed variables, object fields, labels, and colors use identical parsing rules in regression fixtures.
- Checks cover HTML, pure Markdown, Markdown with HTML, ordered lists, and Joplin export options.
- Writing-block and palette/state previews were rendered and visually inspected. A live export with 0.6.66 remains unverified.

### Limitations

- The renderer implements a bounded markup and expression subset. It does not execute arbitrary JavaScript or reproduce every ChatGPT component.
- Unsupported outer templates preserve their original source with an explicit fallback. Unknown components retain literal content.
- The separate HTTP 403 failures for document page-image downloads remain unresolved.

## 0.6.65 (2026-12-02)

### Fixed

- Balance nested legend rows instead of stopping at the first closing row. Include the disconnected marker and caption in the same diagram asset as the active-path entry.
- Replace a partially generated legend without adding a second legend area to the SVG bounds.
- Display source attribution or domain labels for source-component citations. Preserve full article titles as link title metadata and keep the original URLs.
- Preserve quoted error messages in ordinary conversation prose. An error quoted in a cited article's title is not an exporter error.

### Validation

- All 77 browser regression checks passed in headless Chrome with local fixtures.
- Nested-row checks cover both legend entries, packaged SVG and PNG output, and the absence of disconnected captions in separate body paragraphs.
- Citation checks verify concise visible labels, quoted title metadata, unchanged links, and preservation of actual error text in conversation prose.
- Both SVG and PNG legend previews were rendered and visually inspected. A live export with 0.6.65 remains unverified.

## 0.6.64 (2026-12-02)

### Fixed

- Treat a supported legend row immediately after an SVG as part of the diagram asset. Preserve its labels and symbols instead of flattening captions into separate paragraphs.
- Draw supported dot, box, and cross markers with their semantic colors. Center legend entries on a shared horizontal baseline below the diagram.
- Extend SVG and PNG dimensions to include the legend without clipping.
- Include adjacent legends in browser-captured SVGs before rasterization.
- Preserve diagram and legend associations when text parts are joined for rendering.

### Added

- Include legend labels in image alternative text for HTML and Markdown.
- Add checks for legend colors, alignment, duplicate prevention, split text parts, SVG packaging, and PNG bounds.

### Validation

- All 70 browser regression checks passed in headless Chrome with local diagram fixtures.
- SVG and PNG previews of the HCX diagram with the reported legend were rendered and visually inspected. The previews use the latest exported SVG assets and a representative legend row with the reported labels and symbols.
- The export function packages a standalone SVG containing both legend labels. Its PNG has the extended height required for the legend.
- A live export with 0.6.64 remains unverified. Legend capture supports adjacent rows composed of captions or text and supported box or icon markers.

## 0.6.63 (2026-12-02)

### Fixed

- Resolve supported SVG source templates when rendered browser diagrams cannot be captured.
- Expand literal arrays and object arrays, including nested loops and optional loop indexes. Resolve own properties, numeric arithmetic, parentheses, and scalar substitutions.
- Normalize SVG presentation attributes such as `fillOpacity`, `fontSize`, `textAnchor`, and `strokeDasharray` to standard SVG attribute names.
- Prepare diagram assets on the exported conversation branch before message rendering, independently of browser message matching.
- Give source-rendered SVG files explicit dimensions, a readable text color, and a default font.

### Added

- Generate SVG assets and PNG copies from supported source templates, with SVG retained if rasterization fails.
- Report source resolution counts in `diagram.source` diagnostic events.
- Bound template input, expression operations, array sizes, nesting, loop expansion, and output size. Function calls, global access, and prototype access are unsupported. The parser does not execute conversation source as JavaScript.

### Validation

- All 59 browser checks passed in headless Chrome with the two supplied HCX source templates. The portable suite includes 46 checks without the optional local fixtures.
- The first supplied diagram produces 10 rectangles and 18 positioned labels. The MON diagram produces seven rectangles and 14 positioned labels.
- The export function packages both supplied diagrams as two SVG files and two PNG files with no diagram image failures. HTML and Markdown reference the packaged assets.
- SVG and PNG previews of both supplied templates were rendered and visually inspected.
- The supplied templates are stored only in the ignored local troubleshooting folder. Conversation data is not added to the regression suite.

### Limitations

- Source rendering supports a restricted template subset. Arbitrary JavaScript, function calls, and unsupported component syntax still require a usable rendered capture or produce an unavailable notice.
- Live browser export with 0.6.63 remains unverified. The source fallback and export function were checked directly against the supplied SVG templates.
- The separate HTTP 403 failures for document page-image downloads remain unresolved.

## 0.6.62 (2026-12-02)

### Fixed

- Discover diagram answers through unique prose when the page has no legacy assistant role attributes.
- Scope discovered answers to nearby diagrams without selecting an entire page or accepting ambiguous matches.
- Process discovered answer bindings directly instead of querying the legacy selector again during capture.
- Search accessible frames and open shadow roots during answer discovery and SVG capture.

### Added

- Report prose discovery counts, usable anchors, accessible DOM trees, page SVG counts, and inaccessible frames in binding diagnostics.
- Add regression fixtures with no role attributes, anonymous answer containers, duplicate prose, open shadow roots, and accessible frames.

### Validation

- The affected conversation's 0.6.61 log reports two answers containing SVG source, zero assistant elements matching the legacy selector, and zero matched answers.
- All 32 browser regression checks passed in headless Chrome, including diagram export with zero legacy assistant role attributes and custom answer elements.
- The live ChatGPT layout remains unverified. Closed shadow roots and cross-origin frames remain inaccessible through DOM capture.

## 0.6.61 (2026-12-02)

### Fixed

- Check nested message IDs before turn wrapper IDs when matching browser content to API messages.
- Match unique prose on the active conversation branch when browser and API message IDs differ. Skip ambiguous matches.
- Unwrap conversation API responses before binding diagrams and citations.
- Remove remaining diagram legend row tags from exported prose.
- Clarify that an unavailable diagram means the exporter found no complete SVG source or matching rendered diagram.

### Added

- Report browser message matching counts in `diagram.binding` diagnostic events.
- Report SVG candidate counts, small SVGs, foreign objects, and inaccessible frames in `diagram.capture` diagnostic events.

### Validation

- All 23 browser regression checks passed in headless Chrome, including the complete message binding, capture, and rendering path with a wrapped API response.
- The affected conversation's 0.6.60 diagnostic log contains no diagram capture events. It does not establish which matching or accessibility condition prevented capture.
- A live export from that conversation with 0.6.61 remains unverified.

## 0.6.60 (2026-12-02)

### Fixed

- Preserve SVG text elements during rich component processing so diagram labels retain their positions.
- Preserve safe SVG attributes for transparency, dashed lines, fonts, alignment, gradients, clipping, and markers.
- Remove diagram card markup from exported prose.

### Added

- Capture accessible, rendered SVG diagrams from the open conversation and associate them with their message source.
- Preserve computed presentation styles so captured diagrams do not depend on ChatGPT's stylesheet.
- Save SVG assets and PNG copies when rasterization succeeds and image saving is enabled. HTML previews use PNG when available and link to the SVG asset. Markdown references the PNG copy or the SVG asset.
- Show an explicit notice for unresolved diagram templates instead of exporting distorted shapes.
- Record diagram capture counts in diagnostic logs.
- Add a [browser regression fixture](tests/svg-diagrams.html) for rendering, capture, rasterization, and SVG sanitization.

### Validation

- All 14 browser regression checks passed in headless Chrome.
- JavaScript syntax checks, editor diagnostics, and whitespace checks passed.
- A live export from the affected ChatGPT conversation remains unverified.

### Limitations

- Rendered capture requires accessible SVG content in the open conversation. Cross-origin frames, diagrams that have not rendered, and ambiguous diagram counts cannot be captured through this path.
- Conversations exported without rendered browser content can use complete static SVG source. Dynamic templates require a matching rendered capture.
- PNG generation can fail independently of SVG capture. The SVG asset remains available in that case.
- The separate HTTP 403 failures for document page-image downloads remain unresolved.

### Try the update

1. Reload the updated unpacked extension in your browser's extension manager.
2. Refresh the ChatGPT conversation.
3. Wait for its diagrams to render.
4. Export with **Save images** enabled.
5. Open the exported HTML and compare its diagram labels, geometry, and styling with ChatGPT.
## 0.6.69 (2026-12-04)

- Preserve inline rich components within Markdown table rows across HTML and Markdown exports.
- Local renderer replay preserved all seven rows in the supplied conversation source. Browser regression suites and a live extension export remain unverified.

