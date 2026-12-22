const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const arr = v => Array.isArray(v) ? v : [];

/* ---------- looks ---------- */
const THEMES = {
  Curtain: { bg: '#1d090d', sf: '#35141b', ink: '#fbe9e0', mu: '#cfa59c', ac: '#ffa183', ai: '#2a0a0a', hd: 'Young Serif', bf: 'Figtree', r: 18 },
  Paperback: { bg: '#fbfaf6', sf: '#ebe8df', ink: '#1f1c1a', mu: '#6b655e', ac: '#1f4fa3', ai: '#ffffff', hd: 'Literata', bf: 'Literata', r: 10, light: 1 },
  Manga: { bg: '#ffffff', sf: '#ededed', ink: '#0b0b0b', mu: '#5c5c5c', ac: '#d80027', ai: '#ffffff', hd: 'Bangers', bf: 'Comic Neue', r: 4, light: 1 },
  Messages: { bg: '#ffffff', sf: '#e8e8ed', ink: '#0c0c0e', mu: '#68686f', ac: '#0a6fe0', ai: '#ffffff', hd: 'system-ui', bf: 'system-ui', r: 20, light: 1 },
  Midnight: { bg: '#0c1322', sf: '#1b2740', ink: '#e7eefb', mu: '#95a6c5', ac: '#a4c8ff', ai: '#0a1630', hd: 'Spectral', bf: 'Spectral', r: 16 },
  Sakura: { bg: '#fff1f4', sf: '#ffdce5', ink: '#3b1524', mu: '#8a5568', ac: '#c92a62', ai: '#ffffff', hd: 'Zen Maru Gothic', bf: 'Zen Maru Gothic', r: 22, light: 1 },
  Grimoire: { bg: '#1a140d', sf: '#2f2517', ink: '#f0e2c4', mu: '#b7a27b', ac: '#d9b45f', ai: '#241a08', hd: 'Cinzel', bf: 'EB Garamond', r: 6 },
  Arcade: { bg: '#04191c', sf: '#0b3238', ink: '#dffcf8', mu: '#80bdb9', ac: '#ff5fa2', ai: '#2b0216', hd: 'Orbitron', bf: 'Rajdhani', r: 4 },
  'Lost tape': { bg: '#0b0b0a', sf: '#1e1d1a', ink: '#dcd8c8', mu: '#918c7c', ac: '#d6483b', ai: '#ffffff', hd: 'Special Elite', bf: 'Special Elite', r: 2 },
  Terminal: { bg: '#050d08', sf: '#0f2318', ink: '#b5f5c4', mu: '#6aa87c', ac: '#7dff9b', ai: '#04200c', hd: 'VT323', bf: 'IBM Plex Mono', r: 0 },
};
const FONTS = ['Figtree', 'Literata', 'EB Garamond', 'Spectral', 'Comic Neue', 'Zen Maru Gothic', 'Rajdhani', 'Special Elite', 'IBM Plex Mono', 'Atkinson Hyperlegible', 'Caveat'];
function paintTheme(name) {
  const t = THEMES[name] || THEMES.Curtain, s = document.documentElement.style, bf = S.set.font || t.bf;
  for (const k of ['bg', 'sf', 'ink', 'mu', 'ac', 'ai']) s.setProperty('--' + k, t[k]);
  
  s.setProperty('--hd', `"${t.hd}",Georgia,serif`.replace('"system-ui"', 'system-ui')); s.setProperty('--bf', `"${bf}",system-ui,sans-serif`.replace('"system-ui"', 'system-ui'));
  s.setProperty('--fs', (S.set.size || 17) + 'px');
  s.setProperty('--r', ({ round: 20, soft: 10, sharp: 0 }[S.set.shape] ?? t.r) + 'px');
  s.setProperty('--kp', t.light ? '42%' : '58%'); s.colorScheme = t.light ? 'light' : 'dark';
}

/* ---------- saved things ---------- */
const OPTS = { format: 'story', look: LOOKS[0], wants: {}, words: 200, pov: 'second', pace: 'steady', thoughts: 'show', choices: false, texts: true, panel: true, canon: 'strict', point: '', add: '', avoid: '', change: '', castOn: true, belong: true, fair: false, blunt: false, deepMem: true, who: '', bg: 'auto', dim: 78, theme: '', me: '' };
const S = { chars: {}, worlds: {}, mes: {}, books: {}, chats: {}, set: { theme: 'Curtain', me: { name: 'You', desc: '' }, ai: { url: 'https://openrouter.ai/api/v1', key: '', model: '', zdr: true }, opts: {} } };
let db = null, base = '', cap = {}, ready = false;

const waiting = {}, writing = {};
function put(coll, id, obj) {
  const path = coll + '/' + id;
  waiting[path] = obj === null ? null : JSON.parse(JSON.stringify(obj));
  return flush(path);
}
async function flush(path) {
  if (writing[path]) return; writing[path] = true;
  while (path in waiting) {
    const v = waiting[path]; delete waiting[path];
    const go = () => {
      if (!db) { v === null ? localStorage.removeItem('fw:' + path) : localStorage.setItem('fw:' + path, JSON.stringify(v)); return; }
      const ref = db.doc(base + path); return v === null ? ref.delete() : ref.set(v);
    };
    try { await go(); } catch (e) {
      try { if (e?.code !== 'unavailable') throw e; await new Promise(r => setTimeout(r, 900)); await go(); }
      catch (e2) { toast(e2?.code === 'quota_exceeded' ? 'Storage is full. Delete some old chats to keep saving.' : 'That didn’t save. Check your connection and try again.'); }
    }
  }
  delete writing[path];
}
async function readAll(coll, where) {
  if (!db) {
    const out = {};
    try { for (const k of Object.keys(localStorage)) if (k.startsWith('fw:' + coll + '/')) { const o = JSON.parse(localStorage.getItem(k)); if (!where || o[where[0]] === where[1]) out[k.slice(4 + coll.length)] = o; } } catch { /* storage blocked */ }
    return out;
  }
  let q = db.collection(base + coll); if (where) q = q.where(where[0], '==', where[1]);
  const snap = await q.get();
  return Object.fromEntries(snap.docs.map(d => [d.id, JSON.parse(JSON.stringify(d.data()))]));
}
const saveSet = () => put('set', 'main', S.set);
const saveChat = c => put('chats', c.id, c);

// Messages live in blocks of 10, because one document holds at most 256 KB.
function saveLog(c) {
  const n = Math.ceil(c.msgs.length / 10);
  for (let k = 0; k < Math.max(n, c.saved.length); k++) {
    const msgs = c.msgs.slice(k * 10, k * 10 + 10), s = msgs.length ? JSON.stringify(msgs) : null;
    if (c.saved[k] === s) continue;
    c.saved[k] = s; put('logs', c.chat.id + '_' + k, s && { chat: c.chat.id, k, msgs });
  }
  c.saved.length = n;
}
const openLogs = new Map();
async function getLog(id) {
  if (openLogs.has(id)) return openLogs.get(id);
  const docs = Object.values(await readAll('logs', ['chat', id])).sort((a, b) => a.k - b.k);
  if (openLogs.has(id)) return openLogs.get(id);
  const c = { chat: S.chats[id], msgs: docs.flatMap(d => d.msgs), saved: docs.map(d => JSON.stringify(d.msgs)), busy: null, err: '' };
  openLogs.set(id, c); return c;
}

/* ---------- small pieces ---------- */
const I = {
  back: 'M15 5l-7 7 7 7', more: 'M5 12h.01M12 12h.01M19 12h.01', send: 'M12 19V5M6 11l6-6 6 6', stop: 'M7 7h10v10H7z', chat: 'M4 5h16v11H9l-5 4z', people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.5c2.300.8 3.5 2.700 3.5 5.5',
  world: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3.5 6 3.5 9s-.5 6-3.5 9c-3-3-3.5-6-3.5-9S9 6 12 3z', you: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4.5 3.5-7 8-7s8 2.5 8 7', set: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 4.5v5M8 14.5v5', next: 'M5 12h13M13 6l6 6-6 6',
};
const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${I[n]}"/></svg>`;
const initials = n => String(n || '?').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
const pic = c => c.img && host.img(c.img) && /^[\w-]+$/.test(c.img) ? `background-image:url(${host.img(c.img)})` : '';
const avatar = (c, s = '') => { const a = hex(c.color); return `<span class="av ${s}" style="--c1:${a};--c2:${mix(hex(c.accent, mix(a, '#000000', .5)), '#000000', .25)};${pic(c)}">${pic(c) ? '' : esc(initials(c.name))}</span>`; };
const poster = (c, a, id, sub) => `<button class="poster" data-a="${a}" data-v="${id}" style="${pic(c)}">${pic(c) ? '' : scene(c.scene, c.time, c.color, c.name)}<span><b>${esc(c.name)}</b>${esc(sub || c.series || c.role || '')}</span></button>`;
const chip = (a, v, on, label = v) => `<button class="chip" data-a="${a}" data-v="${esc(v)}" aria-pressed="${!!on}">${esc(label)}</button>`;
const ago = t => { const d = (Date.now() - t) / 6e4; return d < 1 ? 'now' : d < 60 ? Math.floor(d) + 'm' : d < 1440 ? Math.floor(d / 60) + 'h' : Math.floor(d / 1440) + 'd'; };
let toastT;
function toast(s) { $('#toast')?.remove(); const d = document.createElement('div'); d.id = 'toast'; d.setAttribute('role', 'status'); d.textContent = s; ($('dialog[open]') || $('#app')).append(d); clearTimeout(toastT); toastT = setTimeout(() => d.remove(), 3800); }
function sheet(title, html, side) { $('#sheet').classList.toggle('side', !!side); $('#sheetT').textContent = title; $('#sheetB').innerHTML = html; if (!$('#sheet').open) $('#sheet').showModal(); $('#sheetB').scrollTop = 0; }
const closeSheet = () => $('#sheet').close();
function confirmIt(title, text, yes, fn) { $('#askT').textContent = title; $('#askP').textContent = text; $('#askY').textContent = yes; $('#askY').onclick = () => { $('#ask').close(); fn(); }; $('#ask').showModal(); }
const problem = e => ({
  none: 'Connect an AI in Settings first. It writes the replies.', bad_key: 'Your AI service didn’t accept that key. Check it in Settings.', no_credit: 'Your AI account is out of credit. Add some, or pick a free model in Settings.', bad_model: 'Your AI service doesn’t have that model. Pick another in Settings.',
  no_private: 'That model isn’t offered by anyone who promises not to keep chats. Pick another model, or turn off “Private AIs only” in Settings.', rate_limited: 'Your AI service says that’s too many messages for now. Wait a bit, then try again.', refused: 'The AI turned that one down. Change what happens in the scene and try again.',
  invalid_json: 'The AI’s answer came back broken. Try again, or use a stronger model.', too_short: 'The AI ran out of room before it wrote anything. Try again, or pick another model.', offline: 'Couldn’t reach your AI service. Check your connection and the address in Settings.',
}[e?.code] || 'The connection dropped. Try again.');
const fill = (t, me) => String(t || '').replace(/\{\{user\}\}/gi, me).replace(/\{\{char\}\}/gi, '');

/* ---------- where we are ---------- */
let view = { tab: 'chats' }, cur = null, drafts = {};
const TABS = ['chats', 'chars', 'worlds', 'you', 'set'], depth = v => v.chat || v.card ? 1 + (v.step ?? -1) / 10 : 0;
function go(v) {
  const was = view, root = document.documentElement; view = v; cur = null;
  root.dataset.nav = depth(v) > depth(was) ? 'in' : depth(v) < depth(was) ? 'out' : TABS.indexOf(v.tab) < TABS.indexOf(was.tab) ? 'left' : 'right';
  const draw = () => { render(); if ($('#view')) $('#view').scrollTop = 0; if (was.card && !v.card) { const p = $(`.poster[data-v="${was.card}:${was.id}"]`); if (p) p.style.viewTransitionName = 'hero'; } };
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion:reduce)').matches) { draw(); $('#app').classList.remove('enter'); void $('#app').offsetWidth; $('#app').classList.add('enter'); return; }
  const t = document.startViewTransition(draw); t.ready.catch(() => {}); t.finished.catch(() => {});
}
const sorted = o => Object.values(o).sort((a, b) => (b.t || 0) - (a.t || 0));

function render() {
  if (view.chat) return renderChat();
  paintTheme(S.set.theme);
  const tabs = [['chats', 'chat', 'Chats'], ['chars', 'people', 'Characters'], ['worlds', 'world', 'Worlds'], ['you', 'you', 'You'], ['set', 'set', 'Settings']];
  const body = !ready ? `<p class="pad mu">Opening the curtain…</p>` : view.card === 'book' ? bookPage() : view.card ? (view.step >= 0 ? setupPage() : cardPage()) : { chats: chatsPage, chars: () => shelf('char'), worlds: () => shelf('world'), you: () => shelf('me'), set: setPage }[view.tab]();
  $('#app').innerHTML = `<div id="view">${body}</div><nav class="tabs" aria-label="Main">${tabs.map(([v, i, l]) => `<button data-a="tab" data-v="${v}" ${view.tab === v ? 'aria-current="page"' : ''}>${icon(i)}${l}</button>`).join('')}</nav>`;
}

const STARTS = { char: ['Sherlock Holmes', 'Zuko', 'Geralt of Rivia', 'Count Dracula', 'Satoru Gojo', 'Captain Nemo'], world: ['Avatar: The Last Airbender', 'Demon Slayer', 'One Piece', 'The Witcher', 'Star Wars'] };
const askBar = (kind) => `<form class="ask" data-f="quick" data-v="${kind}"><input id="quick" aria-label="Name or link" placeholder="${kind === 'char' ? 'Character name or wiki link' : 'Show, game, book, or wiki link'}" autocomplete="off" enterkeyhint="go"><button class="btn">Find</button></form>`;
const startChips = kind => `<div class="chips">${STARTS[kind].map(n => `<button class="chip" data-a="start" data-k="${kind}" data-v="${esc(n)}">${esc(n)}</button>`).join('')}</div>`;

function chatsPage() {
  const list = sorted(S.chats), look = Object.values(S.chars)[0] || { scene: 'city', time: 'dusk', color: '#d65a4a' };
  return `<header class="stage ${list.length ? 'low' : ''}">${stage(look.scene, look.time, look.color, 'home')}<div><h1>Fourth Wall</h1>${list.length ? '' : '<p>Name anyone from any story. Then talk to them.</p>'}</div></header>
<div class="pad">${jobCard()}${host.ready() ? '' : '<section class="job row"><span class="grow">Connect an AI so your characters can answer.</span><button class="btn" data-a="set">Set up</button></section>'}${askBar('char')}${list.length ? '' : startChips('char') + `<p class="mu sm" style="margin-top:18px">Want the whole world instead of one person? <button class="btn q" data-a="tab" data-v="worlds" style="margin-top:8px">Build a world to play in</button></p>`}
${list.map(c => { const who = c.world ? S.worlds[c.world] : S.chars[c.chars[0]]; return `<button class="chat" data-a="open" data-v="${c.id}">${avatar(who || { name: c.title })}<span class="grow"><b>${esc(c.title)}</b><span class="mu sm">${esc(c.last || 'New chat')}</span></span><span class="mu sm">${ago(c.t)}</span></button>`; }).join('')}</div>`;
}
const SHELF = {
  char: ['Characters', 'Nobody here yet. Type a name, paste a wiki link, or tap one:'],
  world: ['Worlds', 'A world gives you the places, factions, cast and open storylines of a series, and lets you walk around in it. Try:'],
  me: ['You', 'This is who you are in the stories. Paste your character in any form, notes, a bio, a whole sheet, and it becomes a profile every character can react to.'],
};
function shelf(kind) {
  const list = sorted(shelfOf(kind)[1]), [title, empty] = SHELF[kind], me = kind === 'me';
  return `<div class="pad"><div class="hd"><h2>${title}</h2><button class="btn ${me ? '' : 'q'}" data-a="maker" data-v="${kind}">${me ? 'New profile' : 'More options'}</button></div>${jobCard()}${me ? '' : askBar(kind)}
${list.length ? `<div class="grid">${list.map(c => poster(c, 'card', kind + ':' + c.id, me && S.set.who === c.id ? 'Playing as this one' : '')).join('')}</div>` : `<p class="mu" style="margin:6px 0 12px">${empty}</p>${me ? '' : startChips(kind)}`}${kind === 'world' ? bookShelf() : ''}</div>`;
}

/* ---------- making a card ---------- */
let job = null;
const jobCard = () => !job ? '' : `<section class="job" aria-live="polite"><div class="row"><b class="grow">${job.err ? 'Couldn’t finish ' + esc(job.name) : esc(job.stage)}</b><button class="btn q" data-a="${job.err ? 'jobClear' : 'jobStop'}">${job.err ? 'Dismiss' : 'Stop'}</button></div>${job.err ? `<p class="mu sm" style="margin:6px 0 10px">${esc(job.err)}</p><button class="btn" data-a="jobRetry">Try again</button>` : `<div class="bar"><i style="width:${job.pct}%"></i></div><pre id="jobText">${esc(job.text)}</pre>`}</section>`;
function paintJob() { if (view.chat || view.card || view.tab === 'set') return; const old = $('.job[aria-live]'); if (!old) return render(); if (job && !job.err && $('#jobText') && old.dataset.s === job.stage) { const p = $('#jobText'); p.textContent = job.text; p.scrollTop = 1e6; return; } const d = document.createElement('div'); d.innerHTML = jobCard(); if (d.firstChild) { d.firstChild.dataset.s = job.stage; old.replaceWith(d.firstChild); } else old.remove(); }

const shelfOf = k => ({ char: ['chars', S.chars, 'chars'], world: ['worlds', S.worlds, 'worlds'], me: ['mes', S.mes, 'you'], book: ['books', S.books, 'worlds'] })[k];
async function work(name, o, fn) {
  if (job && !job.err) return toast('One at a time. This one is still being built.');
  const me = job = { o, name, stage: '', text: '', pct: 4, err: '', ctl: new AbortController() };
  const step = (stage, pct) => { if (me.ctl.signal.aborted) throw { code: 'cancelled' }; me.stage = stage; me.pct = pct; me.text = ''; if (job === me) paintJob(); };
  const tab = shelfOf(o.kind)[2]; if (view.card || view.chat || view.tab !== tab && view.tab !== 'chats') go({ tab });
  try {
    const c = await fn(step, { signal: me.ctl.signal, onText: ({ text }) => { me.text = text; if (job === me) paintJob(); } });
    if (job !== me) return;
    const [coll, map] = shelfOf(o.kind); c.id ||= uid(); c.t = Date.now(); map[c.id] = c; put(coll, c.id, c); job = null;
    if (view.chat || $('dialog[open]')) { toast(`${c.name} is ready.`); if (!view.chat) paintJob(); } else go({ tab, card: o.kind, id: c.id, ...(o.kind === 'char' && !o.redo ? { step: 0 } : {}) });
  } catch (e) { if (job !== me) return; if (e?.code === 'cancelled') job = null; else { console.error(e); me.err = e?.msg || problem(e); } paintJob(); }
}
// The wiki reader gathers the lore without any AI. Then the connected AI, if there is one, adds what a wiki can't say.
const make = o => work(readLink(o.q)?.title || o.q.slice(0, 60) || 'your character', o, async (step, opt) => {
  if (o.kind === 'me') return persona(o, step, opt);
  let d;
  if (o.own) { step('Inventing them…', 40); d = await cap.sample.json(buildPrompt(o, o.q), opt); if (!d?.name) throw { code: 'invalid_json' }; }
  else d = await WIKI.card(o, step, opt.signal);
  const c = { ...clean({ ...d, point: o.point || d.point, extra: o.extra }, o.kind), sources: arr(d.sources) };
  if (!host.ready()) return c;
  try { return await fillIn(c, o.kind, step, opt, !o.own); } catch (e) { if (e?.code === 'cancelled') throw e; toast('The lore is in, but the AI part didn’t finish. ' + problem(e)); return c; }
});
const actsOf = l => { const n = s => String(s).toLowerCase().replace(/[^a-z ]/g, '').trim(), all = arr(l).filter(x => x.when); return [...SITUATIONS.map(when => ({ when, does: all.find(x => n(x.when) === n(when))?.does || '' })), ...all.filter(x => !SITUATIONS.some(s => n(s) === n(x.when)))]; };
const blanks = (c, kind) => Object.keys(BOXES[kind]).filter(k => k === 'age' ? c.age === 'unclear' : k === 'acts' ? actsOf(c.acts).slice(0, SITUATIONS.length).some(x => !x.does) : !c[k]?.length);
// Fill every empty box. First ask for all of it at once; whatever a weaker AI drops is asked for again in small pieces.
async function fillIn(card, kind, step, opt, perform) {
  const c = { ...card }, art = perform;
  const ask = async (keys, first) => {
    const d = await cap.sample.json(alivePrompt(c, kind, keys, first && art), opt), n = clean({ ...d, name: c.name }, kind);
    for (const k of keys) if (k === 'age') { if (c.age === 'unclear') c.age = n.age; } else if (k === 'acts') { const got = actsOf(n.acts); c.acts = first && perform ? got : actsOf(c.acts).map(x => x.does ? x : got.find(y => y.when === x.when) || x); } else if (n[k]?.length) c[k] = n[k];
    if (first && art) for (const k of ['scene', 'time', 'color', 'accent']) if (d[k]) c[k] = n[k];
  };
  step('Filling in everything about them…', 82);
  try { await ask([...new Set([...(perform ? PERFORM[kind] : []), ...blanks(c, kind)])], true); } catch (e) { if (e?.code !== 'invalid_json') throw e; }
  let left = blanks(c, kind).filter(k => k !== 'age');
  for (let i = 0; i < left.length; i += 4) {
    step(`Filling in the last ${left.length - i}…`, 90 + Math.min(8, i));
    try { await ask(left.slice(i, i + 4)); } catch (e) { if (e?.code === 'cancelled') throw e; if (e?.code !== 'invalid_json') break; }
  }
  left = blanks(c, kind).filter(k => k !== 'age');
  if (left.length) toast(`Your AI left ${left.length} box${left.length > 1 ? 'es' : ''} empty. Tap “Fill in the blanks” to try again, or pick a stronger model.`);
  return c;
}
async function persona(o, step, opt) {
  step('Reading your character…', 40);
  const d = host.ready() ? await cap.sample.json(personaPrompt(o.q, o.fill), opt) : await WIKI.card({ kind: 'char', paste: o.q, q: '' }, step), c = clean(d, 'me');
  if (!host.ready()) { const of = re => d.facts.find(f => re.test(f.about))?.text; c.years = of(/^age/i) || ''; c.gender = d.gender || ''; if (!d.name || d.name === 'New character') c.name = 'My character'; c.age = 'unclear'; }
  const n = Number(c.years.match(/\d+/)?.[0]); if (n) c.age = n >= 18 ? 'adult' : 'minor';
  c.id = uid(); if (!S.set.who) { S.set.who = c.id; saveSet(); }
  return c;
}
const alive = (c, kind) => {
  if (!host.ready()) return needAI(); const empty = blanks(c, kind).some(k => k !== 'age'), run = () => work(c.name, { kind, redo: c.id }, (step, opt) => fillIn(c, kind, step, opt, !empty));
  empty ? run() : confirmIt('Rewrite the AI parts?', 'This replaces how they act, talk and think, including anything you changed there. Lore and greetings stay.', 'Rewrite', run);
};
const needAI = () => sheet('Connect an AI first', `<p>Fourth Wall reads the lore by itself, but an AI writes the replies. You pick which one, and your messages go straight from this device to it.</p><div class="f"><button class="btn" style="width:100%" data-a="tab" data-v="set">Set it up</button></div>`);
// Whatever the AI, a wiki or an imported file sends, keep only the shapes the page knows.
function clean(d, kind) {
  const str = v => typeof v === 'string' ? v : v == null ? '' : Array.isArray(v) ? v.join('\n') : String(v);
  const c = { v: 3, name: str(d.name).trim().slice(0, 80) || 'No name yet', series: str(d.series), role: str(d.role), tagline: str(d.tagline), color: hex(d.color), accent: hex(d.accent, mix(hex(d.color), '#101020', .6)), scene: KINDS.includes(d.scene) ? d.scene : 'city', time: TIMES.includes(d.time) ? d.time : 'dusk' };
  if (kind !== 'world') c.age = ['adult', 'minor'].includes(d.age) ? d.age : 'unclear';
  for (const [k, , cols] of FIELDS[kind]) c[k] = !cols ? str(d[k]) : arr(d[k]).map(o => typeof o === 'string' ? { [cols[0]]: o } : o).filter(o => o && typeof o === 'object').map(o => Object.fromEntries([...cols, ...(PEOPLE.includes(k) ? ['age', 'color', 'url'] : [])].map(x => [x, str(o[x])])));
  c.openings = arr(d.openings).filter(o => o?.text).map(o => ({ title: str(o.title) || 'Opening', text: str(o.text) }));
  if (arr(d.books).length) c.books = d.books.map(str);
  return c;
}
function makerSheet(kind, q = '') {
  if (kind === 'me') return sheet('Your character', `<form data-f="make" data-v="me"><div class="f"><label for="mq">Paste or describe them</label><textarea id="mq" rows="9" required placeholder="Name: Kai&#10;Age: 19&#10;Quiet until someone he cares about is in danger. Lost his brother in the war. Fights with a broken spear…"></textarea></div>
<label class="tg f"><span>Fill in what I left out<small>${host.ready() ? 'Your AI adds small details that fit' : 'Needs an AI connected in Settings. Without one, the app sorts what you wrote'}</small></span><input type="checkbox" id="mfill" ${host.ready() ? 'checked' : 'disabled'}></label>
<div class="f"><button class="btn" style="width:100%">Make my profile</button></div></form>`);
  sheet(kind === 'char' ? 'New character' : 'New world', `<form data-f="make" data-v="${kind}">
<div class="f"><label for="mq">Name or wiki link</label><textarea id="mq" required>${esc(q)}</textarea><small>If the name is common, add where they’re from: “Nami, One Piece”.</small></div>
<label class="tg f"><span>This is my own idea<small>Describe them above and your connected AI invents the rest</small></span><input type="checkbox" id="mown"></label>
<div class="f"><label for="mp">When in the story? (optional)</label><input id="mp" placeholder="Season 2, right after the finale"></div>
<div class="f"><label for="mx">Anything to add or change? (optional)</label><textarea id="mx" placeholder="He survived. They run a ramen shop now."></textarea></div>
<div class="f"><label for="mt">Or paste the page yourself (optional)</label><textarea id="mt" placeholder="Copy the text of any wiki page and drop it here. Put their name in the box at the top."></textarea></div><div class="f"><button class="btn" style="width:100%">Build it</button></div></form>
${kind === 'char' ? '<div class="f"><button class="btn q" style="width:100%" data-a="blank">Start from a blank card</button></div><div class="f"><button class="btn q" style="width:100%" data-a="import">Import a character card file</button><small>Works with SillyTavern and Tavo cards, PNG or JSON.</small></div>' : ''}`);
}

/* ---------- card page ---------- */
const getCard = () => shelfOf(view.card)[1][view.id];
function cardPage() {
  const c = getCard(), char = view.card === 'char'; if (!c) return '<p class="pad">That card is gone.</p>';
  const field = ([k, label, cols]) => !c[k]?.length || (k === 'acts' && !c.acts.some(x => x.does)) ? '' : `<dt>${esc(label)}</dt><dd>${!cols ? esc(c[k]) : PEOPLE.includes(k) ? c[k].map((p, i) => `<div class="cast">${avatar(p, 'mini')}<span class="grow"><b>${esc(p.name)}</b> <span class="mu sm">${esc(p.role)}</span><br><span class="sm">${esc(p.personality)}</span></span><button class="btn q" data-a="castMake" data-v="${k}:${i}">Add</button></div>`).join('') : `<ul>${c[k].filter(o => k !== 'acts' || o.does).map(o => `<li>${cols.map((x, i) => i || cols.length === 1 ? esc(o[x]) : `<b>${esc(o[x])}</b> `).join('')}</li>`).join('')}</ul>`}</dd>`;
  return `<header class="hero" style="${pic(c)}">${pic(c) ? '' : scene(c.scene, c.time, c.color, c.name)}<nav class="top"><button class="ic" data-a="tab" data-v="${shelfOf(view.card)[2]}" aria-label="Back">${icon('back')}</button><button class="ic" data-a="cardMenu" aria-label="More">${icon('more')}</button></nav><div><h1>${esc(c.name)}</h1><p>${esc([c.series !== c.name && c.series, c.role].filter(Boolean).join(' · '))}</p></div></header>
<div class="pad"><p style="font-size:18px;margin-bottom:16px">${esc(c.tagline)}</p>${view.card === 'me' ? `<div class="row"><button class="btn grow" data-a="playAs" ${S.set.who === c.id ? 'disabled' : ''}>${S.set.who === c.id ? 'You’re playing as them' : 'Play as them'}</button><button class="btn q" data-a="editCard">Edit</button></div>` : `<div class="row"><button class="btn grow" data-a="newChat">${char ? 'Start talking' : 'Step inside'}</button><button class="btn q" data-a="${char ? 'setup' : 'editCard'}" data-v="0">Customize</button></div>`}
<div class="chips" style="margin-top:12px"><button class="chip" data-a="cardPic">Change picture</button>${char ? '<button class="chip" data-a="setup" data-v="4">Greetings</button>' : ''}${view.card === 'me' ? '' : `<button class="chip" data-a="alive">${blanks(c, view.card).some(k => k !== 'age') ? 'Fill in the blanks' : 'Rewrite the AI parts'}</button>`}${char && !c.circle?.length && /fandom\.com|wiki\.gg/.test(c.sources?.[0]?.url || '') ? '<button class="chip" data-a="meet">Find the people around them</button>' : ''}</div>${view.card !== 'me' && Object.keys(S.books).length ? `<div class="f"><b>Lorebooks</b><div class="chips">${bookChips('cardBook', c.books)}</div></div>` : ''}
<dl>${FIELDS[view.card].map(field).join('')}${c.sources?.length ? `<dt>Read for this card</dt><dd><ul>${c.sources.map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener" style="color:var(--ac)">${esc(s.title)}</a></li>`).join('')}</ul><p class="mu sm" style="margin-top:8px">Text from Fandom and Wikipedia pages is by their contributors, usually shared under CC BY-SA.</p></dd>` : ''}</dl></div>`;
}
function editSheet() {
  const c = getCard();
  sheet('Edit ' + c.name, `<form data-f="edit">${[['name', 'Name'], ['series', 'Series'], ['role', 'Role'], ['tagline', 'Tagline']].map(([k, l]) => `<div class="f"><label for="e-${k}">${l}</label><input id="e-${k}" value="${esc(c[k])}"></div>`).join('')}
<div class="row f"><div class="grow"><label for="e-color" class="sm">Speech colour</label><input type="color" id="e-color" value="${hex(c.color)}"></div><div class="grow"><label for="e-accent" class="sm">Second colour</label><input type="color" id="e-accent" value="${hex(c.accent)}"></div></div>
${FIELDS[view.card].map(([k, l, cols]) => `<div class="f"><label for="e-${k}">${esc(l)}</label><textarea id="e-${k}" rows="${cols ? 6 : 4}">${esc(cols ? arr(c[k]).map(o => cols.map(x => o[x]).join(' | ').replace(/( \| )+$/, '')).join('\n') : c[k])}</textarea>${cols?.length > 1 ? `<small>One per line: ${cols.join(' | ')}</small>` : cols ? '<small>One per line</small>' : ''}</div>`).join('')}
${c.openings.map((o, i) => `<div class="f"><label for="e-o${i}">Opening: ${esc(o.title)}</label><textarea id="e-o${i}" rows="6">${esc(o.text)}</textarea></div>`).join('')}
<div class="f"><button class="btn" style="width:100%">Save</button></div></form>`);
}

/* ---------- lorebooks: facts that wait for their keyword ---------- */
const keysOf = v => arr(typeof v === 'string' ? v.split(',') : v).map(s => String(s).trim()).filter(Boolean);
// Reads a SillyTavern / Tavo lorebook, the one inside a character card, or plain "keyword, keyword: fact" lines.
function readBook(raw, name = '') {
  let j; try { j = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { j = null; }
  if (!j) { const e = raw.split(/\n+/).map(l => l.trim().match(/^[-*•]?\s*([^:：]{1,90})[:：]\s*(.+)$/)).filter(Boolean).map(m => ({ keys: keysOf(m[1]), keys2: [], text: m[2], always: false, on: true })); return { name: name || 'New lorebook', entries: e }; }
  const b = j.data?.character_book || j.character_book || j, list = Array.isArray(b.entries) ? b.entries : Object.values(b.entries || {});
  const entries = list.filter(e => e && String(e.content || e.entry || '').trim()).slice(0, 600).map(e => ({ keys: keysOf(e.keys ?? e.key), keys2: e.selective === false ? [] : keysOf(e.secondary_keys ?? e.keysecondary), text: String(e.content || e.entry).trim(), always: !!e.constant, on: !(e.disable || e.enabled === false) }));
  if (!entries.length) throw 0;
  return { name: String(b.name || j.name || name || 'New lorebook').slice(0, 80), entries };
}
function saveBook(b) { b.id ||= uid(); b.t = Date.now(); S.books[b.id] = b; put('books', b.id, b); return b; }
const booksOf = chat => [...new Set([...arr(chat.opts.books), ...chat.chars.flatMap(i => arr(S.chars[i]?.books)), ...arr(S.worlds[chat.world]?.books)])].map(i => S.books[i]).filter(Boolean);
// Send an entry only when one of its keywords came up in the last few messages, so a huge book stays cheap.
function loreNow(c, upto) {
  const books = booksOf(c.chat); if (!books.length) return '';
  const near = c.msgs.slice(Math.max(0, upto - 6), upto).map(m => noState(textOf(m))).join('\n').toLowerCase(), has = k => new RegExp('(^|[^\\p{L}\\p{N}])' + k.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^\\p{L}\\p{N}])', 'u').test(near);
  const hit = books.flatMap(b => b.entries).filter(e => e.on && e.text && (e.always || (e.keys.some(has) && (!e.keys2?.length || e.keys2.some(has))))).sort((x, y) => y.always - x.always), out = []; let size = 0;
  for (const e of hit) { if (size + e.text.length > 14000) continue; size += e.text.length; out.push('- ' + (e.keys[0] ? e.keys[0] + ': ' : '') + e.text); }
  return fill(out.join('\n'), meOf(c.chat).name);
}
const bookChips = (a, on) => Object.values(S.books).map(b => chip(a, b.id, arr(on).includes(b.id), b.name)).join('');
const bookShelf = () => `<div class="hd" style="margin-top:34px"><h2>Lorebooks</h2><button class="btn q" data-a="bookNew">New lorebook</button></div>${sorted(S.books).map(b => `<button class="chat" data-a="card" data-v="book:${b.id}"><span class="grow"><b>${esc(b.name)}</b><span class="mu sm">${b.entries.length} ${b.entries.length === 1 ? 'entry' : 'entries'}</span></span></button>`).join('') || '<p class="mu">A lorebook is a list of facts with keywords. When a keyword comes up in the chat, the character suddenly knows that fact. Import one from SillyTavern or Tavo, or write your own.</p>'}`;
function bookSheet() {
  sheet('New lorebook', `<form data-f="book"><div class="f"><label for="bn">Name</label><input id="bn" placeholder="Hidden Leaf Village"></div><div class="f"><label for="bx">Paste it here (optional)</label><textarea id="bx" rows="7" placeholder="Rain Temple, temple: A flooded ruin nobody returns from.&#10;Marigold: The reader’s sword. It hums near ghosts."></textarea><small>One fact per line: keywords, then a colon, then the fact. Pasted lorebook code (JSON) works too.</small></div><div class="f"><button class="btn" style="width:100%">Create</button></div></form><div class="f"><button class="btn q" style="width:100%" data-a="bookFile">Import a lorebook file</button></div>`);
}
function bookPage() {
  const b = S.books[view.id]; if (!b) return '<p class="pad">That lorebook is gone.</p>'; const from = view.from || 0, list = b.entries.slice(from, from + 40);
  return `<div class="pad"><div class="hd"><button class="ic" data-a="tab" data-v="worlds" aria-label="Back">${icon('back')}</button><div class="row"><button class="btn q" data-a="bookSave">Export</button><button class="btn q" data-a="delCard">Delete</button></div></div><label for="b-name" class="sm mu">Name</label><input id="b-name" data-b="name" value="${esc(b.name)}">
${Object.keys(S.chars).length || Object.keys(S.worlds).length ? `<div class="f"><b>Who uses it</b><div class="chips">${[...Object.values(S.chars).map(c => ['char', c]), ...Object.values(S.worlds).map(c => ['world', c])].map(([k, c]) => chip('bookFor', k + ':' + c.id, arr(c.books).includes(b.id), c.name)).join('')}</div><small>Works in every chat with them. You can also turn it on for one chat in Story settings.</small></div>` : ''}
<div class="f"><button class="btn" style="width:100%" data-a="bookAdd">Add an entry</button></div>
${list.map((e, n) => { const i = from + n; return `<article class="gr"><label class="sm mu" for="bk-${i}">Keywords, separated by commas</label><input id="bk-${i}" data-b="${i}:keys" value="${esc(e.keys.join(', '))}"><label class="sm mu" for="bt-${i}" style="display:block;margin-top:9px">What’s true</label><textarea id="bt-${i}" data-b="${i}:text" rows="4">${esc(e.text)}</textarea><div class="chips" style="margin-top:9px">${chip('bookOpt', i + ':on', e.on, e.on ? 'On' : 'Off')}${chip('bookOpt', i + ':always', e.always, 'Always known')}<button class="chip" data-a="bookDel" data-v="${i}">Delete</button></div></article>`; }).join('')}
${b.entries.length > 40 ? `<div class="row f">${from ? `<button class="btn q grow" data-a="bookPage" data-v="${from - 40}">Previous</button>` : ''}${from + 40 < b.entries.length ? `<button class="btn q grow" data-a="bookPage" data-v="${from + 40}">Next</button>` : ''}</div>` : ''}</div>`;
}

/* ---------- step by step: who, how they act, how they talk, greetings ---------- */
const STEPS = ['Who they are', 'How they act', 'How they talk', 'Their story', 'Greetings'];
const linesHtml = (text, c) => { const p = parse(text.replace(/^\s*TITLE:.*\n?/i, '')); return p.lines.map(l => l.k === 'N' ? `<p>${inline(l.text)}</p>` : `<p class="${l.k === 'T' ? 't' : 's'}" style="--c:${hex(arr(c.circle).find(x => x.name === l.who)?.color || c.color)}">${l.k === 'T' ? '' : `<b>${esc(l.who)}</b> `}${inline(l.text)}</p>`).join('') || '<div class="dots"><i></i><i></i><i></i></div>'; };
let making = null;
function setupPage() {
  const c = getCard(), s = view.step; if (!c) return '<p class="pad">That card is gone.</p>';
  const area = (k, l, rows = 5, ph = '') => `<div class="f"><label for="c-${k}">${l}</label><textarea id="c-${k}" data-c="${k}" rows="${rows}" placeholder="${ph}">${esc(c[k])}</textarea></div>`, line = (k, l, ph = '') => `<div class="f"><label for="c-${k}">${l}</label><input id="c-${k}" data-c="${k}" value="${esc(c[k])}" placeholder="${ph}"></div>`;
  const acts = c.acts = actsOf(c.acts);
  const body = [
    () => `<div class="row" style="gap:16px"><button data-a="cardPic" aria-label="Change picture">${avatar(c, 'big')}</button><div class="grow">${line('name', 'Name')}</div></div><div class="row" style="margin-top:10px"><button class="btn q" data-a="cardPic">Change picture</button>${pic(c) ? '<button class="btn q" data-a="cardPicOff">Remove it</button>' : ''}</div>
<div class="f"><b>Gender</b><div class="chips">${['Female', 'Male', 'Nonbinary'].map(g => chip('gender', g, (c.gender || '').toLowerCase() === g.toLowerCase())).join('')}</div><input id="c-gender" data-c="gender" value="${esc(c.gender)}" aria-label="Gender or pronouns" placeholder="Or type it, with pronouns if you like" style="margin-top:9px"></div>
<div class="f"><b>Age group</b><div class="chips">${[['adult', 'Adult'], ['minor', 'Under 18'], ['unclear', 'Not sure']].map(([v, l]) => chip('ageg', v, c.age === v, l)).join('')}</div><small>Characters who are under 18 or “not sure” are kept out of anything romantic.</small></div>
${line('role', 'Role', 'Exiled prince')}${line('tagline', 'One line about them')}${line('point', 'When in the story?', 'Season 2, right after the finale')}${area('looks', 'Looks', 5)}`,
    () => `<p class="mu">What do they do in each of these moments? The AI follows this closely.</p>${acts.map((x, i) => `<div class="f"><label for="act-${i}">${esc(x.when)}</label><textarea id="act-${i}" data-act="${i}" rows="2" placeholder="What do they do or say?">${esc(x.does)}</textarea></div>`).join('')}<div class="f"><label for="act-new">Add a moment</label><div class="row"><input id="act-new" placeholder="When someone touches their sword"><button class="btn q" data-a="actAdd">Add</button></div></div>`,
    () => `${area('personality', 'Personality', 7)}${area('voice', 'How they talk', 5, 'Short sentences. Never says sorry. Swears when nervous.')}${area('habits', 'Habits', 3)}${area('thoughts', 'Their inner voice', 3, 'What do they think but never say?')}${area('wants', 'What they want and fear', 4)}`,
    () => `${area('backstory', 'Backstory', 8)}${area('abilities', 'Abilities', 6)}${area('limits', 'Weaknesses and limits', 4)}${area('knows', 'What they know, and don’t know yet', 4)}${area('extra', 'Anything you changed from the show', 3)}`,
    () => `<p class="mu">A greeting is how a story opens. Paste your own, have one written, or skip this and type first.</p><div class="f"><label for="gnote">What should new ones be like? (optional)</label><input id="gnote" value="${esc(view.note || '')}" placeholder="At night, they’re hurt, funny…"></div>
${c.openings.map((o, i) => `<article class="gr"><b>${esc(o.title)}</b><div class="gt" id="g-${i}">${linesHtml(o.text, c)}</div><div class="row wrap">${making?.o === o ? '<button class="btn q" data-a="greetStop">Stop</button>' : `<button class="btn q" data-a="greet" data-v="${i}">Regenerate</button>${o.old ? `<button class="btn q" data-a="greetBack" data-v="${i}">Undo</button>` : ''}<button class="btn q" data-a="greetEdit" data-v="${i}">Edit</button><button class="btn q" data-a="greetNames" data-v="${i}">Fix names</button><button class="btn q" data-a="greetDel" data-v="${i}">Delete</button>`}</div></article>`).join('')}
<div class="f"><button class="btn q" style="width:100%" data-a="greet" data-v="${c.openings.length}">${c.openings.length ? 'Write another one' : 'Write one for me'}</button></div><div class="f"><button class="btn q" style="width:100%" data-a="greetPaste">Paste my own</button></div>`,
  ][s]();
  return `<div class="pad"><div class="hd"><div><p class="mu sm">Step ${s + 1} of ${STEPS.length}</p><h2>${STEPS[s]}</h2></div><button class="btn q" data-a="card" data-v="${view.card}:${c.id}">Done</button></div><div class="bar" style="margin:0 0 18px"><i style="width:${(s + 1) / STEPS.length * 100}%"></i></div>${body}
<div class="row f">${s ? `<button class="btn q grow" data-a="setup" data-v="${s - 1}">Back</button>` : ''}${s < STEPS.length - 1 ? `<button class="btn grow" data-a="setup" data-v="${s + 1}">Next</button>` : '<button class="btn grow" data-a="newChat">Start talking</button>'}</div></div>`;
}
// ---- who is talking
const knownOf = c => [...new Set([c.name, ...arr(c.circle).map(x => x.name), ...arr(c.cast).map(x => x.name)])];
async function sortNames(text, people) {
  const { n, prompt } = namesPrompt(text, people); if (!n) return text;
  return putNames(text, await cap.sample.json(prompt), people);
}
// Pasted text shows at once with careful guesses. If more people are in it, the AI then sorts out the names.
function settle(c, raw, put) {
  const known = knownOf(c), text = tagPlain(c.name, raw, known); put(text);
  if (/^\s*\[(N|S|T|X)/im.test(raw) || !host.ready() || ![...namesIn(raw, known).values()].some(n => n !== c.name)) return;
  toast('Working out who says what…'); sortNames(text, known).then(t => put(t, text)).catch(() => toast('Couldn’t sort out every name. Tap a name to change it.'));
}
// Write or rewrite one greeting. `draw` repaints whichever screen asked for it.
async function greet(c, kind, i, { note = '', me = { name: 'the reader' }, tie = '', draw, box }) {
  if (making) return toast('Still writing one. Give it a second.'); if (!host.ready()) return needAI();
  const fresh = !c.openings[i], o = c.openings[i] ||= { title: 'New greeting', text: '' }, keep = { ...o }, ctl = new AbortController();
  making = { o, ctl }; o.text = ''; draw();
  try {
    const { text } = await cap.sample(greetPrompt(c, kind, me, tie, c.openings.filter(x => x !== o && x.text).map(x => noState(x.text)).concat(keep.text ? [noState(keep.text)] : []), note, Math.min(400, Math.max(100, S.set.opts.words || 180))), { signal: ctl.signal, onText: ({ text }) => { const b = $(box(i)); if (b) b.innerHTML = linesHtml(text, c); } });
    const t = text.match(/^\s*TITLE:\s*(.+)/i)?.[1], body = text.replace(/^\s*TITLE:.*\n?/i, '').trim(); if (!parse(body).lines.length) throw {};
    Object.assign(o, { title: (t || 'Greeting ' + (i + 1)).replace(/[*"“”]/g, '').slice(0, 60), text: body }, keep.text ? { old: { title: keep.title, text: keep.text } } : {});
    put(shelfOf(kind)[0], c.id, c);
  } catch (e) { if (fresh) c.openings.splice(c.openings.indexOf(o), 1); else Object.assign(o, keep); if (e?.code !== 'cancelled') toast(problem(e)); }
  making = null; draw();
}

/* ---------- starting a chat ---------- */
let nc = null;
function newChatSheet(kind, id) { nc = { kind, id, open: shelfOf(kind)[1][id].openings.length ? 0 : -2, extra: [], world: '', role: S.set.who ? -1 : 0, own: '', me: '', ideas: [], who: S.set.who || '', format: S.set.opts.format || 'story' }; drawNew(); }
function drawNew() {
  const w = nc.kind === 'world', c = shelfOf(nc.kind)[1][nc.id], others = Object.values(S.chars).filter(x => x.id !== nc.id), ops = c.openings, mine = Object.values(S.mes);
  sheet(w ? 'Step into ' + c.name : 'Meet ' + c.name, `<div class="f"><b>Who are you?</b><div class="chips">${mine.map(m => chip('ncWho', m.id, nc.who === m.id, m.name)).join('')}${chip('ncWho', '', !nc.who, mine.length ? 'Nobody special' : 'Just me')}<button class="chip" data-a="ncPersona">New profile…</button></div></div>
${w && c.roles?.length ? `<div class="f"><b>Your part</b>${c.roles.map((r, i) => `<button class="op" data-a="ncRole" data-v="${i}" aria-pressed="${nc.role === i}"><b>${esc(r.title)}</b><span>${esc(r.text)}</span></button>`).join('')}<button class="op" data-a="ncRole" data-v="-1" aria-pressed="${nc.role === -1}"><b>My own part</b></button></div>` : ''}
${!w || nc.role === -1 || !c.roles?.length ? `<div class="f"><label for="nc-me">How do you fit into their world? (optional)</label><textarea id="nc-me" placeholder="An old rival who owes them money">${esc(nc.me)}</textarea><button class="btn q" data-a="ncIdeas" style="margin:8px 0" ${nc.thinking ? 'disabled' : ''}>${nc.thinking ? 'Thinking…' : 'Give me ideas'}</button>${nc.ideas.map((t, i) => `<button class="op" data-a="ncIdea" data-v="${i}" aria-pressed="${nc.me === t}"><span style="-webkit-line-clamp:6">${esc(t)}</span></button>`).join('')}</div>` : ''}
<div class="f"><b>How it looks</b><div class="chips">${[['story', 'Story'], ['bubbles', 'Chat bubbles'], ['texts', 'Text messages']].map(([v, l]) => chip('ncFormat', v, nc.format === v, l)).join('')}</div></div>
${nc.format === 'texts' ? '' : `<div class="f"><b>Where it begins</b>${ops.map((o, i) => making?.o === o ? `<div class="op gt" id="nc-g"></div>` : `<button class="op" data-a="ncOpen" data-v="${i}" aria-pressed="${nc.open === i}"><b>${esc(o.title)}</b><span ${nc.open === i ? 'style="-webkit-line-clamp:9"' : ''}>${esc(parse(o.text).lines.map(l => l.text).join(' ').replace(/\*/g, ''))}</span></button>`).join('')}<button class="op" data-a="ncOpen" data-v="-2" aria-pressed="${nc.open === -2}"><b>I’ll go first</b><span>The chat opens empty and waits for you.</span></button><button class="op" data-a="ncOpen" data-v="-1" aria-pressed="${nc.open === -1}"><b>Paste or write a greeting</b><span>Used exactly as you write it.</span></button>${nc.open === -1 ? `<textarea id="nc-own" rows="7" aria-label="Your greeting" placeholder="The elevator stops between floors. “Great,” he mutters. “Just great.”">${esc(nc.own)}</textarea>` : ''}<button class="btn q" style="margin-top:8px" data-a="ncGreet">${nc.who || nc.me ? 'Make one just for my character' : 'Make a new one'}</button></div>`}
${others.length ? `<div class="f"><b>Bring others along</b><div class="chips">${others.map(x => chip('ncExtra', x.id, nc.extra.includes(x.id), x.name)).join('')}</div></div>` : ''}
${!w && Object.keys(S.worlds).length ? `<div class="f"><b>Set it in a world</b><div class="chips">${Object.values(S.worlds).map(x => chip('ncWorld', x.id, nc.world === x.id, x.name)).join('')}</div></div>` : ''}
<div class="f"><button class="btn" style="width:100%" data-a="ncGo">Begin</button></div>`);
}
const keepNew = () => { if ($('#nc-own')) nc.own = $('#nc-own').value; if ($('#nc-me')) nc.me = $('#nc-me').value; };

function startChat() {
  if (making) return toast('Still writing your greeting. One second.');
  keepNew();
  const w = nc.kind === 'world', c = (w ? S.worlds : S.chars)[nc.id], world = w ? nc.id : nc.world, role = w && nc.role >= 0 && c.roles?.[nc.role];
  const chat = { id: uid(), t: Date.now(), title: w ? c.name : [c, ...nc.extra.map(i => S.chars[i])].map(x => x.name).join(', '), chars: [...(w ? [] : [nc.id]), ...nc.extra], world: world || '', last: '', memory: '', upTo: 0, opts: { ...OPTS, choices: !!world, ...S.set.opts, format: nc.format, who: nc.who, me: role ? role.title + '. ' + role.text : nc.me.trim() } };
  const story = nc.format !== 'texts', op = story && c.openings[nc.open], own = story && nc.open === -1 && nc.own.trim();
  S.chats[chat.id] = chat;
  const o = { chat, msgs: [], saved: [], busy: null, err: '' }; openLogs.set(chat.id, o);
  if (op) { const ops = c.openings.slice(0, 6); if (!ops.includes(op)) ops[0] = op; o.msgs.push({ r: 'a', alts: ops.map(x => x.text), i: ops.indexOf(op) }); }
  else if (own) { const m = { r: 'a', alts: [''], i: 0 }; o.msgs.push(m); settle({ ...c, circle: peopleOf(chat) }, own, (text, was) => { if (was !== undefined && m.alts[0] !== was) return; m.alts[0] = text; if (was !== undefined) { saveLog(o); drawLog(o); } }); }
  if (o.msgs[0]) chat.last = preview(textOf(o.msgs[0]));
  closeSheet(); saveLog(o); saveChat(chat); go({ chat: chat.id });                  // nothing is written until the person acts
}

/* ---------- talking ---------- */
const meWho = id => { const p = S.mes[id]; return p ? { name: p.name, desc: cardText(p, 'me'), age: p.age } : { name: 'You', desc: '' }; }, meOf = chat => meWho(chat.opts.who);
const textOf = m => m.r === 'a' ? m.alts[m.i] : m.text;
const preview = t => parse(t).lines.filter(l => l.k !== 'T').map(l => l.text).join(' ').replace(/\*/g, '').slice(0, 120);
const peopleOf = chat => { const cs = chat.chars.map(i => S.chars[i]).filter(Boolean); return [...cs, ...arr(S.worlds[chat.world]?.cast), ...cs.flatMap(c => arr(c.circle))]; };
const lead = chat => S.chars[chat.chars[0]] || S.worlds[chat.world] || { name: chat.title };
function person(name, chat) {
  const n = String(name).toLowerCase(), ps = peopleOf(chat), first = s => s.toLowerCase().split(/\s+/)[0];
  const p = ps.find(x => x.name.toLowerCase() === n) || ps.find(x => first(x.name) === first(n) || x.name.toLowerCase().split(/\s+/).includes(n));
  if (p) return p;
  const r = rng(n)(), h = ['#e07a5f', '#5fa8d3', '#81b29a', '#e0b04c', '#b388c9', '#e88aa8', '#6fc2b4', '#c9a27e'];
  return { name, color: h[Math.floor(r * h.length)] };
}
const lastState = c => { for (let i = c.msgs.length - 1; i >= 0; i--) if (c.msgs[i].r === 'a') { const s = parse(textOf(c.msgs[i])).state; if (s && typeof s === 'object') return s; } return null; };

// Insane memory: find the exact old moments that share rare words with what's happening now.
function recall(c, before) {
  if (!c.chat.opts.deepMem || before < 6) return '';
  const words = t => new Set(t.toLowerCase().match(/[\p{L}\d]{4,}/gu) || []), old = c.msgs.slice(0, before).map(m => noState(textOf(m))), sets = old.map(words), df = {};
  for (const s of sets) for (const x of s) df[x] = (df[x] || 0) + 1;
  const now = words(c.msgs.slice(-3).map(m => noState(textOf(m))).join(' ')), score = sets.map((s, i) => [i, [...now].reduce((n, x) => n + (s.has(x) ? Math.log(old.length / df[x]) : 0), 0)]);
  return score.filter(([, n]) => n > 2).sort((a, b) => b[1] - a[1]).slice(0, 6).sort((a, b) => a[0] - b[0]).map(([i]) => `(message ${i + 1}) ${old[i].slice(0, 700)}`).join('\n---\n');
}
function buildTurns(c, upto, nudge) {
  const { chat } = c, me = meOf(chat), chars = chat.chars.map(i => S.chars[i]).filter(Boolean), world = S.worlds[chat.world];
  let msgs = c.msgs.slice(chat.upTo, upto), size = 0, from = msgs.length;
  while (from > 0 && size < 130000) size += textOf(msgs[--from]).length;   // stays far below the 256 KB prompt cap
  msgs = msgs.slice(from); const past = recall(c, chat.upTo + from);
  const lastA = msgs.map(m => m.r).lastIndexOf('a');
  const turns = msgs.map((m, i) => m.r === 'a' ? { role: 'assistant', content: fill(i === lastA ? textOf(m) : noState(textOf(m)), me.name) || '…' } : { role: 'user', content: (m.note ? `((${m.text}))` : m.text) + (m.roll ? `\n((Die roll for this turn, d20: ${m.roll}))` : '') });
  const end = [nudge, 'Stay in character and use the line format.'].filter(Boolean).join(' ');
  return [{ role: 'user', content: fill(rulesPrompt(chat, chars, world, me, past, loreNow(c, upto)), me.name) }, ...turns, { role: 'user', content: `((${end}))` }];
}

// mode: undefined = next reply, 'redo' = another take on the last reply
async function reply(c, mode, nudge = '') {
  if (c.busy) return;
  const { chat } = c, n = c.msgs.length, last = c.msgs[n - 1], again = mode && last?.r === 'a';
  let m, upto = n;
  if (again) { m = last; upto = n - 1; m.alts = [...m.alts, ''].slice(-6); m.i = m.alts.length - 1; }     // 6 takes keep a block under the size cap
  else { m = { r: 'a', alts: [''], i: 0 }; c.msgs.push(m); }
  if (upto === 0) nudge = (chat.opts.format === 'texts' ? 'You text first. ' : 'Write a new opening scene that starts this story somewhere different from the usual greetings. ') + nudge;
  c.err = ''; const ctl = c.busy = new AbortController();
  drawLog(c); let ok = false;
  try {
    if (!cap.sample) throw { code: 'none' };
    const res = await cap.sample(buildTurns(c, upto, nudge), { signal: ctl.signal, onText: ({ text }) => { m.alts[m.i] = text; drawLast(c); } });
    m.alts[m.i] = res.text; ok = true; if (res.truncated) c.err = 'That reply got cut short. Tap Continue to carry on.';
  } catch (e) {
    m.alts[m.i] = e?.code === 'refused' ? '' : e?.text || m.alts[m.i];
    if (e?.code !== 'cancelled') c.err = problem(e);
    if (!parse(m.alts[m.i]).lines.length) { if (m.alts.length > 1) { m.alts.pop(); m.i = m.alts.length - 1; } else c.msgs.pop(); }
  }
  c.busy = null;
  if (!S.chats[chat.id]) return;                                            // deleted while writing
  chat.t = Date.now(); const l = c.msgs[c.msgs.length - 1]; if (l) chat.last = preview(textOf(l)) || chat.last;
  saveLog(c); saveChat(chat); drawLog(c);
  if (ok) remember(c);
}
// Older messages fold into a running memory so long stories keep their past.
async function remember(c) {
  const { chat } = c, end = c.msgs.length - 20;
  if (c.folding || end - chat.upTo < 20) return;
  c.folding = true; const from = chat.upTo, mark = c.msgs[end - 1];
  try {
    const me = meOf(chat).name, text = c.msgs.slice(from, end).map(m => (m.r === 'a' ? '' : me + ': ') + noState(textOf(m))).join('\n\n').slice(0, 180000);
    const { text: mem } = await cap.sample(memoryPrompt(chat.memory, text, chat.opts.deepMem));
    if (c.msgs[end - 1] === mark && S.chats[chat.id]) { chat.memory = mem; chat.upTo = end; saveChat(chat); }
  } catch { /* tried again after the next reply */ }
  c.folding = false;
}
function cut(c, at) { c.msgs.length = at; c.err = ''; if (c.chat.upTo > at) { c.chat.upTo = 0; c.chat.memory = ''; } const l = c.msgs[at - 1]; c.chat.last = l ? preview(textOf(l)) : ''; saveLog(c); saveChat(c.chat); }
function say(text) {
  const c = cur; if (!c || c.busy) return; text = text.trim();
  if (text) { c.msgs.push({ r: 'u', text, ...(c.chat.world && c.chat.opts.panel ? { roll: 1 + Math.floor(Math.random() * 20) } : {}) }); saveLog(c); }
  drafts[c.chat.id] = ''; const b = $('#box'); if (b) { b.value = ''; b.style.height = ''; }
  reply(c, '', text ? '' : 'Carry the scene on from here without waiting for the reader.'); toEnd();
}

/* ---------- chat page ---------- */
const inline = s => esc(s).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\*([^*\n]+)\*/g, '<em>$1</em>').replace(/\n/g, '<br>');
function drawMsg(c, m, i = c.msgs.indexOf(m)) {
  const { chat } = c, o = chat.opts, me = meOf(chat).name;
  if (m.note) return `<p class="note">${esc(m.text)}</p>`;
  if (m.r === 'u') return `<div class="bb">${inline(m.text)}</div>`;
  const p = parse(fill(textOf(m), me)); if (!p.lines.length) return '<div class="dots" role="status" aria-label="Writing"><i></i><i></i><i></i></div>';
  let prev = '';
  return p.lines.map(l => {
    if (l.k === 'T' && o.thoughts === 'off') return '';
    if (l.k === 'N') { prev = ''; return `<p class="n">${inline(l.text)}</p>`; }
    if (l.k === 'ROLL') { prev = ''; return `<div class="roll">${inline(l.text)}</div>`; }
    const who = person(l.who || lead(chat).name, chat), st = `style="--c:${hex(who.color)}"`, tap = l.k === 'T' && o.thoughts === 'tap' ? ' data-a="peek" role="button" tabindex="0" aria-label="Hidden thought, tap to read"' : '';
    const same = prev === who.name + l.k; prev = who.name + l.k;
    const label = same || (o.format === 'texts' && who === lead(chat) && chat.chars.length < 2 && l.k === 'X') ? '' : `<button class="who" data-a="who" data-v="${i}:${l.at}" aria-label="${esc(who.name)}. Tap to change who this is">${esc(who.name)}${{ T: ' thinks', X: o.format === 'texts' ? '' : ' texts', S: '' }[l.k]}</button>`;
    if (l.k === 'X') return `<div class="bb x" ${st}>${label}${inline(l.text)}</div>`;
    const cls = l.k === 'T' ? 't' : 's';
    if (o.format === 'bubbles') return `<div class="bl">${same ? '<span></span>' : avatar(who, 'mini')}<div class="bb ${cls}" ${st}${tap}>${label}${inline(l.text)}</div></div>`;
    return `<p class="${cls}" ${st}${tap}>${label}${inline(l.text)}</p>`;
  }).join('');
}
const msgClass = (c, m) => `m ${m.r === 'u' ? 'u' : ''} ${c.chat.opts.format} ${c.chat.opts.thoughts === 'tap' ? 'hide' : ''}`;
let showFrom = 0, picked = -1;
function drawLog(c) {
  if (cur !== c) return;
  const box = $('#log'), stick = near(box), n = c.msgs.length, from = Math.max(0, Math.min(showFrom, n - 1)), last = c.msgs[n - 1], lastA = last?.r === 'a';
  let h = from ? `<p class="note"><button class="btn q" data-a="earlier">Show earlier messages</button></p>` : '';
  for (let i = from; i < n; i++) {
    const m = c.msgs[i];
    h += `<div class="${msgClass(c, m)} ${i >= (c.seen ?? n) ? 'new' : ''}" data-i="${i}">${drawMsg(c, m)}</div>`;
    if (!c.busy && i === picked && i !== n - 1 && !m.note) h += `<div class="acts m"><button data-a="edit" data-v="${i}">Edit</button>${m.r === 'a' ? `<button data-a="copy" data-v="${i}">Copy</button>${cap.tts ? `<button data-a="listen" data-v="${i}">Listen</button>` : ''}` : ''}<button data-a="rewind" data-v="${i}">Rewind to here</button></div>`;
  }
  if (!c.busy && lastA) h += `<div class="acts m">${last.alts.length > 1 ? `<button data-a="alt" data-v="-1" aria-label="Previous take">‹</button>${last.i + 1}/${last.alts.length}<button data-a="alt" data-v="1" aria-label="Next take">›</button>` : ''}<button data-a="redo">Redo</button><button data-a="cont">Continue</button>${cap.tts ? `<button data-a="listen" data-v="${n - 1}">Listen</button>` : ''}<button data-a="msgMore">More</button></div>`;
  if (!n) h += `<div class="first"><p>Your turn. Say or do anything to start.</p><button class="btn q" data-a="first">Let them go first</button></div>`;
  else if (!c.busy && !c.err && last.r === 'u') h += '<p class="note"><button class="btn q" data-a="first">Let them reply</button></p>';
  if (c.err) h += `<div class="err">${esc(c.err)}${lastA ? '' : ' <button class="btn q" data-a="retry">Try again</button>'}${host.ready() ? '' : ' <button class="btn" data-a="set">Settings</button>'}</div>`;
  const ch = !c.busy && lastA && c.chat.opts.choices ? parse(fill(textOf(last), meOf(c.chat).name)).choices : [];
  if (ch.length) h += `<div class="cho">${ch.map(t => `<button data-a="choose" data-v="${esc(t)}">${esc(t)}</button>`).join('')}</div>`;
  box.innerHTML = h; c.seen = n; if (stick) toEnd();
  const g = $('#go'); g.innerHTML = icon(c.busy ? 'stop' : 'send'); g.dataset.a = c.busy ? 'stop' : 'send'; g.setAttribute('aria-label', c.busy ? 'Stop' : 'Send');
  drawState(c);
}
// While a reply streams in, touch only what changed, so each new line can fade in once.
function grow(el, html) {
  const t = document.createElement('div'); t.innerHTML = html;
  const all = [...t.children]; all.forEach((n, i) => { const o = el.children[i]; if (!o) { n.classList.add('new'); el.append(n); } else if (o.dataset.h !== n.innerHTML || o.tagName !== n.tagName) { if (o.tagName === n.tagName && o.className.replace(' new', '') === n.className) o.innerHTML = n.innerHTML; else { n.classList.add('new'); o.replaceWith(n); } } el.children[i].dataset.h = n.innerHTML; });
  while (all.length && el.children.length > all.length) el.lastElementChild.remove();
}
function drawLast(c) { if (cur !== c) return; const box = $('#log'), el = [...box.querySelectorAll('[data-i]')].pop(), stick = near(box); if (el) grow(el, drawMsg(c, c.msgs[c.msgs.length - 1])); if (stick) toEnd(); }
const near = b => !b || b.scrollHeight - b.scrollTop - b.clientHeight < 130;
const toEnd = () => { const b = $('#log'); if (b) b.scrollTop = b.scrollHeight; };

function drawState(c) {
  const s = lastState(c) || {}, o = c.chat.opts;
  $('#sub').textContent = c.busy ? 'writing…' : [s.mood, s.place].filter(x => typeof x === 'string' && x).join(' · ') || lead(c.chat).series || '';
  const p = $('#panel');
  if (c.chat.world && o.panel && o.format !== 'texts' && (s.goal || s.hp != null)) {
    const hp = Math.max(0, Math.min(100, Number(s.hp ?? 100) || 0)), open = $('details', p)?.open;
    p.innerHTML = `<details class="panel" ${open ? 'open' : ''}><summary><span class="hp" role="img" aria-label="Health ${hp} of 100"><i style="width:${hp}%"></i></span><span class="grow">${esc(s.goal || 'No goal yet')}</span></summary><ul><li>Health ${hp}</li>${arr(s.items).length ? `<li>Carrying: ${arr(s.items).map(esc).join(', ')}</li>` : ''}${arr(s.bonds).map(b => `<li><b>${esc(b?.name)}</b>: ${esc(b?.feel)}</li>`).join('')}</ul></details>`;
  } else p.innerHTML = '';
  drawArt(c, s);
}
function drawArt(c, s = lastState(c) || {}) {
  const o = c.chat.opts, w = lead(c.chat), art = $('#art'); if (!art) return;
  const [t, v] = String(o.bg).split(':');
  const kind = t === 'scene' ? v : KINDS.includes(s.scene) ? s.scene : w.scene || 'city', time = TIMES.includes(s.time) ? s.time : w.time || 'dusk';
  const key = o.bg === 'plain' ? '' : t === 'img' ? o.bg : kind + time;
  $('#scrim').style.background = o.bg === 'plain' ? 'var(--bg)' : `color-mix(in oklab,var(--bg) ${o.dim}%,transparent)`;
  if (art.dataset.k === key) return; art.dataset.k = key;
  const html = !key ? '' : t === 'img' && /^[\w-]+$/.test(v) ? `<img src="${host.img(v)}" alt="">` : scene(kind, time, w.color, c.chat.id + kind);
  while (art.children.length > 1) art.firstChild.remove();
  art.insertAdjacentHTML('beforeend', html); if (!html) art.innerHTML = '';
}
async function renderChat() {
  const chat = S.chats[view.chat]; if (!chat) return go({ tab: 'chats' });
  paintTheme(chat.opts.theme || S.set.theme);
  $('#app').innerHTML = `<div id="art"></div><div id="scrim"></div><header class="ch"><button class="ic" data-a="tab" data-v="chats" aria-label="Back to chats">${icon('back')}</button>${avatar(lead(chat), 'mini')}<div class="grow"><b>${esc(chat.title)}</b><span id="sub" class="mu sm"></span></div><button class="ic" data-a="director" aria-label="Story settings">${icon('set')}</button></header><div id="panel"></div><main id="log" aria-live="polite"><p class="note">Finding your place…</p></main><footer class="cmp"><textarea id="box" rows="1" aria-label="Your message" placeholder="${chat.opts.format === 'texts' ? 'Text message' : 'Speak, or *do something*'}">${esc(drafts[chat.id] || '')}</textarea><button class="ic go" id="go" data-a="send" aria-label="Send">${icon('send')}</button></footer>`;
  try {
    const c = await getLog(chat.id); if (view.chat !== chat.id) return;
    cur = c; picked = -1; showFrom = Math.max(0, c.msgs.length - 50); drawLog(c); toEnd();
  } catch { if (view.chat === chat.id) $('#log').innerHTML = `<div class="err">Couldn’t load this chat. <button class="btn q" data-a="reopen">Try again</button></div>`; }
}

/* ---------- story settings ---------- */
function director() {
  const { chat } = cur, o = chat.opts, w = !!chat.world;
  const one = (k, list) => `<div class="chips">${list.map(x => { const [v, l] = Array.isArray(x) ? x : [x, x]; return chip('opt', k + '=' + v, String(o[k]) === String(v), l); }).join('')}</div>`;
  const tog = (k, l, s) => `<label class="tg"><span>${l}<small>${s}</small></span><input type="checkbox" data-o="${k}" ${o[k] ? 'checked' : ''}></label>`;
  const area = (k, l, ph, v = o[k]) => `<div class="f"><label for="d-${k}">${l}</label><textarea id="d-${k}" data-o="${k}" placeholder="${ph}">${esc(v)}</textarea></div>`;
  const at = $('#sheet').open ? $('#sheetB').scrollTop : 0;
  sheet('Story settings', `
<div class="f"><b>Reply length</b>${one('words', [50, 100, 200, 400, 500, 800].map(n => [n, n + ' words']))}<div class="row" style="margin-top:9px"><label for="d-words" class="mu sm">Or type a number</label><input id="d-words" data-o="words" type="number" min="20" max="1500" inputmode="numeric" value="${o.words}" style="width:110px"></div></div>
<div class="f"><b>Layout</b>${one('format', [['story', 'Story'], ['bubbles', 'Chat bubbles'], ['texts', 'Text messages']])}</div>
<div class="f"><b>Style</b>${one('look', LOOKS)}</div>
<div class="f"><b>What you want, and don’t</b><div class="wl">${Object.entries(WANTS).map(([k, [l]]) => `<div class="row" role="group" aria-label="${l}"><span class="grow">${l}</span><button class="chip" data-a="want" data-v="${k}=1" aria-pressed="${o.wants[k] === 1}">Want</button><button class="chip no" data-a="want" data-v="${k}=-1" aria-pressed="${o.wants[k] === -1}">Don’t</button></div>`).join('')}</div></div>
${area('add', 'Anything else you want', 'A storm is coming. My cat follows us everywhere.')}${area('avoid', 'Anything else you don’t want', 'Nobody calls me “kid”. No sudden rescues.')}
<div class="f"><b>How it treats you</b>${tog('castOn', 'Full cast', 'Other people from their show turn up and know each other')}${tog('belong', 'You’re part of the show', 'The world acts like you were always in it')}${tog('fair', 'No bias', 'No special treatment, luck or plot armour for you')}${tog('blunt', 'Anti-positivity', 'No flattery or sugarcoating. Things can go badly')}${tog('deepMem', 'Insane memory', 'Keeps far more detail and looks up exact old moments. Sends a bit more to your AI')}</div>
<div class="f"><b>Inner thoughts</b>${one('thoughts', [['show', 'Show'], ['tap', 'Tap to reveal'], ['off', 'Off']])}</div>
<div class="f"><b>Told as</b>${one('pov', [['second', 'You'], ['third', 'He, she, they'], ['first', 'I']])}</div>
<div class="f"><b>Pace</b>${one('pace', ['slow burn', 'steady', 'fast'])}</div>
<div class="f"><b>Lore</b>${one('canon', [['strict', 'Strict canon'], ['loose', 'Canon people, free plot'], ['au', 'Alternate universe']])}</div>
<div class="f">${tog('choices', 'Suggest what to do next', 'Three options under each reply')}${tog('texts', 'Texts and letters inside the story', 'They show up as message bubbles')}${w ? tog('panel', 'Game panel and dice', 'Health, goal, items, bonds and d20 rolls') : ''}</div>
${Object.keys(S.books).length ? `<div class="f"><b>Lorebooks for this chat</b><div class="chips">${bookChips('chatBook', o.books)}</div><small>Ones attached to the character are always on.</small></div>` : ''}${area('change', 'Change from canon', 'Her brother never died.')}
<div class="f"><label for="d-point">When in the story?</label><input id="d-point" data-o="point" value="${esc(o.point)}" placeholder="Before the final battle"></div>
<div class="f"><b>You’re playing as</b><div class="chips">${Object.values(S.mes).map(m => chip('opt', 'who=' + m.id, o.who === m.id, m.name)).join('')}${chip('opt', 'who=', !o.who, 'Nobody special')}</div></div>
${area('me', 'How you fit into this story', 'A rookie detective, too curious for their own good')}
<div class="f"><label for="d-memory">Memory</label><textarea id="d-memory" data-mem rows="5" placeholder="Fills in by itself in long chats. You can also write things here that must be remembered.">${esc(chat.memory)}</textarea></div>
<div class="f"><b>Theme for this chat</b>${themeGrid('chatTheme', o.theme)}</div>
<div class="f"><b>Background</b><div class="scs"><button data-a="opt" data-v="bg=auto" aria-pressed="${o.bg === 'auto'}"><span>Follow scene</span></button><button data-a="opt" data-v="bg=plain" aria-pressed="${o.bg === 'plain'}"><span>Plain</span></button>${cap.assets ? `<button data-a="bgPick" aria-pressed="${o.bg.startsWith('img:')}" ${o.bg.startsWith('img:') ? `style="background-image:url(${host.img(o.bg.slice(4))})"` : ''}><span>My picture</span></button>` : ''}${KINDS.map(k => `<button data-a="opt" data-v="bg=scene:${k}" aria-pressed="${o.bg === 'scene:' + k}">${scene(k, 'dusk', lead(chat).color, k)}<span>${k}</span></button>`).join('')}</div>
<label for="d-dim" class="sm mu" style="font-weight:400;margin-top:10px">Fade the background behind the text</label><input type="range" id="d-dim" data-o="dim" min="30" max="96" value="${o.dim}"></div>
<div class="f"><b>Chat name</b><input id="d-title" data-title value="${esc(chat.title)}" aria-label="Chat name"></div>
<div class="f row wrap"><button class="btn q" data-a="defaults">Use for all new chats</button><button class="btn q" data-a="delChat">Delete chat</button></div>`, true);
  $('#sheetB').scrollTop = at;
}
const themeGrid = (a, sel) => `<div class="th">${(a === 'chatTheme' ? `<button data-a="${a}" data-v="" aria-pressed="${!sel}">Same as app</button>` : '') + Object.entries(THEMES).map(([n, t]) => { return `<button data-a="${a}" data-v="${n}" aria-pressed="${sel === n}" style="background:${t.bg};color:${t.ink};font-family:'${t.hd}'">${n}<i style="background:${t.ac}"></i></button>`; }).join('')}</div>`;

function aiForm() {
  const x = S.set.ai, or = x.url.startsWith('https://openrouter.ai/'), lr = x.url.startsWith('https://api.literouter.com/');
  return `<div class="f"><b>Your AI</b><div class="chips">${chip('aiKind', 'or', or, 'OpenRouter')}${chip('aiKind', 'lr', lr, 'LiteRouter')}${chip('aiKind', 'own', !or && !lr, 'Another service or my own computer')}</div>${lr ? '<small>Make a key on the API keys page at <a href="https://literouter.com/" target="_blank" rel="noopener" style="color:var(--ac)">literouter.com</a>, then paste it below. Free models end in “:free”.</small>' : or ? '<small>One key, hundreds of AIs, some of them free. <a href="https://openrouter.ai/keys" target="_blank" rel="noopener" style="color:var(--ac)">Get a key</a>, then paste it below.</small>' : '<small>Anything that speaks the OpenAI chat format, such as LM Studio or Ollama. Running it on your own computer keeps every word in your home. On a phone the address has to start with https.</small>'}</div>
${or || lr ? '' : `<div class="f"><label for="ai-url">Address</label><input id="ai-url" data-ai="url" value="${esc(x.url)}" placeholder="http://localhost:1234/v1" autocapitalize="off" autocorrect="off" inputmode="url"></div>`}
<div class="f"><label for="ai-key">Key${or || lr ? '' : ' (if it needs one)'}</label><input id="ai-key" data-ai="key" type="password" value="${esc(x.key)}" autocomplete="off"><small>Saved on this device only.</small></div>
<div class="f"><label for="ai-model">Model</label><input id="ai-model" data-ai="model" list="ai-models" value="${esc(x.model)}" placeholder="Tap Load models, then search" autocapitalize="off" autocorrect="off" autocomplete="off"><datalist id="ai-models"></datalist><div class="row wrap" style="margin-top:8px"><button class="btn q" data-a="aiLoad">Load models</button><button class="btn q" data-a="aiTest">Test it</button></div></div>
${or ? `<label class="tg" style="margin-top:12px"><span>Private AIs only<small>Only use companies that promise not to keep your chats or train on them. Most free models don’t qualify</small></span><input type="checkbox" data-ai="zdr" ${x.zdr !== false ? 'checked' : ''}></label>` : ''}`;
}
function setPage() {
  const s = S.set;
  return `<div class="pad"><div class="hd"><h2>Settings</h2></div>
${aiForm()}
<div class="f"><b>Theme</b>${themeGrid('theme', s.theme)}</div>
<div class="f"><label for="s-font">Font</label><select id="s-font" data-s="font"><option value="">The theme’s own</option>${FONTS.map(f => `<option ${s.font === f ? 'selected' : ''}>${f}</option>`).join('')}</select></div>
<div class="f"><label for="s-size">Text size</label><input type="range" id="s-size" data-s="size" min="14" max="24" value="${s.size || 17}"><p id="sizeEx" style="font-size:var(--fs)">“You’re late. Sit down before the tea gets cold.”</p></div>
<div class="f"><b>Bubble shape</b><div class="chips">${[['', 'Theme’s own'], ['round', 'Round'], ['soft', 'Soft'], ['sharp', 'Sharp']].map(([v, l]) => chip('shape', v, (s.shape || '') === v, l)).join('')}</div></div>
<div class="f"><button class="btn q" data-a="import">Import a character card</button></div>
<div class="f"><b>Backup</b><div class="row wrap"><button class="btn q" data-a="backup">Save a backup</button><button class="btn q" data-a="restore">Restore</button></div><small>Everything lives only on this device. If you delete the app or clear the browser, it’s gone unless you have a backup. Backups hold your chats, so keep them somewhere private. Your AI key is left out.</small></div>
<div class="f"><b>Privacy</b><small style="margin:0">No account, no tracking, no server of ours. The app only contacts wikis when you look someone up, and the AI you connected when you chat. That AI service can see the messages you send it.</small></div></div>`;
}

/* ---------- files ---------- */
function pickFile(accept, fn) { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = () => i.files[0] && fn(i.files[0]); i.click(); }
async function shrink(file, max) {
  const b = await createImageBitmap(file), k = Math.min(1, max / Math.max(b.width, b.height)), c = document.createElement('canvas');
  c.width = b.width * k; c.height = b.height * k; c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
  return new Promise(r => c.toBlob(r, 'image/jpeg', .86));
}
async function upload(file, max) { try { return (await cap.assets.upload(await shrink(file, max))).id; } catch (e) { toast(e?.code === 'quota_or_state' ? 'Picture storage is full.' : 'That picture didn’t upload. Try a JPG or PNG.'); return ''; } }

// SillyTavern PNG cards keep base64 JSON in a tEXt chunk named chara (v2) or ccv3 (v3).
function pngCard(buf) {
  const v = new DataView(buf), found = {}; let p = 8;
  while (p + 12 <= buf.byteLength) {
    const len = v.getUint32(p), type = String.fromCharCode(...new Uint8Array(buf, p + 4, 4));
    if (type === 'tEXt' && p + 8 + len <= buf.byteLength) { const s = new TextDecoder('latin1').decode(new Uint8Array(buf, p + 8, len)), z = s.indexOf('\0'); found[s.slice(0, z)] = s.slice(z + 1); }
    p += 12 + len;
  }
  const raw = found.ccv3 || found.chara; if (!raw) throw 0;
  return new TextDecoder().decode(Uint8Array.from(atob(raw), c => c.charCodeAt(0)));
}
async function importCard(file) {
  try {
    const png = file.type === 'image/png' || /\.png$/i.test(file.name), j = JSON.parse(png ? pngCard(await file.arrayBuffer()) : await file.text()), d = j.data || j;
    if (!d.name) throw 0;
    const x = d.extensions?.fourth_wall, me = '{{user}}', t = s => String(s || '').replace(/\{\{char\}\}/gi, d.name);
    const tag = s => tagPlain(d.name, s, arr(x?.circle).map(p => p.name));
    const c = clean(x || { name: d.name, tagline: t(d.creator_notes).slice(0, 160), personality: [t(d.description), t(d.personality)].filter(Boolean).join('\n\n'), point: t(d.scenario), lines: t(d.mes_example).split(/<START>|\n/).map(s => s.trim()).filter(s => s && !s.startsWith(me)).slice(0, 14).map(text => ({ text })), openings: [d.first_mes, ...arr(d.alternate_greetings)].filter(Boolean).map((s, i) => ({ title: i ? 'Opening ' + (i + 1) : 'Opening', text: tag(s) })), color: '#d0705a' }, 'char');
    c.id = uid(); c.t = Date.now(); if (png && cap.assets) c.img = await upload(file, 900);
    const lore = arr(d.character_book?.entries).filter(e => !x || e.insertion_order >= 100);                 // our own exports keep facts below 100
    if (lore.length) try { c.books = [saveBook({ ...readBook({ entries: lore }), name: d.character_book.name || d.name + '’s lore' }).id]; } catch { /* empty book */ }
    S.chars[c.id] = c; put('chars', c.id, c); closeSheet(); go({ tab: 'chars', card: 'char', id: c.id });
  } catch { toast('That file isn’t a character card I can read.'); }
}
async function exportCard(c) {
  const all = c.openings.map(o => parse(o.text).lines.map(l => l.k === 'S' ? `"${l.text}"` : l.k === 'T' ? `*${l.text}*` : l.text).join('\n\n'));
  const { id, t, img, books, ...own } = c, extra = arr(books).flatMap(i => S.books[i]?.entries || []);
  const data = { spec: 'chara_card_v2', spec_version: '2.0', data: { name: c.name, description: cardText(c, 'char'), personality: c.personality, scenario: c.point, first_mes: all[0] || '', mes_example: c.lines.map(l => '<START>\n{{char}}: ' + l.text).join('\n'), creator_notes: c.tagline, system_prompt: '', post_history_instructions: '', alternate_greetings: all.slice(1), tags: [c.series].filter(Boolean), creator: '', character_version: '1', character_book: { extensions: {}, entries: c.facts.map((f, i) => ({ keys: f.about.split(',').map(s => s.trim()), content: f.text, extensions: {}, enabled: true, insertion_order: i })).concat(extra.map((e, i) => ({ keys: e.keys, secondary_keys: e.keys2 || [], selective: !!e.keys2?.length, content: e.text, constant: e.always, extensions: {}, enabled: e.on, insertion_order: 100 + i }))) }, extensions: { fourth_wall: own } } };
  try { await cap.downloads.save({ filename: c.name.replace(/[^\p{L}\p{N} _-]/gu, '') + '.json', data: JSON.stringify(data, null, 1) }); } catch (e) { if (e?.code !== 'declined') toast('Couldn’t save the file here.'); }
}

/* ---------- taps ---------- */
const setOpt = (k, v) => { const o = cur.chat.opts; o[k] = typeof OPTS[k] === 'number' ? Math.max(20, Math.min(1500, Number(v) || OPTS[k])) : v; saveChat(cur.chat); };
const A = {
  tab: v => { if ($('#sheet').open) closeSheet(); go({ tab: v }); }, close: closeSheet, askNo: () => $('#ask').close(),
  open: v => go({ chat: v }), reopen: () => renderChat(), start: (v, el) => make({ kind: el.dataset.k, q: v }), maker: v => makerSheet(v),
  jobStop: () => { job.ctl.abort(); job = null; paintJob(); render(); }, jobClear: () => { job = null; render(); }, jobRetry: () => { const { o } = job; job = null; o.redo ? alive(shelfOf(o.kind)[1][o.redo], o.kind) : make(o); },
  card: (v, el) => { const [k, id] = v.split(':'); if (el.matches('.poster')) el.style.viewTransitionName = 'hero'; go({ tab: shelfOf(k)[2], card: k, id }); },
  bookNew: bookSheet, bookFile: () => pickFile('.json,.png,application/json,image/png', async f => { try { const png = /\.png$/i.test(f.name), b = saveBook(readBook(png ? pngCard(await f.arrayBuffer()) : await f.text(), f.name.replace(/\.\w+$/, ''))); closeSheet(); go({ tab: 'worlds', card: 'book', id: b.id }); } catch { toast('That file isn’t a lorebook I can read.'); } }),
  bookAdd: () => { const b = S.books[view.id]; b.entries.unshift({ keys: [], keys2: [], text: '', always: false, on: true }); saveBook(b); view.from = 0; redraw(render, '#view'); $('#bk-0').focus(); }, bookPage: v => { view.from = +v; render(); $('#view').scrollTop = 0; },
  bookOpt: v => { const [i, k] = v.split(':'), b = S.books[view.id]; b.entries[i][k] = !b.entries[i][k]; saveBook(b); redraw(render, '#view'); }, bookDel: v => { const b = S.books[view.id]; confirmIt('Delete this entry?', b.entries[v].text.slice(0, 120), 'Delete', () => { b.entries.splice(v, 1); saveBook(b); redraw(render, '#view'); }); },
  bookFor: v => { const [k, id] = v.split(':'), c = shelfOf(k)[1][id]; c.books = flip(c.books, view.id); saveCard(c, k); redraw(render, '#view'); }, cardBook: v => { const c = getCard(); c.books = flip(c.books, v); saveCard(c); redraw(render, '#view'); }, chatBook: v => { setOpt('books', flip(cur.chat.opts.books, v)); director(); },
  bookSave: async () => { const b = S.books[view.id]; try { await cap.downloads.save({ filename: b.name.replace(/[^\p{L}\p{N} _-]/gu, '') + ' lorebook.json', data: JSON.stringify({ name: b.name, entries: Object.fromEntries(b.entries.map((e, i) => [i, { uid: i, key: e.keys, keysecondary: e.keys2 || [], selective: !!e.keys2?.length, comment: e.keys[0] || '', content: e.text, constant: e.always, disable: !e.on, order: 100, position: 0 }])) }, null, 1) }); } catch (e) { if (e?.code !== 'declined') toast('Couldn’t save the file here.'); } },
  setup: v => go({ ...view, step: +v }), blank: () => { const c = clean({ name: 'New character' }, 'char'); c.id = uid(); c.t = Date.now(); c.sources = []; S.chars[c.id] = c; put('chars', c.id, c); closeSheet(); go({ tab: 'chars', card: 'char', id: c.id, step: 0 }); },
  gender: v => { const c = getCard(); c.gender = v; saveCard(c); redraw(render, '#view'); }, ageg: v => { const c = getCard(); c.age = v; saveCard(c); redraw(render, '#view'); },
  actAdd: () => { const v = $('#act-new').value.trim(); if (!v) return; const c = getCard(); c.acts.push({ when: v, does: '' }); saveCard(c); redraw(render, '#view'); },
  greet: v => { view.note = $('#gnote').value.trim(); const id = view.id; greet(getCard(), view.card, +v, { note: view.note, me: S.set.who ? meWho(S.set.who) : undefined, box: i => '#g-' + i, draw: () => view.id === id && view.step === 4 && redraw(render, '#view') }); },
  greetStop: () => making?.ctl.abort(), greetBack: v => { const c = getCard(), o = c.openings[v]; Object.assign(o, { title: o.old.title, text: o.old.text, old: { title: o.title, text: o.text } }); saveCard(c); redraw(render, '#view'); },
  greetDel: v => { const c = getCard(); confirmIt('Delete this greeting?', c.openings[v].title, 'Delete', () => { c.openings.splice(v, 1); saveCard(c); redraw(render, '#view'); }); },
  greetNames: async v => { if (!host.ready()) return needAI(); const c = getCard(), o = c.openings[v], k = view.card, was = o.text; toast('Working out who says what…'); try { const t = await sortNames(was, knownOf(c)); if (o.text !== was) return; Object.assign(o, { text: t, old: { title: o.title, text: was } }); saveCard(c, k); if (getCard() === c) redraw(render, '#view'); toast(t === was ? 'The names already look right.' : 'Names sorted. Undo brings the old ones back.'); } catch (e) { toast(problem(e)); } },
  // tap a name in the chat
  who: v => {
    if (cur.busy) return; const [i, at] = v.split(':').map(Number), m = cur.msgs[i], ls = parse(textOf(m)).lines, k = ls.findIndex(l => l.at === at), l = ls[k]; if (!l) return; let n = 1; while (ls[k + n]?.who === l.who && ls[k + n].k === l.k) n++;
    const all = ls.filter(x => x.who === l.who).length, names = [...new Set([...ls.map(x => x.who), ...peopleOf(cur.chat).map(p => p.name), meOf(cur.chat).name])].filter(x => x && x !== 'You' && x !== l.who);
    pickWho = { i, was: l.who, at: ls.slice(k, k + n).map(x => x.at), all: ls.filter(x => x.who === l.who).map(x => x.at), scope: 'these', name: '' };
    sheet('Who is this?', `<p class="mu">“${esc(l.text.replace(/\*/g, '').slice(0, 140))}”</p>${n > 1 || all > n ? `<div class="f"><b>Change</b><div class="chips">${n > 1 ? chip('whoScope', 'one', false, 'Just this line') : ''}${chip('whoScope', 'these', true, n > 1 ? `These ${n} lines` : 'Just this line')}${all > n ? chip('whoScope', 'all', false, `All ${all} from ${l.who || 'them'}`) : ''}</div></div>` : ''}
<div class="f"><b>To</b><div class="chips">${names.slice(0, 24).map(x => chip('whoSet', x)).join('')}</div></div><form data-f="who"><div class="f"><label for="wn">Someone else</label><div class="row"><input id="wn" placeholder="Type a name"><button class="btn">Set</button></div></div></form>
<div class="f" style="display:grid;gap:9px"><button class="btn q" data-a="whoSet" data-v="">Nobody, show it as a plain quote</button><button class="btn q" data-a="names" data-v="${i}">Let the AI fix every name in this message</button></div>`);
  },
  whoScope: v => { pickWho.scope = v; document.querySelectorAll('[data-a=whoScope]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); },
  whoSet: v => { const w = pickWho, m = cur.msgs[w.i], rows = textOf(m).split('\n'), name = v.replace(/[\[\]:]/g, '').trim(); for (const at of w.scope === 'all' ? w.all : w.scope === 'one' ? w.at.slice(0, 1) : w.at) rows[at] = name ? rows[at].replace(/^(\s*\[[STX])(?::[^\]]*)?\]/i, `$1:${name}]`) : rows[at].replace(/^\s*\[[STX](?::[^\]]*)?\]\s*(.*)$/i, '[N] “$1”'); retext(cur, m, rows.join('\n')); closeSheet(); },
  names: async v => { if (!host.ready()) return needAI(); const c = cur, m = c.msgs[v], was = textOf(m); closeSheet(); toast('Working out who says what…'); try { const t = await sortNames(was, [...new Set([...peopleOf(c.chat).map(p => p.name), meOf(c.chat).name])].filter(x => x !== 'You')); if (textOf(m) === was) { retext(c, m, t); toast(t === was ? 'The names already look right.' : 'Names fixed.'); } } catch (e) { toast(problem(e)); } },
  greetPaste: () => A.greetEdit(getCard().openings.length), greetEdit: v => { const o = getCard().openings[v] || { title: '', text: '' }; sheet(o.text ? 'Edit greeting' : 'Your greeting', `<form data-f="greeting" data-v="${v}"><div class="f"><label for="gt">Title</label><input id="gt" value="${esc(o.title)}" placeholder="First meeting"></div><div class="f"><label for="gx">Text</label><textarea id="gx" rows="12">${esc(o.text)}</textarea><small>Plain writing is fine: anything in “quotes” becomes speech. Tags work too: [N] narration, [S:Name] speech, [T:Name] thought.</small></div><div class="f"><button class="btn" style="width:100%">Save</button></div></form>`); },
  playAs: () => { S.set.who = view.id; saveSet(); toast(`New chats will use ${getCard().name}.`); redraw(render, '#view'); },
  meet: () => { const c = getCard(); work(c.name, { kind: 'char', redo: c.id }, async (step, opt) => { const n = await WIKI.card({ kind: 'char', q: c.sources[0].url }, step, opt.signal); return { ...c, circle: clean(n, 'char').circle }; }); },
  ncWho: v => { keepNew(); nc.who = v; redraw(drawNew); }, ncPersona: () => { closeSheet(); go({ tab: 'you' }); makerSheet('me'); }, ncIdea: v => { keepNew(); nc.me = nc.ideas[v]; redraw(drawNew); },
  ncIdeas: async () => { if (!host.ready()) return needAI(); keepNew(); const n = nc; n.thinking = true; redraw(drawNew); try { const c = shelfOf(n.kind)[1][n.id]; n.ideas = arr(await cap.sample.json(tiePrompt(c, n.kind, meWho(n.who)))).map(String).slice(0, 3); } catch (e) { toast(problem(e)); } n.thinking = false; if (nc === n && $('#nc-me')) { keepNew(); redraw(drawNew); } },
  ncGreet: () => { keepNew(); const n = nc, c = shelfOf(n.kind)[1][n.id], role = n.kind === 'world' && n.role >= 0 && c.roles?.[n.role], at = c.openings.length; greet(c, n.kind, at, { me: meWho(n.who), tie: role ? role.title + '. ' + role.text : n.me, box: () => '#nc-g', draw: () => { if (nc !== n || !$('[data-a=ncGo]')) return; keepNew(); n.open = c.openings[at] ? at : -2; redraw(drawNew); } }); },
  castMake: v => { const [k, i] = v.split(':'), w = getCard(), p = w[k][i]; make({ kind: 'char', q: p.url || `${p.name}, ${w.series || w.name}`, point: w.point }); },
  alive: () => alive(getCard(), view.card), set: () => A.tab('set'),
  cardMenu: () => sheet(getCard().name, `<div style="display:grid;gap:9px"><button class="btn q" data-a="editCard">Edit card</button>${cap.assets ? '<button class="btn q" data-a="cardPic">Choose a picture</button>' : ''}${getCard().img ? '<button class="btn q" data-a="cardPicOff">Use painted art</button>' : ''}${view.card === 'char' && cap.downloads ? '<button class="btn q" data-a="export">Save as a SillyTavern card</button>' : ''}<button class="btn q" data-a="delCard">Delete</button></div>`),
  editCard: editSheet, cardPic: () => pickFile('image/*', async f => { const c = getCard(), id = await upload(f, 1100); if (id) { c.img = id; saveCard(c); closeSheet(); redraw(render, '#view'); } }), cardPicOff: () => { const c = getCard(); delete c.img; saveCard(c); closeSheet(); render(); },
  export: () => exportCard(getCard()), import: () => pickFile('.json,.png,image/png,application/json', importCard),
  delCard: () => { const c = getCard(), k = view.card; confirmIt(`Delete ${c.name}?`, k === 'book' ? 'Characters who use it will stop knowing these facts. This can’t be undone.' : k === 'me' ? 'Chats where you played them will call you “You”. This can’t be undone.' : 'Chats with them stay readable, but they can’t keep talking the same way. This can’t be undone.', 'Delete', () => { delete shelfOf(k)[1][c.id]; put(shelfOf(k)[0], c.id, null); if (S.set.who === c.id) { S.set.who = ''; saveSet(); } closeSheet(); go({ tab: shelfOf(k)[2] }); }); },
  newChat: () => newChatSheet(view.card, view.id),
  ncFormat: v => { keepNew(); nc.format = v; redraw(drawNew); }, ncOpen: v => { keepNew(); nc.open = +v; redraw(drawNew); }, ncRole: v => { keepNew(); nc.role = +v; redraw(drawNew); },
  ncExtra: v => { keepNew(); nc.extra = nc.extra.includes(v) ? nc.extra.filter(x => x !== v) : [...nc.extra, v]; redraw(drawNew); }, ncWorld: v => { keepNew(); nc.world = nc.world === v ? '' : v; redraw(drawNew); }, ncGo: startChat,
  send: () => say($('#box').value), stop: () => cur?.busy?.abort(), choose: v => say(v), retry: () => reply(cur), first: () => reply(cur), redo: () => reply(cur, 'redo'), cont: () => say(''),
  alt: v => { const m = cur.msgs[cur.msgs.length - 1]; m.i = Math.max(0, Math.min(m.alts.length - 1, m.i + +v)); saveLog(cur); drawLog(cur); },
  earlier: () => { const b = $('#log'), h = b.scrollHeight; showFrom = Math.max(0, showFrom - 50); drawLog(cur); b.scrollTop = b.scrollHeight - h; },
  peek: (v, el) => el.classList.toggle('on'),
  msgMore: () => sheet('This reply', `<div style="display:grid;gap:9px"><button class="btn q" data-a="steer">Redo with a note</button><button class="btn q" data-a="names" data-v="${cur.msgs.length - 1}">Fix the names</button><button class="btn q" data-a="edit" data-v="${cur.msgs.length - 1}">Edit</button><button class="btn q" data-a="copy" data-v="${cur.msgs.length - 1}">Copy</button><button class="btn q" data-a="dropLast">Delete this reply</button></div>`),
  steer: () => sheet('Redo with a note', '<form data-f="steer"><div class="f"><label for="stx">What should change?</label><textarea id="stx" placeholder="Colder. She doesn’t trust me yet."></textarea></div><div class="f"><button class="btn" style="width:100%">Redo</button></div></form>'),
  dropLast: () => { closeSheet(); cut(cur, cur.msgs.length - 1); drawLog(cur); },
  copy: async v => { const t = parse(textOf(cur.msgs[v])).lines.map(l => (l.who ? l.who + ': ' : '') + l.text).join('\n'); try { await navigator.clipboard.writeText(t); toast('Copied.'); } catch { toast('Copying is blocked here.'); } },
  edit: v => sheet('Edit message', `<form data-f="msg" data-v="${v}"><div class="f"><label for="etx">Text</label><textarea id="etx" rows="12">${esc(cur.msgs[v].r === 'a' ? noState(textOf(cur.msgs[v])) : cur.msgs[v].text)}</textarea>${cur.msgs[v].r === 'a' ? '<small>Keep the tags at the start of each line: [N] narration, [S:Name] speech, [T:Name] thought, [X:Name] text.</small>' : ''}</div><div class="f"><button class="btn" style="width:100%">Save</button></div></form>`),
  rewind: v => { const at = +v + 1, gone = cur.msgs.length - at; confirmIt('Rewind to here?', `The ${gone} message${gone > 1 ? 's' : ''} after this one will be deleted for good.`, 'Rewind', () => { cut(cur, at); picked = -1; drawLog(cur); }); },
  listen: async v => {
    if (cap.tts.on) { cap.tts.on = false; return cap.tts.api.stop(); }
    const VO = ['buttery', 'airy', 'glassy', 'rounded'], lines = parse(fill(textOf(cur.msgs[v]), meOf(cur.chat).name)).lines.filter(l => l.k !== 'ROLL' && (l.k !== 'T' || cur.chat.opts.thoughts === 'show')).map(l => ({ text: l.text.replace(/\*/g, '').slice(0, 1900), voice: l.who ? VO[Math.floor(rng(l.who)() * 3)] : VO[3] }));
    cap.tts.on = true; try { await cap.tts.api.speak(lines); } catch (e) { if (e?.code && !/cancel|stop|replaced/.test(e.code)) toast('Couldn’t read that aloud.'); } cap.tts.on = false;
  },
  director, opt: v => { const i = v.indexOf('='), k = v.slice(0, i); setOpt(k, v.slice(i + 1)); director(); after(k); }, want: v => { const [k, x] = v.split('='), w = { ...cur.chat.opts.wants }; if (w[k] === +x) delete w[k]; else w[k] = +x; setOpt('wants', w); director(); },
  chatTheme: v => { setOpt('theme', v); paintTheme(v || S.set.theme); director(); }, bgPick: () => pickFile('image/*', async f => { const c = cur, id = await upload(f, 1600); if (id && c === cur) { setOpt('bg', 'img:' + id); director(); drawArt(c); } }),
  defaults: () => { const { me, who, books, add, avoid, change, point, theme, bg, format, choices, ...keep } = cur.chat.opts; S.set.opts = { ...keep, format }; saveSet(); toast('New chats will start with these settings.'); },
  delChat: () => { const c = cur; confirmIt('Delete this chat?', 'Every message in it will be gone for good.', 'Delete', () => { c.busy?.abort(); delete S.chats[c.chat.id]; put('chats', c.chat.id, null); c.saved.forEach((_, k) => put('logs', c.chat.id + '_' + k, null)); openLogs.delete(c.chat.id); closeSheet(); go({ tab: 'chats' }); }); },
  theme: v => { S.set.theme = v; saveSet(); redraw(render, '#view'); }, shape: v => { S.set.shape = v; saveSet(); redraw(render, '#view'); },
  aiKind: v => { Object.assign(S.set.ai, { url: { or: 'https://openrouter.ai/api/v1', lr: 'https://api.literouter.com/v1', own: 'http://localhost:1234/v1' }[v], key: '', model: '' }); saveSet(); redraw(render, '#view'); },
  aiLoad: async () => { try { const l = await host.models(S.set.ai); $('#ai-models').innerHTML = l.map(m => `<option value="${esc(m.id)}">${esc(m.name)}</option>`).join(''); toast(`${l.length} models loaded. Start typing in the Model box.`); } catch { toast('Couldn’t load the list. Check the address, or type the model name yourself.'); } },
  aiTest: async () => { toast('Asking it to say hello…'); try { const { text } = await cap.sample('Reply with only the word: hello'); toast('It works. It said: ' + text.slice(0, 60)); } catch (e) { toast(problem(e)); } },
  backup: async () => { try { await cap.downloads.save({ filename: `Fourth Wall backup ${new Date().toLocaleDateString('en-CA')}.json`, data: await host.backup() }); } catch (e) { if (e?.code !== 'declined') toast('Couldn’t make the backup.'); } },
  restore: () => pickFile('.json,application/json', f => confirmIt('Restore this backup?', 'Anything in the backup replaces the same character or chat here. Everything else stays.', 'Restore', async () => { try { await host.restore(await f.text(), S.set.ai); location.reload(); } catch { toast('That isn’t a Fourth Wall backup.'); } })),
};
let pickWho = null;
// Change a message's text. If it came from one of the character's greetings, fix the greeting on the card as well.
function retext(c, m, t) { const was = textOf(m); m.alts[m.i] = t; saveLog(c); drawLog(c); for (const k of ['char', 'world']) for (const x of Object.values(shelfOf(k)[1])) for (const o of x.openings) if (o.text === was && (c.chat.chars.includes(x.id) || c.chat.world === x.id)) { o.text = t; saveCard(x, k); } }
const flip = (l, x) => arr(l).includes(x) ? l.filter(y => y !== x) : [...arr(l), x];
const saveCard = (c, k = view.card) => put(shelfOf(k)[0], c.id, c);
const redraw = (fn, box = '#sheetB') => { const y = $(box).scrollTop; fn(); $(box).scrollTop = y; };
const after = k => { if (k === 'format') $('#box').placeholder = cur.chat.opts.format === 'texts' ? 'Text message' : 'Speak, or *do something*'; if (['format', 'thoughts', 'choices', 'panel', 'who'].includes(k)) drawLog(cur); if (k === 'bg' || k === 'dim') drawArt(cur); };

document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (b) { A[b.dataset.a]?.(b.dataset.v, b); return; }
  const m = e.target.closest('#log [data-i]'); if (m && cur && !cur.busy && !String(getSelection())) { const i = +m.dataset.i; picked = picked === i ? -1 : i; drawLog(cur); }
  if (e.target === $('#sheet')) closeSheet();
});
const F = {
  quick: f => { const q = $('#quick').value.trim(); q ? make({ kind: f.dataset.v, q }) : makerSheet(f.dataset.v); },
  make: f => { const o = { kind: f.dataset.v, q: $('#mq').value.trim(), own: $('#mown')?.checked, paste: $('#mt')?.value.trim(), point: $('#mp')?.value.trim(), extra: $('#mx')?.value.trim(), fill: $('#mfill')?.checked }; if (!o.q) return; if (o.own && !host.ready()) return needAI(); closeSheet(); make(o); },
  book: () => { const x = $('#bx').value.trim(); let b; try { b = x ? readBook(x, $('#bn').value.trim()) : { entries: [] }; } catch { return toast('I couldn’t read that. Use one “keyword: fact” per line.'); } b.name = $('#bn').value.trim() || b.name || 'New lorebook'; saveBook(b); closeSheet(); go({ tab: 'worlds', card: 'book', id: b.id }); },
  greeting: f => { const c = getCard(), t = $('#gx').value.trim(); if (!t) return; const o = c.openings[f.dataset.v] ||= {}; Object.assign(o, { title: $('#gt').value.trim() || o.title || 'My greeting' }); const { card, id } = view; closeSheet(); settle(c, t, (text, was) => { if (was !== undefined && o.text !== was) return; o.text = text; saveCard(c, card); if (view.id === id) redraw(render, '#view'); }); },
  who: () => { const v = $('#wn').value.trim(); if (v) A.whoSet(v); },
  steer: () => { const t = $('#stx').value.trim(); closeSheet(); reply(cur, 'redo', t && `The reader wants this take to change: ${t}`); },
  msg: f => { const m = cur.msgs[f.dataset.v], t = $('#etx').value.trim(); if (!t) return; if (m.r === 'a') { const keep = textOf(m).split('\n').filter(l => /^\s*\[(STATE|CHOICES)\]/i.test(l)); m.alts[m.i] = [t, ...keep].join('\n'); } else m.text = t; saveLog(cur); closeSheet(); drawLog(cur); },
  edit: () => {
    const c = getCard();
    for (const k of ['name', 'series', 'role', 'tagline', 'color', 'accent']) c[k] = $('#e-' + k).value.trim() || (k === 'name' ? c.name : '');
    for (const [k, , cols] of FIELDS[view.card]) { const v = $('#e-' + k).value.trim(); c[k] = !cols ? v : v.split('\n').map(s => s.trim()).filter(Boolean).map(s => { const p = s.split(' | '), old = arr(c[k]).find(o => o[cols[0]] === p[0]); return { ...(old || {}), ...Object.fromEntries(cols.map((x, i) => [x, (i === cols.length - 1 ? p.slice(i).join(' | ') : p[i]) || ''])) }; }); }
    c.openings.forEach((o, i) => o.text = $('#e-o' + i).value.trim()); c.openings = c.openings.filter(o => o.text);
    c.t = Date.now(); saveCard(c); closeSheet(); render();
  },
};
document.addEventListener('submit', e => { e.preventDefault(); F[e.target.dataset.f]?.(e.target); });
let typing;
const later = fn => { clearTimeout(typing); typing = setTimeout(fn, 500); };
document.addEventListener('input', e => {
  const t = e.target, d = t.dataset;
  if (t.id === 'box') { drafts[view.chat] = t.value; t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; return; }
  if (d.b) { const b = S.books[view.id], [i, k] = d.b.split(':'); if (i === 'name') b.name = t.value || b.name; else b.entries[i][k] = k === 'keys' ? keysOf(t.value) : t.value; return later(() => saveBook(b)); }
  if (d.c || d.act) { const c = getCard(); if (d.c) c[d.c] = t.value; else c.acts[d.act].does = t.value; return later(() => saveCard(c, view.card)); }
  if (d.ai) { S.set.ai[d.ai] = t.type === 'checkbox' ? t.checked : t.value.trim(); return later(saveSet); }
  if (d.s) { S.set[d.s] = d.s === 'size' ? +t.value : t.value; paintTheme(S.set.theme); return later(saveSet); }
  if (!cur) return; const { chat } = cur;
  if ('mem' in d) { chat.memory = t.value; later(() => saveChat(chat)); }
  else if ('title' in d) { chat.title = t.value || chat.title; $('.ch b').textContent = chat.title; later(() => saveChat(chat)); }
  else if (d.o && t.type === 'checkbox') { setOpt(d.o, t.checked); after(d.o); }
  else if (d.o === 'words') later(() => { setOpt('words', t.value); document.querySelectorAll('#sheetB [data-v^="words="]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === 'words=' + chat.opts.words)); });
  else if (d.o) { chat.opts[d.o] = d.o === 'dim' ? +t.value : t.value; after(d.o); later(() => saveChat(chat)); }
});
document.addEventListener('keydown', e => {
  if (e.target.id === 'box' && e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(hover:hover) and (pointer:fine)').matches) { e.preventDefault(); A.send(); }
  if (e.target.dataset?.a === 'peek' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.target.click(); }
});

/* ---------- start ---------- */
async function boot() {
  render();
  const use = n => host.use(n).catch(() => null);
  use('sample').then(s => cap.sample = s);
  use('assets').then(a => cap.assets = a); use('downloads').then(d => cap.downloads = d); use('tts').then(t => cap.tts = t && { api: t });
  const slow = setTimeout(() => { if (!ready) $('#view').innerHTML = '<p class="pad">Your characters are taking a while to load. Still trying…</p>'; }, 10000);
  const [d, u] = await Promise.all([use('db'), use('user')]), id = d && u ? await u.id().catch(() => null) : null;
  if (id) { db = d; base = `data/users/${id}/lists/`; }
  // shortcut: read once at start; two devices open at the same time see each other's changes after a reload. Use onSnapshot if that matters.
  try {
    const [c, w, h, s, y, b] = await Promise.all(['chars', 'worlds', 'chats', 'set', 'mes', 'books'].map(x => readAll(x)));
    S.chars = c; S.worlds = w; S.chats = h; S.mes = y; S.books = b; if (s.main) S.set = { ...S.set, ...s.main };
    const TO = { Serious: '', Funny: 'funny', Freaky: 'freaky', Dark: 'dark', Cozy: 'cozy', Epic: 'epic', Tense: 'tense', Sad: 'sad', Chaotic: 'chaos', 'Slice of life': 'cozy', Dialogue: 'talk', Action: 'fights', 'World-building': 'world', Feelings: 'feels', Mystery: 'mystery' };
    const carry = o => { const { tone, focus, ...rest } = o; return { ...rest, wants: { ...Object.fromEntries([...arr(tone), ...arr(focus)].filter(t => TO[t]).map(t => [TO[t], 1])), ...o.wants } }; };   // version 1 kept these as two lists
    S.set.opts = carry(S.set.opts || {});
    const old = S.set.me; if (old && !S.set.moved) { S.set.moved = true; if (old.desc?.trim() || (old.name?.trim() && old.name.trim() !== 'You')) { const p = { ...clean({ name: old.name, personality: old.desc }, 'me'), id: uid(), t: Date.now() }; S.mes[p.id] = p; S.set.who = p.id; put('mes', p.id, p); for (const x of Object.values(h)) x.opts.who ??= p.id; } saveSet(); }
    for (const x of Object.values(h)) x.opts = { ...OPTS, ...carry(x.opts) };
    // Cards made before v3 could have two ages glued together ("15, 16" read as 1516, an adult). Split them, and trust no side character's age.
    for (const [coll, map] of [['chars', c], ['worlds', w]]) for (const x of Object.values(map)) if (!(x.v >= 3)) {
      const f = arr(x.facts).find(f => /^age$/i.test(f.about)), m = f?.text.match(/^(\d\d)(\d\d)\b/);
      if (m && +m[2] >= +m[1] && m[2] - m[1] < 20) { f.text = f.text.replace(m[0], m[1] + '; ' + m[2]); x.age = +m[1] >= 18 ? 'adult' : +m[2] < 18 ? 'minor' : 'unclear'; }
      for (const k of PEOPLE) for (const p of arr(x[k])) if (p.age === 'adult') p.age = 'unclear';
      x.v = 3; put(coll, x.id, x);
    }
    ready = true; render();
  } catch { $('#view').innerHTML = '<div class="pad"><p>Couldn’t load your characters. Nothing was changed. Close this page and open it again in a moment.</p></div>'; }
  clearTimeout(slow);
}
boot();
if (window.speechSynthesis) speechSynthesis.getVoices();
navigator.storage?.persist?.().catch(() => {});                                // ask the browser not to clear our storage
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
