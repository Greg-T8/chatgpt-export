// ---------------------------------------------------------------------------
// Description   : Parse bounded rich templates and render safe document components.
// Context       : ChatGPT Markdown Export; shared document and SVG source pipeline.
// Author        : Greg Tate & coding agent
// Last Modified : 2026-12-02
// Revision History:
//   2026-12-02 - Initial shared expression, template, and component parsers.
// ---------------------------------------------------------------------------
(() => {
  const blocked = new Set(['__proto__', 'prototype', 'constructor']);
  const own = (value, key) => Object.hasOwn(value, key);
  const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
  const codePattern = /(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:\n\1[ \t]*(?=\n|$)|$)|(`+)[^\n]*?\2/g;

  // Share literal-code boundaries with diagram extraction so examples do not become assets.
  function codeRanges(source) {
    return [...String(source).matchAll(codePattern)].map((match) => ({start:match.index,end:match.index + match[0].length}));
  }

  // Protect literal code and document bodies from template evaluation.
  function protect(source, writing = false) {
    let prefix = 'CGXRICHCODE';
    while (source.includes(prefix)) prefix += 'X';
    const values = [];
    const keep = (value) => `${prefix}${values.push(value) - 1}Z`;
    if (writing) source = source.replace(/<WritingBlock\b[^>]*>[\s\S]*?<\/WritingBlock\s*>|:::writing\{[^}]*\}[\s\S]*?\n:::/gi, keep);
    source = source.replace(codePattern, keep);
    return {source,restore:(text) => String(text).replace(new RegExp(`${prefix}(\\d+)Z`, 'g'), (_match, index) => values[Number(index)] ?? '')};
  }

  // Match nested braces without treating braces inside strings as delimiters.
  function brace(source, start) {
    let depth = 0, quote = null;
    for (let index = start; index < source.length; index++) {
      const char = source[index];
      if (quote) {
        if (char === '\\') index++;
        else if (char === quote) quote = null;
      } else if (char === '"' || char === "'") quote = char;
      else if (char === '{') depth++;
      else if (char === '}' && --depth === 0) return {body:source.slice(start + 1, index),end:index + 1};
    }
    throw new Error('Unclosed template expression');
  }

  // Tokenize markup without confusing quoted comparison signs or attribute expressions with tags.
  function* markupTags(source) {
    for (let index = 0; index < source.length; index++) {
      if (source[index] === '{') {
        try { index = brace(source, index).end - 1; } catch (_) { /* Ordinary prose can contain literal braces. */ }
        continue;
      }
      if (source[index] !== '<') continue;
      const header = source.slice(index).match(/^<(\/?)([A-Za-z][\w:-]*)\b/);
      if (!header) continue;
      let quote = null, end = index + header[0].length;
      for (; end < source.length; end++) {
        const char = source[end];
        if (quote) {
          if (char === '\\') end++;
          else if (char === quote) quote = null;
        } else if (char === '"' || char === "'") quote = char;
        else if (char === '{') end = brace(source, end).end - 1;
        else if (char === '>') break;
      }
      if (end >= source.length) continue;
      const raw = source.slice(index, end + 1);
      const selfClosing = /\/\s*>$/.test(raw);
      yield {raw,start:index,end:end + 1,tag:header[2].toLowerCase(),closing:!!header[1],selfClosing,attrsStart:header[0].length,attrsEnd:selfClosing ? raw.lastIndexOf('/') : raw.length - 1};
      index = end;
    }
  }

  // Keep literal quoted attributes distinct from braced expression values.
  function* attributeTokens(tag) {
    let cursor = tag.attrsStart;
    while (cursor < tag.attrsEnd) {
      if (/\s/.test(tag.raw[cursor])) { cursor++; continue; }
      const name = tag.raw.slice(cursor).match(/^[\w:-]+/)?.[0];
      if (!name) { cursor++; continue; }
      cursor += name.length;
      while (/\s/.test(tag.raw[cursor] || '')) cursor++;
      if (tag.raw[cursor] !== '=') { yield {name,kind:'boolean',value:'true'}; continue; }
      cursor++;
      while (/\s/.test(tag.raw[cursor] || '')) cursor++;
      const start = cursor, char = tag.raw[cursor];
      if (char === '"' || char === "'") {
        cursor++;
        const first = cursor;
        while (cursor < tag.attrsEnd && tag.raw[cursor] !== char) { if (tag.raw[cursor] === '\\') cursor++; cursor++; }
        yield {name,kind:'quoted',value:tag.raw.slice(first, cursor),start,end:++cursor};
      } else if (char === '{') {
        const value = brace(tag.raw, cursor); cursor = value.end;
        yield {name,kind:'expression',value:value.body,start,end:cursor};
      } else {
        while (cursor < tag.attrsEnd && !/\s/.test(tag.raw[cursor])) cursor++;
        yield {name,kind:'literal',value:tag.raw.slice(start, cursor),start,end:cursor};
      }
    }
  }

  // Decode text entities without parsing attribute values as a separate HTML document.
  function decodeEntities(value) {
    return value.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (whole, entity) => {
      if (entity[0] !== '#') return {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:'\u00a0'}[entity.toLowerCase()] || whole;
      const number = entity[1].toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
      return number > 0 && number <= 0x10ffff ? String.fromCodePoint(number) : '\ufffd';
    });
  }

  // Parse expressions into data nodes; evaluate only selected logical and conditional branches.
  function expression(source, environment, budget) {
    const lexer = /\s+|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?|[A-Za-z_$][\w$]*|===|!==|==|!=|<=|>=|&&|\|\||\?\?|[()[\]{},.:?+\-*/%!<>]/gy;
    const tokens = [];
    let position = 0, cursor = 0;
    while (position < source.length) {
      lexer.lastIndex = position;
      const match = lexer.exec(source);
      if (!match || --budget.operations < 0) throw new Error('Unsupported or excessive template expression');
      position = lexer.lastIndex;
      if (!/^\s+$/.test(match[0])) tokens.push(match[0]);
    }
    const expect = (token) => { if (tokens[cursor++] !== token) throw new Error('Unexpected expression token'); };
    const stringValue = (token) => token[0] === '"' ? JSON.parse(token) : token.slice(1, -1).replace(/\\(u[0-9a-fA-F]{4}|[\\'"bfnrt])/g, (_match, code) => code[0] === 'u' ? String.fromCharCode(parseInt(code.slice(1), 16)) : {'\\':'\\',"'":"'",'"':'"',b:'\b',f:'\f',n:'\n',r:'\r',t:'\t'}[code]);
    const primary = (depth) => {
      if (depth > 24 || --budget.operations < 0) throw new Error('Expression nesting limit exceeded');
      const token = tokens[cursor++];
      let node;
      if (['!', '+', '-'].includes(token)) return {kind:'unary',operator:token,child:primary(depth + 1)};
      if (token === '(') { node = conditional(depth + 1); expect(')'); }
      else if (token === '[') {
        const children = [];
        while (tokens[cursor] !== ']') {
          if (children.length >= 256) throw new Error('Array size limit exceeded');
          children.push(conditional(depth + 1));
          if (tokens[cursor] !== ',') break;
          cursor++;
        }
        expect(']'); node = {kind:'array',children};
      } else if (token === '{') {
        const fields = [];
        while (tokens[cursor] !== '}') {
          const keyToken = tokens[cursor++];
          if (!keyToken || fields.length >= 128) throw new Error('Object size limit exceeded');
          const key = /^['"]/.test(keyToken) ? stringValue(keyToken) : keyToken;
          if (blocked.has(key) || !/^[\w$ -]+$/.test(key)) throw new Error('Unsupported object key');
          expect(':'); fields.push([key, conditional(depth + 1)]);
          if (tokens[cursor] !== ',') break;
          cursor++;
        }
        expect('}'); node = {kind:'object',fields};
      } else if (token && /^['"]/.test(token)) node = {kind:'literal',value:stringValue(token)};
      else if (token && /^(?:\d|\.\d)/.test(token)) node = {kind:'literal',value:Number(token)};
      else if (['true','false','null'].includes(token)) node = {kind:'literal',value:token === 'null' ? null : token === 'true'};
      else if (token && /^[A-Za-z_$][\w$]*$/.test(token) && !blocked.has(token)) node = {kind:'variable',name:token};
      else throw new Error('Unsupported expression value');
      while (tokens[cursor] === '.' || tokens[cursor] === '[') {
        const access = tokens[cursor++];
        const key = access === '.' ? {kind:'literal',value:tokens[cursor++]} : conditional(depth + 1);
        if (access === '[') expect(']');
        node = {kind:'property',object:node,key};
      }
      return node;
    };
    const precedence = {'??':1,'||':2,'&&':3,'===':4,'!==':4,'==':4,'!=':4,'<':5,'>':5,'<=':5,'>=':5,'+':6,'-':6,'*':7,'/':7,'%':7};
    const binary = (minimum, depth) => {
      let node = primary(depth + 1);
      while (own(precedence, tokens[cursor]) && precedence[tokens[cursor]] >= minimum) {
        const operator = tokens[cursor++];
        node = {kind:'binary',operator,left:node,right:binary(precedence[operator] + 1, depth + 1)};
      }
      return node;
    };
    const conditional = (depth) => {
      const test = binary(0, depth + 1);
      if (tokens[cursor] !== '?') return test;
      cursor++;
      const yes = conditional(depth + 1);
      expect(':');
      return {kind:'conditional',test,yes,no:conditional(depth + 1)};
    };
    const evaluate = (node, depth = 0) => {
      if (depth > 64 || --budget.operations < 0) throw new Error('Expression evaluation limit exceeded');
      const read = (child) => evaluate(child, depth + 1);
      if (node.kind === 'literal') return node.value;
      if (node.kind === 'variable') { if (!own(environment, node.name)) throw new Error('Unknown template variable'); return environment[node.name]; }
      if (node.kind === 'array') return node.children.map(read);
      if (node.kind === 'object') return Object.assign(Object.create(null), Object.fromEntries(node.fields.map(([key, value]) => [key, read(value)])));
      if (node.kind === 'property') {
        const value = read(node.object), key = read(node.key);
        if (blocked.has(String(key)) || value === null || typeof value !== 'object' || !own(value, key)) throw new Error('Unsupported property access');
        return value[key];
      }
      if (node.kind === 'conditional') return read(node.test) ? read(node.yes) : read(node.no);
      if (node.kind === 'unary') {
        const value = read(node.child);
        if (node.operator === '!') return !value;
        if (typeof value !== 'number') throw new Error('Unary arithmetic requires a number');
        return node.operator === '-' ? -value : value;
      }
      const left = read(node.left), operator = node.operator;
      if (operator === '&&') return left && read(node.right);
      if (operator === '||') return left || read(node.right);
      if (operator === '??') return left ?? read(node.right);
      const right = read(node.right);
      if (operator === '===') return left === right;
      if (operator === '!==') return left !== right;
      if (operator === '==' || operator === '!=') {
        if ([left,right].some((value) => value !== null && typeof value === 'object')) throw new Error('Object coercion is unavailable');
        const equal = left == right;
        return operator === '==' ? equal : !equal;
      }
      if (['<','>','<=','>='].includes(operator)) {
        if (typeof left !== typeof right || !['number','string'].includes(typeof left)) throw new Error('Unsupported comparison');
        return operator === '<' ? left < right : operator === '>' ? left > right : operator === '<=' ? left <= right : left >= right;
      }
      if (typeof left !== 'number' || typeof right !== 'number') throw new Error('Arithmetic requires numbers');
      const value = operator === '+' ? left + right : operator === '-' ? left - right : operator === '*' ? left * right : operator === '/' ? left / right : left % right;
      if (!Number.isFinite(value)) throw new Error('Non-finite arithmetic result');
      return value;
    };
    const tree = conditional(0);
    if (cursor !== tokens.length) throw new Error('Function calls and unsupported syntax are unavailable');
    return evaluate(tree);
  }

  // Expand document and SVG templates through one bounded tree walker.
  function expand(input, strict = false) {
    const original = String(input || '');
    try {
      if (original.length > 1000000) throw new Error('Template input limit exceeded');
      const literals = strict ? {source:original,restore:(value) => value} : protect(original, true);
      let source = literals.source;
      if (!strict && !/\{#(?:each|if)\b|<[A-Za-z][^>]*=\s*\{/.test(source)) return {source:original,unsupported:false};
      let quoted = '', end = 0;
      for (const tag of markupTags(source)) {
        let markup = '', cursor = 0;
        for (const attr of attributeTokens(tag)) {
          if (tag.tag === 'cite' && ['refs','ref'].includes(attr.name)) continue;
          if (!['expression','literal'].includes(attr.kind)) continue;
          const value = attr.kind === 'expression' ? '{#attribute ' + attr.value + '}' : escape(attr.value);
          markup += tag.raw.slice(cursor, attr.start) + '"' + value + '"';
          cursor = attr.end;
        }
        quoted += source.slice(end, tag.start) + markup + tag.raw.slice(cursor);
        end = tag.end;
      }
      source = quoted + source.slice(end);
      const budget = {operations:200000,iterations:0,size:0};
      const sequence = (start, nested, depth) => {
        if (depth > 12) throw new Error('Template nesting limit exceeded');
        const nodes = [];
        let cursor = start;
        while (cursor < source.length) {
          const open = source.indexOf('{', cursor);
          if (open < 0) { nodes.push({literal:source.slice(cursor)}); cursor = source.length; break; }
          nodes.push({literal:source.slice(cursor, open)});
          const value = brace(source, open), body = value.body.trim();
          cursor = value.end;
          if (/^\/(?:each|if)$|^:else(?:\s+if\s+|$)/.test(body)) {
            if (!nested) throw new Error('Unexpected template closing branch');
            return {nodes,end:cursor,stop:body};
          }
          if (body.startsWith('#each ')) {
            const header = body.match(/^#each\s+([\s\S]+)\s+as\s+([A-Za-z_$][\w$]*)(?:\s*,\s*([A-Za-z_$][\w$]*))?$/);
            if (!header || blocked.has(header[2]) || blocked.has(header[3])) throw new Error('Unsupported loop declaration');
            const children = sequence(cursor, true, depth + 1);
            if (children.stop !== '/each') throw new Error('Unclosed each loop');
            nodes.push({kind:'each',expression:header[1],variable:header[2],index:header[3],children:children.nodes}); cursor = children.end;
          } else if (body.startsWith('#if ')) {
            const branches = [];
            let condition = body.slice(4), children;
            do {
              children = sequence(cursor, true, depth + 1);
              branches.push({condition,children:children.nodes}); cursor = children.end;
              condition = children.stop?.startsWith(':else if ') ? children.stop.slice(9) : children.stop === ':else' ? null : undefined;
            } while (condition !== undefined);
            if (children.stop !== '/if') throw new Error('Unclosed conditional');
            nodes.push({kind:'if',branches});
          } else {
            const attribute = body.startsWith('#attribute ');
            nodes.push({kind:'value',expression:attribute ? body.slice(11) : value.body,attribute,raw:source.slice(open, value.end)});
          }
        }
        if (nested) throw new Error('Unclosed template block');
        return {nodes,end:cursor};
      };
      const render = (nodes, environment) => {
        let output = '';
        for (const node of nodes) {
          let fragment = node.literal;
          if (node.kind === 'each') {
            const values = expression(node.expression, environment, budget);
            if (!Array.isArray(values)) throw new Error('Loops require arrays');
            fragment = '';
            for (let index = 0; index < values.length; index++) {
              if (++budget.iterations > 1024) throw new Error('Template expansion limit exceeded');
              const local = Object.assign(Object.create(null), environment, {[node.variable]:values[index]});
              if (node.index) local[node.index] = index;
              fragment += render(node.children, local);
            }
          } else if (node.kind === 'if') {
            fragment = '';
            for (const branch of node.branches) if (branch.condition === null || expression(branch.condition, environment, budget)) { fragment = render(branch.children, environment); break; }
          } else if (node.kind === 'value') {
            const identifiers = node.expression.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '').match(/[A-Za-z_$][\w$]*/g) || [];
            const usesLocal = Object.keys(environment).some((key) => identifiers.includes(key));
            if (!strict && !node.attribute && !usesLocal) fragment = node.raw;
            else {
              const value = expression(node.expression, environment, budget);
              if (value === null || !['string','number','boolean'].includes(typeof value) || (typeof value === 'number' && !Number.isFinite(value))) throw new Error('Template output requires a scalar');
              fragment = escape(value);
            }
          }
          budget.size += fragment.length;
          if (budget.size > 2000000) throw new Error('Template output limit exceeded');
          output += fragment;
        }
        return output;
      };
      return {source:literals.restore(render(sequence(0, false, 0).nodes, Object.create(null))),unsupported:false};
    } catch (error) { return {source:original,unsupported:true,reason:error.message}; }
  }

  // Parse only the supported component vocabulary; unknown HTML remains literal text.
  function componentTree(source) {
    const root = {tag:'root',children:[]}, stack = [root];
    const tags = new Set(['writingblock','card','row','box','text','title','caption','divider','list','list-item','bold','italic','icon','link']);
    let cursor = 0;
    for (const match of markupTags(source)) {
      if (!tags.has(match.tag)) continue;
      const parent = stack.at(-1);
      parent.children.push({text:source.slice(cursor, match.start)});
      const tag = match.tag;
      if (match.closing) {
        if (stack.length > 1 && parent.tag === tag) stack.pop();
        else parent.children.push({text:match.raw});
      } else {
        const attrs = Object.create(null);
        for (const attr of attributeTokens(match)) if (attr.kind !== 'expression') attrs[attr.name] = decodeEntities(attr.value);
        const node = {tag,attrs,children:[]}; parent.children.push(node);
        if (!match.selfClosing && !['divider','icon'].includes(tag)) stack.push(node);
      }
      cursor = match.end;
    }
    stack.at(-1).children.push({text:source.slice(cursor)});
    return root;
  }

  // Convert component attributes to a fixed, typed set of presentation properties.
  function componentStyle(tag, attrs) {
    const palette = {primary:'#111827',secondary:'#6b7280',tertiary:'#f3f4f6',success:'#16a34a',danger:'#dc2626',warning:'#d97706',info:'#2563eb',transparent:'transparent'};
    const color = (value) => /^#[0-9a-f]{3,8}$/i.test(value || '') ? value : palette[value] || '';
    const length = (value) => /^\d+(?:\.\d+)?$/.test(value || '') ? `${Number(value) * 4}px` : /^\d+(?:\.\d+)?(?:px|%|em|rem)$/.test(value || '') ? value : '';
    const styles = [];
    const set = (key, value) => { if (value) styles.push(`${key}:${value}`); };
    if (tag === 'card' || tag === 'writingblock') styles.push('border:1px solid #e5e7eb','border-radius:12px','padding:16px','margin:16px 0','background:#fff','color:#111827');
    if (['card','box'].includes(tag)) styles.push('box-sizing:border-box','display:flex','flex-direction:column',`gap:${length(attrs.gap) || '8px'}`);
    if (tag === 'row') styles.push('display:flex','flex-wrap:wrap',`align-items:${attrs.align === 'start' ? 'flex-start' : 'center'}`,`justify-content:${attrs.justify === 'between' ? 'space-between' : attrs.justify === 'center' ? 'center' : 'flex-start'}`,`gap:${length(attrs.gap) || '8px'}`);
    if (tag === 'box') {
      set('background', color(attrs.background)); set('width', length(attrs.width || attrs.size)); set('height', length(attrs.height || attrs.size));
      set('padding', length(attrs.padding || attrs.p)); set('border-radius', {full:'9999px',sm:'4px',md:'8px',lg:'12px'}[attrs.radius]);
      if (attrs.width || attrs.size) styles.push('flex-shrink:0');
      if (/^\d+(?:\.\d+)?$/.test(attrs.flex || '')) set('flex', attrs.flex);
      if (attrs.border === 'true') styles.push('border:1px solid #e5e7eb');
    }
    if (['text','caption','title','icon'].includes(tag)) {
      set('color', color(attrs.color)); set('font-size', {xs:'.75em',sm:'.875em',md:'1em',lg:'1.125em'}[attrs.size]);
      set('font-weight', {normal:'400',medium:'500',semibold:'600',bold:'700'}[attrs.weight]);
      if (tag === 'caption') styles.push('color:#6b7280','font-size:.8em','margin:0');
      if (tag === 'title') styles.push('font-weight:600','margin:0');
    }
    return styles.join(';');
  }

  // Render component structure while delegating ordinary prose and code to Markdown.
  function renderComponents(input, format, options = {}) {
    const literals = protect(String(input));
    const tree = componentTree(literals.source);
    const markdown = globalThis.marked;
    const dedent = (value) => {
      const lines = value.split('\n'), nonempty = lines.filter((line) => line.trim() && !/^(?:CGXT\d+Z|!\[[^\]]*\]\(CGXIMG\d+Z\))$/.test(line.trim()));
      const indent = nonempty.length ? Math.min(...nonempty.map((line) => line.match(/^\s*/)[0].length)) : 0;
      return lines.map((line) => line.slice(Math.min(indent, line.match(/^\s*/)[0].length))).join('\n').trim();
    };
    const plain = (value, inline, target, componentIndent) => {
      const restored = literals.restore(value);
      const text = componentIndent ? dedent(restored) : restored;
      if (target === 'md') return text;
      return text.trim() ? inline ? markdown.parseInline(text.trim()) : markdown.parse(text) : '';
    };
    const render = (node, inline = false, target = format, componentIndent = false) => {
      if (node.text !== undefined) return plain(node.text, inline, target, componentIndent);
      const attrs = node.attrs || {}, tag = node.tag;
      const children = (childInline = false) => node.children.map((child) => render(child, childInline, target, !['root','writingblock'].includes(tag))).join('');
      if (tag === 'root') return children();
      if (target === 'md' && options.htmlAllowed && ['card','row','box','writingblock'].includes(tag)) return `\n\n${render(node, inline, 'html')}\n\n`;
      if (tag === 'writingblock') {
        const documentNodes = node.children.map((child, index) => index === 0 && child.text !== undefined ? {...child,text:literals.restore(child.text).trimStart().replace(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/, (_match, yaml) => `\n\n\`\`\`yaml\n${yaml}\n\`\`\`\n\n`)} : child);
        const label = attrs.subject || attrs.title || 'Writing';
        const body = documentNodes.map((child) => render(child, false, target)).join('').trim();
        if (target === 'md') return `\n\n> **${escape(label)}**\n>\n${body.split('\n').map((line) => `> ${line}`).join('\n')}\n\n`;
        return `<section class="writing-block" style="${componentStyle(tag, attrs)}"><div style="color:#6b7280;border-bottom:1px solid #e5e7eb;padding-bottom:8px;margin-bottom:12px">${escape(label)}</div>${body}</section>`;
      }
      if (tag === 'icon') {
        const glyph = {x:'×',cross:'×',circle:'●',dot:'●','arrow-right':'→',check:'✓'}[attrs.name] || `[${attrs.name || 'icon'}]`;
        return target === 'md' ? glyph : `<span style="${componentStyle(tag, attrs)}">${escape(glyph)}</span>`;
      }
      if (tag === 'divider') return target === 'md' ? '\n\n---\n\n' : '<hr>';
      if (target === 'md') {
        const body = children(['row','title','text','caption','bold','italic','link'].includes(tag)).trim();
        if (tag === 'title' || tag === 'bold') return `**${body}**`;
        if (tag === 'caption' || tag === 'italic') return `*${body}*`;
        if (tag === 'list') {
          let index = 0;
          const lines = node.children.map((child) => child.tag === 'list-item' ? `${attrs.marker === 'number' ? `${++index}.` : '-'} ${child.children.map((item) => render(item, false, target, true)).join('').trim()}` : render(child, false, target, true).trim()).filter(Boolean);
          return `\n\n${lines.join('\n')}\n\n`;
        }
        if (tag === 'list-item') return `\n- ${body}`;
        if (tag === 'box' && !body && attrs.background) return options.htmlAllowed ? `<span style="display:inline-block;${componentStyle(tag, attrs)}"></span>` : '■';
        return ['card','list'].includes(tag) ? `\n\n${body}\n\n` : tag === 'row' ? `\n${node.children.map((child) => render(child, true, target).trim()).filter(Boolean).join(' | ')}\n` : body;
      }
      const element = {card:'section',row:'div',box:'div',text:'span',title:'h3',caption:'p',list:attrs.marker === 'number' ? 'ol' : 'ul','list-item':'li',bold:'strong',italic:'em',link:'a'}[tag] || 'div';
      const href = tag === 'link' && /^(?:https?:\/\/|mailto:|#|\.\.?\/)/i.test(attrs.href || '') ? ` href="${escape(attrs.href)}"` : '';
      return `<${element}${href} style="${componentStyle(tag, attrs)}">${children(['row','text','title','caption','bold','italic','link'].includes(tag))}</${element}>`;
    };
    return render(tree);
  }

  globalThis.CGXRich = {expand,renderComponents,protect,codeRanges};
})();
