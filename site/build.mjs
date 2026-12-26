#!/usr/bin/env node
// Build the product site: one page, every example live.
//   node site/build.mjs [--repo owner/name]
//   -> site/dist/: index.html, og.png (when site/og.png exists), robots.txt, sitemap.xml,
//      vercel.json (security headers) and package.json (the Vercel build step, see below)
import { readFileSync, writeFileSync, readdirSync, mkdirSync, copyFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { buildPlayground } from './playground.mjs';
import { drawMachine, runMachines, MACHINE_CSS, HATCH, FONTS } from './machine.mjs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseScenes, sceneScript } from '../scripts/lib/scene-file.mjs';
import { createRequire } from 'node:module';
import { scriptSafe, jsonScript, httpSources } from '../scripts/lib/inline.mjs';

const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, '..');
const require = createRequire(import.meta.url);
const BP = require(join(root, 'runtime/blueprint.js'));
const argv = process.argv.slice(2);
const REPO = argv.includes('--repo') ? argv[argv.indexOf('--repo') + 1] : 'intincrab/blueprint';
const GH = `https://github.com/${REPO}`;
const SITE = 'https://blueprint.intincrab.com/';
const INSTALL = `npx skills add ${REPO}`;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// order, the prompt that makes each sheet, and words a visitor might type for it
const META = {
  cache: ['how a cache works', 'cache caching memoize redis memcached fast slow lookup'],
  debounce: ['debouncing a search box', 'debounce typing search box keystroke input'],
  'rate-limit': ['a token bucket rate limiter', 'rate limit limiter throttle token bucket 429'],
  queue: ['how a job queue absorbs a burst', 'queue job worker burst background sqs'],
  'call-stack': ['the call stack', 'stack call function recursion frame'],
  'hash-map': ['how a hash map finds a key', 'hash map dictionary object bucket key'],
  'retry-backoff': ['retries with exponential backoff', 'retry retries backoff exponential storm'],
  'load-balancer': ['a round-robin load balancer', 'load balancer balancing round robin nginx scale'],
  'db-index': ['why a database index is fast', 'index database sql query scan'],
  mutex: ['a mutex and a lost update', 'mutex lock race condition thread concurrency'],
  emudhra: ['the eMudhra key compromise, for people who are not engineers', 'emudhra breach certificate tls ssl https key compromise security padlock'],
  url: ['what happens when you open a web page', 'url browser dns website web page https request'],
  'git-merge': ['branching and merging in git', 'git branch merge conflict commit'],
  oauth: ['“Sign in with Google”', 'oauth login sign google sso token auth'],
  'transaction-log': ['transactions and the write-ahead log', 'transaction wal write ahead log crash database commit'],
  cdn: ['a CDN, including purges', 'cdn edge cloudflare purge cache'],
  'event-loop': ['the JavaScript event loop', 'event loop javascript js async promise settimeout callback'],
  kafka: ['partitions and consumer groups in Kafka', 'kafka stream partition consumer offset event log'],
  'circuit-breaker': ['a circuit breaker between services', 'circuit breaker microservice timeout fail fast'],
  compiler: ['how a compiler works', 'compiler compile parser lexer ast code'],
  llm: ['how a language model writes, one token at a time', 'llm gpt ai language model token transformer attention chatgpt claude']
};
const ORDER = Object.keys(META);

const scenes = [];
for (const group of ['small', 'complex']) {
  for (const f of readdirSync(join(root, 'examples', group)).filter(f => f.endsWith('.js'))) {
    // Scenes are parsed as data, never run; the page registers them from JSON. The source text
    // is kept only to show and copy.
    const code = readFileSync(join(root, 'examples', group, f), 'utf8'), got = parseScenes(code, `examples/${group}/${f}`);
    const [id, spec] = got[0], L = BP.layout(spec), tl = BP.compile(spec, L);
    const m = META[id] || [String(spec.title || id).toLowerCase(), ''];
    scenes.push({
      id, group, file: `examples/${group}/${f}`, code, scenes: got, title: spec.title || id, steps: tl.steps.map(s => s.say), secs: Math.round(tl.total),
      parts: L.order.length, lines: Object.keys(L.lines).length, paper: spec.paper || 'blue', sources: httpSources(spec.sources).length ? httpSources(spec.sources) : null,
      prompt: m[0], words: (m[1] + ' ' + spec.title).toLowerCase()
    });
  }
}
const rank = id => { const i = ORDER.indexOf(id); return i < 0 ? 99 : i; };
scenes.sort((a, b) => rank(a.id) - rank(b.id));
const small = scenes.filter(s => s.group === 'small'), complex = scenes.filter(s => s.group === 'complex');
const runtime = readFileSync(join(root, 'runtime/blueprint.js'), 'utf8');
const meta = scenes.map(({ code, scenes: _, ...m }) => m);
// The grid leads with the featured sheet; the viewer's previous/next follow the grid.
const gridOrder = [...scenes].sort((a, b) => (b.id === 'emudhra') - (a.id === 'emudhra'));
const sources = Object.fromEntries(scenes.map(s => [s.id, s.code]));
const chips = [['a cache', 'cache'], ['the eMudhra breach', 'emudhra'], ['the event loop', 'event-loop'], ['Sign in with Google', 'oauth'], ['how an LLM writes', 'llm'], ['git merge', 'git-merge']];

const card = s => `<a class="card${s.id === 'emudhra' ? ' feature' : ''}" href="#${esc(s.id)}" data-group="${s.group}" data-id="${esc(s.id)}" data-words="${esc(s.words)}">
        <div class="thumb ${esc(s.paper)}"><span class="dur">▶ ${s.secs} s</span></div>
        <div class="card-t"><h3>${esc(s.title)}${s.sources ? '<span class="tag">News</span>' : ''}</h3><span class="meta">${s.steps.length} steps</span></div>
${s.id === 'emudhra' ? `        <p class="card-l">In October 2026, eight signing keys at a certificate authority turned out to be tiny numbers. One of them was 4. Drawn from the coverage, for people who are not engineers.</p>\n` : ''}        <p class="card-p">/blueprint ${esc(s.prompt)}</p>
      </a>`;

const body = `<title>Blueprint</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 32 32%22%3E %3Crect width=%2232%22 height=%2232%22 fill=%22%231f3fbf%22/%3E %3Cpath d=%22M15.9 5.6 L10.6 26%22 fill=%22none%22 stroke=%22%23ffffff%22 stroke-width=%222.8%22 stroke-linecap=%22round%22/%3E %3Ccircle cx=%2218.6%22 cy=%2219.6%22 r=%225.55%22 fill=%22none%22 stroke=%22%23ffffff%22 stroke-width=%222.8%22/%3E %3Ccircle cx=%2218.6%22 cy=%2219.6%22 r=%221.9%22 fill=%22%23ffffff%22/%3E %3C/svg%3E">
<meta name="description" content="A skill for Claude Code that answers how-it-works questions with animated explainers drawn like patent sheets.">
<link rel="canonical" href="https://blueprint.intincrab.com/">
<script>window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };</script>
<script defer src="/_vercel/insights/script.js"></script>
<meta property="og:url" content="https://blueprint.intincrab.com/">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Blueprint">
<meta property="og:title" content="Blueprint · explainers drawn like a patent">
<meta property="og:description" content="Ask how something works. Claude draws the answer part by part on blueprint paper.">
<meta property="og:image" content="https://blueprint.intincrab.com/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="/blueprint: Ask how it works. Get the drawing. Around it, a machine drawn in blue pen.">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="Blueprint · explainers drawn like a patent">
<meta name="twitter:description" content="Ask how something works. Claude draws the answer part by part on blueprint paper.">
<meta name="twitter:image" content="https://blueprint.intincrab.com/og.png">
<meta name="theme-color" content="#ffffff">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${esc(FONTS)}">
<style>
${readFileSync(join(here, 'site.css'), 'utf8').trim()}
${MACHINE_CSS.trim()}
</style>
<script>document.documentElement.classList.add('js')</script>

<aside class="news" aria-label="News"><div class="wrap">
  <span><b>Now in Perplexity.</b> Blueprint was day 10 of the Perplexity plugins advent calendar, open to every Perplexity Computer user.</span>
  <span><a href="https://www.perplexity.ai/plugins/skills/4deab09d-8afa-40be-b37a-e3e5d11017b4" target="_blank" rel="noopener">Use it in Perplexity ↗</a> · <a href="https://x.com/jeffgrimes9/status/2131062593125302376" target="_blank" rel="noopener">The announcement ↗</a></span>
</div></aside>
<div class="bar" id="bar"><div class="wrap">
  <nav class="nav" aria-label="Main">
    <a class="mark" href="#top" aria-label="Blueprint, home"><svg viewBox="0 0 32 32" fill="none" stroke="#1f3fbf" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M14.4 3 L8 28"/><circle cx="18.6" cy="20.4" r="7.2"/><circle cx="18.6" cy="20.4" r="2.6" fill="#d92c23" stroke="none"/></svg><span>blueprint</span></a>
    <button class="nav-toggle" id="nav-toggle" type="button" aria-expanded="false" aria-controls="nav-links"><span>Menu</span><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M2 4h12M2 8h12M2 12h12"/></svg></button>
    <div class="links" id="nav-links"><a href="#how" data-nav="how">How it works</a><a href="#examples" data-nav="examples">Examples</a><a href="./playground.html">Playground</a><a href="#install" data-nav="install">Install</a><a href="${GH}" target="_blank" rel="noopener">GitHub ↗</a></div>
    <button class="nav-cta" type="button" data-copy="${esc(INSTALL)}" data-install>Copy install</button>
  </nav>
</div></div>
${HATCH}
<header class="hero" id="top">
  ${drawMachine(BP, 'hero', 'wide wait')}
  ${drawMachine(BP, 'phone', 'small wait')}
  <div class="say">
    <h1><span>Ask how it works.</span> <span>Get the drawing.</span></h1>
    <p class="sub">A skill for Claude Code. It answers with an animated patent sheet, built one part at a time and explained in plain sentences.</p>
    <div class="pwrap">
      <form class="prompt" id="ask" autocomplete="off">
        <label for="q" id="q-label">/blueprint</label><span id="q-desc" hidden>Pick a topic from the examples</span>
        <input id="q" name="q" type="text" value="how a cache works" placeholder="try: event loop, oauth, git…" role="combobox" aria-expanded="false" aria-controls="sug" aria-autocomplete="list" aria-labelledby="q-label" aria-describedby="q-desc">
        <button type="submit">Draw</button>
      </form>
      <ul class="sug" id="sug" role="listbox" aria-label="Matching sheets" hidden></ul>
    </div>
    <div class="miss" id="miss" role="status" hidden></div>
    <button class="get" type="button" data-copy="${esc(INSTALL)}" data-install aria-label="Copy the install command"><code>${esc(INSTALL)}</code><span class="k act">Copy</span></button>
    <p class="after" id="after" role="status" hidden>Copied. Run it in a terminal, then type <code>/blueprint</code> and a question in Claude Code.</p>
  </div>
</header>

<main class="wrap">
  <div class="out" id="out">
    <div class="chips" role="group" aria-label="Examples to try">${chips.map(([t, id]) => `<button type="button" data-chip="${id}" aria-pressed="${id === 'cache'}">${esc(t)}</button>`).join('')}</div>
    <div id="hero-sheet"></div>
  </div>
  <p class="under">This page replays ${scenes.length} finished sheets. In Claude Code the same command draws any topic you give it.</p>

  <section id="how" aria-labelledby="how-h">
    <h2 id="how-h">Every part has to earn its place</h2>
    <p class="lede">A sheet starts with one real case and adds a part only when the last one falls short. The cache sheet above, as one sentence:</p>
    <p class="claim">The database is slow, <mark>so</mark> a drawer by the door keeps recent answers. <mark>But</mark> the first time it is empty, <mark>so</mark> it fetches once and keeps a copy.</p>
    <div class="line-up">${drawMachine(BP, 'steps')}</div>
    <div class="how">
      <div><h3>Ask</h3><p>Name a mechanism, an incident, or a flow in your own product.</p><code>/blueprint how a cache works</code></div>
      <div><h3>Claude draws and checks</h3><p>It picks parts from a kit of 28, lays out the sheet, lints it, and looks at every frame before calling it done.</p><code>node scripts/check.mjs scene.js</code></div>
      <div><h3>Ship it</h3><p>Put one element on a docs page, or export a single HTML file to send around.</p><code>&lt;blueprint-scene scene="cache"&gt;</code></div>
    </div>
  </section>

  <section id="examples" aria-labelledby="ex-h">
    <div class="ex-h">
      <div><h2 id="ex-h">${scenes.length} sheets made with it</h2><p class="lede">Open any sheet to play it step by step and copy its source.</p></div>
      <div class="tools"><input class="find" id="find" type="search" placeholder="Search sheets" aria-label="Search sheets">
      <div class="seg" role="group" aria-label="Filter examples">
        <button type="button" data-f="all" aria-pressed="true">All<span>${scenes.length}</span></button><button type="button" data-f="small" aria-pressed="false">Small<span>${small.length}</span></button><button type="button" data-f="complex" aria-pressed="false">Complex<span>${complex.length}</span></button>
      </div></div>
    </div>
    <div class="grid" id="grid">${gridOrder.map(card).join('')}</div>
    <div class="none" id="none" role="status" hidden><p id="none-p"></p><div class="code"><pre><code id="none-cmd"></code></pre><button class="copy" type="button" id="none-copy">Copy</button></div></div>
    <div class="wild">
      <h3>Seen in the wild</h3>
      <ul>
      <li><a href="https://www.perplexity.ai/plugins/skills/4deab09d-8afa-40be-b37a-e3e5d11017b4" target="_blank" rel="noopener">Perplexity added Blueprint to Perplexity Computer ↗</a> as day 10 of its plugins advent calendar, so every Perplexity Computer user can ask for a drawing. <a href="https://x.com/jeffgrimes9/status/2131062593125302376" target="_blank" rel="noopener">Jeff Grimes announced it ↗</a> with a sheet on two-factor login codes. <span>On Perplexity and X.</span></li>
      <li><a href="https://github.com/CassieFox23/tab-a8-firmware#readme" target="_blank" rel="noopener">CassieFox23 animated how a Galaxy Tab A8 powers on ↗</a> in a firmware teardown, and published the scene’s source. <span>On GitHub.</span></li>
      <li><a href="https://note.com/kicdcry/n/n547bd77eda10" target="_blank" rel="noopener">ポポコム武田 drew how a shop’s LINE auto-replies work ↗</a> on linen paper, and added five parts of their own: a smartphone, a noren shop front, a table QR code, an order slip and a calendar. <span>On note.com, in Japanese.</span></li>
      <li><a href="https://www.npmjs.com/package/@giljae/pi-blueprint" target="_blank" rel="noopener">giljae packaged Blueprint for the Pi coding agent ↗</a>, so <code>/blueprint</code> works there too. <span>On npm.</span></li>
    </ul>
    </div>
  </section>

  <section id="install" aria-labelledby="in-h">
    <h2 id="in-h">Install it in one line</h2>
    <p class="lede">Blueprint is a folder with a SKILL.md. Claude Code picks it up from your skills directory.</p>
    <button class="big-line" type="button" data-copy="${esc(INSTALL)}" data-install><span>${esc(INSTALL)}</span><span class="k act">Copy</span></button>
    <dl class="facts">
      <div class="w2"><dt>Or clone it</dt><dd><code>git clone ${GH}.git ~/.claude/skills/blueprint</code></dd><button class="copy" type="button" data-copy="git clone ${GH}.git ~/.claude/skills/blueprint">Copy</button></div>
      <div><dt>Then ask</dt><dd><code>/blueprint how a cache works</code></dd></div>
      <div><dt>Embed</dt><dd><code>&lt;blueprint-scene scene="cache"&gt;</code></dd></div>
      <div><dt>Drawn by</dt><dd>Claude Code</dd></div>
      <div><dt>Runtime</dt><dd>One file, no dependencies</dd></div>
      <div><dt>Needs</dt><dd>Node. Playwright optional</dd></div>
      <div><dt>Sheets</dt><dd>${scenes.length} examples</dd></div>
    </dl>
  </section>
</main>
<footer>
  ${drawMachine(BP, 'floor')}
  <div class="wrap foot-row">
    <p>The look comes from Victorian patent drawings, the plain words from Thing Explainer, the part-by-part builds from Bartosz Ciechanowski, and the idea of a scene skill from Kamran Ahmed’s /stick-scene.</p>
    <p>Inked by <a href="https://x.com/arcticlangoor" target="_blank" rel="noopener">Ajay (@arcticlangoor) ↗</a><br><a href="${GH}" target="_blank" rel="noopener">github.com/${esc(REPO)} ↗</a><br>Visits are counted with Vercel Web Analytics: cookieless, no personal data.</p>
  </div>
</footer>

<dialog id="vw" aria-labelledby="vw-title">
  <div class="vw">
    <div class="vw-scene" id="vw-scene"></div>
    <div class="vw-side">
      <div class="vw-top"><div class="vw-nav"><button type="button" id="vw-prev" aria-label="Previous example">Previous</button><button type="button" id="vw-next" aria-label="Next example">Next</button><button type="button" id="vw-x">Close</button></div><div><h2 id="vw-title"></h2><p id="vw-meta"></p></div></div>
      <div class="vw-ask code"><pre><code id="vw-ask"></code></pre><button class="copy" type="button" id="vw-ask-copy">Copy</button></div>
      <ol class="vw-steps" id="vw-steps"></ol>
      <p class="vw-hint">Left and right arrows move between steps, Space pauses, Esc closes.</p>
      <div class="vw-acts"><button type="button" id="vw-link">Copy link</button><button type="button" id="vw-code">Copy scene file</button><a id="vw-gh" target="_blank" rel="noopener">Open on GitHub ↗</a></div>
      <p class="vw-src" id="vw-src" hidden></p>
    </div>
  </div>
</dialog>

<script>${scriptSafe(runtime)}</script>
${scenes.map(s => `<script>${sceneScript(s.scenes)}</script>`).join('\n')}
<script>
(function(){
var META=${jsonScript(meta)};
var SEQ=${jsonScript(gridOrder.map(s => s.id))};
var SRC=${jsonScript(sources)};
var GHB=${jsonScript(GH + '/blob/main/')};
var byId={};META.forEach(function(m){byId[m.id]=m;});
var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
var $=function(id){return document.getElementById(id);};
var rush=(${runMachines})(reduce);

function copy(text,btn){
  var lab=btn.querySelector('.k')||btn,o=lab.dataset.o||(lab.dataset.o=lab.textContent);
  var done=function(){lab.textContent='Copied';setTimeout(function(){lab.textContent=o;},1400);};
  try{navigator.clipboard.writeText(text).then(done,fb);}catch(e){fb();}
  function fb(){var t=document.createElement('textarea');t.value=text;t.setAttribute('readonly','');t.style.position='fixed';t.style.opacity='0';document.body.appendChild(t);t.select();try{document.execCommand('copy');done();}catch(e){}t.remove();}
}
document.addEventListener('click',function(e){var b=e.target.closest('[data-copy]');if(!b)return;copy(b.getAttribute('data-copy'),b);if(b.hasAttribute('data-install'))$('after').hidden=false;});

/* Mobile navigation disclosure: native links and button keyboard behavior. */
var menuButton=$('nav-toggle'),menuLinks=$('nav-links'),menuNav=menuButton.closest('nav'),mobileNav=matchMedia('(max-width:720px)');
function setMenu(open,restoreFocus){
  menuNav.classList.toggle('is-open',open);
  menuButton.setAttribute('aria-expanded',String(open));
  menuButton.querySelector('span').textContent=open?'Close':'Menu';
  if(restoreFocus)menuButton.focus();
}
menuButton.addEventListener('click',function(){setMenu(menuButton.getAttribute('aria-expanded')!=='true');});
menuNav.addEventListener('click',function(e){if(e.target.closest('a'))setMenu(false,mobileNav.matches&&menuLinks.contains(e.target));});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&menuButton.getAttribute('aria-expanded')==='true'){setMenu(false,true);e.preventDefault();}});
document.addEventListener('click',function(e){if(!menuNav.contains(e.target))setMenu(false);});
menuNav.addEventListener('focusout',function(e){if(!menuNav.contains(e.relatedTarget))setMenu(false);});
mobileNav.addEventListener('change',function(){var moveFocus=mobileNav.matches&&menuLinks.contains(document.activeElement);setMenu(false,moveFocus);});

/* The wheel glides: each turn moves a target and the page eases to it. Only plain vertical wheel over the
   page itself; keys, the scrollbar, touch, zoom, the viewer and anything that scrolls on its own stay native. */
var moved=-1e9;
window.addEventListener('scroll',function(){moved=performance.now();},{passive:true});
if(!reduce)(function(){
  var to=0,at=0,set=0,raf=0,last=0,GLIDE=85;
  function halt(){cancelAnimationFrame(raf);raf=0;}
  function own(el,dy){
    for(;el&&el!==document.body&&el!==document.documentElement;el=el.parentElement){
      if(el.scrollHeight>el.clientHeight+1&&/auto|scroll/.test(getComputedStyle(el).overflowY)&&(dy<0?el.scrollTop>0:el.scrollTop+el.clientHeight<el.scrollHeight-1))return true;
    }
    return false;
  }
  function step(now){
    if(Math.abs(window.scrollY-set)>2){raf=0;return;}
    at+=(to-at)*(1-Math.exp(-Math.min(50,Math.max(1,now-last))/GLIDE));last=now;
    var end=Math.abs(to-at)<0.5;if(end)at=to;
    window.scrollTo({top:at,behavior:'instant'});set=window.scrollY;
    raf=end?0:requestAnimationFrame(step);
  }
  window.addEventListener('wheel',function(e){
    if(!e.cancelable||e.defaultPrevented||e.ctrlKey||e.metaKey||e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY)||$('vw').open||own(e.target,e.deltaY)){halt();return;}
    var max=document.documentElement.scrollHeight-window.innerHeight,from=raf?to:window.scrollY;
    var next=Math.max(0,Math.min(max,from+e.deltaY*(e.deltaMode===1?18:e.deltaMode===2?window.innerHeight:1)));
    if(!raf&&next===from)return;
    e.preventDefault();to=next;
    if(!raf){at=set=window.scrollY;last=performance.now();raf=requestAnimationFrame(step);}
  },{passive:false});
  ['pointerdown','keydown','hashchange','blur'].forEach(function(t){window.addEventListener(t,halt);});
})();

/* sticky bar, current section */
new IntersectionObserver(function(es){$('bar').classList.toggle('past',!es[0].isIntersecting);},{rootMargin:'-60px 0px 0px 0px'}).observe(document.querySelector('.get'));
var tick=0;
function barState(){tick=0;$('bar').classList.toggle('stuck',window.scrollY>40);}
window.addEventListener('scroll',function(){if(!tick)tick=requestAnimationFrame(barState);},{passive:true});barState();
var navs=[].slice.call(document.querySelectorAll('[data-nav]'));
var sio=new IntersectionObserver(function(es){es.forEach(function(e){navs.forEach(function(a){if(a.getAttribute('data-nav')===e.target.id)a.setAttribute('aria-current',e.isIntersecting);});});},{rootMargin:'-45% 0px -50% 0px'});
['how','examples','install'].forEach(function(id){sio.observe($(id));});

/* hero demo */
var heroHost=$('hero-sheet'),heroCtl=null,heroId=null;
function showHero(id,replay){
  if(id===heroId){if(replay&&heroCtl){heroCtl.seek(0);heroCtl.play();}return;}
  heroId=id;
  document.querySelectorAll('[data-chip]').forEach(function(b){b.setAttribute('aria-pressed',b.getAttribute('data-chip')===id);});
  var first=!heroCtl;
  var swap=function(){if(heroCtl)heroCtl.destroy();heroHost.innerHTML='';heroCtl=BLUEPRINT.mount(heroHost,BLUEPRINT.scenes[id],{play:'loop'});if(first&&!reduce)heroCtl.seek(heroCtl.timeline.steps[1].a-0.2);heroHost.classList.remove('swap');};
  if(heroCtl){heroHost.classList.add('swap');setTimeout(swap,200);}else swap();
}
var STOP=['how','the','does','what','work','works','why','and','for','with','into','explain','about','are','you'];
function terms(text){return text.toLowerCase().replace(/[^a-z0-9 ]/g,' ').split(/\\s+/).filter(function(w){return w.length>1&&STOP.indexOf(w)<0;});}
function hits(hay,ws){var s=0;ws.forEach(function(w){if((' '+hay+' ').indexOf(' '+w)>=0)s++;});return s;}
function ranked(text){var ws=terms(text);if(!ws.length)return [];
  return META.map(function(m){return {m:m,s:hits(m.words,ws)};}).filter(function(x){return x.s>0;}).sort(function(a,b){return b.s-a.s;}).map(function(x){return x.m;});}
function match(text){return ranked(text)[0]||null;}
/* suggestions */
var sug=$('sug'),qEl=$('q'),sel=-1,items=[];
function closeSug(){sug.hidden=true;qEl.setAttribute('aria-expanded','false');qEl.removeAttribute('aria-activedescendant');sel=-1;}
function pick(m){closeSug();$('miss').hidden=true;qEl.value=m.prompt.replace(/[“”]/g,'');rush();showHero(m.id,true);
  setTimeout(function(){$('out').scrollIntoView({behavior:reduce?'auto':'smooth',block:'start'});},reduce?0:650);}
function drawSug(){
  var text=qEl.value.trim();items=ranked(text).slice(0,5);sug.innerHTML='';sel=-1;qEl.removeAttribute('aria-activedescendant');
  if(!text){closeSug();return;}
  if(!items.length){var li=document.createElement('li');li.className='none';li.textContent='No finished sheet for that. Press Enter for the command to run in Claude Code.';sug.appendChild(li);}
  items.forEach(function(m,i){var li=document.createElement('li');li.setAttribute('role','option');li.id='sug-'+i;li.textContent=m.title;var sp=document.createElement('span');sp.textContent=m.steps.length+' steps';li.appendChild(sp);
    li.addEventListener('mousedown',function(e){e.preventDefault();pick(m);});sug.appendChild(li);});
  sug.hidden=false;qEl.setAttribute('aria-expanded','true');
}
qEl.addEventListener('input',drawSug);
qEl.addEventListener('focus',function(){qEl.select();});
qEl.addEventListener('blur',function(){setTimeout(closeSug,120);});
qEl.addEventListener('keydown',function(e){
  if(e.key==='Escape'){closeSug();return;}
  if(sug.hidden||!items.length||(e.key!=='ArrowDown'&&e.key!=='ArrowUp'))return;
  e.preventDefault();sel=(sel+(e.key==='ArrowDown'?1:-1)+items.length)%items.length;
  [].forEach.call(sug.children,function(li,i){li.setAttribute('aria-selected',i===sel);});qEl.setAttribute('aria-activedescendant','sug-'+sel);
});
document.querySelectorAll('[data-chip]').forEach(function(b){b.addEventListener('click',function(){
  $('miss').hidden=true;closeSug();var id=b.getAttribute('data-chip');qEl.value=byId[id].prompt.replace(/[“”]/g,'');showHero(id,true);
});});
$('ask').addEventListener('submit',function(e){
  e.preventDefault();var text=$('q').value.trim();if(!text)return;var m=sel>=0?items[sel]:match(text),miss=$('miss');
  if(m){pick(m);return;}
  closeSug();
  miss.hidden=false;miss.innerHTML='';
  var s=document.createElement('span');s.textContent='No sheet for that here yet. In Claude Code, run';
  var c=document.createElement('code');c.textContent='/blueprint '+text;
  var bt=document.createElement('button');bt.type='button';bt.textContent='Copy';bt.addEventListener('click',function(){copy('/blueprint '+text,bt);});
  miss.appendChild(s);miss.appendChild(c);miss.appendChild(bt);
});
showHero('cache');

/* examples */
var cards=[].slice.call(document.querySelectorAll('.card')),tctl={};
/* One sheet at a time, in spare moments, so they are ready before the reader gets there; a sheet coming near goes first. */
var queue=cards.slice(),idle=window.requestIdleCallback||function(f){return setTimeout(f,30);};
function draw(t){var id=t.getAttribute('data-id');tio.unobserve(t);if(!tctl[id])tctl[id]=BLUEPRINT.mount(t.querySelector('.thumb'),BLUEPRINT.scenes[id],{play:'still',controls:false});}
var tio=new IntersectionObserver(function(es){var due=es.filter(function(e){return e.isIntersecting;}).map(function(e){return e.target;});
  queue=due.concat(queue.filter(function(t){return due.indexOf(t)<0;}));},{rootMargin:'500px'});
setTimeout(function next(){var t=queue.shift();if(!t)return;draw(t);idle(next,{timeout:60});},400);
cards.forEach(function(t){tio.observe(t);if(reduce)return;var id=t.getAttribute('data-id'),wait=0,playing=false;
  var on=function(){var c=tctl[id];if(!c)return;playing=true;c.mode='loop';c.seek(0.7);c.play();};
  var off=function(){clearTimeout(wait);var c=tctl[id];if(!c||!playing)return;playing=false;c.pause();c.mode='still';c.seek(c.timeline.total);};
  /* a card passing under the pointer while the page scrolls stays still */
  var rest=function(){clearTimeout(wait);wait=setTimeout(function(){if(performance.now()-moved<110)rest();else on();},70);};
  t.addEventListener('mouseenter',rest);t.addEventListener('mouseleave',off);t.addEventListener('focus',on);t.addEventListener('blur',off);
});
var segs=document.querySelectorAll('[data-f]');
var fGroup='all',find=$('find');
function applyFilter(){
  var ws=terms(find.value),n=0;
  cards.forEach(function(c){var ok=(fGroup==='all'||c.getAttribute('data-group')===fGroup)&&(!ws.length||hits(c.getAttribute('data-words'),ws)===ws.length);c.hidden=!ok;if(ok)n++;});
  var none=$('none');none.hidden=n>0;
  if(!n){var t=find.value.trim();$('none-p').textContent=t?'No sheet about “'+t+'” yet. Ask Claude to draw it:':'Nothing here.';$('none-cmd').textContent='/blueprint '+(t||'how it works');}
}
segs.forEach(function(b){b.addEventListener('click',function(){fGroup=b.getAttribute('data-f');segs.forEach(function(x){x.setAttribute('aria-pressed',x===b);});applyFilter();});});
find.addEventListener('input',applyFilter);
$('none-copy').addEventListener('click',function(e){copy($('none-cmd').textContent,e.currentTarget);});

/* viewer */
var dlg=$('vw'),vctl=null,cur=null;
/* The viewer's header: title, size, the prompt that makes the sheet, its file and sources. */
function describe(m){
  cur=m;
  $('vw-title').textContent=m.title;$('vw-meta').textContent=(m.group==='small'?'Small':'Complex')+', '+m.steps.length+' steps, '+m.secs+' seconds';
  $('vw-ask').textContent='/blueprint '+m.prompt;
  $('vw-gh').href=GHB+m.file;
  var src=$('vw-src'),links=(m.sources||[]).filter(function(s){return /^https?:\\/\\//i.test(s[1]);});src.textContent='';src.hidden=!links.length;
  if(links.length){src.appendChild(document.createTextNode('Sources: '));links.forEach(function(s,i){if(i)src.appendChild(document.createTextNode(', '));var a=document.createElement('a');a.href=s[1];a.target='_blank';a.rel='noopener noreferrer';a.textContent=s[0];src.appendChild(a);});}
}
function openV(id){
  var m=byId[id];if(!m)return;describe(m);
  var host=$('vw-scene');if(vctl)vctl.destroy();host.innerHTML='';host.scrollTop=0;
  /* a linked part opens another sheet in place: the header, the steps and the link follow it */
  vctl=BLUEPRINT.mount(host,BLUEPRINT.scenes[id],{play:'loop',key:true,onScene:function(c){
    vctl=c;var sid=Object.keys(BLUEPRINT.scenes).filter(function(k){return BLUEPRINT.scenes[k]===c.spec;})[0];
    if(byId[sid]){describe(byId[sid]);history.replaceState('',document.title,'#'+sid);}
    steps(c);
  }});
  steps(vctl);
  if(heroCtl)heroCtl.pause();
  if(!dlg.open)dlg.showModal();
}
/* The step list beside the sheet: its captions in the language the sheet shows, following a
   language switch, and the linked sheet's steps after a part opens one. */
function steps(c){
  var ol=$('vw-steps');ol.innerHTML='';
  var bs=c.timeline.steps.map(function(s,i){var li=document.createElement('li'),b=document.createElement('button');b.type='button';b.textContent=c.caption(i);b.addEventListener('click',function(){c.step(i);});li.appendChild(b);ol.appendChild(li);return b;});
  c.onLang=function(){bs.forEach(function(b,i){b.textContent=c.caption(i);});};
  var orig=c.onStep;c.onStep=function(si){orig.call(c,si);bs.forEach(function(b,i){if(i===si){b.setAttribute('aria-current','step');}else b.removeAttribute('aria-current');});};
  c.onStep(c.stepIndex());
}
function near(d){var i=SEQ.indexOf(cur.id);return SEQ[(i+d+SEQ.length)%SEQ.length];}
function go(id){history.replaceState('',document.title,'#'+id);openV(id);}
dlg.addEventListener('close',function(){if(vctl){vctl.destroy();vctl=null;}if(byId[location.hash.slice(1)])history.replaceState('',document.title,location.pathname+location.search);if(heroCtl&&!reduce)heroCtl.play();});
$('vw-x').addEventListener('click',function(){dlg.close();});
$('vw-prev').addEventListener('click',function(){go(near(-1));});
$('vw-next').addEventListener('click',function(){go(near(1));});
dlg.addEventListener('click',function(e){if(e.target===dlg)dlg.close();});
dlg.addEventListener('keydown',function(e){
  if(!vctl||e.target.closest('a'))return;var i=vctl.stepIndex();
  if(e.key==='ArrowRight'){e.preventDefault();vctl.step(Math.min(cur.steps.length-1,i+1));}
  else if(e.key==='ArrowLeft'){e.preventDefault();vctl.step(Math.max(0,i-1));}
  else if(e.key===' '&&e.target.tagName!=='BUTTON'){e.preventDefault();vctl.toggle();}
});
$('vw-ask-copy').addEventListener('click',function(e){copy($('vw-ask').textContent,e.currentTarget);});
$('vw-link').addEventListener('click',function(e){if(cur)copy(location.origin+location.pathname+'#'+cur.id,e.currentTarget);});
$('vw-code').addEventListener('click',function(e){if(cur)copy(SRC[cur.id],e.currentTarget);});
cards.forEach(function(c){c.addEventListener('click',function(e){if(e.metaKey||e.ctrlKey)return;e.preventDefault();go(c.getAttribute('data-id'));});});
function route(){var id=location.hash.slice(1);if(byId[id])openV(id);else if(dlg.open)dlg.close();}
window.addEventListener('hashchange',route);route();
})();
</script>
`;

mkdirSync(join(here, 'dist'), { recursive: true });
if (existsSync(join(here, 'og.png'))) copyFileSync(join(here, 'og.png'), join(here, 'dist/og.png'));   // the share card (node site/og.mjs)
// Vercel only wires up Web Analytics (/_vercel/insights/*) for deployments it builds, so the
// deploy folder carries a one-line build step that copies the page into public/.
writeFileSync(join(here, 'dist/package.json'), JSON.stringify({
  name: 'blueprint-site', private: true,
  // vercel.json stays at the deploy root, where Vercel reads it; robots.txt and sitemap.xml are copied.
  scripts: { build: "node -e \"const fs=require('fs');fs.mkdirSync('public',{recursive:true});for(const f of ['index.html','playground.html','og.png','robots.txt','sitemap.xml'])if(fs.existsSync(f))fs.copyFileSync(f,'public/'+f)\"" }
}, null, 2) + '\n');
writeFileSync(join(here, 'dist/robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`);
writeFileSync(join(here, 'dist/sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${SITE}</loc><lastmod>${new Date().toISOString().slice(0, 10)}</lastmod></url>\n</urlset>\n`);
// Title, meta, fonts and styles belong in <head>: WhatsApp's link preview reads only the head.
const cut = body.indexOf('<div class="bar"');
if (cut < 0) throw new Error('site/build.mjs: page start marker not found');
const page = `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n${body.slice(0, cut).trim()}\n</head><body>\n${body.slice(cut)}\n</body></html>\n`;
writeFileSync(join(here, 'dist/index.html'), page);
const playground = buildPlayground(scenes, runtime, BP);
writeFileSync(join(here, 'dist/playground.html'), playground);
// Security headers. Every inline <script> is allowed by its hash, so nothing else inline can run;
// styles stay 'unsafe-inline' because the runtime writes style attributes and a <style> element.
// Loads: Google Fonts (css + font files), the favicon as a data: URL, and Vercel Web Analytics
// from this origin (/_vercel/insights/script.js, which posts back to /_vercel/insights/*).
const hashes = [...(page + playground).matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => `'sha256-${createHash('sha256').update(m[1], 'utf8').digest('base64')}'`);
const CSP = [
  "default-src 'self'", `script-src 'self' ${hashes.join(' ')}`, "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src https://fonts.gstatic.com", "img-src 'self' data:", "connect-src 'self'", "object-src 'none'", "base-uri 'self'",
  "form-action 'self'", "frame-ancestors 'none'"
].join('; ');
writeFileSync(join(here, 'dist/vercel.json'), JSON.stringify({
  headers: [{ source: '/(.*)', headers: [
    { key: 'Content-Security-Policy', value: CSP },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
    { key: 'X-Frame-Options', value: 'DENY' }
  ] }]
}, null, 2) + '\n');
console.log(`site: ${scenes.length} scenes (${small.length} small, ${complex.length} complex), repo ${REPO} -> site/dist/index.html (${(body.length / 1024).toFixed(0)} KB)`);
