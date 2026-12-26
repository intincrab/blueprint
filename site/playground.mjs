import { readFileSync } from 'node:fs';
import { jsonScript, scriptSafe } from '../scripts/lib/inline.mjs';
import { drawMachine, runMachines, MACHINE_CSS, HATCH, FONTS } from './machine.mjs';

const css = f => readFileSync(new URL(f, import.meta.url), 'utf8').trim();

// This function is embedded into the generated page; scene input is only parsed as JSON.
function playground() {
  const data = JSON.parse(document.getElementById('examples-data').textContent);
  const runtime = JSON.parse(document.getElementById('runtime-data').textContent);
  const $ = id => document.getElementById(id);
  const editor = $('editor'), select = $('example'), status = $('status'), download = $('download');
  const drafts = new Map();
  let current = data[0].id, controller, timer;
  const original = id => data.find(s => s.id === id).spec;
  const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const safeJSON = value => JSON.stringify(value).replace(/</g, '\\u003c');
  const safeScript = value => value.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '\\x3C!--');
  const sources = spec => (Array.isArray(spec.sources) ? spec.sources : []).flatMap(s => {
    const [name, url] = Array.isArray(s) ? s : [s?.name, s?.url];
    try { const u = new URL(url); return name && /^https?:$/.test(u.protocol) ? [`<a href="${escape(u.href)}" target="_blank" rel="noopener noreferrer">${escape(name)}</a>`] : []; }
    catch { return []; }
  }).join(' · ');
  function validate() {
    const spec = JSON.parse(editor.value);
    if (!spec || Array.isArray(spec) || typeof spec !== 'object') throw Error('A scene must be a JSON object.');
    for (const key of ['parts', 'lines', 'steps']) {
      if (!Array.isArray(spec[key])) throw Error('"' + key + '" must be an array.');
    }
    if (!spec.parts.length || !spec.steps.length) throw Error('Include at least one part and one step.');
    const layout = BLUEPRINT.layout(spec);
    BLUEPRINT.compile(spec, layout);
    if (layout.errors.length) throw Error(layout.errors.join('\n'));
    for (const part of spec.parts) {
      if (part.link && part.link !== current && !data.some(s => s.id === part.link)) throw Error('Unknown linked scene: ' + part.link);
    }
    return {spec, warnings: layout.warnings};
  }
  function update() {
    clearTimeout(timer);
    try {
      const {spec, warnings} = validate();
      data.forEach(s => BLUEPRINT.scene(s.id, s.id === current ? spec : s.spec));
      if (controller) controller.destroy();
      $('preview').replaceChildren();
      controller = BLUEPRINT.mount($('preview'), spec, {play:'loop', paper:'blue', key:true, font:false, onScene:c => { controller = c; }});
      const refs = sources(spec);
      $('sources').innerHTML = refs ? 'Sources: ' + refs : '';
      $('preview-title').textContent = spec.title || 'Untitled scene';
      status.textContent = warnings.length ? 'Preview updated with warnings:\n' + warnings.join('\n') : 'Preview is up to date.';
      status.dataset.state = warnings.length ? 'warning' : 'valid';
      editor.setAttribute('aria-invalid', 'false');
      download.disabled = false;
      return spec;
    } catch (e) {
      status.textContent = 'Fix this to update the preview:\n' + e.message + '\nThe last valid preview is still shown.';
      status.dataset.state = 'error';
      editor.setAttribute('aria-invalid', 'true');
      download.disabled = true;
      return null;
    }
  }
  data.forEach(s => { const option = new Option(s.title, s.id); select.add(option); });
  function load() {
    editor.value = drafts.get(current) ?? JSON.stringify(original(current), null, 2);
    editor.scrollTop = 0;
    update();
  }
  select.addEventListener('change', () => {
    drafts.set(current, editor.value);
    current = select.value;
    load();
  });
  editor.addEventListener('input', () => {
    download.disabled = true;
    status.textContent = 'Updating preview…';
    clearTimeout(timer);
    timer = setTimeout(update, 350);
  });
  $('reset').addEventListener('click', () => {
    if (editor.value !== JSON.stringify(original(current), null, 2) && !confirm('Reset this example and discard its edits?')) return;
    drafts.delete(current); load();
  });
  $('format').addEventListener('click', () => {
    try { editor.value = JSON.stringify(JSON.parse(editor.value), null, 2); } catch { /* update shows the error */ }
    update();
  });
  download.addEventListener('click', () => {
    const spec = update();
    if (!spec) return;
    const included = new Map();
    function include(id, scene) {
      if (included.has(id)) return;
      included.set(id, scene);
      for (const part of scene.parts || []) {
        const linked = data.find(s => s.id === part.link);
        if (linked) include(linked.id, linked.id === current ? spec : linked.spec);
      }
    }
    include(current, spec);
    const refs = [...included.values()].map(sources).filter(Boolean).join(' · ');
    const html = '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<title>' + escape(spec.title || 'Blueprint') + '</title><style>body{margin:0;background:#eef1f5;color:#1c2433;font:15px/1.5 system-ui}main{max-width:1100px;margin:auto;padding:32px 16px}a{color:inherit}</style></head><body><main>' +
      '<blueprint-scene scene="' + escape(current) + '" play="loop" paper="blue" key no-font></blueprint-scene>' +
      (refs ? '<p>Sources: ' + refs + '</p>' : '') + '</main><script>' + safeScript(runtime) + '</script><script>' +
      [...included].map(([id, scene]) => 'BLUEPRINT.scene(' + safeJSON(id) + ',' + safeJSON(scene) + ');').join('\n') + '</script></body></html>';
    const url = URL.createObjectURL(new Blob([html], {type:'text/html;charset=utf-8'}));
    const a = document.createElement('a'); a.href = url; a.download = current + '.html'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  load();
}

export function buildPlayground(scenes, runtime, BP) {
  const examples = scenes.map(s => ({id:s.id, title:s.title, spec:s.scenes[0][1]}));
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Playground · Blueprint</title><meta name="description" content="Choose a Blueprint example, edit its scene, preview it live, and download a standalone HTML file.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="${FONTS.replace(/&/g, '&amp;')}" rel="stylesheet">
<style>
${css('./site.css')}
${MACHINE_CSS.trim()}
${css('./playground.css')}
</style></head><body>
<div class="bar"><div class="wrap play"><nav class="nav" aria-label="Main"><a class="mark" href="./" aria-label="Blueprint, home"><svg viewBox="0 0 32 32" fill="none" stroke="#1f3fbf" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M14.4 3 L8 28"/><circle cx="18.6" cy="20.4" r="7.2"/><circle cx="18.6" cy="20.4" r="2.6" fill="#d92c23" stroke="none"/></svg><span>blueprint</span></a><div class="links"><a href="./#how">How it works</a><a href="./#examples">Examples</a><a href="./playground.html" aria-current="true">Playground</a><a href="./#install">Install</a></div></nav></div></div>
${HATCH}
<main class="wrap play"><div class="play-h"><h1>Playground</h1><p>Choose an example, edit the scene, and make it yours.</p></div>
<div class="toolbar"><div class="choice"><label for="example">Choose an example</label><select id="example"></select></div><button id="reset">Reset example</button><button id="format">Format JSON</button><button id="download" class="primary" disabled>Download HTML</button></div>
<div class="workspace"><section class="panel"><div class="panel-head"><h2><label for="editor">Scene editor</label></h2><span>JSON</span></div><textarea id="editor" spellcheck="false" autocapitalize="off" autocomplete="off" aria-describedby="editor-help status"></textarea><p class="hint" id="editor-help">Change a <code>title</code>, a <code>label</code>, or a step’s <code>“say”</code> caption. Use double quotes and no trailing commas.</p></section>
<section class="panel" aria-label="Live scene preview"><div class="panel-head"><h2 id="preview-title">Live preview</h2><span>Live preview</span></div><div id="preview"></div><p id="sources"></p><div id="status" role="status" aria-live="polite"></div></section></div>
<p class="footnote">Edits stay in this tab while you switch examples. Download before refreshing to keep your work. Your HTML includes the animation and linked scenes, and works offline.</p></main>
<footer>${drawMachine(BP, 'floor')}</footer>
<script id="examples-data" type="application/json">${jsonScript(examples)}</script>
<script id="runtime-data" type="application/json">${jsonScript(runtime)}</script>
<script>${scriptSafe(runtime)}</script><script>(${scriptSafe(playground.toString())})();
(${scriptSafe(runMachines.toString())})(matchMedia('(prefers-reduced-motion:reduce)').matches);</script>
</body></html>`;
}
