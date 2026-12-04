// ---------------------------------------------------------------------------
// Description   : Check Word output through the conversation export flows.
// Context       : ChatGPT Markdown Export browser regression suite.
// Author        : Greg Tate & coding agent
// Last Modified : 2026-12-04
// Revision History:
//   2026-12-04 - Check Word structure, fidelity, assets, and export packaging.
// ---------------------------------------------------------------------------
(async () => {
  // Use a synthetic transcript, including a branch and known downloadable assets.
  const result = document.getElementById("results");
  const checks = [];
  const assert = (valid, label) => {
    if (!valid) throw new Error(label);
    checks.push(`PASS: ${label}`);
  };
  const code = "  echo \"<test>&\" 😀\n\tprintf 'keep exact spacing'";
  const source = [
    "## Result",
    "**Bold** and *italics*, with `inline` and [source](https://example.com/?a=1&b=2).",
    "3. One\n   - Nested\n4. Two",
    "| Name | Value |\n| --- | --- |\n| Row | 23 |",
    "```bash\n" + code + "\n```",
    "![Screenshot](https://example.com/capture.png)",
    '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="80" viewBox="0 0 160 80"><rect width="160" height="80" fill="#1b3a6b"/><text x="16" y="44" fill="white">Flow</text></svg>',
    "![Broken image](https://example.com/missing.png)",
    "[Download](sandbox:/mnt/data/facts & figures.txt)"
  ].join("\n\n");
  const message = (id, parent, role, text) => ({
    parent, message: { id, author: { role }, content: { content_type: "text", parts: [text] } }
  });
  const conversation = {
    id: "word-fixture", title: "Word #1: test", create_time: 1720000000, current_node: "answer",
    mapping: {
      question: message("question", null, "user", "Question first"),
      answer: message("answer", "question", "assistant", source),
      alternate: message("alternate", "question", "assistant", "Alternate only")
    }
  };
  conversation.mapping.question.children = ["answer", "alternate"];
  conversation.mapping.question.message.metadata = {
    attachments: [{ name: "facts & figures.txt", url: "https://example.com/attachment.txt" }]
  };
  const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a9ioAAAAASUVORK5CYII=";
  const options = { format: "docx", files: false, checksums: true };
  const downloads = [];
  const storage = {};
  let listener;
  let apiUnavailable = false;
  const api = {
    runtime: {
      onMessage: { addListener(fn) { listener = fn; } },
      async sendMessage({ url }) {
        if (url?.endsWith("/capture.png")) return { ok: true, type: "image/png", data: png };
        if (url?.endsWith("/attachment.txt")) return { ok: true, type: "text/plain", data: btoa("Companion data") };
        return { ok: false, error: "Fixture asset is unavailable." };
      }
    },
    storage: {
      local: {
        async get(key) { return { [key]: storage[key] }; },
        async set(values) { Object.assign(storage, values); }
      }
    }
  };

  // Read stored ZIP entries so assertions inspect the exported document itself.
  async function entries(blob) {
    const data = blob instanceof Uint8Array ? blob : new Uint8Array(await blob.arrayBuffer());
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    const parts = new Map();
    const decoder = new TextDecoder();
    for (let offset = 0; view.getUint32(offset, true) === 0x04034b50;) {
      const nameSize = view.getUint16(offset + 26, true);
      const start = offset + 30 + nameSize + view.getUint16(offset + 28, true);
      const end = start + view.getUint32(offset + 18, true);
      const name = decoder.decode(data.subarray(offset + 30, offset + 30 + nameSize));
      parts.set(name, data.subarray(start, end));
      offset = end;
    }
    return parts;
  }
  const text = (parts, name) => new TextDecoder().decode(parts.get(name));

  try {
    // Exercise production handlers with synthetic responses and captured downloads.
    const sourceCode = await (await fetch("../src/content.js")).text();
    const instrumented = sourceCode
      .replace("const api = globalThis.browser ?? globalThis.chrome;", "const api = testApi;")
      .replace("function download(filename,blob){", "function browserDownload(filename,blob){")
      .replace(/\}\)\(\);\s*$/, "expose({exportAll, defaultExportOptions});})();");
    const mockFetch = async (url) => {
      if (url === "/api/auth/session") return Response.json({});
      if (!apiUnavailable && url === "/backend-api/conversation/word-fixture") return Response.json(conversation);
      return new Response(null, { status: 404 });
    };
    let core;
    new Function("testApi", "fetch", "download", "expose", instrumented)(
      api, mockFetch, (name, blob) => downloads.push({ name, blob }), (value) => { core = value; }
    );
    const query = new URLSearchParams(location.search);
    history.replaceState(null, "", "/c/word-fixture");
    const request = (type, extra) => new Promise((resolve) => listener({ type, ...extra }, null, resolve));
    const current = await request("cgx-export-current", { options });
    assert(current.ok && current.word && !current.sourceFallback, "Current conversation uses the Word download handler");
    assert(/^\d{4}-\d{2}-\d{2} - Word #1_ test\.docx$/.test(downloads[0].name), "Standalone filename uses conversion date and a recognizable title");
    const sample = downloads.shift().blob;
    assert(sample.type === CGXWord.mime, "Standalone download has the Word content type");
    // Expose a reusable sample without writing any personal conversation data.
    const anchor = document.getElementById("sample");
    anchor.href = URL.createObjectURL(sample);
    anchor.download = "word-export-fixture.docx";
    anchor.hidden = false;
    if (query.has("save")) {
      const bytes = new Uint8Array(await sample.arrayBuffer());
      const data = document.createElement("template");
      data.id = "fixture-package";
      data.innerHTML = btoa(String.fromCharCode(...bytes));
      document.body.append(data);
    }
    const word = await entries(sample);
    const xml = text(word, "word/document.xml");
    const parsed = new DOMParser().parseFromString(xml, "application/xml");
    const wordNS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
    const content = [...parsed.getElementsByTagNameNS(wordNS, "t")].map((node) => node.textContent);
    assert(!parsed.querySelector("parsererror") && content.indexOf("Question first") < content.indexOf("Result") && !content.includes("Alternate only"), "Main transcript is valid XML and preserves the active branch and turn order");
    assert(content.includes('  echo "<test>&" 😀') && content.includes("printf 'keep exact spacing'") && xml.includes("<w:tab/>"), "Code whitespace, punctuation, and Unicode survive conversion");
    assert(xml.includes('<w:pStyle w:val="Heading2"/>') && xml.includes("<w:b/>") && xml.includes("<w:i/>") && xml.includes('w:rStyle w:val="InlineCode"'), "Headings and inline emphasis use editable Word styles");
    assert(xml.includes("<w:tblHeader/>") && content.includes("23") && xml.includes('w:fill="EAF2FD"'), "Data headers repeat and user turns keep distinct editable cards");
    assert(xml.includes("<w:numPr>") && text(word, "word/numbering.xml").includes('w:startOverride w:val="3"') && xml.includes('w:ilvl w:val="1"'), "Lists use native Word numbering with start and nesting preserved");
    const rels = text(word, "word/_rels/document.xml.rels");
    assert(rels.includes("https://example.com/?a=1&amp;b=2") && rels.includes("https://chatgpt.com/c/word-fixture"), "Word hyperlinks preserve citation targets and the source conversation");
    assert(word.has("word/media/image1.png") && xml.includes('descr="Screenshot"') && xml.includes("Image unavailable: Broken image") && current.imageFailures === 1, "Images embed with alternative text and report unavailable assets");
    assert(word.has("word/media/image2.png") && xml.includes('descr="Diagram"'), "SVG-only diagrams become portable PNG images inside Word");
    assert(xml.includes('<w:pgSz w:w="12240" w:h="15840"/>') && text(word, "word/styles.xml").includes("JetBrains Mono"), "The package uses the transcript page setup and code font");

    // Verify ZIP entry links for selected/history exports and alternate branches.
    const selection = { accounts: [], items: [{ id: conversation.id, title: conversation.title }], projectsIndex: [] };
    const batch = await core.exportAll(core.defaultExportOptions({ ...options, branches: true, json: true, files: true }), selection);
    const archive = await entries(downloads.shift().blob);
    const branch = [...archive.keys()].find((name) => name.includes("/branches/") && name.endsWith(".docx"));
    assert(batch.word && batch.count === 1 && Boolean(branch) && text(await entries(archive.get(branch)), "word/document.xml").includes("Alternate only"), "Batch export writes each alternate branch as its own Word file");
    const main = [...archive.keys()].find((name) => name.endsWith(".docx") && name !== branch);
    const branchRels = text(await entries(archive.get(branch)), "word/_rels/document.xml.rels");
    assert(branchRels.includes("../files/001-facts%20%26%20figures.txt") && [...archive.keys()].some((name) => name.endsWith("/files/001-facts & figures.txt")), "Attachments remain accessible from separate branch documents");
    const manifest = JSON.parse(text(archive, "manifest.json"));
    assert(manifest.files.some((file) => file.path === main && file.sha256) && text(archive, "index.html").includes("Word%20%231_%20test.docx"), "Batch manifest and index address the actual Word file");
    assert([...archive.keys()].some((name) => name.endsWith("/raw.json")) && ![...archive.keys()].some((name) => name.includes("/images/")), "Batch archive preserves optional raw data without duplicating embedded images");
    assert(storage["cgx-word-export-index"] && !storage["cgx-export-index"], "Word history maintains its own incremental index");

    // The fallback document must identify the narrower source scope.
    const visible = document.createElement("article");
    visible.dataset.messageAuthorRole = "user";
    visible.textContent = "Visible only";
    document.body.append(visible);
    apiUnavailable = true;
    const fallback = await request("cgx-export-current", { options: { ...options, images: false } });
    const fallbackDoc = text(await entries(downloads.shift().blob), "word/document.xml");
    assert(fallback.ok && fallback.sourceFallback && fallbackDoc.includes("Open page only") && fallbackDoc.includes("Visible only"), "DOM fallback discloses its scope in the response and the Word document");

    result.textContent = checks.join("\n") + `\n\n${checks.length} checks passed.`;
  } catch (error) {
    result.textContent = checks.join("\n") + `\nFAIL: ${error.stack}`;
  }
})();
