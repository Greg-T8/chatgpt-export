// ---------------------------------------------------------------------------
// Description   : Verify general rich templates, document components, and writing blocks.
// Context       : ChatGPT Markdown Export browser regression suite.
// Author        : Greg Tate & coding agent
// Last Modified : 2026-12-05
// Revision History:
//   2026-12-05 - Cover nested DNS template projections and safe limits.
//   2026-12-05 - Cover standalone selectors, array spreads, and checklist membership.
//   2026-12-05 - Cover directional padding without losing box content.
//   2026-12-05 - Verify static calculator values and restricted helper calls.
//   2026-12-05 - Retain generated image tool results in compact exports.
//   2026-12-05 - Cover segmented graphics with state-derived declarations.
//   2026-12-04 - Cover nested checklist change handlers from the supplied export.
//   2026-12-04 - Cover object-backed grouped checklist snapshots.
//   2026-12-04 - Cover inline components in Markdown tables across export formats.
//   2026-12-03 - Replay mixed rich documents with charts and isolated failures.
//   2026-12-03 - Cover safe local rendering of site favicon components.
//   2026-12-03 - Cover network icons and bounded unknown-icon fallbacks.
//   2026-12-03 - Cover styled components inside Markdown tables.
//   2026-12-03 - Cover columns, badges, filled icons, and user links.
//   2026-12-03 - Cover paired links with resolved and missing data bindings.
//   2026-12-03 - Cover numeric rounding in nested diagram templates.
//   2026-12-03 - Cover bounded array repetition and scorecard rendering.
//   2026-12-02 - Cover component layout, native tables, and state snapshots.
//   2026-12-02 - Cover interpolated geometry and box borders in a mixed reply.
//   2026-12-02 - Initial shared-parser checks and optional supplied-document checks.
// ---------------------------------------------------------------------------
(async () => {
  const checks = [];
  const assert = (value, label) => { if (!value) throw Error(label); checks.push(`PASS: ${label}`); };
  const makeConversation = (source) => ({title:'Rich document regression',current_node:'answer',mapping:{answer:{parent:null,message:{id:'answer',author:{role:'assistant'},content:{content_type:'text',parts:[source]}}}}});
  const render = (source, options = {}) => {
    const conversation = makeConversation(source), ctx = CGX.createContext();
    const turns = CGX.buildTurns(conversation, ctx, null, options);
    return {ctx,html:turns[0].html.join(''),md:turns[0].md.join('')};
  };
  const parse = (html) => new DOMParser().parseFromString(html, 'text/html');
  try {
    const dscSource = '{@body const targets={azure:{dns:["10.0.0.1","10.0.0.2"],route:"Present"}}}{@body const target="azure"}<text>{`DnsServerAddress RecoveryDNS { Address = ${targets[target].dns.map(x=>`\'${x}\'`).join(", ")} } Route { Ensure = \'${targets[target].route}\' }`}</text>';
    const dsc = render(dscSource);
    assert(dsc.html.includes('10.0.0.1') && dsc.html.includes('10.0.0.2') && dsc.html.includes('Present') && !dsc.html.includes('Original source is preserved') && !dsc.html.includes('${'), 'Nested template projections render DNS values and route state');
    const unsafeProjection = CGXRich.expand('{@body const values=["a"]}<text>{values.map(x=>danger(x)).join(",")}</text>');
    assert(unsafeProjection.unsupported, 'Map projections cannot invoke arbitrary functions');
    const oversizedProjection = CGXRich.expand('{@body const values=["a"]}<text>{values.map(x=>`a`).join("'.concat('x'.repeat(129), '")}</text>'));
    assert(oversizedProjection.unsupported, 'Map projections reject oversized separators');
    const recoverySource = '{@body const [kind,setKind]=DIL.useState("sql")}{@body const [mode,setMode]=DIL.useState("back")}{@body const [shares,setShares]=DIL.useState(true)}<text>Workload type</text><segmented-control value={kind} onChange={setKind} options={[{label:"Windows",value:"win"},{label:"SQL Server",value:"sql"}]}/>{#each ["Validate",...(kind==="sql"?[...(mode==="back"?["Restore"]:["Configure"]),"Mount"]:[]),...(shares?["Shares"]:[])] as step,i}<row>{i+1} {step}</row>{/each}';
    const recovery = render(recoverySource);
    assert(['Selected:', 'SQL Server', 'Validate', 'Restore', 'Mount', 'Shares'].every((value) => recovery.html.includes(value)) && !recovery.html.includes('Original source is preserved'), 'Standalone selector and conditional spread sequence render their initial state');
    const membership = render('{@body const [done,setDone]=DIL.useState([])}{#each ["First","Second"] as item,i}<checkbox checked={done.includes(i)} onChange={v=>setDone(old=>v?[...old,i]:old.filter(n=>n!==i))} lineThrough={done.includes(i)}>{item}</checkbox>{/each}');
    assert(membership.html.includes('First') && membership.html.includes('Second') && !membership.html.includes('Original source is preserved'), 'Array membership renders initial unchecked checklist items');
    const paddingResult = render('<box padding={{left:4}} gap={3}><row>Resource group</row></box>');
    assert(paddingResult.html.includes('padding-left:16px') && paddingResult.html.includes('Resource group') && !paddingResult.html.includes('Original source is preserved'), 'Directional box padding renders without a fallback');
    // Render calculator inputs and computed totals without running event handlers.
    const calculator = '{@body const [amount,setAmount]=DIL.useState("10000")}{@body const [capacity,setCapacity]=DIL.useState("12")}{@body const num=v=>Math.max(0,Number(v)||0)}{@body const money=n=>n.toLocaleString("en-US",{style:"currency",currency:"USD",maximumFractionDigits:2})}{@body const rows=[{size:num(capacity)}]}{@body const total=rows.reduce((s,v)=>s+v.size,0)}<card><caption>Editable inputs</caption>{#each [{n:"Storage",v:amount,f:setAmount}] as field}<label>{field.n}</label><input value={field.v} onChange={field.f}/>{/each}<text>{money(num(amount))}</text><text>{total.toLocaleString()} TB</text></card>';
    const calculatorResult = render(calculator);
    assert(calculatorResult.html.includes('$10,000.00') && calculatorResult.html.includes('12 TB') && calculatorResult.html.includes('10000') && calculatorResult.html.includes('Static snapshot') && !calculatorResult.html.includes('Editable inputs') && !calculatorResult.html.includes('Original source is preserved'), 'Calculator exports initial inputs and calculated values as a labeled static snapshot');
    assert(CGXRich.expand('{@body const bad=x=>globalThis.alert(x)}<text>{bad(1)}</text>').unsupported, 'Calculator helpers cannot invoke arbitrary functions');
    // Keep generated images while omitting unrelated intermediate tool content.
    const imageConversation = {current_node:'answer',mapping:{
      user:{parent:null,message:{id:'user',author:{role:'user'},content:{content_type:'text',parts:['Create an image']}}},
      search:{parent:'user',message:{id:'search',author:{role:'tool',name:'search'},content:{content_type:'text',parts:['Internal search']}}},
      image:{parent:'search',message:{id:'image',author:{role:'tool',name:'generator'},content:{content_type:'multimodal_text',parts:[{content_type:'image_asset_pointer',asset_pointer:'sediment://file_generated',metadata:{generation:{}}}]}}},
      answer:{parent:'image',message:{id:'answer',author:{role:'assistant'},content:{content_type:'text',parts:['Final answer']}}},
    }};
    const imageContext = CGX.createContext();
    const imageTurns = CGX.buildTurns(imageConversation, imageContext, null, {thinking:false});
    assert(imageTurns.length === 3 && imageTurns[1].html.join('').includes('<img ') && imageTurns[2].md.join('').includes('Final answer') && imageContext.images.some((image) => image.candidates.includes('asset:file_generated')) && !imageTurns.some((turn) => turn.md.join('').includes('Internal search')), 'Compact exports retain generated images and the final answer without intermediate tool text');
    const sourceCode = await (await fetch('../src/content.js')).text();
    const instrumented = sourceCode.replace('const api = globalThis.browser ?? globalThis.chrome;', 'const api = testApi;')
      .replace(/\}\)\(\);\s*$/, 'globalThis.richTest = {prepareSourceDiagrams,exportConversation,diagnosticSnapshot};})();');
    new Function('testApi', instrumented)({runtime:{onMessage:{addListener(){}}}});
    const expr = (body) => CGXRich.expand(`<svg><text>{${body}}</text></svg>`, true);
    // Verify each graphic receives its own state and recomputed dependent values.
    const modes = '{@body const [mode,setMode]=DIL.useState("a")}{@body const modes={a:{heading:"Alpha"},b:{heading:"Beta"}}}{@body const m=modes[mode]}<card><segmented-control value={mode} onChange={setMode} options={[{label:"A",value:"a"},{label:"B",value:"b"}]}/><title>{m.heading}</title><svg viewBox="0 0 100 50"><text>{m.heading}</text>{#if mode==="b"}<path d="M1 1 L2 2"/>{/if}</svg></card>';
    const graphicSnapshots = CGXRich.expand(modes, false, true);
    assert(!graphicSnapshots.unsupported && (graphicSnapshots.source.match(/<svg/g) || []).length === 2 && graphicSnapshots.source.includes('<title>Alpha</title>') && graphicSnapshots.source.includes('<title>Beta</title>') && (graphicSnapshots.source.match(/<path/g) || []).length === 1 && !graphicSnapshots.source.includes('segmented-control'), 'Segmented cards expand ordered, independently resolved graphic states');
    assert(expr('true ? "one" : missing.field').source.includes('one'), 'Ternaries evaluate only their selected branch');
    assert(expr('false && missing.field').source.includes('false'), 'Logical AND short circuits unavailable variables');
    assert(expr('true || missing.field').source.includes('true'), 'Logical OR short circuits unavailable variables');
    assert(expr('null ?? ("1" == 1 ? "ok" : "bad")').source.includes('ok'), 'Nullish fallback and primitive equality follow template expression semantics');
    assert(expr('!false && 2 + 3 * 4 === 14 ? "ok" : "bad"').source.includes('ok'), 'Boolean, comparison, and arithmetic precedence are shared');
    const geometry = CGXRich.expand('{#each [0,1,2,3] as i}<text y={173+Math.floor(i/2)*91}>{i}</text>{/each}', true);
    assert(!geometry.unsupported && geometry.source.includes('y="173"') && geometry.source.includes('y="264"'), 'Nested numeric rounding positions diagram rows');
    assert(['Math.floor("2")','Math.random()','Math.floor(1,2)'].every((value) => expr(value).unsupported), 'Rounding rejects coercion, unrelated functions, and extra arguments');
    const branching = CGXRich.expand('{#each [{v:0},{v:1},{v:2}] as item}{#if item.v === 0}A{:else if item.v === 1}B{:else}C{/if}{/each}');
    assert(!branching.unsupported && branching.source === 'ABC', 'Each, if, else-if, and else blocks compose through one template tree');
    const repeated = CGXRich.expand('{#each Array.from({length:3}) as item,i}<text>{i}</text>{/each}');
    assert(!repeated.unsupported && repeated.source === '<text>0</text><text>1</text><text>2</text>', 'Bounded Array.from length objects support indexed repetitions');
    assert(['Array.from({length:257})','Array.from({length:-1})','Array.from({length:3}, fn)','getItems()'].every((call) => CGXRich.expand(`{#each ${call} as item}{item}{/each}`).unsupported), 'Other calls and unsafe array lengths remain unsupported');
    const scorecard = parse(render('<card><row><box flex={1}><box height={8} background="surface-tertiary"><box width="80%" background="#16a34a"/></box></box><text>8/10</text></row><row>Overall<spacer/><text>5.8/10</text></row></card>').html);
    assert(scorecard.querySelector('[style*="background:#f3f4f6"][style*="height:8px"]') && scorecard.querySelector('[style*="width:80%"]') && scorecard.querySelector('[style="flex:1"]') && scorecard.body.textContent.includes('5.8/10'), 'Scorecards retain tracks, colored widths, scores, and spacing');
    const status = render('<card><row><col gap={1}><title>Assessment</title><caption>Details</caption></col><badge color="danger">Not viable</badge><icon name="check-circle-filled" color="success"/></row></card>');
    const statusDoc = parse(status.html);
    assert(statusDoc.querySelector('div[style*="flex-direction:column"][style*="gap:4px"] h3') && statusDoc.querySelector('span[style*="background:#fee2e2"]')?.textContent === 'Not viable' && statusDoc.querySelector('svg circle[fill="currentColor"]'), 'Columns, status badges, and filled status icons render without literal component markup');
    assert(!/<\/?(?:col|badge)\b|\[check-circle-filled\]/.test(status.html) && status.md.includes('Not viable') && !status.md.includes('<col'), 'Status content remains readable in HTML and pure Markdown');
    const userConv = makeConversation('Literal **bold** and [reference](https://example.com/guide) and [bad](javascript:alert(1)) <script>bad</script>');
    userConv.mapping.answer.message.author.role = 'user';
    const userResult = CGX.buildTurns(userConv, CGX.createContext(), null, {})[0];
    const userDoc = parse(userResult.html.join(''));
    assert(userDoc.querySelector('a[href="https://example.com/guide"]')?.textContent === 'reference' && !userDoc.querySelector('script,strong') && userDoc.body.textContent.includes('**bold**') && userDoc.body.textContent.includes('[bad](javascript:alert(1))'), 'User links render safely while other user text stays literal');
    const checklistSource = '{@body const criteria=["First","Second"]}{@body const [checks,setChecks]=DIL.useState(criteria.map(()=>false))}<card><caption>{checks.filter(Boolean).length} of {criteria.length} passed</caption>{#each criteria as item,i}<checkbox checked={checks[i]} onChange={v=>setChecks(v)}>{item}</checkbox>{/each}<button onClick={()=>run()}>Copy</button></card>';
    const checklistResult = render(checklistSource), checklistDoc = parse(checklistResult.html);
    assert(checklistDoc.body.textContent.includes('0 of 2 passed') && checklistDoc.body.textContent.includes('☐ First') && checklistResult.md.includes('- [ ] Second') && !checklistResult.html.includes('onChange') && !checklistDoc.body.textContent.includes('Copy'), 'Interactive checklists export their initial state without executing handlers');
    const groupedSource = '{@body const groups=[["Alpha",["First","Second"]],["Beta",["Third"]]]}{@body const [selected,setSelected]=DIL.useState({})}<card><caption>{Object.values(selected).filter(Boolean).length} of {groups.reduce((sum,group)=>sum+group[1].length,0)} addressed</caption><box width={`${Object.values(selected).filter(Boolean).length/groups.reduce((sum,group)=>sum+group[1].length,0)*100}%`}/>{#each groups as group,i}<text>{group[0]}</text>{#each group[1] as item,j}<checkbox checked={!!selected[`${i}-${j}`]} onChange={v=>setSelected(v)} lineThrough={!!selected[`${i}-${j}`]}>{item}</checkbox>{/each}{/each}</card>';
    const groupedResult = render(groupedSource), groupedDoc = parse(groupedResult.html);
    assert(groupedDoc.body.textContent.includes('0 of 3 addressed') && groupedDoc.body.textContent.includes('☐ Third') && groupedResult.md.includes('- [ ] First') && !groupedDoc.body.textContent.includes('Original source is preserved'), 'Object-backed grouped checklists render a static initial snapshot');
    const comparisonSource = '{@body const fields=["First","Second"]}{@body const [checked,setChecked]=DIL.useState({})}<box><text>{Object.values(checked).filter(Boolean).length}/{fields.length} compared</text>{#each fields as field,i}<checkbox key={field} checked={!!checked[field]} onChange={v=>setChecked(p=>({...p,[field]:v}))} lineThrough={false}>{field}</checkbox>{/each}</box>';
    const comparisonResult = render(comparisonSource), comparisonDoc = parse(comparisonResult.html);
    assert(comparisonDoc.body.textContent.includes('0/2 compared') && comparisonDoc.body.textContent.includes('☐ First') && comparisonResult.md.includes('- [ ] Second') && !comparisonDoc.body.textContent.includes('Original source is preserved'), 'Object-backed comparison checklists omit nested handlers and render unchecked items');
    assert(CGXRich.expand('{@body const rows=[[1]]}<card>{rows.reduce((a,q)=>evil(q),0)}</card>', false, true).unsupported, 'Unrecognized reduction callbacks remain unsupported');
    const failedLoop = '{#each getItems() as item}<text>{item}</text>{/each}';
    const isolated = render(`## Before\n\n${failedLoop}\n\n## After`);
    const isolatedDoc = parse(isolated.html);
    assert(isolatedDoc.querySelector('.rich-fallback code')?.textContent === failedLoop && isolatedDoc.querySelectorAll('h2').length === 2 && isolated.md.includes(failedLoop), 'Unsupported outer templates preserve only their own source and keep nearby prose');
    const invalidBody = '<box gap={2}>{/if}<text>Broken box</text></box>';
    const syntaxDoc = parse(render(`${invalidBody}\n\n## Still rendered\n\n<card><text>Unrelated card</text></card>`).html);
    assert(syntaxDoc.querySelector('.rich-fallback code')?.textContent === invalidBody && syntaxDoc.querySelector('h2')?.textContent === 'Still rendered' && syntaxDoc.querySelector('section')?.textContent === 'Unrelated card', 'A syntax error inside a balanced component preserves only that component as source');
    const boundSource = '<card>{#each ["One","Two"] as item}<text>{item}</text>{/each}<Link url={turn123view0.url.uri}>Original announcement</Link><Link url={turn999view0.url.uri}>Missing source</Link></card>\n\n[Reference]({turn123view0.url.uri}) and [Missing reference]({turn999view0.url.uri})';
    const boundConversation = makeConversation(boundSource);
    boundConversation.mapping.answer.message.metadata = {modelDataBindings:{turn123view0:{url:{uri:'https://example.com/announcement'}}}};
    const boundTurn = CGX.buildTurns(boundConversation, CGX.createContext(), null, {})[0];
    const boundDoc = parse(boundTurn.html.join(''));
    assert(boundDoc.querySelector('a')?.getAttribute('href') === 'https://example.com/announcement' && boundDoc.querySelector('a').textContent === 'Original announcement', 'Paired data-bound links resolve exact URLs and retain their labels');
    assert(boundDoc.body.textContent.includes('Missing source (link unavailable)') && !boundDoc.body.textContent.includes('Original source is preserved') && !boundDoc.body.textContent.includes('turn999view0'), 'Missing link bindings preserve labels without guessing a URL or blocking loops');
    assert(boundDoc.querySelectorAll('a[href="https://example.com/announcement"]').length === 2 && boundDoc.body.textContent.includes('Missing reference (link unavailable)'), 'Markdown link bindings resolve or retain their labels without broken placeholder URLs');
    const literal = '```text\n<card>{#each [{x:1}] as n}{n.x}{/each}</card>\n```\n\nUse `{state.connected}` literally.';
    assert(CGXRich.expand(literal).source === literal && !CGXRich.expand(literal).unsupported, 'Code fences and inline code stay literal during template evaluation');
    assert(CGXRich.expand('Keep this literal brace { without a closing one.').source.includes('{'), 'Ordinary prose with literal braces is not treated as a template');
    assert(parse(render('    literal indented code').html).querySelector('pre code').textContent.includes('literal indented code'), 'Ordinary indented Markdown code retains its code semantics');
    const writing = '<WritingBlock id="123" variant="document">---\nname: example\ndescription: Keep this content\n---\n\n# Sample document\n\n## Purpose\n\n- First item\n- Second item\n\n```xml\n<row>{state.active}</row>\n```\n</WritingBlock>\n\n## Next section\n\nOutside the writing block.';
    const writingResult = render(writing);
    const writingDoc = parse(writingResult.html), writingBlock = writingDoc.querySelector('.writing-block');
    assert(!!writingBlock && writingBlock.querySelector('h1').textContent === 'Sample document', 'XML-style writing blocks preserve their document container and Markdown heading');
    assert(writingBlock.querySelectorAll('li').length === 2 && writingBlock.querySelector('code.language-yaml').textContent.includes('description: Keep this content'), 'Writing blocks retain front matter and list items');
    assert(writingBlock.querySelector('code.language-xml').textContent.includes('<row>{state.active}</row>'), 'Code inside writing blocks is preserved without component or variable expansion');
    assert(!writingDoc.body.textContent.includes('</WritingBlock>') && writingBlock.nextElementSibling.textContent === 'Next section', 'Writing-block boundaries do not leak and following sections remain outside the block');
    assert(writingResult.md.includes('> **Writing**') && writingResult.md.includes('name: example'), 'Pure Markdown retains writing-block structure and content');
    const svgCode = '<WritingBlock variant="document"># Literal example\n\n```xml\n<svg viewBox="0 0 200 100">{#each [1,2] as n}<text>{n}</text>{/each}</svg>\n```\n</WritingBlock>';
    const literalSvg = render(svgCode);
    assert(literalSvg.ctx.images.length === 0 && parse(literalSvg.html).querySelector('code').textContent.includes('{#each [1,2] as n}'), 'SVG examples in writing blocks stay literal code rather than becoming generated diagrams');
    assert(parse(render(':::writing{subject="Status"}\n# Update\n\nDone.\n:::').html).querySelector('.writing-block').textContent.includes('Done.'), 'Legacy writing syntax uses the same document renderer');
    const palette = '<card gap={2}><title size="md">Example palette</title>{#each [{shade:"#123456",label:"Edge",detail:"First arbitrary description"},{shade:"#abcdef",label:"Archive",detail:"Second arbitrary description"}] as entry}<row align="center"><box background={entry.shade} size="24px" radius="sm"/><box width="65px"><text weight="medium">{entry.label}</text></box><text color="secondary" size="sm">{entry.detail}</text></row>{/each}</card>';
    const paletteResult = render(palette), paletteDoc = parse(paletteResult.html);
    assert(paletteDoc.querySelectorAll('div[style*="background:#"]').length === 2 && paletteDoc.body.textContent.includes('Second arbitrary description'), 'Outer loops render all palette rows and their dynamic colors');
    assert(paletteDoc.querySelector('div[style*="background:#123456"]').getAttribute('style').includes('width:24px'), 'Component dimensions are rendered from typed attributes');
    assert(!/[{}]/.test(paletteDoc.body.textContent) && paletteResult.md.includes('Edge') && paletteResult.md.includes('Archive'), 'HTML and Markdown contain resolved values instead of template syntax');
    assert(paletteDoc.querySelector('h3').textContent === 'Example palette', 'Component titles remain structured headings');
    const allowedMarkdown = render(palette, {mdHtml:true});
    assert(allowedMarkdown.md.includes('background:#123456') && allowedMarkdown.md.includes('<section'), 'Markdown with HTML enabled retains card and palette presentation');
    const renamedPalette = palette.replaceAll('entry', 'sample').replaceAll('shade', 'pigment').replaceAll('label', 'name').replaceAll('detail', 'description').replaceAll('Edge', 'Gateway').replaceAll('#123456', '#fedcba');
    const renamedDoc = parse(render(renamedPalette).html);
    assert(renamedDoc.body.textContent.includes('Gateway') && renamedDoc.querySelector('div[style*="background:#fedcba"]'), 'Renamed loop variables, object fields, labels, and colors use identical parsing rules');
    const numbered = render('<list marker="number"><list-item>First action</list-item><list-item>Second action</list-item></list>');
    assert(numbered.md.includes('1. First action') && numbered.md.includes('2. Second action') && parse(numbered.html).querySelectorAll('ol > li').length === 2, 'Ordered component lists retain their numbering in HTML and pure Markdown');
    const matrix = '<card>{#each [{label:"Standby",up:false,running:false},{label:"Exercise",up:false,running:true},{label:"Recovery",up:true,running:true}] as scene}\n    **{scene.label}**\n    <svg viewBox="0 0 200 100"><rect x="10" y="10" width="180" height="80" fill={scene.running?"#16a34a":"#94a3b8"}/><text x="20" y="35">{scene.up?"Linked":"Separate"}</text><text x="20" y="60">{scene.running?"On":"Off"}</text>{#if !scene.up}<path d="M10 10 L20 20" stroke="#dc2626"/>{/if}</svg>{/each}</card>';
    const matrixConv = makeConversation(matrix), matrixCounts = await richTest.prepareSourceDiagrams(matrixConv);
    const states = matrixConv.mapping.answer.message.metadata.cgx_dom_diagrams;
    assert(matrixCounts.requested === 3 && matrixCounts.resolved === 3 && matrixCounts.png === 3, 'Outer document loops generate every state-specific SVG and PNG');
    const stateDocs = states.map((state) => new DOMParser().parseFromString(state.svg, 'image/svg+xml'));
    assert(stateDocs[0].querySelectorAll('path').length === 1 && stateDocs[1].querySelectorAll('path').length === 1 && stateDocs[2].querySelectorAll('path').length === 0, 'Conditional paths follow each state value without scenario-name checks');
    assert(stateDocs[0].querySelectorAll('text')[1].textContent === 'Off' && stateDocs[2].querySelector('text').textContent === 'Linked', 'Conditional labels reflect arbitrary state fields');
    const exportedMatrix = await richTest.exportConversation('states', {md:true,html:true,images:true,files:false,json:false,thinking:false,mdHtml:true,branches:false,embeddedMd:false}, '', {}, matrixConv);
    assert(exportedMatrix.files.filter((file) => file.name.endsWith('.png')).length === 3 && exportedMatrix.imageFailures === 0, 'The export pipeline packages every generated diagram');
    assert(!exportedMatrix.files.find((file) => file.name.endsWith('.html')).content.includes('Diagram unavailable'), 'Generated diagrams resolve through the same renderer used for packaged exports');
    const matrixDoc = parse(exportedMatrix.files.find((file) => file.name.endsWith('.html')).content);
    assert(['Standby','Exercise','Recovery'].every((label) => [...matrixDoc.querySelectorAll('strong')].some((node) => node.textContent === label)), 'Component indentation does not turn later generated state headings into code');

    // Exercise a static diagram followed by interpolated geometry, a rich status row, and prose.
    const mixed = '## Overview\n\n<card gap={2}><svg viewBox="0 0 200 100"><text x="10" y="30">Overview</text></svg></card>\n\n## Details\n\n<card><svg viewBox="0 0 200 100">{#each [10,40] as x}<path d={`M${x + 5} 10 V${60}`} stroke="#123456"/>{/each}</svg>{#each [{label:"Ready",color:"#123456"}] as state}<box border={{size:1,color:state.color}}><text>{state.label}</text><icon name="arrow-down"/></box>{/each}</card>\n\nKeep `inline code` and this paragraph.\n\n```jsx\n<path d={`M${x} 10 V60`}/>\n```';
    const mixedConv = makeConversation(mixed);
    const mixedExport = await richTest.exportConversation('mixed', {md:true,html:true,images:true}, '', {}, mixedConv);
    const mixedDoc = parse(mixedExport.files.find((file) => file.name.endsWith('.html')).content);
    const mixedSvgs = mixedConv.mapping.answer.message.metadata?.cgx_dom_diagrams || [];
    assert(mixedExport.imageFailures === 0 && mixedDoc.querySelectorAll('figure.diagram img').length === 2 && mixedExport.files.filter((file) => file.name.endsWith('.png')).length === 2, 'A later interpolated SVG does not prevent either diagram from packaging');
    assert(mixedSvgs[1]?.svg.includes('d="M15 10 V60"') && mixedSvgs[1].svg.includes('d="M45 10 V60"'), 'SVG geometry interpolates each loop value into a path string');
    assert(mixedDoc.querySelector('div[style*="border:1px solid #123456"]').textContent === 'Ready↓', 'Structured border color and the arrow render in the status box');
    assert([...mixedDoc.querySelectorAll('h2')].some((heading) => heading.textContent === 'Overview') && mixedDoc.querySelector('p code').textContent === 'inline code' && mixedDoc.querySelector('pre code').textContent.includes('d={`M${x} 10 V60`}'), 'Mixed replies preserve Markdown headings, prose, and literal code');
    assert(CGXRich.expand('<svg><path d={`M${getValue()} 10`}/></svg>', true).unsupported, 'Template interpolation rejects function calls');

    // Replay the interaction between structured data, nested loops, and recoverable failures.
    const chart = '<Chart content={{xKey:"phase",series:[{dataKey:"count",label:"Count",valueSuffix:"/10"}],data:[{phase:"Start | *draft*",count:4},{phase:"Finish",count:8}]}}/>';
    const failedWidget = '<FuturePanel config={fixturePrivateValue()}><text>Keep as source</text></FuturePanel>';
    const failedDiagram = '<svg viewBox="0 0 100 40"><rect width={fixturePrivateValue()} height="10"/></svg>';
    const goodDiagram = '<svg viewBox="0 0 100 40"><text x={Math.min(80, Math.max(3, 20))} y="20">{(3.25).toFixed(2)}</text></svg>';
    const revisionSource = [
      '## Comparison', chart,
      `{@body const labels=["Before","After"]}<card>{#each labels as label}<text>{label}</text>{/each}\n${failedWidget}\n${failedDiagram}\n${goodDiagram}\n<Chart content={{xKey:"invalid"}}/><caption>Still here</caption></card>`,
      '## Next section',
    ].join('\n\n');
    const revision = makeConversation(revisionSource);
    const revisionCounts = await richTest.prepareSourceDiagrams(revision);
    const revisionExport = await richTest.exportConversation('revision', {md:true,html:true,images:true,mdHtml:true}, '', {}, revision);
    const revisionDoc = parse(revisionExport.files.find((file) => file.name.endsWith('.html')).content);
    const chartRows = [...revisionDoc.querySelectorAll('.rich-chart tbody tr')].map((row) => row.textContent);
    assert(chartRows.join(',') === 'Start | *draft*4/10,Finish8/10' && parse(marked.parse(render(chart).md)).querySelector('td')?.textContent === 'Start | *draft*', 'Structured chart data preserves series, rows, suffixes, and literal labels in HTML and Markdown');
    assert([...revisionDoc.querySelectorAll('.rich-fallback code')].some((block) => block.textContent === failedWidget) && revisionDoc.body.textContent.includes('Still here') && revisionDoc.querySelectorAll('h2').length === 2, 'A failing component and malformed chart leave sibling content and headings intact');
    assert(revisionCounts.requested === 2 && revisionCounts.resolved === 1 && revisionDoc.querySelectorAll('figure.diagram').length === 1 && revisionDoc.querySelectorAll('.diagram-unavailable').length === 1, 'A failing SVG does not block an adjacent diagram from being rasterized and packaged');
    const reported = richTest.diagnosticSnapshot().rich_issues;
    assert(reported.some((issue) => issue.scope === 'component' && issue.component === 'unknown') && reported.some((issue) => issue.scope === 'diagram' && issue.category === 'expression') && reported.some((issue) => issue.component === 'chart' && issue.category === 'structured-data') && !/fixturePrivateValue|FuturePanel|Keep as source/.test(JSON.stringify(reported)), 'Diagnostics retain only failure categories and known component names');
    assert(['Math.min()', 'Math.max(1,"2")', '(1).toFixed(21)', '"1".toFixed(1)'].every((value) => expr(value).unsupported), 'Numeric and formatting helpers reject invalid arity, coercion, and unbounded precision');

    // Cover the component layouts and data bindings used in mixed prose replies.
    const layout = '<box border radius="lg" padding={3}><grid columns="3" gap={2}><grid-item><box align="center"><icon name="server"/><text>Source</text></box></grid-item><grid-item><icon name="arrow-right-left"/><text>Transfer</text></grid-item><grid-item><icon name="cloud"/><text>Destination</text></grid-item></grid></box>';
    const layoutResult = render(layout), layoutDoc = parse(layoutResult.html);
    const grid = layoutDoc.querySelector('div[style*="grid-template-columns:repeat(3,minmax(0,1fr))"]');
    assert(grid?.children.length === 3 && grid.querySelector('div[style*="align-items:center"]')?.textContent === 'Source', 'Grids keep three tracks, correct child order, and centered box contents');
    assert(grid.querySelectorAll('svg[aria-hidden="true"]').length === 3 && !layoutResult.html.includes('[server]'), 'Known component icons render as decorative shapes in HTML');
    const iconLayout = render('<row><box size="40px"><icon name="network" size="xl"/></box><box flex={1}><text>Network option</text></box></row><row><box size="40px"><icon name="unrecognized-very-long-icon-name"/></box><box flex={1}><text>Other option</text></box></row>');
    const iconDoc = parse(iconLayout.html), networkIcon = iconDoc.querySelector('svg');
    assert(networkIcon?.querySelectorAll('rect').length === 3 && !iconDoc.body.textContent.includes('[network]'), 'Network icon renders as a bounded vector graphic');
    assert(iconDoc.querySelector('[role="img"][aria-label="unrecognized-very-long-icon-name"]')?.textContent === '◇' && iconLayout.md.includes('[unrecognized-very-long-icon-name]'), 'Unknown icons use a compact accessible HTML fallback and retain their name in Markdown');
    const favicon = render('<box><row><favicon url="https://example.com" size="24px"/><text>[Article](https://example.com/post)</text></row><favicon url="javascript:alert(1)" size="999px"/></box>');
    const faviconDoc = parse(favicon.html), sites = faviconDoc.querySelectorAll('[role="img"]');
    assert(sites.length === 2 && sites[0].getAttribute('aria-label') === 'Website: example.com' && sites[0].querySelector('svg').getAttribute('width') === '24' && sites[1].querySelector('svg').getAttribute('width') === '64', 'Favicon components use local bounded symbols without loading arbitrary URLs');
    assert(faviconDoc.querySelector('a[href="https://example.com/post"]') && !favicon.html.includes('<favicon') && !favicon.md.includes('<favicon') && favicon.md.includes('Article'), 'Site links survive and favicon markup does not leak into HTML or Markdown');
    assert(render('```xml\n<favicon url="https://example.com"/>\n```').html.includes('&lt;favicon'), 'Favicon examples in code remain literal');
    assert(!layoutResult.md.includes('<grid') && ['Source','Transfer','Destination'].every((value) => layoutResult.md.includes(value)), 'Pure Markdown retains each grid item without component syntax');

    const routes = '<box border><table><table-row><table-cell width="37%">**Destination**</table-cell><table-cell>**Next hop**</table-cell></table-row><table-row><table-cell><text>`192.0.2.0/24`</text></table-cell><table-cell>Primary | backup</table-cell></table-row></table><caption>Saved routes</caption></box>';
    const routesResult = render(routes), routesDoc = parse(routesResult.html);
    const routeTable = routesDoc.querySelector('.rich-box table');
    assert(routeTable?.querySelector('th[scope="col"][style="width:37%"]')?.textContent === 'Destination' && routeTable.querySelector('tbody td code')?.textContent === '192.0.2.0/24', 'Table component preserves column width, header semantics, and inline code');
    assert(routeTable.closest('.rich-box').querySelector('p')?.textContent === 'Saved routes' && routesResult.md.includes('Primary \\| backup'), 'Table wrappers keep the following caption inside the box and escape Markdown cell pipes');
    const log = render('<table><table-row><table-cell>**Ready**</table-cell><table-cell>Begin recovery</table-cell></table-row><table-row><table-cell>**Done**</table-cell><table-cell>Check traffic</table-cell></table-row></table>');
    assert(!parse(log.html).querySelector('thead') && parse(log.html).querySelectorAll('tbody tr').length === 2 && log.md.includes('| **Ready** | Begin recovery |'), 'Headerless component tables retain every data row');
    const mixedTable = 'Before\n\n| Capability | Supported |\n|---|---|\n| Alpha | <text color="success">Yes</text> |\n| Beta | <text color="danger">No</text> |\n\nAfter';
    const mixedTableResult = render(mixedTable), mixedTableDoc = parse(mixedTableResult.html);
    const mixedTableRows = mixedTableDoc.querySelectorAll('table tbody tr');
    assert(mixedTableRows.length === 2 && mixedTableRows[0].cells[1].querySelector('span[style*="color:#16a34a"]')?.textContent === 'Yes' && mixedTableRows[1].cells[1].querySelector('span[style*="color:#dc2626"]')?.textContent === 'No', 'Markdown table rows retain inline component colors and cell alignment');
    assert(mixedTableResult.md.includes('| Alpha | Yes |') && !mixedTableResult.md.includes('<text') && parse(marked.parse(mixedTableResult.md)).querySelectorAll('table tbody tr').length === 2, 'Pure Markdown keeps styled component values in a valid table');
    const styledTable = render(mixedTable, {mdHtml:true});
    assert(styledTable.md.includes('<span style="color:#16a34a">Yes</span>') && parse(marked.parse(styledTable.md)).querySelectorAll('table tbody tr').length === 2, 'HTML-enabled Markdown retains table colors without breaking table syntax');
    // Keep mixed inline components inside their original Markdown table cells.
    const inlineTable = '| Event | Status | Detail |\n| --- | :---: | --- |\n| Maintenance | <icon name="check-circle" color="success"/> | <bold>Ready</bold> |\n| Failure | <icon name="x" color="danger"/> | <text color="success">Good <italic>state</italic></text> |\n| Other | <favicon url="https://example.com"/> | End |\n\nAfter table.';
    for (const options of [{}, {mdHtml:true}]) {
      const result = render(inlineTable, options), htmlDoc = parse(result.html), mdDoc = parse(marked.parse(result.md));
      const rows = htmlDoc.querySelectorAll('table tbody tr');
      assert(rows.length === 3 && rows[0].cells[1].querySelector('svg') && rows[1].cells[1].textContent === '×' && rows[1].cells[2].textContent === 'Good state' && rows[2].cells[1].querySelector('[role="img"]'), 'HTML keeps mixed inline components in their table cells');
      assert(mdDoc.querySelectorAll('table tbody tr').length === 3 && mdDoc.querySelector('table').nextElementSibling?.textContent === 'After table.', 'Markdown keeps every table row and following prose');
    }

    const statesSource = '## Before the selector\n\n{@body const [stage,setStage] = DIL.useState("test")}\n{@body const steps = {test:["Fence the source"],recover:["Bring up the gateway"]}}\n<box border><segmented-control value={stage} onChange={setStage} options={[{label:"Test",value:"test"},{label:"Recover",value:"recover"}]}/><title>{stage}</title>{#each steps[stage] as step}<row><icon name="check-circle-2"/><text>{step}</text></row>{/each}</box>\n\n## After the selector';
    const stateResult = render(statesSource), stateDoc = parse(stateResult.html);
    const snapshots = [...stateDoc.querySelectorAll('.rich-box')];
    assert(snapshots.map((snapshot) => snapshot.querySelector('h3')?.textContent).join(',') === 'test,recover' && snapshots[1].textContent.includes('Bring up the gateway'), 'Segmented controls export both bounded state snapshots in source order');
    assert(stateDoc.querySelectorAll('h2').length === 2 && !/\{@body|\{#each|segmented-control|Original source is preserved/.test(stateResult.md), 'State declarations preserve surrounding prose and leave both states readable in Markdown');
    assert(CGXRich.expand('{@body const choices = getChoices()}<text>{choices}</text>').unsupported, 'Body bindings reject unrecognized runtime calls');

    const joplin = await richTest.exportConversation('joplin', {format:'jex',md:true,html:false,images:true,files:true,json:false,thinking:false,mdHtml:false,jexCompactHtml:true,branches:false,embeddedMd:true,modernEmbeddedMd:true}, '', {}, makeConversation(writing + '\n\n' + palette + '\n\n' + matrix));
    const joplinMarkdown = joplin.files.find((file) => file.name.endsWith('.modern.joplin.md'))?.content || '';
    assert(joplin.files.filter((file) => file.name.endsWith('.png')).length === 3 && joplinMarkdown.includes('images/img-002.png') && joplinMarkdown.includes('Sample document') && joplinMarkdown.includes('Second arbitrary description') && !joplinMarkdown.includes('</WritingBlock>'), 'Joplin export options retain writing content, palette entries, and linked state-diagram resources');
    const quoted = render('<WritingBlock subject="A > B"><text>Preserved</text></WritingBlock>');
    assert(parse(quoted.html).querySelector('.writing-block').textContent.includes('A > B') && quoted.html.includes('Preserved'), 'Quoted comparison signs do not break component tag boundaries');
    const unsafe = render('<card onclick="alert(1)"><box background="url(https://example.com/x)" size="24px"/><text>&lt;img src=x onerror=alert(1)&gt;</text></card>');
    assert(!parse(unsafe.html).querySelector('img,script') && !unsafe.html.includes('onclick=') && !unsafe.html.includes('background:url'), 'Untrusted markup and arbitrary CSS do not become executable component content');
    const unknown = render('<FutureWidget>Keep this content.</FutureWidget>');
    assert(parse(unknown.html).body.textContent.includes('Keep this content.'), 'Unknown components retain their content as literal markup');

    // Local source fixtures are optional and remain outside version control.
    let supplied = null;
    try { const response = await fetch('../troubleshooting/rich-source-fixtures.json'); if (response.ok) supplied = await response.json(); } catch (_) { /* Portable checks do not require private conversation data. */ }
    if (supplied) {
      const documents = Array.isArray(supplied) ? supplied : [supplied];
      for (let index = 0; index < documents.length; index++) {
        const conversation = makeConversation(documents[index]);
        const counts = await richTest.prepareSourceDiagrams(conversation);
        const packaged = await richTest.exportConversation('supplied', {md:true,html:true,images:true,files:false,json:false,thinking:false,mdHtml:true,branches:false,embeddedMd:false}, '', {}, conversation);
        const html = packaged.files.find((file) => file.name.endsWith('.html')).content;
        const doc = parse(html), message = conversation.mapping.answer.message;
        assert(counts.requested === 5 && counts.resolved === 5 && counts.png === 5, 'Supplied document resolves its convention diagram, three comparison states, and integration diagram');
        assert(doc.querySelectorAll('.writing-block').length === 1 && doc.querySelector('.writing-block').textContent.includes('Quality Assurance'), 'Supplied writing block includes its complete document through the final section');
        const paletteCard = [...doc.querySelectorAll('section')].find((section) => section.querySelector('h3')?.textContent === 'Semantic color palette');
        assert(!!paletteCard && paletteCard.querySelectorAll('div[style*="background:#"]').length === 7, 'Supplied palette includes all seven color swatches');
        assert(paletteCard.textContent.includes('Management and control plane') && paletteCard.textContent.includes('Replication and synchronization'), 'Supplied palette descriptions are preserved');
        assert(!doc.body.textContent.includes('{#each') && !doc.body.textContent.includes('{/each}') && !doc.body.textContent.includes('{item.') && !html.includes('Diagram unavailable'), 'Supplied export contains no unresolved template loops or unavailable diagrams');
        assert(packaged.files.filter((file) => file.name.endsWith('.svg')).length === 5 && packaged.files.filter((file) => file.name.endsWith('.png')).length === 5, 'Supplied export packages five SVG and five PNG files');
        const stateSvgs = message.metadata.cgx_dom_diagrams.map((item) => item.svg).filter((svg) => svg.includes('Recovery segment'));
        assert(stateSvgs.length === 3 && stateSvgs[0].includes('Powered off') && stateSvgs[1].includes('Isolated workload testing') && stateSvgs[2].includes('Recovery prefixes advertised'), 'All three supplied state diagrams preserve their distinct operational labels');
        assert(['Normal operation','Isolated recovery test','Actual disaster recovery'].every((label) => [...doc.querySelectorAll('strong')].some((node) => node.textContent === label)), 'Every supplied comparison-state heading is formatted instead of leaking Markdown asterisks');
        const previewContext = CGX.createContext();
        const previewTurns = CGX.buildTurns(conversation, previewContext, null, {mdHtml:true});
        const preview = {ctx:previewContext,html:previewTurns[0].html.join('')};
        let previewHtml = preview.html;
        for (const image of preview.ctx.images) previewHtml = previewHtml.split(image.ph).join(image.candidates[0]);
        document.getElementById('document-preview').innerHTML = previewHtml;
      }
      if (location.hash === '#preview') { document.getElementById('results').hidden = true; document.querySelector('h1').hidden = true; }
    }
    document.getElementById('results').textContent = checks.join('\n') + `\n\n${checks.length} checks passed.`;
    globalThis.richTestResult = {passed:checks.length,failed:0};
  } catch (error) {
    document.getElementById('results').textContent = checks.join('\n') + `\nFAIL: ${error.stack}`;
    globalThis.richTestResult = {passed:checks.length,failed:1,error:String(error)};
  }
})();
