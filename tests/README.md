# Browser regression checks

These checks exercise the bundled renderer and export functions in a browser. They use local fixtures and a stub extension API.

## Run the checks

1. Serve the repository root through a local HTTP server.
2. Open the [SVG and legend checks](svg-diagrams.html).
3. Open the [rich-document checks](rich-content.html).
4. Confirm that each page reports a passing check count and no failure.

The pages load the repository's JavaScript directly. They do not require an installed extension or a connection to ChatGPT. The harnesses instrument private helpers for testing; that instrumentation is not included in extension builds.

## Optional local fixtures

The ignored troubleshooting folder can contain additional supplied-source fixtures:

- `troubleshooting/svg-source-fixtures.json`: a JSON array containing the two original HCX SVG templates used by the SVG regression suite.
- `troubleshooting/rich-source-fixtures.json`: the supplied rich-document answer as a JSON string or array of strings.

These files contain source excerpts rather than complete conversation dumps. They remain outside version control. Their absence skips the supplied-source checks while retaining the portable checks.

## Coverage

The SVG suite covers template expansion, geometry, styling, sanitization, browser capture, legends, citation labels, and packaged image references.

The rich-document suite covers writing blocks, document-level loops, conditional state diagrams, component layout, palette values, literal code, Markdown variants, ordered lists, and Joplin export options. Renamed-data fixtures check that rendering follows the grammar rather than particular example labels.
