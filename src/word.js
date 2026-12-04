// ---------------------------------------------------------------------------
// Description   : Write editable Word transcripts from rendered conversations.
// Context       : ChatGPT Markdown Export; Agent Toolkit dumpme Word design.
// Author        : Greg Tate & coding agent
// Last Modified : 2026-12-04
// Revision History:
//   2026-12-04 - Generate styled DOCX packages in the browser.
// ---------------------------------------------------------------------------
(() => {
  // Use the dumpme Word mapping and Google Workspace design palette.
  const mime = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  const wordNS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
  const relNS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const pkgNS = "http://schemas.openxmlformats.org/package/2006";
  const declaration = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const pageWidth = 9360;
  const pageHeight = 12960;
  const color = {
    navy: "1B3A6B", ink: "1B2A41", teal: "0B7A75", body: "24303F", meta: "5F6B7A",
    note: "1D5FBF", noteTint: "EAF2FD", plum: "8E2F5E", code: "F1F3F5",
    band: "F4F7F9", border: "D5DBE1", white: "FFFFFF"
  };
  const callouts = {
    note: [color.note, color.noteTint], tip: ["276E2B", "EAF5EA"],
    warning: ["9A5B00", "FFF4DE"], important: ["B3261E", "FDECEA"],
    caution: ["B3261E", "FDECEA"], risk: ["B3261E", "FDECEA"],
    decision: ["6B3FA0", "F2ECFA"]
  };
  const sourceFont = "Source Sans 3";
  const codeFont = "JetBrains Mono";
  const blockTags = new Set([
    "ARTICLE", "ASIDE", "BLOCKQUOTE", "DETAILS", "DIV", "DL", "FIGCAPTION", "FIGURE",
    "H1", "H2", "H3", "H4", "H5", "H6", "HR", "OL", "P", "PRE", "SECTION",
    "SUMMARY", "TABLE", "UL"
  ]);
  const skippedTags = new Set(["SCRIPT", "STYLE", "TEMPLATE", "NOSCRIPT", "IFRAME"]);
  const styleIds = { user: "UserTurn", assistant: "AssistantTurn", thinking: "Thinking" };

  // Escape literal transcript text and omit only characters XML cannot store.
  function xml(value) {
    return String(value ?? "")
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uD800-\uDFFF\uFFFE\uFFFF]/gu, "")
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  // Emit native Word styles so page flow and typography remain editable.
  function font(face, size, textColor) {
    return `<w:rFonts w:ascii="${face}" w:hAnsi="${face}"/><w:color w:val="${textColor}"/><w:sz w:val="${size * 2}"/><w:szCs w:val="${size * 2}"/>`;
  }

  function style(id, name, {
    face = sourceFont, size = 11, tint = color.body, before = 0, after = 0,
    bold = false, keep = false, line = 276, outline, paragraph = ""
  } = {}) {
    const base = id === "Normal" ? ' w:default="1"' : "";
    const properties = [
      keep ? "<w:keepNext/>" : "", paragraph,
      `<w:spacing w:before="${before * 20}" w:after="${after * 20}" w:line="${line}" w:lineRule="auto"/>`,
      outline == null ? "" : `<w:outlineLvl w:val="${outline}"/>`
    ].join("");
    return `<w:style w:type="paragraph" w:styleId="${id}"${base}><w:name w:val="${name}"/><w:qFormat/><w:pPr>${properties}</w:pPr><w:rPr>${bold ? "<w:b/>" : ""}${font(face, size, tint)}</w:rPr></w:style>`;
  }

  // Share the same page, type, and component styles across all transcripts.
  const styles = [
    style("Normal", "Normal", { after: 8 }),
    style("Title", "Title", { face: "Poppins", size: 26, tint: color.navy, after: 2, bold: true, keep: true }),
    style("Subtitle", "Subtitle", { size: 14, tint: color.meta, after: 6, keep: true }),
    style("TranscriptMeta", "Transcript metadata", {
      size: 10, tint: color.meta, after: 14,
      paragraph: `<w:pBdr><w:bottom w:val="single" w:sz="16" w:space="6" w:color="${color.teal}"/></w:pBdr>`
    }),
    style("Heading1", "heading 1", { face: "Poppins", size: 18, tint: color.navy, before: 20, after: 6, bold: true, keep: true, outline: 0 }),
    style("Heading2", "heading 2", { face: "Poppins", size: 14, tint: color.teal, before: 16, after: 4, bold: true, keep: true, outline: 1 }),
    style("Heading3", "heading 3", { size: 12, tint: color.ink, before: 12, after: 4, bold: true, keep: true, outline: 2 }),
    ...[4, 5, 6].map((level) => style(`Heading${level}`, `heading ${level}`, { tint: color.meta, before: 10, after: 2, bold: true, keep: true, outline: level - 1 })),
    style("UserTurn", "User turn label", { tint: color.note, after: 4, bold: true, keep: true }),
    style("AssistantTurn", "Assistant turn label", { tint: color.meta, before: 8, after: 4, bold: true, keep: true }),
    style("Thinking", "Thinking summary label", { tint: color.meta, before: 8, after: 4, bold: true, keep: true }),
    style("ListItem", "Transcript list", { after: 4 }),
    style("TableText", "Transcript table text", { size: 10 }),
    style("TableFirst", "Transcript table first column", { size: 10, bold: true }),
    style("TableHeader", "Transcript table header", { size: 10, tint: color.white, bold: true }),
    style("CodeLine", "Code line", { face: codeFont, size: 9.5, line: 240 }),
    style("CodeCaption", "Code language", { size: 8.5, tint: color.meta, before: 6, after: 2, bold: true, keep: true }),
    style("Caption", "Caption", { size: 10, tint: color.meta, after: 4 }),
    style("Quote", "Transcript quote", { after: 8, paragraph: `<w:pBdr><w:left w:val="single" w:sz="12" w:space="8" w:color="${color.border}"/></w:pBdr>` }),
    '<w:style w:type="character" w:styleId="InlineCode"><w:name w:val="Inline code"/><w:rPr>' + font(codeFont, 10, color.plum) + '</w:rPr></w:style>',
    '<w:style w:type="character" w:styleId="Hyperlink"><w:name w:val="Hyperlink"/><w:rPr>' +
      `<w:color w:val="${color.note}"/><w:u w:val="single"/></w:rPr></w:style>`
  ].join("");

  function run(text, flags = {}, preserveLines = false) {
    const properties = [
      flags.code ? '<w:rStyle w:val="InlineCode"/>' : flags.link ? '<w:rStyle w:val="Hyperlink"/>' : "",
      flags.bold ? "<w:b/>" : "", flags.italic ? "<w:i/>" : "", flags.strike ? "<w:strike/>" : "",
      flags.code && flags.link ? `<w:color w:val="${color.note}"/>` : "",
      flags.underline || (flags.code && flags.link) ? '<w:u w:val="single"/>' : "",
      flags.vertical ? `<w:vertAlign w:val="${flags.vertical}"/>` : ""
    ].join("");
    const parts = preserveLines ? String(text).split(/(\r\n|\n|\r|\t)/) : [text];
    const content = parts.map((part) => {
      if (part === "\t") return "<w:tab/>";
      if (/^[\r\n]+$/.test(part)) return "<w:br/>";
      return part ? `<w:t xml:space="preserve">${xml(part)}</w:t>` : "";
    }).join("");
    return content ? `<w:r>${properties ? `<w:rPr>${properties}</w:rPr>` : ""}${content}</w:r>` : "";
  }

  function paragraph(body = "", id = "Normal", properties = "") {
    return `<w:p><w:pPr><w:pStyle w:val="${id}"/>${properties}</w:pPr>${body}</w:p>`;
  }

  function border(side, tint, size) {
    return `<w:${side} w:val="single" w:sz="${size}" w:color="${tint}"/>`;
  }

  function table(rows, widths, { accent, grid = false, padding }) {
    const width = widths.reduce((total, size) => total + size, 0);
    const lines = grid ? ["top", "left", "bottom", "right", "insideH", "insideV"].map((side) => border(side, color.border, 6)).join("") :
      (accent ? border("left", accent[0], accent[1]) : "");
    const margins = ["top", "left", "bottom", "right"].map((side, index) =>
      `<w:${side} w:w="${padding[index % 2]}" w:type="dxa"/>`).join("");
    return `<w:tbl><w:tblPr><w:tblW w:w="${width}" w:type="dxa"/><w:tblBorders>${lines}</w:tblBorders>` +
      `<w:tblLayout w:type="fixed"/><w:tblCellMar>${margins}</w:tblCellMar></w:tblPr><w:tblGrid>` +
      widths.map((size) => `<w:gridCol w:w="${size}"/>`).join("") + `</w:tblGrid>${rows.join("")}</w:tbl>`;
  }

  function cell(body, width, fill, { span = 1, merge = "" } = {}) {
    const grid = span > 1 ? `<w:gridSpan w:val="${span}"/>` : "";
    const vertical = merge ? `<w:vMerge w:val="${merge}"/>` : "";
    // A cell must end with a paragraph, including after any nested table.
    const content = body.endsWith("</w:p>") ? body : body + paragraph("", "TableText");
    return `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/>${grid}${vertical}<w:shd w:val="clear" w:fill="${fill}"/></w:tcPr>${content}</w:tc>`;
  }

  function card(body, width, fill, accent, weight) {
    return table([`<w:tr>${cell(body, width, fill)}</w:tr>`], [width], { accent: [accent, weight], padding: [140, 220] });
  }

  // Keep Word's page and table widths independent of the source image dimensions.
  async function decodeImage(blob) {
    const url = URL.createObjectURL(blob);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const { naturalWidth: width, naturalHeight: height } = image;
      if (!width || !height) throw new Error("Image has no dimensions.");
      const type = blob.type.toLowerCase().split(";")[0];
      if (type === "image/png" || type === "image/jpeg") {
        // Keep available native PNG and JPEG bytes rather than resampling them.
        return { blob, width, height, ext: type === "image/png" ? "png" : "jpg" };
      }
      const scale = Math.min(1, 2000 / Math.max(width, height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
      const png = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!png) throw new Error("Image could not be converted to PNG.");
      return { blob: png, width, height, ext: "png" };
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  // Use per-document state for links, numbering, drawings, and embedded parts.
  class Transcript {
    constructor(assets, { branch, embedImages, checkCancelled }) {
      this.assets = assets;
      this.branch = branch;
      this.embedImages = embedImages;
      this.checkCancelled = checkCancelled;
      this.relationships = new Map();
      this.media = new Map();
      this.lists = [];
      this.imageFailures = 0;
      this.drawingCount = 0;
    }

    relationship(type, target, external = false) {
      const key = `${type}:${target}`;
      if (!this.relationships.has(key)) {
        const id = `rId${this.relationships.size + 1}`;
        this.relationships.set(key, { id, type, target, external });
      }
      return this.relationships.get(key).id;
    }

    linkTarget(href) {
      if (this.assets.has(href) && href.startsWith("files/")) {
        // Companion files live beside the main document or above a branch.
        return (this.branch ? "../" : "") + href.toWellFormed().split("/").map(encodeURIComponent).join("/");
      }
      if (!/^(https?:\/\/|mailto:)/i.test(href)) return "";
      try {
        return new URL(href).href;
      } catch (_) {
        return "";
      }
    }

    hyperlink(body, target) {
      if (!target || !body) return body;
      const id = this.relationship("hyperlink", target, true);
      return `<w:hyperlink r:id="${id}">${body}</w:hyperlink>`;
    }

    async loadImages(roots) {
      if (!this.embedImages) return;
      const images = roots.flatMap((root) => [...root.querySelectorAll("img[src]")]);
      const sources = new Set(images.map((node) => node.getAttribute("src")));
      for (const source of sources) {
        // Consume only previously collected assets and inline raster data.
        this.checkCancelled();
        const asset = this.assets.get(source);
        try {
          let blob;
          if (asset) blob = new Blob([asset.content], { type: asset.mime });
          else if (/^data:image\/(?:png|jpeg|gif|webp);base64,/i.test(source)) blob = await (await fetch(source)).blob();
          if (!blob) continue;
          const image = await decodeImage(blob);
          const path = `media/image${this.media.size + 1}.${image.ext}`;
          const id = this.relationship("image", path);
          const bytes = new Uint8Array(await image.blob.arrayBuffer());
          this.media.set(source, { ...image, id, path, bytes });
        } catch (_) {
          // A broken image must not prevent the rest of the transcript exporting.
        }
      }
      this.checkCancelled();
    }

    image(node, width, insideLink) {
      const source = node.getAttribute("src") || "";
      const alt = node.getAttribute("alt") || "";
      const asset = this.media.get(source);
      if (!asset) {
        // Preserve the caption and source location even for an unavailable image.
        if (this.embedImages) this.imageFailures++;
        const label = `[${this.embedImages ? "Image unavailable" : "Image not embedded"}${alt ? `: ${alt}` : ""}]`;
        const target = insideLink ? "" : this.linkTarget(source);
        return this.hyperlink(run(label, { link: Boolean(target) }), target);
      }
      const id = ++this.drawingCount;
      const scale = Math.min(9525, width * 635 / asset.width, pageHeight * 635 * 0.85 / asset.height);
      const cx = Math.max(1, Math.round(asset.width * scale));
      const cy = Math.max(1, Math.round(asset.height * scale));
      return '<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0">' +
        `<wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="Image ${id}" descr="${xml(alt)}"/>` +
        '<wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>' +
        '<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic>' +
        `<pic:nvPicPr><pic:cNvPr id="${id}" name="Image ${id}"/><pic:cNvPicPr/></pic:nvPicPr>` +
        `<pic:blipFill><a:blip r:embed="${asset.id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>` +
        `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>` +
        '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>';
    }

    inline(node, context, flags = {}) {
      if (node.nodeType === 3) {
        const value = context.preserveLines ? node.data : node.data.replace(/[\t\n\r\f ]+/g, " ");
        return run(value, flags, context.preserveLines);
      }
      const tag = node.tagName;
      if (!tag || skippedTags.has(tag) || tag === "svg" || node.classList.contains("more")) return "";
      if (tag === "BR") return "<w:r><w:br/></w:r>";
      if (tag === "IMG") return this.image(node, context.width, flags.link);
      const href = tag === "A" ? node.getAttribute("href") || "" : "";
      const target = flags.link ? "" : this.linkTarget(href);
      const next = {
        bold: flags.bold || ["STRONG", "B"].includes(tag),
        italic: flags.italic || ["EM", "I"].includes(tag),
        strike: flags.strike || ["DEL", "S", "STRIKE"].includes(tag),
        underline: flags.underline || tag === "U",
        code: flags.code || ["CODE", "KBD", "SAMP"].includes(tag),
        vertical: { SUB: "subscript", SUP: "superscript" }[tag] || flags.vertical,
        link: flags.link || Boolean(target)
      };
      const children = [...node.childNodes].map((child) => this.inline(child, context, next)).join("");
      const content = href === "#file-not-downloaded" || /^sandbox:/i.test(href) ?
        children + run(" [Attachment unavailable]") : children;
      return this.hyperlink(content, target);
    }

    blocks(nodes, context) {
      const result = [];
      let pending = [];
      const flush = () => {
        // Ignore HTML indentation without discarding paragraphs of real inline content.
        if (pending.some((node) => node.nodeType === 1 || node.textContent.trim())) {
          const content = pending.map((node) => this.inline(node, context)).join("");
          if (content) result.push(paragraph(content, context.style));
        }
        pending = [];
      };
      for (const node of nodes) {
        if (node.nodeType === 8 || skippedTags.has(node.tagName)) continue;
        if (blockTags.has(node.tagName)) {
          flush();
          result.push(...this.block(node, context));
        } else {
          pending.push(node);
        }
      }
      flush();
      return result;
    }

    block(node, context) {
      const children = [...node.childNodes];
      const inline = () => children.map((child) => this.inline(child, context)).join("");
      const heading = /^H([1-6])$/.exec(node.tagName);
      if (heading) return [paragraph(inline(), `Heading${heading[1]}`)];
      switch (node.tagName) {
        case "P":
        case "SUMMARY":
          return [paragraph(inline(), context.style)];
        case "FIGCAPTION":
          return [paragraph(inline(), "Caption")];
        case "PRE":
          return this.code(node, context.width);
        case "TABLE":
          return this.dataTable(node, context);
        case "OL":
        case "UL":
          return this.list(node, context);
        case "BLOCKQUOTE": {
          // Only an explicit source marker turns a quotation into a callout.
          const kind = /^(?:\[!(\w+)\]|(\w+):)/.exec(node.textContent.trim());
          const style = kind && callouts[(kind[1] || kind[2]).toLowerCase()];
          if (!style) return this.blocks(children, { ...context, style: "Quote" });
          const [accent, fill] = style;
          const body = this.blocks(children, { ...context, width: context.width - 440, style: "TableText" });
          return [card(body.join(""), context.width, fill, accent, 32)];
        }
        case "HR":
          return [paragraph("", "Normal", `<w:pBdr>${border("bottom", color.border, 6)}</w:pBdr>`)];
        default: {
          const preserveLines = context.preserveLines || node.classList.contains("plain") || node.classList.contains("thought");
          return this.blocks(children, { ...context, preserveLines });
        }
      }
    }

    code(node, width) {
      const source = node.querySelector("code") || node;
      const language = [...source.classList].find((name) => name.startsWith("language-"))?.slice(9);
      const lines = source.textContent.replace(/\n$/, "").split(/\r\n|\r|\n/);
      // Code is one paragraph per line so long blocks can continue on the next page.
      const body = lines.map((line) => paragraph(run(line, {}, true), "CodeLine")).join("");
      const caption = language ? [paragraph(run(language.toUpperCase()), "CodeCaption")] : [];
      return [...caption, card(body, width, color.code, color.plum, 24)];
    }

    list(node, context) {
      const ordered = node.tagName === "OL";
      const level = Math.min(context.depth, 8);
      const items = [...node.children].filter((item) => item.tagName === "LI");
      const reversed = ordered && node.hasAttribute("reversed");
      const step = reversed ? -1 : 1;
      let value = node.hasAttribute("start") ? node.start : reversed ? items.length : 1;
      let id;
      const result = [];
      for (const [index, item] of items.entries()) {
        // A reset or reversed item gets a new concrete numbering instance.
        if (!id || reversed || item.hasAttribute("value")) {
          if (item.hasAttribute("value")) value = item.value;
          id = this.lists.push({ ordered, level, start: value });
        }
        value += step;
        const itemContext = { ...context, style: "ListItem", depth: level + 1 };
        const body = this.blocks([...item.childNodes], itemContext);
        const num = `<w:numPr><w:ilvl w:val="${level}"/><w:numId w:val="${id}"/></w:numPr>`;
        const spacing = index === items.length - 1 ? '<w:spacing w:after="160"/>' : "";
        const first = body[0] || "";
        if (first.startsWith('<w:p><w:pPr><w:pStyle w:val="ListItem"/></w:pPr>')) {
          body[0] = first.replace("</w:pPr>", `${num}${spacing}</w:pPr>`);
        } else {
          body.unshift(paragraph("", "ListItem", num + spacing));
        }
        result.push(...body);
      }
      return result;
    }

    dataTable(node, context) {
      const rows = [...node.rows];
      if (!rows.length) return [];
      // Expand HTML spans into grid positions while keeping merged cells native.
      const active = new Map();
      const grid = rows.map((row, rowIndex) => {
        const entries = new Map();
        let column = 0;
        const next = () => {
          while (active.has(column)) {
            const entry = active.get(column);
            entries.set(column, { span: entry.span, merge: "continue" });
            if (entry.until <= rowIndex) active.delete(column);
            column += entry.span;
          }
        };
        for (const source of row.cells) {
          next();
          const span = source.colSpan;
          const rowSpan = source.rowSpan || Math.max(1, row.parentElement.rows.length - row.sectionRowIndex);
          entries.set(column, { source, span, merge: rowSpan > 1 ? "restart" : "" });
          if (rowSpan > 1) active.set(column, { span, until: rowIndex + rowSpan - 1 });
          column += span;
        }
        // Continue any merged cells following the last source cell.
        while ([...active.keys()].some((covered) => covered >= column && !entries.has(covered))) {
          const start = column;
          next();
          if (column === start) column++;
        }
        const header = row.parentElement.tagName === "THEAD" ||
          (rowIndex === 0 && row.cells.length > 0 && [...row.cells].every((source) => source.tagName === "TH"));
        return { entries, columns: column, header };
      });
      const columns = Math.max(1, ...grid.map((row) => row.columns));
      const widths = Array.from({ length: columns }, (_, column) =>
        Math.floor(context.width * (column + 1) / columns) - Math.floor(context.width * column / columns));
      let bodyRow = 0;
      const nativeRows = grid.map(({ entries, header }) => {
        const fill = header ? color.ink : (++bodyRow % 2 ? color.white : color.band);
        const cells = [];
        for (let column = 0; column < columns;) {
          const entry = entries.get(column) || { span: 1 };
          const width = widths.slice(column, column + entry.span).reduce((sum, value) => sum + value, 0);
          const style = header ? "TableHeader" : column === 0 ? "TableFirst" : "TableText";
          const body = entry.source ? this.blocks([...entry.source.childNodes], {
            ...context, style, width: Math.max(1, width - 280)
          }).join("") : "";
          cells.push(cell(body, width, fill, entry));
          column += entry.span;
        }
        return `<w:tr>${header ? "<w:trPr><w:tblHeader/></w:trPr>" : ""}${cells.join("")}</w:tr>`;
      });
      const caption = node.caption ? [paragraph(run(node.caption.textContent), "Caption", "<w:keepNext/>")] : [];
      return [...caption, table(nativeRows, widths, { grid: true, padding: [80, 140] })];
    }

    numbering() {
      const definitions = [false, true].map((ordered, id) => {
        const levels = Array.from({ length: 9 }, (_, level) => {
          const left = 360 * (level + 1);
          const number = ordered ? `%${level + 1}.` : ["•", "○", "▪"][level % 3];
          return `<w:lvl w:ilvl="${level}"><w:start w:val="1"/><w:numFmt w:val="${ordered ? "decimal" : "bullet"}"/>` +
            `<w:lvlText w:val="${number}"/><w:lvlJc w:val="left"/><w:pPr><w:tabs><w:tab w:val="num" w:pos="${left}"/></w:tabs>` +
            `<w:ind w:left="${left}" w:hanging="240"/></w:pPr></w:lvl>`;
        });
        return `<w:abstractNum w:abstractNumId="${id}"><w:multiLevelType w:val="multilevel"/>${levels.join("")}</w:abstractNum>`;
      });
      const instances = this.lists.map(({ ordered, level, start }, index) =>
        `<w:num w:numId="${index + 1}"><w:abstractNumId w:val="${Number(ordered)}"/><w:lvlOverride w:ilvl="${level}"><w:startOverride w:val="${start}"/></w:lvlOverride></w:num>`);
      return `<w:numbering xmlns:w="${wordNS}">${definitions.join("")}${instances.join("")}</w:numbering>`;
    }

    pack(body) {
      this.relationship("styles", "styles.xml");
      this.relationship("numbering", "numbering.xml");
      const relationships = [...this.relationships.values()].map(({ id, type, target, external }) =>
        `<Relationship Id="${id}" Type="${relNS}/${type}" Target="${xml(target)}"${external ? ' TargetMode="External"' : ""}/>`);
      const types = [
        ["document", "document.main"], ["styles", "styles"], ["numbering", "numbering"]
      ].map(([part, type]) => `<Override PartName="/word/${part}.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.${type}+xml"/>`);
      const parts = [
        ["[Content_Types].xml", `<Types xmlns="${pkgNS}/content-types">` +
          '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
          '<Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>' +
          `<Default Extension="jpg" ContentType="image/jpeg"/>${types.join("")}</Types>`],
        ["_rels/.rels", `<Relationships xmlns="${pkgNS}/relationships">` +
          `<Relationship Id="rId1" Type="${relNS}/officeDocument" Target="word/document.xml"/></Relationships>`],
        ["word/_rels/document.xml.rels", `<Relationships xmlns="${pkgNS}/relationships">${relationships.join("")}</Relationships>`],
        ["word/document.xml", `<w:document xmlns:w="${wordNS}" xmlns:r="${relNS}"` +
          ' xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"' +
          ' xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"' +
          ' xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>' +
          `${body}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/>` +
          '<w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/>' +
          '</w:sectPr></w:body></w:document>'],
        ["word/styles.xml", `<w:styles xmlns:w="${wordNS}">${styles}</w:styles>`],
        ["word/numbering.xml", this.numbering()]
      ].map(([name, content]) => ({ name, content: declaration + content }));
      for (const { path, bytes } of this.media.values()) parts.push({ name: `word/${path}`, content: bytes });
      return globalThis.CGX_buildZip(parts).slice(0, undefined, mime);
    }
  }

  function readTurn(html) {
    // Read the exporter output inertly; never insert transcript HTML into the page.
    const template = document.createElement("template");
    template.innerHTML = html;
    return template.content;
  }

  async function build({ title, turns }, assets, options) {
    const roots = turns.map((turn) => readTurn(turn.html));
    const transcript = new Transcript(assets, options);
    await transcript.loadImages(roots);
    const source = transcript.linkTarget(options.sourceUrl || "");
    const scope = options.sourceFallback ? "  |  Open page only" : "";
    const metadata = run(`Exported ${options.date}${scope}` + (source ? "  |  " : "")) +
      transcript.hyperlink(run(source ? "Open conversation" : "", { link: true }), source);
    const body = [
      paragraph(run(title), "Title"),
      paragraph(run("Conversation transcript"), "Subtitle"),
      paragraph(metadata, "TranscriptMeta")
    ];
    for (const [index, turn] of turns.entries()) {
      transcript.checkCancelled();
      const user = turn.role === "user";
      const label = paragraph(run(turn.label), styleIds[turn.role] || "AssistantTurn");
      const blocks = transcript.blocks([...roots[index].childNodes], {
        width: user ? pageWidth - 440 : pageWidth, style: "Normal", depth: 0
      });
      if (user) {
        // Separate consecutive user cards so Word does not merge their tables.
        const gap = '<w:spacing w:after="0" w:line="80" w:lineRule="exact"/>';
        body.push(card(label + blocks.join(""), pageWidth, color.noteTint, color.note, 32), paragraph("", "Normal", gap));
      } else {
        body.push(label, ...blocks);
      }
    }
    return { blob: transcript.pack(body.join("")), imageFailures: transcript.imageFailures };
  }

  globalThis.CGXWord = { build, mime, readTurn };
})();
