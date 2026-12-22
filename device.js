// What the phone does for the app: storage, pictures, voice, files, and the line to the AI each person connects.
// Nothing here talks to a server of ours. There isn't one.
const host = (() => {
  /* ---- storage on this device ---- */
  const open = new Promise((ok, no) => { const r = indexedDB.open('fourth-wall', 1); r.onupgradeneeded = () => { r.result.createObjectStore('docs'); r.result.createObjectStore('pics'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no({ code: 'unavailable' }); });
  const run = async (store, mode, fn) => { const d = await open; return new Promise((ok, no) => { const t = d.transaction(store, mode), r = fn(t.objectStore(store)); t.oncomplete = () => ok(r?.result); t.onabort = t.onerror = () => no({ code: t.error?.name === 'QuotaExceededError' ? 'quota_exceeded' : 'unavailable' }); }); };
  const all = async store => { const d = await open; return new Promise((ok, no) => { const out = [], r = d.transaction(store).objectStore(store).openCursor(); r.onsuccess = () => { const c = r.result; if (!c) return ok(out); out.push([c.key, c.value]); c.continue(); }; r.onerror = () => no({ code: 'unavailable' }); }); };
  const query = (p, ok = () => true) => ({ where: (k, _, v) => query(p, d => d[k] === v), get: async () => ({ docs: (await all('docs')).filter(([k, v]) => k.startsWith(p + '/') && ok(v)).map(([k, v]) => ({ id: k.slice(p.length + 1), data: () => v })) }) });
  const db = { doc: p => ({ set: v => run('docs', 'readwrite', s => s.put(v, p)), delete: () => run('docs', 'readwrite', s => s.delete(p)) }), collection: p => query(p) };

  /* ---- pictures ---- */
  const urls = {};
  const pics = all('pics').then(l => l.forEach(([id, b]) => urls[id] = URL.createObjectURL(b))).catch(() => {});
  const assets = { upload: async b => { const id = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); await run('pics', 'readwrite', s => s.put(b, id)); urls[id] = URL.createObjectURL(b); return { id }; } };

  /* ---- files ---- */
  const downloads = { save: async ({ filename, data }) => {
    const f = new File([data], filename, { type: 'application/json' });
    if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) { try { return await navigator.share({ files: [f] }); } catch (e) { if (e.name === 'AbortError') throw { code: 'declined' }; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  } };
  const b64 = b => new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b); });
  const backup = async () => {
    const docs = (await all('docs')).map(([k, v]) => { if (!k.endsWith('/set/main')) return [k, v]; const { ai, ...rest } = v; return [k, { ...rest, ai: { ...ai, key: '' } }]; });   // the AI key never leaves in a backup
    return JSON.stringify({ app: 'fourth-wall', v: 1, docs, pics: await Promise.all((await all('pics')).map(async ([k, b]) => [k, await b64(b)])) });
  };
  const restore = async (text, ai) => {
    const j = JSON.parse(text); if (j.app !== 'fourth-wall' || !Array.isArray(j.docs) || !Array.isArray(j.pics)) throw 0;
    const okKey = k => typeof k === 'string' && /^data\/users\/me\/lists\/(chars|worlds|mes|books|chats|logs|set)\/[\w-]+$/.test(k);
    if (!j.docs.every(([k, v]) => okKey(k) && v && typeof v === 'object')) throw 0;
    const blobs = j.pics.map(([k, u]) => { const [h, d] = u.split(','); if (!/^p\w+$/.test(k) || !/^data:image\/(jpeg|png|webp)/.test(h)) throw 0; return [k, new Blob([Uint8Array.from(atob(d), c => c.charCodeAt(0))], { type: h.slice(5).split(';')[0] })]; });
    await run('docs', 'readwrite', s => { for (const [k, v] of j.docs) s.put(k.endsWith('/set/main') ? { ...v, ai } : v, k); });
    await run('pics', 'readwrite', s => { for (const [k, b] of blobs) s.put(b, k); });
  };

  /* ---- voice ---- */
  const tts = window.speechSynthesis && { stop: () => speechSynthesis.cancel(), speak: lines => new Promise(ok => {
    speechSynthesis.cancel(); const v = speechSynthesis.getVoices().filter(x => x.lang.startsWith((navigator.language || 'en').slice(0, 2))), n = ['buttery', 'airy', 'glassy', 'rounded'];
    lines.forEach((l, i) => { const u = new SpeechSynthesisUtterance(l.text), k = n.indexOf(l.voice); if (v.length) u.voice = v[k % v.length]; u.pitch = [.85, 1.15, 1, .95][k]; if (i === lines.length - 1) u.onend = u.onerror = () => ok(); speechSynthesis.speak(u); });
    if (!lines.length) ok();
  }) };

  /* ---- the AI this person connected (any service that speaks the OpenAI chat format) ---- */
  const router = a => /^https:\/\/openrouter\.ai\//.test(a.url);
  const root = a => a.url.replace(/\/+$/, '').replace(/\/chat\/completions$/, '');                    // people often paste a proxy's full address
  const headers = a => ({ 'Content-Type': 'application/json', ...(a.key ? { Authorization: 'Bearer ' + a.key } : {}) });
  const ready = () => { const a = S.set.ai || {}; return !!(a.url && a.model && (a.key || !router(a))); };
  const noThink = t => t.replace(/<think>[\s\S]*?(<\/think>|$)/g, '').trimStart();
  async function sample(input, o = {}) {
    if (!ready()) throw { code: 'none' };
    const a = S.set.ai, messages = typeof input === 'string' ? [{ role: 'user', content: input }] : input;
    let raw = '', cut = false, r;
    const fail = code => { throw { code: o.signal?.aborted ? 'cancelled' : code, text: noThink(raw) || undefined }; };
    try {
      r = await fetch(root(a) + '/chat/completions', { method: 'POST', signal: o.signal, headers: headers(a), referrerPolicy: 'no-referrer', body: JSON.stringify({ model: a.model, messages, stream: true, max_tokens: o.max || 6000, ...(router(a) && a.zdr !== false ? { provider: { zdr: true, data_collection: 'deny' } } : {}) }) });
    } catch { fail('offline'); }
    if (!r.ok) { const t = await r.text().catch(() => ''); fail({ 401: 'bad_key', 403: 'refused', 402: 'no_credit', 429: 'rate_limited' }[r.status] || (router(a) && r.status === 404 && /data policy|privacy|zdr|retention/i.test(t) ? 'no_private' : r.status === 404 || /model/i.test(t) && r.status === 400 ? 'bad_model' : 'upstream_error')); }
    let broke = '';
    const eat = line => {
      if (!line.startsWith('data:')) return; const d = line.slice(5).trim(); if (!d || d === '[DONE]') return;
      let j; try { j = JSON.parse(d); } catch { return; }
      if (j.error) { broke = 'upstream_error'; return; }
      const c = j.choices?.[0]; if (c?.delta?.content) { raw += c.delta.content; const t = noThink(raw); if (t.trim()) o.onText?.({ text: t }); }
      if (c?.finish_reason === 'length') cut = true; if (c?.finish_reason === 'content_filter') broke = 'refused';
    };
    try {
      const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '';
      for (;;) { const { done, value } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true }); const l = buf.split('\n'); buf = l.pop(); l.forEach(x => eat(x.trim())); }
      eat(buf.trim());
    } catch { fail('upstream_error'); }
    if (broke) fail(broke);
    const text = noThink(raw); if (!text.trim()) fail(cut ? 'too_short' : 'upstream_error');
    return { text, truncated: cut };
  }
  sample.json = async (input, o = {}) => {
    const { text } = await sample(input, { ...o, max: 14000 }), a = text.search(/[{[]/), b = Math.max(text.lastIndexOf('}'), text.lastIndexOf(']'));
    try { return JSON.parse(text.slice(a, b + 1)); } catch { /* maybe cut off: keep the keys that did arrive whole */ }
    let deep = 0, str = false, end = 0;
    for (let i = Math.max(a, 0); i < text.length; i++) { const c = text[i]; if (str) { if (c === '\\') i++; else if (c === '"') str = false; } else if (c === '"') str = true; else if (c === '{' || c === '[') deep++; else if (c === '}' || c === ']') deep--; else if (c === ',' && deep === 1) end = i; }
    try { if (end && text[a] === '{') return JSON.parse(text.slice(a, end) + '}'); } catch { /* not readable */ }
    throw { code: 'invalid_json' };
  };
  const models = async a => { const r = await fetch(root(a) + '/models', { headers: a.key && !router(a) ? headers(a) : {}, referrerPolicy: 'no-referrer' }); if (!r.ok) throw 0; return (await r.json()).data.map(m => ({ id: String(m.id), name: String(m.name || m.id) })).sort((x, y) => x.name.localeCompare(y.name)); };

  const caps = { sample, db, assets, downloads, tts, user: { id: async () => 'me' } };
  return { use: async n => { if (n === 'db') { await open; await pics; } return caps[n] || null; }, img: id => urls[id] || '', ready, models, backup, restore };
})();
