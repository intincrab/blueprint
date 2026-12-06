import { jsonScript, scriptSafe } from '../scripts/lib/inline.mjs';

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

export function buildPlayground(scenes, runtime) {
  const examples = scenes.map(s => ({id:s.id, title:s.title, spec:s.scenes[0][1]}));
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Playground · Blueprint</title><meta name="description" content="Choose a Blueprint example, edit its scene, preview it live, and download a standalone HTML file.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Instrument+Sans:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500;600&display=swap" rel="stylesheet">
<style>
:root{--paper:#fff;--ink:#0d1b2e;--muted:#51607a;--line:#e0e5ee;--accent:#1d4b8a;--yellow:#ffcf4a;--sans:'Instrument Sans',system-ui,-apple-system,'Segoe UI',sans-serif;--heading:'Instrument Serif',Georgia,serif;--mono:'IBM Plex Mono',ui-monospace,Consolas,monospace}
*{box-sizing:border-box}body{margin:0;background-color:var(--accent);background-image:linear-gradient(rgba(255,255,255,.055) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.055) 1px,transparent 1px);background-size:24px 24px;color:var(--ink);font:14px/1.6 var(--sans);-webkit-font-smoothing:antialiased}a{color:inherit}button,select,textarea{font:inherit}button,a,select{-webkit-tap-highlight-color:transparent}button:focus-visible,a:focus-visible,select:focus-visible{outline:2px solid var(--yellow);outline-offset:3px}::selection{background:#d7e8f1}
header{height:68px;padding:0 max(28px,calc((100vw - 1376px)/2));display:flex;align-items:center;justify-content:space-between;gap:24px;border-bottom:1px solid #ffffff18;background:var(--accent)}.brand{display:flex;align-items:center;gap:10px;font:italic 400 29px var(--heading);letter-spacing:-.3px;text-decoration:none;color:#fff}.brand svg{width:28px;height:28px;flex:none}.nav-links{display:flex;gap:28px;align-items:center;font-size:13px}.nav-links a{text-decoration:none;color:#bdd0ee}.nav-links a:hover,.nav-links a[aria-current]{color:#fff}.nav-links a[aria-current]{font-weight:600}
main{max-width:1432px;margin:auto;padding:0 28px}.intro{display:flex;justify-content:space-between;align-items:center;gap:24px;padding:34px 0 28px}h1{font:400 62px/1.05 var(--heading);letter-spacing:-1px;margin:0 0 10px;color:#fff}h1 em{color:var(--yellow);font-weight:400}.intro p{color:#d9e5f8;font-size:15px;margin:0}.intro-meta{color:#bdd0ee;font-size:12px;white-space:nowrap}.intro-meta:before{content:'';display:inline-block;width:6px;height:6px;background:var(--yellow);border-radius:50%;margin-right:8px;vertical-align:1px}
.toolbar{display:flex;align-items:end;gap:10px;padding:0 0 24px;flex-wrap:wrap}.choice{width:340px;margin-right:6px}.choice label{color:#bdd0ee}.toolbar>button:not(.primary){background:transparent;border-color:#ffffff60;color:#eaf2ff}.toolbar>button:not(.primary):hover{background:#ffffff15;border-color:#fff}label{display:block;font-size:12px;font-weight:500;margin-bottom:7px;color:var(--muted)}select,button{border:1px solid #d4dade;border-radius:6px;background:#fff;color:var(--ink);padding:10px 13px;font-size:12px;min-height:40px}select{width:100%;cursor:pointer;appearance:none;-webkit-appearance:none;padding-right:42px;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 16 16'%3E%3Cpath d='m4 6 4 4 4-4' fill='none' stroke='%2351607a' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 14px center;background-size:16px 16px}button{cursor:pointer;font-weight:500}button:hover{background:#edf1f3;border-color:#bac5cb}button:disabled{opacity:.45;cursor:not-allowed}.primary{background:var(--yellow);border-color:var(--yellow);color:#1a1300;margin-left:auto;font-weight:600}.primary:hover{background:#ffda70;border-color:#ffda70}.primary span{margin-left:12px}
.workspace{display:grid;grid-template-columns:minmax(0,.9fr) minmax(0,1.1fr);gap:22px;align-items:start}.panel{min-width:0;border:1px solid var(--line);border-radius:12px;overflow:hidden;background:#fff}.panel-head{display:flex;align-items:center;justify-content:space-between;gap:12px;border-bottom:1px solid var(--line);padding:14px 18px;background:#fff;min-height:48px}.panel-head h2{font-size:12px;font-weight:600;margin:0;overflow-wrap:anywhere}.panel-head label{font:inherit;color:inherit;margin:0}.badge{font:10px var(--mono);color:var(--muted);white-space:nowrap}.badge.live:before{content:'';display:inline-block;width:5px;height:5px;background:#6c9385;border-radius:50%;margin-right:6px;vertical-align:1px}
textarea{display:block;width:100%;height:520px;resize:vertical;border:0;border-radius:0;padding:20px;background:#fcfcfd;color:#3c4f5b;font:12px/1.8 var(--mono);tab-size:2;caret-color:var(--accent)}textarea:focus{outline:2px solid var(--accent);outline-offset:-2px}.hint{font-size:11px;color:var(--muted);margin:0;padding:12px 18px;line-height:1.65;border-top:1px solid var(--line)}.hint code{font:10px var(--mono);color:var(--ink)}
.preview-sheet{background:#fff;min-height:480px}#preview{padding:18px;min-height:270px}#preview .bp-bar{font-family:var(--mono)}#sources{font-size:11px;overflow-wrap:anywhere;margin:0;padding:0 18px 16px}#sources:empty{display:none}#status{white-space:pre-wrap;overflow-wrap:anywhere;font-size:11px;line-height:1.7;padding:12px 18px;color:#547563;background:#fafcfb;border-top:1px solid var(--line)}#status[data-state=error]{background:#fff0ed;color:#9e3025}#status[data-state=warning]{background:#fff8e6;color:#78570e}
footer{padding:20px 0 28px}.footnote{font-size:11px;line-height:1.8;color:#bdd0ee;margin:0}
@media(max-width:1000px){.choice{width:280px}.workspace{gap:16px}.intro-meta{display:none}}
@media(max-width:760px){header{padding:0 20px;height:60px}.nav-links{gap:18px}.nav-home,.nav-secondary{display:none}main{padding:0 20px}.intro{padding:26px 0 20px}h1{font-size:46px}.toolbar{gap:8px;padding-bottom:20px}.choice{width:100%;margin:0 0 4px}.primary{margin-left:auto}.workspace{grid-template-columns:1fr;gap:20px}textarea{height:340px}.preview-sheet{min-height:0}footer{padding:16px 0 24px}}
@media(max-width:390px){button,select{font-size:11px;padding:9px 10px}select{padding-right:42px}.primary span{margin-left:7px}.nav-links{font-size:12px}}
</style></head><body>
<header><a class="brand" href="./" aria-label="Blueprint home"><svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7.5" fill="#fff"/><path d="M15.9 5.6 L10.6 26" fill="none" stroke="#1d4b8a" stroke-width="2.8" stroke-linecap="round"/><circle cx="18.6" cy="19.6" r="5.55" fill="none" stroke="#1d4b8a" stroke-width="2.8"/><circle cx="18.6" cy="19.6" r="1.9" fill="#ffcf4a"/></svg><span>blueprint</span></a><nav class="nav-links" aria-label="Main navigation"><a class="nav-home" href="./#how">How it works</a><a href="./#examples">Examples</a><a href="./playground.html" aria-current="page">Playground</a><a class="nav-secondary" href="./#install">Install</a></nav></header>
<main><section class="intro"><div><h1>The <em>playground.</em></h1><p>Choose an example, edit the scene, and make it yours.</p></div><div class="intro-meta">Runs in your browser</div></section>
<div class="toolbar"><div class="choice"><label for="example">Choose an example</label><select id="example"></select></div><button id="reset">Reset example</button><button id="format">Format JSON</button><button id="download" class="primary" disabled>Download HTML <span aria-hidden="true">↓</span></button></div>
<div class="workspace"><section class="panel editor-panel"><div class="panel-head"><h2><label for="editor">Scene editor</label></h2><span class="badge">JSON</span></div><textarea id="editor" spellcheck="false" autocapitalize="off" autocomplete="off" aria-describedby="editor-help status"></textarea><p class="hint" id="editor-help">Make it yours: change a <code>title</code>, <code>label</code>, or step’s <code>“say”</code> caption.<br>Use double quotes and no trailing commas.</p></section>
<section class="panel preview-panel" aria-label="Live scene preview"><div class="panel-head"><h2 id="preview-title">Live preview</h2><span class="badge live">Live preview</span></div><div class="preview-sheet"><div id="preview"></div><p id="sources"></p></div><div id="status" role="status" aria-live="polite"></div></section></div>
<footer><p class="footnote">Edits stay in this tab while you switch examples. Download before refreshing to keep your work.<br>Your HTML includes the animation and linked scenes, and works offline.</p></footer></main>
<script id="examples-data" type="application/json">${jsonScript(examples)}</script>
<script id="runtime-data" type="application/json">${jsonScript(runtime)}</script>
<script>${scriptSafe(runtime)}</script><script>(${scriptSafe(playground.toString())})();</script>
</body></html>`;
}
