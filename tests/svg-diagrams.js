// ---------------------------------------------------------------------------
// Description   : Check diagram rendering, capture, rasterization, and isolation.
// Context       : ChatGPT Markdown Export browser regression fixtures.
// Author        : Greg Tate & coding agent
// Last Modified : 2026-12-03
// Revision History:
//   2026-12-03 - Verify readable citation titles and safe fallbacks.
//   2026-12-02 - Cover nested legend rows and quoted citation titles.
//   2026-12-02 - Check legends in SVG, PNG, Markdown, and native captures.
//   2026-12-02 - Verify bounded source templates and supplied HCX diagrams.
//   2026-12-02 - Cover layouts without role attributes, shadow trees, and frames.
//   2026-12-02 - Cover wrapped API responses and visible message binding failures.
//   2026-12-02 - Initial SVG export regression checks.
// ---------------------------------------------------------------------------
(async () => {
  const results = [];
  const assert = (condition, label) => {
    if (!condition) throw new Error(label);
    results.push(`PASS: ${label}`);
  };
  const render = (source, metadata = {}) => {
    const ctx = CGX.createContext();
    const conv = {current_node:'m',mapping:{m:{parent:null,message:{id:'m',author:{role:'assistant'},content:{content_type:'text',parts:[source]},metadata}}}};
    const turns = CGX.buildTurns(conv, ctx);
    return {ctx,turns,html:turns[0]?.html.join('') || '',md:turns[0]?.md.join('') || ''};
  };
  const vector = (result) => decodeURIComponent(result.ctx.images[0].candidates[0].split(',').slice(1).join(','));
  const source = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 200"><rect x="10" y="10" width="320" height="180" fill="#0078d4" fill-opacity="0.08" stroke="blue" stroke-dasharray="4 2"/><text x="170" y="100" font-weight="600" dominant-baseline="middle" text-anchor="middle">Azure &amp; AVS</text></svg>';
  try {
    const staticResult = render(`<card gap={2}>\n${source}\n<row align="center" gap={1}>Active path</row></card>`);
    assert(vector(staticResult).includes('<text x="170" y="100"'), 'SVG text survives rich component preprocessing');
    assert(vector(staticResult).includes('fill-opacity="0.08"') && vector(staticResult).includes('stroke-dasharray="4 2"'), 'Transparency and dashed strokes survive');
    assert(staticResult.md.includes('(CGXIMG0Z)'), 'Markdown references a portable SVG asset');
    assert(!staticResult.html.includes('&lt;card'), 'Diagram container markup does not leak into exported prose');
    assert(!staticResult.html.includes('&lt;row') && vector(staticResult).includes('Active path'), 'Diagram legend row wrappers are removed while labels remain');
    const malicious = source.replace('</svg>', '<script>alert(1)</script><foreignObject><div>unsafe</div></foreignObject><use href="https://example.com/a.svg#x" onload="alert(1)"/><rect fill="url(https://example.com/a)"/></svg>');
    const sanitized = CGX.safeInlineSvg(malicious);
    assert(!/script|foreignObject|onload|https:\/\/example/.test(sanitized), 'Scripts, HTML subtrees, event handlers, and external references are removed');
    assert(CGX.safeInlineSvg('<!DOCTYPE svg [<!ENTITY x "unsafe">]><svg>&x;</svg>') === '', 'Entity declarations are rejected');
    const template = '<svg viewBox="0 0 340 200">{#each getNodes() as n}<rect x={n.x} y="10" width="40" height="30"/><text x={n.x} y="25">{n.t}</text>{/each}</svg>';
    const missing = render(template);
    assert(missing.html.includes('Diagram unavailable') && !missing.html.includes('{#each'), 'Unresolved templates produce a visible notice');

    // Exercise the actual capture helpers without installing an extension or calling APIs.
    const content = await (await fetch('../src/content.js')).text();
    const instrumented = content.replace('const api = globalThis.browser ?? globalThis.chrome;', 'const api = testApi;')
      .replace(/\}\)\(\);\s*$/, 'globalThis.diagramTest = {bindVisibleDiagrams,fetchBytes,visibleMessageBindings,bindVisibleCitationUrls,prepareSourceDiagrams,exportConversation,events:()=>diagnosticEvents};})();');
    new Function('testApi', instrumented)({runtime:{onMessage:{addListener(){}}}});
    const fixture = document.getElementById('fixture');
    fixture.innerHTML = source;
    fixture.querySelector('svg').style.cssText = 'width:340px;height:200px';
    fixture.querySelector('text').style.fontSize = '18px';
    const message = {};
    await diagramTest.bindVisibleDiagrams(message, fixture, template);
    const capture = message.metadata.cgx_dom_diagrams[0];
    assert(!!capture?.png?.startsWith('data:image/png;base64,'), 'Rendered diagram rasterizes to PNG');
    assert(capture.svg.includes('font-size="18px"'), 'Computed font styling is frozen into the SVG');
    const captured = render(template, message.metadata);
    assert(captured.ctx.images.length === 2 && captured.md.includes('CGXIMG1Z') && !captured.html.includes('Diagram unavailable'), 'A matching rendered capture replaces template source in HTML and Markdown');
    const bytes = await diagramTest.fetchBytes(capture.png);
    assert(bytes.bytes[0] === 137 && bytes.bytes[1] === 80, 'Local PNG bytes reach the archive media path');
    const svgBytes = await diagramTest.fetchBytes(captured.ctx.images[0].candidates[0]);
    assert(svgBytes.type.startsWith('image/svg+xml') && svgBytes.bytes.length > 100, 'Local SVG bytes reach the archive media path');
    fixture.innerHTML = source + source;
    const ambiguous = {};
    await diagramTest.bindVisibleDiagrams(ambiguous, fixture, template);
    assert(ambiguous.metadata.cgx_dom_diagrams.length === 0, 'Ambiguous diagram counts are not paired');
    fixture.innerHTML = '';
    const other = render(template, {cgx_dom_diagrams:[{source:'different source',svg:source}]});
    assert(other.html.includes('Diagram unavailable'), 'Captures cannot replace unrelated message source');

    // Model the real binding entry point, including a wrapper ID that differs from the API.
    const prose = 'A standard HCX Layer 2 network extension does not require the destination Tier 1 gateway to be connected to the Tier 0 gateway.';
    const answer = {id:'api-answer',author:{role:'assistant'},content:{content_type:'text',parts:[prose + '\n' + template]}};
    const conversation = {current_node:'node-key',mapping:{'node-key':{parent:null,message:answer}}};
    fixture.innerHTML = `<article data-message-id="turn-wrapper"><div data-message-author-role="assistant"><div data-message-id="api-answer"><p>${prose}</p>${source}</div></div></article>`;
    const answerEl = fixture.querySelector('[data-message-author-role]');
    assert(diagramTest.visibleMessageBindings(conversation).get(answerEl) === answer, 'A turn wrapper ID does not hide a matching nested API message ID');
    fixture.querySelector('[data-message-id="api-answer"]').setAttribute('data-message-id', 'different-ui-id');
    assert(diagramTest.visibleMessageBindings(conversation).get(answerEl) === answer, 'Unique visible prose binds messages when API and UI IDs differ');
    await diagramTest.bindVisibleCitationUrls({conversation});
    assert(answer.metadata?.cgx_dom_diagrams?.[0]?.png?.startsWith('data:image/png;'), 'Wrapped API responses reach rendered capture through the real binding entry point');
    const exported = render(answer.content.parts[0], answer.metadata);
    assert(!exported.html.includes('Diagram unavailable') && exported.ctx.images.length === 2, 'The full binding and rendering path exports SVG and PNG assets');
    const summary = diagramTest.events().filter((event) => event.event === 'diagram.binding').at(-1)?.details;
    assert(summary.matched_by_prose === 1 && summary.unmatched_svg_answers === 0, 'Binding diagnostics report counts without including prose');
    fixture.innerHTML += fixture.innerHTML;
    assert(diagramTest.visibleMessageBindings(conversation).size === 0, 'Duplicate visible prose does not bind to an arbitrary message');
    fixture.innerHTML = `<div data-message-author-role="assistant"><p>${prose}</p>${source}</div>`;
    conversation.mapping['node-key'].parent = 'older';
    conversation.mapping.older = {parent:null,message:{...answer,id:'older-answer'}};
    assert(diagramTest.visibleMessageBindings(conversation).size === 0, 'Duplicate active answer prefixes are treated as ambiguous');
    fixture.innerHTML = '';
    await diagramTest.bindVisibleDiagrams({}, fixture, template);
    const unavailable = diagramTest.events().filter((event) => event.event === 'diagram.capture').at(-1)?.details;
    assert(unavailable.requested === 1 && unavailable.svg_nodes === 0 && unavailable.candidates === 0, 'Missing rendered SVGs produce explicit capture diagnostics');

    // Reproduce the observed layout: SVG answers exist, but legacy role selectors find zero nodes.
    conversation.mapping['node-key'].parent = null;
    delete conversation.mapping.older;
    delete answer.metadata;
    fixture.innerHTML = `<section><p>${prose}</p><div>${source}</div></section>`;
    await diagramTest.bindVisibleCitationUrls(conversation);
    assert(!!answer.metadata?.cgx_dom_diagrams?.[0]?.png, 'A page with zero legacy assistant role attributes still captures its diagram');
    const discovered = diagramTest.events().filter((event) => event.event === 'diagram.binding').at(-1)?.details;
    assert(discovered.visible_assistants === 0 && discovered.discovered_by_prose === 1 && discovered.unmatched_svg_answers === 0, 'Diagnostics distinguish prose discovery from legacy role matching');
    const roleless = render(answer.content.parts[0], answer.metadata);
    assert(roleless.ctx.images.length === 2 && !roleless.html.includes('Diagram unavailable'), 'Roleless discovery exports the actual SVG and PNG instead of an unavailable notice');
    fixture.innerHTML = `<div><p>${prose}</p><div>${source}</div></div>`;
    delete answer.metadata;
    await diagramTest.bindVisibleCitationUrls(conversation);
    assert(!!answer.metadata?.cgx_dom_diagrams?.[0]?.png, 'Anonymous answer wrappers are scoped by prose and nearby diagrams');
    fixture.innerHTML = `<chat-answer><span>${prose}</span><diagram-view>${source}</diagram-view></chat-answer>`;
    delete answer.metadata;
    await diagramTest.bindVisibleCitationUrls(conversation);
    assert(!!answer.metadata?.cgx_dom_diagrams?.[0]?.png, 'Custom answer elements do not require a guessed container tag');
    fixture.innerHTML += fixture.innerHTML;
    assert(diagramTest.visibleMessageBindings(conversation).size === 0, 'Repeated roleless answers remain ambiguous instead of selecting an arbitrary diagram');
    fixture.innerHTML = '<div id="shadow-answer"></div>';
    const shadow = fixture.firstElementChild.attachShadow({mode:'open'});
    shadow.innerHTML = `<section><p>${prose}</p>${source}</section>`;
    delete answer.metadata;
    await diagramTest.bindVisibleCitationUrls(conversation);
    assert(!!answer.metadata?.cgx_dom_diagrams?.[0]?.png, 'Answers inside open shadow roots can be discovered and captured');
    fixture.innerHTML = `<section><p>${prose}</p><div id="shadow-diagram"></div></section>`;
    fixture.querySelector('#shadow-diagram').attachShadow({mode:'open'}).innerHTML = source;
    delete answer.metadata;
    await diagramTest.bindVisibleCitationUrls(conversation);
    assert(!!answer.metadata?.cgx_dom_diagrams?.[0]?.png, 'A diagram inside a nested shadow root stays associated with its surrounding answer');
    fixture.innerHTML = `<section><p>${prose}</p><iframe title="Same-origin SVG fixture"></iframe></section>`;
    fixture.querySelector('iframe').contentDocument.body.innerHTML = source;
    delete answer.metadata;
    await diagramTest.bindVisibleCitationUrls(conversation);
    assert(!!answer.metadata?.cgx_dom_diagrams?.[0]?.png, 'Diagrams in accessible frames can be captured from a roleless answer');
    fixture.innerHTML = '';

    // Compile the literal-array and arithmetic subset independently of any browser answer.
    const bounded = '<svg viewBox="0 0 340 200">{#each [{x:20,y:10,w:60,t:"A & B"},{x:110,y:10,w:40,t:"C"}] as n, i}<rect x={n.x} y={n.y} width={n.w} height="30" fillOpacity=".2"/><text x={n.x+n.w/2} y={n.y+15} fontSize="11" textAnchor="middle">{n.t}</text>{/each}</svg>';
    const compiled = CGX.resolveSvgSource(bounded);
    const compiledDoc = new DOMParser().parseFromString(compiled, 'image/svg+xml');
    assert(compiledDoc.querySelectorAll('rect').length === 2 && compiledDoc.querySelectorAll('text').length === 2, 'Literal object-array loops expand every shape and label');
    assert(compiledDoc.querySelector('text').getAttribute('x') === '50' && compiledDoc.querySelectorAll('text')[1].getAttribute('x') === '130', 'SVG arithmetic obeys operator precedence');
    assert(compiledDoc.querySelector('text').textContent === 'A & B', 'Template strings are escaped as XML text');
    assert(compiled.includes('fill-opacity=".2"') && compiled.includes('font-size="11"') && compiled.includes('text-anchor="middle"'), 'CamelCase SVG presentation attributes become standard XML attributes');
    const nested = '<svg viewBox="0 0 100 100">{#each [10,20] as x}{#each [30,40] as y}<circle cx={x} cy={y} r="2"/>{/each}{/each}</svg>';
    assert(new DOMParser().parseFromString(CGX.resolveSvgSource(nested), 'image/svg+xml').querySelectorAll('circle').length === 4, 'Nested literal loops resolve with isolated scopes');
    assert(CGX.resolveSvgSource('<svg><text>{globalThis.alert(1)}</text></svg>') === '', 'Global access and function calls are rejected');
    assert(CGX.resolveSvgSource('<svg>{#each [{constructor:1}] as n}<text>{n.constructor}</text>{/each}</svg>') === '', 'Prototype and constructor access are rejected');
    assert(CGX.resolveSvgSource('<svg><text>{1/0}</text></svg>') === '', 'Non-finite geometry is rejected');
    assert(CGX.resolveSvgSource('<svg>{#each [1] as x}<text>{x}</text></svg>') === '', 'Unclosed loops are rejected');
    const huge = '[' + Array.from({length:257}, () => '1').join(',') + ']';
    assert(CGX.resolveSvgSource(`<svg>{#each ${huge} as x}<text>{x}</text>{/each}</svg>`) === '', 'Array expansion has a fixed size limit');
    const many = '[' + Array.from({length:40}, () => '1').join(',') + ']';
    assert(CGX.resolveSvgSource(`<svg>{#each ${many} as x}{#each ${many} as y}<circle cx={x} cy={y} r="1"/>{/each}{/each}</svg>`) === '', 'Nested expansion has a total iteration limit');
    const escaped = CGX.resolveSvgSource('<svg>{#each [{t:"<script>alert(1)</script>"}] as n}<text>{n.t}</text>{/each}</svg>');
    const escapedDoc = new DOMParser().parseFromString(escaped, 'image/svg+xml');
    assert(!escapedDoc.querySelector('script') && escapedDoc.querySelector('text').textContent.includes('<script>'), 'Template label strings cannot inject executable XML elements');
    const offline = {current_node:'offline',mapping:{offline:{parent:null,message:{id:'offline',author:{role:'assistant'},content:{content_type:'text',parts:[bounded]}}}}};
    const offlineCounts = await diagramTest.prepareSourceDiagrams(offline);
    const offlineResult = render(bounded, offline.mapping.offline.message.metadata);
    assert(offlineCounts.source_resolved === 1 && offlineCounts.png === 1 && offlineResult.ctx.images.length === 2, 'Source preparation exports SVG and PNG without matching a browser message');
    assert(offlineCounts.unavailable === 0 && !offlineResult.html.includes('Diagram unavailable'), 'Resolved source templates replace the unavailable notice');

    // Keep the legend's symbols, labels, and layout inside the generated image assets.
    const legend = '<row align="center" gap={2}><row align="center" gap={1}><box width={1.5} height={1.5} background="success" radius="full"/><caption>Active path</caption></row><row align="center" gap={1}><icon name="x" color="danger" size="xs"/><caption>Disconnected</caption></row></row>';
    const withLegend = bounded + '\n' + legend;
    const legendSvg = CGX.resolveSvgSource(withLegend);
    const legendDoc = new DOMParser().parseFromString(legendSvg, 'image/svg+xml');
    const legendGroup = legendDoc.querySelector('#cgx-diagram-legend');
    assert(!!legendGroup && legendGroup.querySelectorAll('text').length === 2, 'Adjacent caption rows become a vector legend inside the SVG');
    assert(legendGroup.querySelector('circle').getAttribute('fill') === '#16a34a' && legendGroup.querySelector('path').getAttribute('stroke') === '#dc2626', 'Active path and disconnected symbols retain their semantic colors');
    assert(legendGroup.querySelectorAll('text')[0].getAttribute('y') === legendGroup.querySelectorAll('text')[1].getAttribute('y'), 'Legend labels share one horizontal baseline');
    assert(legendDoc.documentElement.getAttribute('viewBox') === '0 0 340 224', 'SVG bounds expand to include the legend');
    assert(CGX.withSvgLegend(legendSvg, legend) === legendSvg, 'Repeated legend processing does not duplicate labels');
    assert(CGX.svgDiagrams(withLegend)[0].legend === '\n' + legend, 'Nested row extraction includes the complete disconnected legend item');
    const partialLegend = CGX.resolveSvgSource(bounded + '<row><box radius="full" background="success"/><caption>Active path</caption></row>');
    const repaired = new DOMParser().parseFromString(CGX.withSvgLegend(partialLegend, legend), 'image/svg+xml');
    assert(repaired.querySelector('#cgx-diagram-legend').querySelectorAll('text').length === 2 && repaired.documentElement.getAttribute('viewBox') === '0 0 340 224', 'A partially captured legend is replaced without growing the image twice');
    const legendConv = {current_node:'legend',mapping:{legend:{parent:null,message:{id:'legend',author:{role:'assistant'},content:{content_type:'text',parts:[bounded,legend + '\n\nThe recovered VM uses the extension tunnel.']}}}}};
    await diagramTest.prepareSourceDiagrams(legendConv);
    const legendCapture = legendConv.mapping.legend.message.metadata.cgx_dom_diagrams[0];
    const legendResult = render(bounded + '\n\n' + legend + '\n\nThe recovered VM uses the extension tunnel.', legendConv.mapping.legend.message.metadata);
    assert(!!legendCapture.png && legendCapture.svg.includes('Disconnected') && legendResult.ctx.images.length === 2, 'A legend split across text parts reaches both SVG and PNG assets');
    assert(legendResult.html.includes('The recovered VM uses the extension tunnel.') && !legendResult.html.includes('<em>Active path') && !legendResult.html.includes('<em>Disconnected'), 'Explanatory prose remains while legend captions no longer become separate paragraphs');
    assert(legendResult.md.includes('Active path; Disconnected') && !legendResult.md.includes('<row'), 'Markdown retains accessible legend labels without component markup');
    const legendPackaged = await diagramTest.exportConversation('legend', {md:true,html:true,images:true,files:false,json:false,thinking:false,mdHtml:true,branches:false,embeddedMd:false}, '', {}, legendConv);
    const packagedLegendSvg = new TextDecoder().decode(legendPackaged.files.find((file) => file.name.endsWith('.svg')).content);
    assert(packagedLegendSvg.includes('cgx-diagram-legend') && packagedLegendSvg.includes('Active path') && packagedLegendSvg.includes('Disconnected'), 'The export function packages the complete legend in its standalone SVG file');
    const packagedLegendPng = legendPackaged.files.find((file) => file.name.endsWith('.png')).content;
    assert(new DataView(packagedLegendPng.buffer, packagedLegendPng.byteOffset, packagedLegendPng.byteLength).getUint32(20) === 448, 'The packaged PNG includes the extended legend bounds without clipping');
    const legendHtml = legendPackaged.files.find((file) => file.name.endsWith('.html')).content;
    const legendHtmlDoc = new DOMParser().parseFromString(legendHtml, 'text/html');
    assert(!legendHtmlDoc.body.textContent.includes('Disconnected') && legendHtmlDoc.querySelector('img[alt*="Disconnected"]'), 'Nested legend labels stay in the image instead of leaking into body paragraphs');
    fixture.innerHTML = source;
    const nativeLegend = {};
    await diagramTest.bindVisibleDiagrams(nativeLegend, fixture, source + '\n' + legend);
    assert(nativeLegend.metadata.cgx_dom_diagrams[0].svg.includes('cgx-diagram-legend') && !!nativeLegend.metadata.cgx_dom_diagrams[0].png, 'Browser SVG captures also include their adjacent legend before PNG generation');
    fixture.innerHTML = '';

    // Preserve actual article titles, including error text, without interpreting their Markdown punctuation.
    const articleTitle = 'HCX - Creating new Network Extension with MON enabled fails with error "JSONObject["tier0_path"] not found."';
    const articleUrl = 'https://knowledge.broadcom.com/external/article/385822/hcx-creating-new-network-extension-with.html';
    const citation = render('Broadcom confirms the requirement. <Cite refs={["article"]}/>', {content_references:[{ref_id:'article',url:articleUrl,title:articleTitle,attribution:'Support Portal'}]});
    const citationDoc = new DOMParser().parseFromString(citation.html, 'text/html');
    assert(citationDoc.querySelector('a').textContent === articleTitle, 'Citation body text displays the actual article title, including quoted error text');
    assert(citationDoc.querySelector('a').getAttribute('title') === articleTitle && citationDoc.querySelector('a').getAttribute('href') === articleUrl, 'The complete quoted article title and original link remain available');
    const markdownCitation = new DOMParser().parseFromString(marked.parse(citation.md), 'text/html');
    assert(markdownCitation.querySelector('a').textContent === articleTitle && markdownCitation.querySelector('a').getAttribute('href') === articleUrl, 'Markdown renders punctuation in the title as literal link text and keeps the URL');
    assert(new DOMParser().parseFromString(render('The service returned JSONObject["tier0_path"] not found.').html, 'text/html').body.textContent.includes('JSONObject'), 'Actual error text in conversation prose is preserved');

    // Cover special characters, missing titles, corrupted titles, and legacy reference markers.
    const specialTitle = 'A [guide] to *HCX* & <VMs> — café';
    const special = render('<Cite refs={["special"]}/>', {content_references:[{ref_id:'special',url:'https://example.com/guide',title:specialTitle}]});
    assert(new DOMParser().parseFromString(special.html, 'text/html').querySelector('a').textContent === specialTitle && new DOMParser().parseFromString(marked.parse(special.md), 'text/html').querySelector('a').textContent === specialTitle, 'HTML and Markdown preserve Unicode and literal title punctuation');
    const fallback = render('<Cite refs={["missing"]}/> <Cite refs={["bad"]}/> <Cite refs={["url-only-ref"]}/>', {content_references:[{ref_id:'missing',url:'https://example.org/a',attribution:'Example source'},{ref_id:'bad',url:'https://example.net/b',title:'Broken\uFFFD title'},{ref_id:'url-only-ref',url:'https://example.com/c',title:'https://example.com/c'}]});
    const fallbackLabels = [...new DOMParser().parseFromString(fallback.html, 'text/html').querySelectorAll('a')].map((anchor) => anchor.textContent);
    assert(JSON.stringify(fallbackLabels) === JSON.stringify(['Example source','example.net','example.com']), 'Missing, corrupted, and URL-only titles fall back to attribution or domain');
    const marker = '\uE200cite\uE202legacy\uE201';
    const legacy = render(`Evidence ${marker}`, {content_references:[{matched_text:marker,items:[{url:'https://example.com/legacy',title:specialTitle,attribution:'Example'}]}]});
    assert(new DOMParser().parseFromString(legacy.html, 'text/html').querySelector('a').textContent === specialTitle && new DOMParser().parseFromString(marked.parse(legacy.md), 'text/html').querySelector('a').textContent === specialTitle, 'Legacy citations use the same title-first rule in HTML and Markdown');

    // Optional local fixtures contain only the user's exact SVG source, never the full conversation.
    let supplied = null;
    try { const response = await fetch('../troubleshooting/svg-source-fixtures.json'); if (response.ok) supplied = await response.json(); } catch (_) { /* Generic regression checks remain portable. */ }
    if (supplied) {
      const preview = document.createElement('section');
      preview.id = 'actual-preview';
      for (let index = 0; index < supplied.length; index++) {
        const original = supplied[index];
        const previewSource = original.includes('SBC On-premises') ? original + '\n' + legend : original;
        const isolated = {current_node:'actual',mapping:{actual:{parent:null,message:{id:'actual',author:{role:'assistant'},content:{content_type:'text',parts:[original]}}}}};
        const counts = await diagramTest.prepareSourceDiagrams(isolated);
        const asset = isolated.mapping.actual.message.metadata.cgx_dom_diagrams[0];
        const doc = new DOMParser().parseFromString(asset.svg, 'image/svg+xml');
        const isHcx = original.includes('SBC On-premises');
        assert(counts.resolved === 1 && counts.png === 1, `Supplied diagram ${index + 1} compiles and rasterizes without DOM capture`);
        const bodyLabels = [...doc.querySelectorAll('text')].filter((label) => !label.closest('#cgx-diagram-legend'));
        assert(doc.querySelectorAll('rect').length === (isHcx ? 10 : 7) && bodyLabels.length === (isHcx ? 18 : 14), `Supplied diagram ${index + 1} has every expected box and positioned label`);
        assert(!/[{}]/.test(asset.svg) && doc.querySelector('[fill-opacity]') && doc.querySelector('[font-size]'), `Supplied diagram ${index + 1} has resolved expressions, transparency, and fonts`);
        assert([...doc.querySelectorAll('text')].some((text) => text.textContent === 'Recovered VM'), `Supplied diagram ${index + 1} preserves the recovered VM label`);
        const final = render(original, isolated.mapping.actual.message.metadata);
        assert(final.ctx.images.length === 2 && !final.html.includes('Diagram unavailable'), `Supplied diagram ${index + 1} reaches SVG and PNG export assets`);
        const previewConv = {current_node:'preview',mapping:{preview:{parent:null,message:{id:'preview',author:{role:'assistant'},content:{content_type:'text',parts:[previewSource]}}}}};
        await diagramTest.prepareSourceDiagrams(previewConv);
        const previewAsset = previewConv.mapping.preview.message.metadata.cgx_dom_diagrams[0];
        preview.insertAdjacentHTML('beforeend', `<h2>Diagram ${index + 1}: SVG and PNG</h2><div style="display:flex;gap:30px;align-items:flex-start"><div style="width:500px">${previewAsset.svg.replace('<svg ', '<svg style="width:100%;height:auto" ')}</div><img style="width:500px;height:auto" src="${previewAsset.png}" alt="Rasterized diagram ${index + 1}"></div>`);
      }
      const suppliedConversation = {title:'SVG source regression',current_node:'actual',mapping:{actual:{parent:null,message:{id:'actual',author:{role:'assistant'},content:{content_type:'text',parts:[supplied.join('\n\n')]}}}}};
      const packaged = await diagramTest.exportConversation('fixture', {md:true,html:true,images:true,files:false,json:false,thinking:false,mdHtml:true,branches:false,embeddedMd:false}, '', {}, suppliedConversation);
      assert(packaged.imageFailures === 0 && packaged.files.filter((file) => file.name.endsWith('.svg')).length === 2 && packaged.files.filter((file) => file.name.endsWith('.png')).length === 2, 'The real export pipeline packages both supplied diagrams as SVG and PNG with zero image failures');
      const html = packaged.files.find((file) => file.name.endsWith('.html')).content;
      const markdown = packaged.files.find((file) => file.name.endsWith('.md')).content;
      assert(!html.includes('CGXIMG') && !html.includes('Diagram unavailable') && html.includes('images/img-002.png') && html.includes('images/img-004.png'), 'Exported HTML references the packaged PNG files with no unresolved diagram markers');
      assert(markdown.includes('images/img-002.png') && markdown.includes('images/img-004.png'), 'Exported Markdown references both packaged diagram images');
      document.body.appendChild(preview);
      if (location.hash === '#preview') { document.getElementById('results').hidden = true; document.querySelector('h1').hidden = true; }
    }
    document.getElementById('results').textContent = results.join('\n') + `\n\n${results.length} checks passed.`;
    globalThis.svgTestResult = {passed:results.length,failed:0};
  } catch (error) {
    document.getElementById('results').textContent = results.join('\n') + `\nFAIL: ${error.stack}`;
    globalThis.svgTestResult = {passed:results.length,failed:1,error:String(error)};
  }
})();
