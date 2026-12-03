// ---------------------------------------------------------------------------
// Description   : Parse bounded rich templates and render safe document components.
// Context       : ChatGPT Markdown Export; shared document and SVG source pipeline.
// Author        : Greg Tate & coding agent
// Last Modified : 2026-12-03
// Revision History:
//   2026-12-03 - Render site favicon components as local neutral symbols.
//   2026-12-03 - Render network icons and contain unknown icon fallbacks.
//   2026-12-03 - Preserve Markdown tables containing styled text components.
//   2026-12-03 - Render rich columns, badges, and filled status icons.
//   2026-12-03 - Preserve external link bindings for citation resolution.
//   2026-12-03 - Evaluate bounded numeric rounding in diagram templates.
//   2026-12-03 - Support bounded Array.from repetition and scorecard components.
//   2026-12-02 - Export grids, tables, icons, and static views of state controls.
//   2026-12-02 - Resolve SVG template strings and structured box borders.
//   2026-12-02 - Initial shared expression, template, and component parsers.
// ---------------------------------------------------------------------------
(() => {
  const blocked = new Set(['__proto__', 'prototype', 'constructor']);
  const own = (value, key) => Object.hasOwn(value, key);
  const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
  const codePattern = /(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:\n\1[ \t]*(?=\n|$)|$)|(`+)[^\n]*?\2|<\/?[A-Za-z]/g;
  const templatePattern = /`(?:\\[\s\S]|[^`\\])*`/y;

  // Share literal-code boundaries with diagram extraction so examples do not become assets.
  function codeRanges(source) {
    const ranges = [];
    const pattern = new RegExp(codePattern);
    for (let match; (match = pattern.exec(source));) {
      if (match[1] || match[2]) {
        ranges.push({start:match.index,end:pattern.lastIndex});
        continue;
      }
      // Backticks inside markup attributes belong to the attribute expression.
      try {
        const tag = markupTag(source, match.index);
        if (tag) pattern.lastIndex = tag.end;
      } catch (_) { /* Incomplete markup can still contain literal Markdown code. */ }
    }
    return ranges;
  }

  // Protect literal code and document bodies from template evaluation.
  function protect(source, writing = false) {
    let prefix = 'CGXRICHCODE';
    while (source.includes(prefix)) prefix += 'X';
    const values = [];
    const keep = (value) => `${prefix}${values.push(value) - 1}Z`;
    if (writing) source = source.replace(/<WritingBlock\b[^>]*>[\s\S]*?<\/WritingBlock\s*>|:::writing\{[^}]*\}[\s\S]*?\n:::/gi, keep);
    let protectedSource = '', cursor = 0;
    for (const {start, end} of codeRanges(source)) {
      protectedSource += source.slice(cursor, start) + keep(source.slice(start, end));
      cursor = end;
    }
    return {source:protectedSource + source.slice(cursor),restore:(text) => String(text).replace(new RegExp(`${prefix}(\\d+)Z`, 'g'), (_match, index) => values[Number(index)] ?? '')};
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
      else if (char === '`') {
        templatePattern.lastIndex = index;
        if (!templatePattern.test(source)) throw new Error('Unclosed template string');
        index = templatePattern.lastIndex - 1;
      } else if (char === '{') depth++;
      else if (char === '}' && --depth === 0) return {body:source.slice(start + 1, index),end:index + 1};
    }
    throw new Error('Unclosed template expression');
  }

  // Read one tag without confusing quoted comparison signs or attribute expressions with tag boundaries.
  function markupTag(source, start) {
    const header = source.slice(start).match(/^<(\/?)([A-Za-z][\w:-]*)\b/);
    if (!header) return null;
    let quote = null, end = start + header[0].length;
    for (; end < source.length; end++) {
      const char = source[end];
      if (quote) {
        if (char === '\\') end++;
        else if (char === quote) quote = null;
      } else if (char === '"' || char === "'") quote = char;
      else if (char === '{') end = brace(source, end).end - 1;
      else if (char === '>') break;
    }
    if (end >= source.length) return null;
    const raw = source.slice(start, end + 1);
    const selfClosing = /\/\s*>$/.test(raw);
    return {raw,start,end:end + 1,tag:header[2].toLowerCase(),closing:!!header[1],selfClosing,attrsStart:header[0].length,attrsEnd:selfClosing ? raw.lastIndexOf('/') : raw.length - 1};
  }

  // Tokenize markup outside template expressions.
  function* markupTags(source) {
    for (let index = 0; index < source.length; index++) {
      if (source[index] === '{') {
        try { index = brace(source, index).end - 1; } catch (_) { /* Ordinary prose can contain literal braces. */ }
        continue;
      }
      if (source[index] !== '<') continue;
      const tag = markupTag(source, index);
      if (!tag) continue;
      yield tag;
      index = tag.end - 1;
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
    // Initialize a static boolean checklist without executing its callback.
    const checklist = source.trim().match(/^([A-Za-z_$][\w$]*)\.map\(\s*\(\s*\)\s*=>\s*false\s*\)$/);
    if (checklist) {
      const values = own(environment, checklist[1]) && environment[checklist[1]];
      if (!Array.isArray(values) || values.length > 256) throw new Error('Unsupported checklist initializer');
      return values.map(() => false);
    }
    const lexer = /\s+|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?|[A-Za-z_$][\w$]*|===|!==|==|!=|<=|>=|&&|\|\||\?\?|[()[\]{},.:?+\-*/%!<>]/gy;
    const tokens = [];
    let position = 0, cursor = 0;
    while (position < source.length) {
      const pattern = source[position] === '`' ? templatePattern : lexer;
      pattern.lastIndex = position;
      const match = pattern.exec(source);
      if (!match || --budget.operations < 0) throw new Error('Unsupported or excessive template expression');
      position = pattern.lastIndex;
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
      } else if (token === 'Math' && tokens[cursor] === '.' && ['floor','ceil','round','trunc'].includes(tokens[cursor + 1]) && tokens[cursor + 2] === '(') {
        // Accept only fixed numeric rounding operations with one argument.
        const method = tokens[cursor + 1];
        cursor += 3;
        const argument = conditional(depth + 1);
        expect(')');
        node = {kind:'round',method,argument};
      } else if (token === 'Array' && tokens[cursor] === '.' && tokens[cursor + 1] === 'from' && tokens[cursor + 2] === '(') {
        // Recognize only Array.from with a single length object, never arbitrary calls.
        cursor += 3;
        const argument = conditional(depth + 1);
        expect(')');
        node = {kind:'arrayFrom',argument};
      } else if (token && /^['"]/.test(token)) node = {kind:'literal',value:stringValue(token)};
      else if (token?.startsWith('`')) node = {kind:'template',value:token.slice(1, -1)};
      else if (token && /^(?:\d|\.\d)/.test(token)) node = {kind:'literal',value:Number(token)};
      else if (['true','false','null'].includes(token)) node = {kind:'literal',value:token === 'null' ? null : token === 'true'};
      else if (token && /^[A-Za-z_$][\w$]*$/.test(token) && !blocked.has(token)) {
        // Count checked items using only the fixed filter(Boolean).length idiom.
        if (tokens.slice(cursor, cursor + 7).join(' ') === '. filter ( Boolean ) . length') {
          cursor += 7; node = {kind:'checkedCount',name:token};
        } else node = {kind:'variable',name:token};
      }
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
      if (node.kind === 'template') {
        // Interpolate scalar values through the same expression grammar as other attributes.
        const escapes = {n:'\n',r:'\r',t:'\t',b:'\b',f:'\f',v:'\v','`':'`','\\':'\\','$':'$'};
        const markers = /\\[\s\S]|\$\{/g;
        let output = '', end = 0;
        for (let marker; (marker = markers.exec(node.value));) {
          output += node.value.slice(end, marker.index);
          if (marker[0] === '${') {
            const interpolation = brace(node.value, marker.index + 1);
            const value = expression(interpolation.body, environment, budget);
            if (!['string','number','boolean'].includes(typeof value) || (typeof value === 'number' && !Number.isFinite(value))) throw new Error('Template output requires a scalar');
            output += String(value);
            markers.lastIndex = interpolation.end;
          } else {
            const escaped = marker[0][1];
            if (!own(escapes, escaped)) throw new Error('Unsupported template string escape');
            output += escapes[escaped];
          }
          end = markers.lastIndex;
        }
        return output + node.value.slice(end);
      }
      if (node.kind === 'variable') { if (!own(environment, node.name)) throw new Error('Unknown template variable'); return environment[node.name]; }
      if (node.kind === 'checkedCount') {
        // Count truthy values in an already evaluated, bounded array.
        const values = own(environment, node.name) && environment[node.name];
        if (!Array.isArray(values) || values.length > 256) throw new Error('Unsupported checklist count');
        return values.filter(Boolean).length;
      }
      if (node.kind === 'array') return node.children.map(read);
      if (node.kind === 'round') {
        // Reject coercion and non-finite results from numeric rounding.
        const value = read(node.argument);
        if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error('Rounding requires a finite number');
        return Math[node.method](value);
      }
      if (node.kind === 'object') return Object.assign(Object.create(null), Object.fromEntries(node.fields.map(([key, value]) => [key, read(value)])));
      if (node.kind === 'arrayFrom') {
        // Limit generated arrays before allocating them or entering a template loop.
        const argument = read(node.argument);
        if (!argument || typeof argument !== 'object' || Array.isArray(argument) || Object.keys(argument).length !== 1 || !own(argument, 'length') || !Number.isInteger(argument.length) || argument.length < 0 || argument.length > 256) throw new Error('Unsupported Array.from length');
        return Array.from({length:argument.length});
      }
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

  // Expand a leading segmented control as one static copy of its box per option.
  function staticStateBoxes(source) {
    if (!/<segmented-control\b/i.test(source)) return source;
    let option = 'CGXSTATEOPTION';
    while (source.includes(option)) option += 'X';
    const boxes = [], edits = [];
    for (const tag of markupTags(source)) {
      if (tag.tag === 'box') {
        if (tag.selfClosing) continue;
        if (!tag.closing) boxes.push({tag});
        else {
          const box = boxes.pop();
          if (!box?.control) continue;
          const {control, choices, state} = box;
          edits.push(
            {start:box.tag.start,end:box.tag.start,text:`{#each ${choices} as ${option}}`},
            {start:control.start,end:control.end,text:`{@body const ${state} = ${option}.value}`},
            {start:tag.end,end:tag.end,text:'{/each}'}
          );
        }
      } else if (tag.tag === 'segmented-control' && tag.selfClosing) {
        const box = boxes.at(-1);
        if (!box || source.slice(box.tag.end, tag.start).trim()) continue;
        const bindings = new Map([...attributeTokens(tag)].filter((attr) => attr.kind === 'expression').map((attr) => [attr.name, attr.value.trim()]));
        const state = bindings.get('value'), choices = bindings.get('options');
        if (choices && /^[A-Za-z_$][\w$]*$/.test(state || '') && !blocked.has(state)) Object.assign(box, {control:tag,choices,state});
      }
    }
    let output = '', cursor = 0;
    for (const edit of edits.sort((a, b) => a.start - b.start)) {
      output += source.slice(cursor, edit.start) + edit.text;
      cursor = edit.end;
    }
    return output + source.slice(cursor);
  }

  // Expand document and SVG templates through one bounded tree walker.
  function expand(input, strict = false) {
    const original = String(input || '');
    try {
      if (original.length > 1000000) throw new Error('Template input limit exceeded');
      const literals = strict ? {source:original,restore:(value) => value} : protect(original, true);
      let source = literals.source;
      if (!strict && !/\{(?:#(?:each|if)|@body)\b|<[A-Za-z][^>]*=\s*\{/.test(source)) return {source:original,unsupported:false};
      if (!strict) source = staticStateBoxes(source);
      let quoted = '', end = 0;
      for (const tag of markupTags(source)) {
        let markup = '', cursor = 0;
        for (const attr of attributeTokens(tag)) {
          if (/^on[a-z]/i.test(attr.name)) {
            // Omit interactive handlers from static exports without evaluating them.
            markup += tag.raw.slice(cursor, attr.start);
            cursor = attr.end;
            continue;
          }
          if ((tag.tag === 'cite' && ['refs','ref'].includes(attr.name)) || (tag.tag === 'link' && ['url','href'].includes(attr.name) && attr.kind === 'expression')) continue;
          if (!['expression','literal'].includes(attr.kind)) continue;
          const type = tag.tag === 'box' && attr.name === 'border' ? '#border' : '#attribute';
          const value = attr.kind === 'expression' ? `{${type} ${attr.value}}` : escape(attr.value);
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
          } else if (!strict && body.startsWith('@body ')) {
            const state = body.match(/^@body\s+const\s+\[\s*([A-Za-z_$][\w$]*)\s*,\s*[A-Za-z_$][\w$]*\s*\]\s*=\s*DIL\.useState\(([\s\S]+)\)\s*;?$/);
            const binding = state || body.match(/^@body\s+const\s+([A-Za-z_$][\w$]*)\s*=\s*([\s\S]+?)\s*;?$/);
            if (!binding || blocked.has(binding[1])) throw new Error('Unsupported template declaration');
            nodes.push({kind:'binding',name:binding[1],expression:binding[2]});
          } else {
            const attribute = body.match(/^#(attribute|border)\s+([\s\S]*)$/);
            nodes.push({kind:'value',expression:attribute ? attribute[2] : value.body,attribute:attribute?.[1],raw:source.slice(open, value.end)});
          }
        }
        if (nested) throw new Error('Unclosed template block');
        return {nodes,end:cursor};
      };
      const render = (nodes, environment) => {
        let output = '';
        for (const node of nodes) {
          let fragment = node.literal;
          if (node.kind === 'binding') {
            environment[node.name] = expression(node.expression, environment, budget);
            continue;
          }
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
              if (node.attribute === 'border' && value && typeof value === 'object' && !Array.isArray(value)) {
                fragment = escape(JSON.stringify({size:value.size,color:value.color}));
              } else {
                if (!['string','number','boolean'].includes(typeof value) || (typeof value === 'number' && !Number.isFinite(value))) throw new Error('Template output requires a scalar');
                fragment = escape(value);
              }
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
    const tags = new Set(['writingblock','card','row','col','box','grid','grid-item','table','table-row','table-cell','text','title','caption','badge','divider','spacer','checkbox','button','list','list-item','bold','italic','icon','favicon','link']);
    let cursor = 0;
    for (const match of markupTags(source)) {
      if (!tags.has(match.tag)) continue;
      const parent = stack.at(-1);
      const tag = match.tag;
      // Keep ordinary HTML table column elements outside component containers.
      if (tag === 'col' && parent.tag === 'root') continue;
      // Reserve the table component for template rows and leave ordinary HTML to Markdown.
      if (tag === 'table' && (match.closing ? parent.tag !== 'table' : !/^\s*<table-row\b/i.test(source.slice(match.end)))) continue;
      if (tag === 'table-row' && (match.closing ? parent.tag !== tag : parent.tag !== 'table')) continue;
      if (tag === 'table-cell' && (match.closing ? parent.tag !== tag : parent.tag !== 'table-row')) continue;
      parent.children.push({text:source.slice(cursor, match.start)});
      if (match.closing) {
        if (stack.length > 1 && parent.tag === tag) stack.pop();
        else parent.children.push({text:match.raw});
      } else {
        const attrs = Object.create(null);
        for (const attr of attributeTokens(match)) if (attr.kind !== 'expression') attrs[attr.name] = decodeEntities(attr.value);
        const node = {tag,attrs,children:[]}; parent.children.push(node);
        if (!match.selfClosing && !['divider','spacer','icon','favicon'].includes(tag)) stack.push(node);
      }
      cursor = match.end;
    }
    stack.at(-1).children.push({text:source.slice(cursor)});
    return root;
  }

  // Convert component attributes to a fixed, typed set of presentation properties.
  function componentStyle(tag, attrs) {
    const palette = {default:'#111827',primary:'#111827',secondary:'#6b7280',tertiary:'#f3f4f6','surface-secondary':'#fafafa','surface-tertiary':'#f3f4f6',success:'#16a34a',danger:'#dc2626',caution:'#d97706',warning:'#d97706',info:'#2563eb',transparent:'transparent'};
    const color = (value) => {
      if (typeof value !== 'string') return '';
      if (/^#[0-9a-f]{3,8}$/i.test(value)) return value;
      return own(palette, value) ? palette[value] : '';
    };
    const length = (value) => /^\d+(?:\.\d+)?$/.test(value || '') ? `${Number(value) * 4}px` : /^\d+(?:\.\d+)?(?:px|%|em|rem)$/.test(value || '') ? value : '';
    const align = {start:'flex-start',center:'center',end:'flex-end',stretch:'stretch'};
    const justify = {...align,between:'space-between',evenly:'space-evenly'};
    const styles = [];
    const set = (key, value) => { if (value) styles.push(`${key}:${value}`); };
    if (tag === 'card' || tag === 'writingblock') styles.push('border:1px solid #e5e7eb','border-radius:12px','padding:16px','margin:16px 0','background:#fff','color:#111827');
    if (['card','box','col'].includes(tag)) styles.push('box-sizing:border-box','display:flex','flex-direction:column',`gap:${length(attrs.gap) || '8px'}`);
    if (tag === 'row') styles.push('display:flex','flex-wrap:wrap',`gap:${length(attrs.gap) || '8px'}`);
    if (tag === 'box' || tag === 'row' || tag === 'col') {
      set('align-items', own(align, attrs.align) ? align[attrs.align] : tag === 'row' ? 'center' : '');
      set('justify-content', own(justify, attrs.justify) ? justify[attrs.justify] : '');
    }
    if (tag === 'row' || tag === 'table-cell') set('width', length(attrs.width));
    if (tag === 'grid') {
      // Use equal-width tracks so long labels wrap within their cell.
      const columns = Number(attrs.columns);
      const count = Number.isInteger(columns) && columns >= 1 && columns <= 12 ? columns : 1;
      styles.push('display:grid',`grid-template-columns:repeat(${count},minmax(0,1fr))`,`gap:${length(attrs.gap) || '8px'}`);
    }
    if (tag === 'grid-item') styles.push('display:flex','flex-direction:column','justify-content:center','min-width:0');
    if (tag === 'badge') {
      // Use a fixed palette for compact status labels.
      const tones = {danger:['#fee2e2','#991b1b'],success:['#dcfce7','#166534'],warning:['#fef3c7','#92400e'],info:['#dbeafe','#1e40af']};
      const tone = own(tones, attrs.color) ? tones[attrs.color] : ['#f3f4f6','#374151'];
      styles.push('display:inline-block','border-radius:9999px','padding:2px 8px','font-size:.8em','font-weight:600',`background:${tone[0]}`,`color:${tone[1]}`);
    }
    if (tag === 'box') {
      set('background', color(attrs.background)); set('width', length(attrs.width || attrs.size));
      set('height', /^\d+(?:\.\d+)?$/.test(attrs.height || '') ? `${attrs.height}px` : length(attrs.height || attrs.size));
      set('padding', length(attrs.padding || attrs.p)); set('border-radius', {full:'9999px',sm:'4px',md:'8px',lg:'12px',xl:'16px'}[attrs.radius]);
      if (attrs.width || attrs.size) styles.push('flex-shrink:0');
      if (/^\d+(?:\.\d+)?$/.test(attrs.flex || '')) set('flex', attrs.flex);
      if (attrs.border === 'true') styles.push('border:1px solid #e5e7eb');
      else if (attrs.border?.startsWith('{')) {
        // Accept only a numeric width and a color from the component palette or hex notation.
        try {
          const border = JSON.parse(attrs.border);
          const paint = color(border.color);
          if (Number.isFinite(border.size) && border.size >= 0 && paint) set('border', `${border.size}px solid ${paint}`);
        } catch (_) { /* Invalid border declarations have no visual effect. */ }
      }
    }
    if (['text','caption','title','icon'].includes(tag)) {
      set('color', color(attrs.color)); set('font-size', {'2xs':'.7em',xs:'.8em',sm:'.9em',md:'1em',lg:'1.125em',xl:'1.4em'}[attrs.size]);
      set('font-weight', {normal:'400',medium:'500',semibold:'600',bold:'700'}[attrs.weight]);
      if (['start','center','end','left','right'].includes(attrs.textAlign)) set('text-align', attrs.textAlign);
      if (attrs.tabularNums === 'true') set('font-variant-numeric', 'tabular-nums');
      if (tag === 'caption') styles.push('color:#6b7280','font-size:.8em','margin:0');
      if (tag === 'title') styles.push('font-weight:600','margin:0');
    }
    return styles.join(';');
  }

  // Recognize common UI icons using fixed shapes and plain-text Markdown equivalents.
  const circleIcon = '<circle cx="12" cy="12" r="9"/>';
  const iconShapes = {
    server:['▤','<rect x="3" y="3" width="18" height="7" rx="2"/><rect x="3" y="14" width="18" height="7" rx="2"/><path d="M7 6.5h.01M7 17.5h.01"/>'],
    network:['⌘','<rect x="9" y="2" width="6" height="5" rx="1"/><rect x="2" y="17" width="6" height="5" rx="1"/><rect x="16" y="17" width="6" height="5" rx="1"/><path d="M12 7v5M5 17v-5h14v5"/>'],
    'server-crash':['⚠','<path d="M9 10H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5m5 0h4a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-4M8 14H5a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h5m5 0h4a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2h-3m-2-8-4 7h5l-4 5M7 6.5h.01M7 17.5h.01"/>'],
    cloud:['☁︎','<path d="M7 18a5 5 0 1 1 .3-10 6 6 0 0 1 11 2 4 4 0 0 1 .2 8Z"/>'],
    'arrow-right-left':['⇄','<path d="M3 7h16m-4-4 4 4-4 4m6 6H5m4-4-4 4 4 4"/>'],
    'check-circle':['✓',circleIcon + '<path d="m8 12 3 3 5-6"/>'],
    'check-circle-filled':['✓','<circle cx="12" cy="12" r="9" fill="currentColor" stroke="none"/><path d="m8 12 3 3 5-6" stroke="white"/>'],
    'alert-circle':['!',circleIcon + '<path d="M12 7v6m0 3h.01"/>'],
    'x-circle':['×',circleIcon + '<path d="m9 9 6 6m0-6-6 6"/>'],
    'circle-minus':['−',circleIcon + '<path d="M8 12h8"/>'],
    'alert-triangle':['⚠','<path d="M12 3 2 21h20L12 3Zm0 7v4m0 3h.01"/>']
  };

  // Render component structure while delegating ordinary prose and code to Markdown.
  function renderComponents(input, format, options = {}) {
    const literals = protect(String(input));
    // Normalize inline text components before splitting the surrounding Markdown table.
    const lines = literals.source.split('\n');
    const tableInline = new Map();
    const delimiter = (line) => {
      const cells = line.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/);
      return cells.length >= 2 && cells.every((cell) => /^\s*:?-{3,}:?\s*$/.test(cell));
    };
    for (let index = 0; index + 1 < lines.length; index++) {
      if (!lines[index].includes('|') || !delimiter(lines[index + 1])) continue;
      for (let row = index; row < lines.length && lines[row].includes('|'); row++) {
        lines[row] = lines[row].replace(/<text\b[^>]*>[\s\S]*?<\/text\s*>/gi, (fragment) => {
          const tag = markupTag(fragment, 0), attrs = Object.create(null);
          if (!tag) return fragment;
          for (const attr of attributeTokens(tag)) if (attr.kind !== 'expression') attrs[attr.name] = decodeEntities(attr.value);
          const body = fragment.slice(tag.end).replace(/<\/text\s*>$/i, '');
          if (format === 'html') {
            // Restore only our own typed styling after Markdown has escaped raw HTML.
            let marker = `CGXTABLE${tableInline.size}Z`;
            while (literals.source.includes(marker)) marker += 'Z';
            tableInline.set(marker, `<span style="${componentStyle('text', attrs)}">${globalThis.marked.parseInline(body)}</span>`);
            return marker;
          }
          return options.htmlAllowed ? `<span style="${componentStyle('text', attrs)}">${body}</span>` : body;
        });
      }
    }
    const tree = componentTree(lines.join('\n'));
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
      if (target === 'md' && options.htmlAllowed && ['card','row','box','grid','table','writingblock'].includes(tag)) return `\n\n${render(node, inline, 'html')}\n\n`;
      if (tag === 'writingblock') {
        const documentNodes = node.children.map((child, index) => index === 0 && child.text !== undefined ? {...child,text:literals.restore(child.text).trimStart().replace(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/, (_match, yaml) => `\n\n\`\`\`yaml\n${yaml}\n\`\`\`\n\n`)} : child);
        const label = attrs.subject || attrs.title || 'Writing';
        const body = documentNodes.map((child) => render(child, false, target)).join('').trim();
        if (target === 'md') return `\n\n> **${escape(label)}**\n>\n${body.split('\n').map((line) => `> ${line}`).join('\n')}\n\n`;
        return `<section class="writing-block" style="${componentStyle(tag, attrs)}"><div style="color:#6b7280;border-bottom:1px solid #e5e7eb;padding-bottom:8px;margin-bottom:12px">${escape(label)}</div>${body}</section>`;
      }
      // Build native tables and keep the same rows in portable Markdown.
      if (tag === 'table') {
        const rows = node.children.filter((row) => row.tag === 'table-row').map((row) => row.children.filter((cell) => cell.tag === 'table-cell'));
        const first = rows[0] || [];
        const hasHeader = first.length > 1 && first.every((cell) => {
          const content = cell.children.filter((child) => child.text === undefined || child.text.trim());
          return content.length === 1 && (content[0].tag === 'bold' || /^\*\*[^*]+\*\*$/.test(content[0].text?.trim()));
        });
        const cellContents = (cell, output) => cell.children.map((child) => render(child, true, output, true)).join('').trim();
        if (target === 'md') {
          const columns = Math.max(0, ...rows.map((row) => row.length));
          if (!columns) return '';
          const rowMarkdown = (row) => `| ${Array.from({length:columns}, (_item, index) => row[index] ? cellContents(row[index], 'md').replace(/\s*\n\s*/g, ' ').replace(/(?<!\\)\|/g, '\\|') : '').join(' | ')} |`;
          const lines = [rowMarkdown(hasHeader ? first : []), `| ${Array(columns).fill('---').join(' | ')} |`, ...rows.slice(hasHeader ? 1 : 0).map(rowMarkdown)];
          return `\n\n${lines.join('\n')}\n\n`;
        }
        const rowHtml = (row, cellTag) => `<tr>${row.map((cell) => `<${cellTag}${cellTag === 'th' ? ' scope="col"' : ''} style="${componentStyle('table-cell', cell.attrs)}">${cellContents(cell, 'html')}</${cellTag}>`).join('')}</tr>`;
        const head = hasHeader ? `<thead>${rowHtml(first, 'th')}</thead>` : '';
        return `<div class="table-wrap"><table class="rich-table">${head}<tbody>${rows.slice(hasHeader ? 1 : 0).map((row) => rowHtml(row, 'td')).join('')}</tbody></table></div>`;
      }
      if (tag === 'icon') {
        const name = attrs.name === 'check-circle-2' ? 'check-circle' : attrs.name;
        const glyphs = {x:'×',cross:'×',circle:'●',dot:'●','arrow-right':'→','arrow-down':'↓',check:'✓'};
        const [glyph, shape] = own(iconShapes, name) ? iconShapes[name] : [own(glyphs, name) ? glyphs[name] : `[${name || 'icon'}]`];
        if (shape && target === 'html') return `<span style="${componentStyle(tag, attrs)};line-height:1"><svg aria-hidden="true" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${shape}</svg></span>`;
        if (target === 'html' && !own(glyphs, name)) {
          // Bound an unknown icon to one glyph while retaining its name for assistive technology.
          return `<span role="img" aria-label="${escape(name || 'icon')}" title="${escape(name || 'icon')}" style="${componentStyle(tag, attrs)};display:inline-block;line-height:1">◇</span>`;
        }
        return target === 'md' ? glyph : `<span style="${componentStyle(tag, attrs)}">${escape(glyph)}</span>`;
      }
      if (tag === 'favicon') {
        // Use a local neutral site symbol because the address is not an icon URL.
        if (target === 'md') return '';
        let hostname = '';
        try {
          const url = new URL(attrs.url || '');
          if (['https:','http:'].includes(url.protocol) && !url.username && !url.password) hostname = url.hostname;
        } catch (_) { /* Invalid addresses still receive a neutral symbol. */ }
        const requested = /^(\d{1,3})(?:px)?$/.exec(attrs.size || '');
        const size = requested ? Math.max(8, Math.min(64, Number(requested[1]))) : 16;
        const label = hostname ? `Website: ${hostname}` : 'Website';
        return `<span role="img" aria-label="${escape(label)}" style="display:inline-flex;flex:0 0 ${size}px;line-height:1"><svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c-3 3-3 15 0 18M12 3c3 3 3 15 0 18"/></svg></span>`;
      }
      if (tag === 'divider') return target === 'md' ? '\n\n---\n\n' : attrs.color === 'subtle' ? '<hr style="width:100%;margin:8px 0;border-color:#e5e7eb">' : '<hr>';
      if (tag === 'spacer') return target === 'md' ? '' : '<span style="flex:1"></span>';
      if (tag === 'checkbox') {
        // Preserve the initial checklist state as non-interactive text.
        const label = children(true).trim(), checked = attrs.checked === 'true';
        return target === 'md' ? `\n- [${checked ? 'x' : ' '}] ${label}` : `<div>${checked ? '☑' : '☐'} ${label}</div>`;
      }
      if (tag === 'button') return '';
      if (target === 'md') {
        if (['grid','grid-item','box','col'].includes(tag)) {
          const blocks = node.children.map((child) => render(child, false, target, true).trim()).filter(Boolean);
          if (blocks.length) return `\n\n${blocks.join('\n\n')}\n\n`;
          if (tag === 'box' && attrs.background) return '■';
          return '';
        }
        const body = children(['row','title','text','caption','bold','italic','link'].includes(tag)).trim();
        if (tag === 'title' || tag === 'bold') return `**${body}**`;
        if (tag === 'caption' || tag === 'italic') return `*${body}*`;
        if (tag === 'list') {
          let index = 0;
          const lines = node.children.map((child) => child.tag === 'list-item' ? `${attrs.marker === 'number' ? `${++index}.` : '-'} ${child.children.map((item) => render(item, false, target, true)).join('').trim()}` : render(child, false, target, true).trim()).filter(Boolean);
          return `\n\n${lines.join('\n')}\n\n`;
        }
        if (tag === 'list-item') return `\n- ${body}`;
        return tag === 'card' ? `\n\n${body}\n\n` : tag === 'row' ? `\n${node.children.map((child) => render(child, true, target).trim()).filter(Boolean).join(' | ')}\n` : body;
      }
      const element = {card:'section',row:'div',box:'div',text:'span',badge:'span',title:'h3',caption:'p',list:attrs.marker === 'number' ? 'ol' : 'ul','list-item':'li',bold:'strong',italic:'em',link:'a'}[tag] || 'div';
      const href = tag === 'link' && /^(?:https?:\/\/|mailto:|#|\.\.?\/)/i.test(attrs.href || '') ? ` href="${escape(attrs.href)}"` : '';
      const className = tag === 'box' && attrs.border ? ' class="rich-box"' : '';
      return `<${element}${href}${className} style="${componentStyle(tag, attrs)}">${children(['row','text','title','caption','badge','bold','italic','link'].includes(tag))}</${element}>`;
    };
    let result = render(tree);
    for (const [marker, html] of tableInline) result = result.split(marker).join(html);
    return result;
  }

  globalThis.CGXRich = {expand,renderComponents,protect,codeRanges};
})();
