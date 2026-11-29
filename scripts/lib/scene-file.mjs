// Scene files are data, never code.
//
// A scene file is one or more  BLUEPRINT.scene('id', { … });  calls whose arguments are plain
// values: strings, numbers, true, false, null, arrays and objects (keys bare or quoted), with
// comments and trailing commas allowed. This module reads that shape without running anything,
// so a scene file from anywhere (a pasted postmortem, an AI draft, a pull request) cannot execute
// code on the machine that checks, builds or exports it. Anything else in the file (a variable,
// a function, an expression, an import) is an error that says where it is.
//
// Pages get the parsed values back as JSON (sceneScript), never the file's own text.
import { readFileSync } from 'node:fs';
import { jsonScript } from './inline.mjs';

export class SceneFileError extends Error {}

const ID_START = /[A-Za-z_$]/, ID_PART = /[A-Za-z0-9_$]/;
const NUM_RE = /(?:0[xX][0-9a-fA-F]+|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)/y;
const MAX_DEPTH = 64;

/** The scenes in a scene file's text: [[id, spec], …] in file order. */
export function parseScenes(src, file = 'scene file') {
  src = String(src);
  let i = src.charCodeAt(0) === 0xfeff ? 1 : 0;
  const at = k => { const before = src.slice(0, k), line = before.split('\n').length; return `${file}:${line}:${k - before.lastIndexOf('\n')}`; };
  const fail = (msg, k = i) => {
    throw new SceneFileError(`${at(k)}: ${msg}. A scene file holds only BLUEPRINT.scene('id', { … }) calls with plain values (strings, numbers, true, false, null, arrays, objects); variables, functions and expressions are not allowed`);
  };
  const show = k => (k >= src.length ? 'the end of the file' : JSON.stringify(src.slice(k, k + 12).split('\n')[0]));

  function ws() {
    for (;;) {
      const c = src[i];
      if (c === ' ' || c === '\t' || c === '\n' || c === '\r' || c === ' ' || c === ' ' || c === ' ') i++;
      else if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; }
      else if (c === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); if (e < 0) fail('a /* comment is never closed'); i = e + 2; }
      else return;
    }
  }
  function ident() {
    if (!ID_START.test(src[i] || '')) return null;
    const s = i; while (i < src.length && ID_PART.test(src[i])) i++;
    return src.slice(s, i);
  }
  function expect(ch, what) { ws(); if (src[i] !== ch) fail(`expected ${what || JSON.stringify(ch)}, found ${show(i)}`); i++; }
  function hex(n) { const h = src.slice(i, i + n); if (!new RegExp(`^[0-9a-fA-F]{${n}}$`).test(h)) fail('bad escape in a string'); i += n; return parseInt(h, 16); }
  function string() {
    const q = src[i], start = i; i++;
    let out = '';
    for (;;) {
      if (i >= src.length || src[i] === '\n') fail('a string is never closed', start);
      const c = src[i++];
      if (c === q) return out;
      if (c !== '\\') { out += c; continue; }
      const e = src[i++];
      if (e === 'n') out += '\n'; else if (e === 't') out += '\t'; else if (e === 'r') out += '\r';
      else if (e === 'b') out += '\b'; else if (e === 'f') out += '\f'; else if (e === 'v') out += '\v';
      else if (e === '0' && !/[0-9]/.test(src[i] || '')) out += '\0';
      else if (e === 'x') out += String.fromCharCode(hex(2));
      else if (e === 'u') {
        if (src[i] === '{') { const close = src.indexOf('}', i); const h = src.slice(i + 1, close); if (close < 0 || !/^[0-9a-fA-F]{1,6}$/.test(h) || parseInt(h, 16) > 0x10ffff) fail('bad escape in a string'); out += String.fromCodePoint(parseInt(h, 16)); i = close + 1; }
        else out += String.fromCharCode(hex(4));
      }
      else if (e === '\r') { if (src[i] === '\n') i++; }      // line continuation
      else if (e === '\n' || e === ' ' || e === ' ') { /* line continuation */ }
      else if (/[1-9]/.test(e)) fail('octal escapes are not allowed in a string', i - 2);
      else out += e;                                          // \' \" \\ \/ and the rest stand for themselves
    }
  }
  function number(neg) {
    NUM_RE.lastIndex = i;
    const m = NUM_RE.exec(src);
    if (!m) fail(`expected a number, found ${show(i)}`);
    i += m[0].length;
    if (ID_PART.test(src[i] || '')) fail(`expected a number, found ${show(i - m[0].length)}`, i - m[0].length);
    const v = Number(m[0]);
    return neg ? -v : v;
  }
  function value(depth) {
    if (depth > MAX_DEPTH) fail('values are nested too deep');
    ws();
    const c = src[i], k = i;
    if (c === '{') return object(depth);
    if (c === '[') return array(depth);
    if (c === '"' || c === "'") return string();
    if (c === '-') { i++; return number(true); }
    if (c === '+') { i++; return number(false); }
    if (/[0-9.]/.test(c || '')) return number(false);
    if (c === '`') fail('template strings (`…`) are not allowed; use \'…\' or "…"');
    const id = ident();
    if (id === 'true') return true;
    if (id === 'false') return false;
    if (id === 'null') return null;
    if (id != null) fail(`"${id}" is a name, not a value`, k);
    fail(`expected a value, found ${show(k)}`, k);
  }
  function key() {
    ws();
    const c = src[i], k = i;
    let name;
    if (c === '"' || c === "'") name = string();
    else if (/[0-9.]/.test(c || '')) name = String(number(false));
    else { name = ident(); if (name == null) fail(`expected a key, found ${show(k)}`, k); }
    if (name === '__proto__') fail('the key "__proto__" is not allowed', k);
    return name;
  }
  function object(depth) {
    i++;
    const o = {};
    for (;;) {
      ws();
      if (src[i] === '}') { i++; return o; }
      if (src[i] === '[') fail('computed keys ([…]: …) are not allowed');
      if (src[i] === '.') fail('spread (...) is not allowed');
      const k = key();
      ws();
      if (src[i] === '(') fail(`"${k}" looks like a method; functions are not allowed`);
      if (src[i] === ',' || src[i] === '}') fail(`"${k}" needs a value ("${k}: …"); shorthand keys are not allowed`);
      expect(':', '":"');
      o[k] = value(depth + 1);
      ws();
      if (src[i] === ',') { i++; continue; }
      if (src[i] === '}') { i++; return o; }
      fail(`expected "," or "}", found ${show(i)}`);
    }
  }
  function array(depth) {
    i++;
    const a = [];
    for (;;) {
      ws();
      if (src[i] === ']') { i++; return a; }
      if (src[i] === ',') fail('empty slots in an array are not allowed');
      if (src[i] === '.') fail('spread (...) is not allowed');
      a.push(value(depth + 1));
      ws();
      if (src[i] === ',') { i++; continue; }
      if (src[i] === ']') { i++; return a; }
      fail(`expected "," or "]", found ${show(i)}`);
    }
  }

  const scenes = [];
  for (;;) {
    ws();
    if (i >= src.length) break;
    const k = i;
    if (ident() !== 'BLUEPRINT') fail(`expected BLUEPRINT.scene(…), found ${show(k)}`, k);
    expect('.', '"."');
    ws();
    const k2 = i;
    if (ident() !== 'scene') fail(`expected BLUEPRINT.scene(…), found BLUEPRINT.${show(k2).slice(1, -1)}`, k2);
    expect('(', '"("');
    ws();
    if (src[i] !== '"' && src[i] !== "'") fail(`the scene id must be a quoted string, found ${show(i)}`);
    const id = string();
    expect(',', '"," after the scene id');
    const spec = value(0);
    ws();
    if (src[i] === ',') { i++; ws(); }
    expect(')', '")" to close BLUEPRINT.scene(…)');
    ws();
    if (src[i] === ';') i++;
    scenes.push([id, spec]);
  }
  return scenes;
}

/** The scenes in a scene file on disk. Throws SceneFileError for anything that is not plain data. */
export function readScenes(path) {
  return parseScenes(readFileSync(path, 'utf8'), path);
}

/** JavaScript for an inline <script> that registers parsed scenes, as JSON (safe inside the tag). */
export function sceneScript(scenes) {
  return scenes.map(([id, spec]) => `BLUEPRINT.scene(${jsonScript(id)},${jsonScript(spec)});`).join('\n');
}
