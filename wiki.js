// The lore reader. Plain code, no AI: finds a wiki page, reads it, and sorts it into a card.
const WIKI = (() => {
  const SKIP = /^(references?|gallery|images?|quotes?|see also|external|appearances|notes?|navigation|videos?|merchandise|credits|in other|cast and crew|behind the scenes|reception|creation|development|production|sources|citations|etymology|site|contents|further reading|awards|legacy|bibliography)\b/i;
  const TOPICS = {
    char: [
      ['looks', /\bappearance\b|physical desc|\blooks\b|character design|attire|outfit/i], ['personality', /personalit|characteri[sz]ation|traits|behaviou?r|temperament/i],
      ['voice', /speech|manner of speaking|catch ?phrase/i], ['limits', /weakness|limitation|vulnerabilit/i],
      ['abilities', /abilit|power|skill|prowess|intelligence|technique|fighting|combat|equipment|weapon|magic|quirk|jutsu|devil fruit|possessions|attributes/i],
      ['relations', /relationship|family|allies|enemies|friends/i], ['facts', /trivia|facts/i],
      ['backstory', /history|biograph|background|story|plot|synopsis|early life|past|overview|arc\b/i],
    ],
    world: [
      ['premise', /premise|plot|synopsis|overview|summary|story|setting/i], ['rules', /power|magic|system|technolog|abilit|world|universe|law|society|culture/i],
      ['look', /art style|animation|visual/i], ['history', /history|timeline|background/i], ['facts', /trivia/i],
    ],
  };
  const topicOf = (kind, path) => {
    const hit = t => TOPICS[kind].find(([, re]) => re.test(t))?.[0] || '', own = path[path.length - 1];
    if (path.some(t => SKIP.test(t))) return '';
    // "Biography > Personality" is personality, but "Abilities > Overview" is abilities
    if (path.length > 1 && /^(physical )?(appearance|description)|^personality|^relationships?|^weakness|^trivia/i.test(own)) return hit(own);
    for (const t of path) { const k = hit(t); if (k) return k; }
    return '';
  };
  const clip = (s, n) => { s = tidy(s); if (s.length <= n) return s; const c = s.slice(0, n), at = Math.max(c.lastIndexOf('. '), c.lastIndexOf('.\n')); return at > n * .4 ? c.slice(0, at + 1) : c.slice(0, c.lastIndexOf(' ')) + '…'; };
  const firstLine = s => (tidy(s).match(/^.{30,220}?[.!?](?=\s|$)/s) || [clip(s, 200)])[0].replace(/\s+/g, ' ');

  async function get(api, params, signal) {
    const u = new URL(api);
    for (const [k, v] of Object.entries({ format: 'json', formatversion: 2, origin: '*', ...params })) u.searchParams.set(k, v);
    let j;
    try { const r = await fetch(u, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) throw 0; j = await r.json(); }
    catch (e) { if (signal?.aborted) throw { code: 'cancelled' }; throw { msg: `${u.hostname} didn’t answer. Check your connection, or open the page yourself, copy its text and paste it under More options.` }; }
    if (j.error) throw { code: 'wiki', msg: j.error.code === 'missingtitle' ? 'That wiki has no page with that name. Paste the link to the exact page.' : `${u.hostname} wouldn’t share that page.` };
    return j;
  }

  /* ---- finding the page ---- */
  function fromLink(q) {
    let u; try { u = new URL(q.trim()); } catch { return null; }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    const m = u.pathname.match(/^(.*?)\/wiki\/(.+)$/), root = 'https://' + u.hostname.replace(/\.m\.wikipedia/, '.wikipedia'), wp = /\.wikipedia\.org$/.test(u.hostname);
    let page = ''; try { page = decodeURIComponent(m?.[2] || '').replace(/_/g, ' '); } catch { page = m?.[2] || ''; }
    return { api: root + (wp ? '/w/api.php' : (m ? m[1] : '') + '/api.php'), page, wp };
  }
  const WD = 'https://www.wikidata.org/w/api.php';
  async function fromName(q, kind, signal) {
    const cut = q.lastIndexOf(','), name = (kind === 'char' && cut > 0 ? q.slice(0, cut) : q).trim(), series = kind === 'char' && cut > 0 ? q.slice(cut + 1).trim() : '';
    let real = false;
    for (const extra of [' haswbstatement:P6262', '']) {                     // P6262 = "Fandom article ID"
      const s = await get(WD, { action: 'query', list: 'search', srsearch: name + (series ? ' ' + series : '') + extra, srlimit: 8 }, signal);
      const ids = s.query.search.map(x => x.title).filter(t => /^Q\d+$/.test(t)); if (!ids.length) continue;
      const e = await get(WD, { action: 'wbgetentities', ids: ids.join('|'), props: 'labels|descriptions|aliases|claims|sitelinks', languages: 'en', sitefilter: 'enwiki' }, signal);
      const best = ids.map((id, i) => {
        const x = e.entities[id] || {}, label = (x.labels?.en?.value || '').toLowerCase(), d = (x.descriptions?.en?.value || '').toLowerCase(), n = name.toLowerCase();
        const alias = arr(x.aliases?.en).some(a => a.value.toLowerCase() === n), claim = p => arr(x.claims?.[p]).map(c => c.mainsnak?.datavalue?.value);
        const human = claim('P31').some(v => v?.id === 'Q5'), fan = claim('P6262').find(v => /^[a-z0-9-]+:.+/.test(v)), wp = x.sitelinks?.enwiki?.title;
        let score = (label === n ? 6 : alias ? 5 : label.includes(n) ? 2 : 0) - i * .3;
        if (kind === 'char') score += /character|fictional|protagonist|superhero|villain/.test(d) ? 3 : -3;
        else score += (/series|anime|manga|film|game|novel|franchise|universe|show|comic|book|fiction/.test(d) ? 3 : 0) - (/character|episode|season|chapter|soundtrack|album/.test(d) ? 5 : 0);
        if (series && d.includes(series.toLowerCase())) score += 5;
        if (human) { if (label === n && !i) real = true; score = -9; }
        return { score: fan || wp ? score : -9, fan, wp, desc: x.descriptions?.en?.value || '' };
      }).sort((a, b) => b.score - a.score)[0];
      if (best?.score >= 5) {
        if (best.fan) { const k = best.fan.indexOf(':'); return { api: `https://${best.fan.slice(0, k)}.fandom.com/api.php`, page: best.fan.slice(k + 1).replace(/_/g, ' '), desc: best.desc }; }
        return { api: 'https://en.wikipedia.org/w/api.php', page: best.wp, wp: true, desc: best.desc };
      }
    }
    throw { msg: real ? 'That looks like a real person. This app is for fictional characters only.' : `I couldn’t find “${q}” on a wiki. Add where they’re from, like “Nami, One Piece”, or paste the wiki link.` };
  }
  async function isRealPerson(at, signal) {                                  // only Wikipedia mixes real and made-up people
    if (!at.wp) return false;
    const p = (await get(at.api, { action: 'query', prop: 'pageprops', titles: at.page, redirects: 1 }, signal)).query?.pages?.[0], id = p?.pageprops?.wikibase_item;
    if (!id) return false;
    const e = await get(WD, { action: 'wbgetentities', ids: id, props: 'claims' }, signal);
    return arr(e.entities[id]?.claims?.P31).some(c => c.mainsnak?.datavalue?.value?.id === 'Q5');
  }

  /* ---- reading the page ---- */
  function readHtml(html, title, under = []) {
    const doc = new DOMParser().parseFromString(html, 'text/html'), root = doc.querySelector('.mw-parser-output') || doc.body, text = n => n.textContent.replace(/\s+/g, ' ').trim();
    root.querySelectorAll('script,style,sup.reference,.reference,.mw-editsection,.noprint,.mw-empty-elt').forEach(n => n.remove());
    const info = [];
    root.querySelectorAll('.portable-infobox .pi-data').forEach(n => { const l = n.querySelector('.pi-data-label'), v = n.querySelector('.pi-data-value'); if (!l || !v) return; v.querySelectorAll('li,br,p,div,hr').forEach(b => { b.before('; '); b.after('; '); }); info.push({ about: text(l), text: text(v).replace(/( ?; ?)+/g, '; ').replace(/^; |; $/g, '') }); });
    if (!info.length) root.querySelectorAll('table.infobox tr').forEach(n => { const l = n.querySelector('th'), v = n.querySelector('td'); if (l && v) info.push({ about: text(l), text: text(v) }); });
    const links = [...root.querySelectorAll('a[href*="/wiki/"]')].filter(a => !a.closest('aside,table')).map(a => { try { return decodeURIComponent(a.getAttribute('href').split('/wiki/')[1].split('#')[0]).replace(/_/g, ' '); } catch { return ''; } });
    root.querySelectorAll('aside,table,figure,nav,.gallery,.wikia-gallery,.toc,#toc,.navbox,#icons,.references,.mw-references-wrap,.reflist,.hatnote,.wds-tabs__wrapper,.thumb,.quote,blockquote,.notice,.ambox,.mbox,.messagebox,.notification,.tabs,.spoiler').forEach(n => n.remove());
    root.querySelectorAll('dl').forEach(n => { if (/^(this article|for (the|other|an?)\b|main article|see also|not to be confused)/i.test(text(n))) n.remove(); });
    const secs = [{ path: [...under], text: '' }]; let h2 = '';
    (function walk(n) {
      for (const c of n.childNodes) {
        if (c.nodeType === 3) { secs[secs.length - 1].text += c.data.replace(/\s+/g, ' '); continue; }
        if (c.nodeType !== 1) continue;
        if (/^H[2-5]$/.test(c.tagName)) { const t = text(c).replace(/\[.*?\]/g, ''); if (c.tagName === 'H2') h2 = t; secs.push({ path: c.tagName === 'H2' ? [...under, t] : [...under, h2, t].filter(Boolean), text: '' }); continue; }
        const block = /^(P|LI|DIV|DD|DT|BR|UL|OL|SECTION)$/.test(c.tagName), s = secs[secs.length - 1];
        if (block && s.text && !s.text.endsWith('\n')) s.text += '\n';
        walk(c);
        const e = secs[secs.length - 1]; if (block && e.text && !e.text.endsWith('\n')) e.text += '\n';
      }
    })(root);
    secs.forEach(s => s.text = s.text.replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim());
    const intro = secs.shift().text.split('\n').filter(l => !/^(this (article|page|section|character)\b.{0,60}\b(may|is|needs?|requires?|contains?|has been)\b.*(clean|stub|expan|spoiler|quality|revis|incomplete|edit|update|protected)|please (revise|help)|spoiler|you can help)/i.test(l.trim())).join('\n')
      .replace(/ ?\((?:[^()]|\([^()]*\))*[\u3040-\u30ff\u4e00-\u9fff](?:[^()]|\([^()]*\))*\)/g, '').trim();
    return { title, intro, secs: secs.filter(s => s.text), info, links };
  }
  const pageUrl = (at, t) => at.api.replace(/\/(w\/)?api\.php$/, '') + '/wiki/' + encodeURIComponent(t.replace(/ /g, '_')).replace(/%2F/g, '/').replace(/%3A/g, ':');
  async function read(at, page, signal, section, under) {
    const p = (await get(at.api, { action: 'parse', page, prop: 'text', redirects: 1, disablelimitreport: 1, ...(section === undefined ? {} : { section }) }, signal)).parse;
    return { ...readHtml(p.text, p.title, under), url: pageUrl(at, p.title) };
  }
  // Pasted text: a short line that names a known topic counts as a heading.
  function readPlain(raw) {
    const secs = [{ path: [], text: '' }], known = t => SKIP.test(t) || [...TOPICS.char, ...TOPICS.world].some(([, re]) => re.test(t));
    const info = []; let title = '';
    for (const line of raw.split('\n')) { const kv = line.trim().replace(/^[*#•\-\s]+|\*\*/g, '').match(/^([\p{L} /&']{2,28})\s*[:：]\s*(.+)$/u);
      if (kv) { if (/^(full |character )?name$/i.test(kv[1])) title = kv[2]; else if (known(kv[1]) && kv[2].length > 40) secs.push({ path: [kv[1]], text: kv[2] + '\n' }); else info.push({ about: kv[1], text: kv[2] }); continue; }
      const t = line.trim().replace(/\[(edit.*?|\d+)\]/gi, ''); if (t && t.length < 42 && t.split(/\s+/).length < 6 && !/[.!?,:;]$/.test(t) && known(t)) secs.push({ path: [t], text: '' }); else if (t) secs[secs.length - 1].text += t + '\n'; }
    return { title, intro: secs.shift().text.trim(), secs: secs.filter(s => s.text), info, links: [], url: '' };
  }

  /* ---- sorting it into a card ---- */
  function ageOf(info) {
    const v = info.filter(i => /^age\b/i.test(i.about)).map(i => i.text).join(' ').replace(/\(.*?\)/g, ' '), n = (v.match(/\b\d{1,5}\b/g) || []).map(Number);
    return !n.length ? 'unclear' : n.every(x => x >= 18) ? 'adult' : n.every(x => x < 18) ? 'minor' : 'unclear';
  }
  const PAL = ['#d9654f', '#4f9bd0', '#5fae86', '#d6a23f', '#a87bc4', '#dd7396', '#48afa6', '#c08a5a'];
  const PLACE = { sea: /\b(sea|ocean|pirate|ship|sail|island)s?\b/gi, space: /\b(space|planet|galax\w+|starship|alien)s?\b/gi, castle: /\b(castle|king|queen|knight|kingdom|royal|throne)s?\b/gi, forest: /\b(forest|jungle|woods)\b/gi, hall: /\b(school|academy|student|classroom)s?\b/gi, city: /\b(city|police|detective|street|gang)s?\b/gi, village: /\b(village|clan|ninja|farm)s?\b/gi, snow: /\b(snow|ice|frozen|winter)\b/gi, desert: /\b(desert|sand)\b/gi, fire: /\b(fire|flame|hell|war|battle)s?\b/gi, ruins: /\b(ruins|ancient|tomb|apocalyp\w+)\b/gi };
  const feel = (name, text) => ({ color: PAL[Math.floor(rng(name)() * PAL.length)], time: 'dusk', scene: Object.entries(PLACE).map(([k, re]) => [k, (text.match(re) || []).length]).sort((a, b) => b[1] - a[1])[0][0] });
  const spread = (list, total) => { const each = Math.max(260, Math.floor(total / Math.max(1, list.length))); return clip(list.map(s => (s.path.length > 1 ? s.path[s.path.length - 1] + ': ' : '') + clip(s.text, each)).join('\n\n'), total); };
  const REL = /famil|allies|enem|love|partner|spouse|parent|father|mother|sibling|brother|sister|child|friend|relative|master|student/i, DULL = /appearance|kanji|r[oō]maji|status|manga|anime|voice|actor|portray|played by|episode|chapter|debut|created|latest|seiyuu|image/i;

  const genderOf = (info, text) => {
    const g = info.find(i => /^(gender|sex|pronouns?)\b/i.test(i.about))?.text.split(';')[0]; if (g) return clip(g, 40);
    const n = re => (text.slice(0, 9000).match(re) || []).length, m = n(/\b(he|him|his)\b/gi), f = n(/\b(she|her|hers)\b/gi);
    return m > f * 2 && m > 4 ? 'Male' : f > m * 2 && f > 4 ? 'Female' : '';
  };
  function sortChar(pages) {
    const all = pages.flatMap(p => p.secs), by = k => all.filter(s => topicOf('char', s.path) === k), p = pages[0], infoOf = (...res) => res.map(re => p.info.find(i => re.test(i.about))?.text).find(Boolean) || '';
    const subs = by('relations').filter(s => s.path.length > 1), rel = subs.map(s => ({ name: s.path[s.path.length - 1], feel: clip(s.text, 520) }));
    return {
      name: p.title.replace(/\s*\(.*?\)$/, ''), role: clip(infoOf(/occupation|profession|\bjob\b/i, /position|title|\brole\b/i, /affiliation|species|race/i).split(';')[0], 60), tagline: firstLine(p.intro), age: ageOf(p.info), gender: genderOf(p.info, all.map(s => s.text).join(' ')),
      looks: spread(by('looks'), 2600), personality: spread(by('personality'), 6000), voice: spread(by('voice'), 1500), abilities: spread(by('abilities'), 5200), limits: spread(by('limits'), 1500),
      backstory: [clip(p.intro, 2500), spread(by('backstory'), 8500)].filter(Boolean).join('\n\n'),
      relations: (rel.length ? rel : by('relations').map(s => ({ name: s.path[0], feel: clip(s.text, 1200) }))).slice(0, 16).concat(p.info.filter(i => REL.test(i.about)).map(i => ({ name: i.about, feel: clip(i.text, 300) }))),
      facts: p.info.filter(i => !REL.test(i.about) && !DULL.test(i.about)).slice(0, 16).map(i => ({ about: i.about, text: clip(i.text, 200) })).concat(by('facts').flatMap(s => s.text.split('\n')).filter(t => t.length > 25 && !/\bpoll|ranked|\bvoice|actor|fanbook|author|episode|chapter|kanji|japanese|translat|:$/i.test(t)).slice(0, 10).map(t => ({ about: 'Trivia', text: clip(t, 260) }))),
      ...feel(p.title, pages.map(x => x.intro + x.secs.map(s => s.text).join(' ')).join(' ')),
    };
  }
  const batch = async (list, n, fn) => { const out = []; for (let i = 0; i < list.length; i += n) out.push(...await Promise.all(list.slice(i, i + n).map(x => fn(x).catch(e => { if (e?.code === 'cancelled') throw e; return null; })))); return out.filter(Boolean); };
  // The longest pages in a category are the ones that matter most to the story.
  async function top(at, names, n, signal) {
    for (const c of names) {
      const j = await get(at.api, { action: 'query', generator: 'categorymembers', gcmtitle: 'Category:' + c, gcmnamespace: 0, gcmlimit: 500, prop: 'info' }, signal), l = arr(j.query?.pages).filter(p => !/\/|^(list|timeline|category) of|geography|^map of|characters$|gallery/i.test(p.title) && p.length > 900);
      if (l.length > 2) return l.sort((a, b) => b.length - a.length).slice(0, n).map(p => p.title);
    }
    return [];
  }

  const person = (p, url) => { const c = sortChar([p]); return { name: c.name, role: clip(c.role || firstLine(p.intro), 160), personality: clip(c.personality || p.intro, 620), voice: clip(c.voice, 200), age: c.age, color: c.color, url }; };
  // Who does this page talk about most? Count its links, then keep the ones the wiki files under characters.
  async function around(at, self, links, signal) {
    const n = {}; for (const l of links) if (!/^(file|category|template|user|special|chapter|episode|wikipedia)\b|\//i.test(l) && l !== self) n[l] = (n[l] || 0) + 1;
    const top = Object.keys(n).sort((a, b) => n[b] - n[a]).slice(0, 50); if (!top.length) return [];
    try {
      const j = await get(at.api, { action: 'query', prop: 'categories', titles: top.join('|'), redirects: 1, cllimit: 500, clcategories: ['Characters', 'Main characters', 'Major characters', 'Supporting characters', 'Main Characters', 'Supporting Characters', 'Male characters', 'Female characters', 'Male Characters', 'Female Characters', 'Males', 'Females', 'Male', 'Female', 'Individuals', 'Protagonists', 'Antagonists'].map(c => 'Category:' + c).join('|') }, signal);
      const to = Object.fromEntries(arr(j.query?.redirects).map(x => [x.from, x.to])), ok = new Set(arr(j.query?.pages).filter(p => p.categories?.length).map(p => p.title));
      const pick = [...new Set(top.map(t => to[t] || t))].filter(t => ok.has(t) && t !== self).slice(0, 8);
      return (await batch(pick, 4, t => read(at, t, signal))).map(p => person(p, p.url));
    } catch (e) { if (e?.code === 'cancelled') throw e; return []; }            // the card is still good without them
  }

  async function card(o, step, signal) {
    const stamp = (at, pages) => pages.filter(p => p.url).map(p => ({ url: p.url, title: `${p.title}, ${at.wp ? 'Wikipedia' : at.site || 'wiki'}` }));
    if (o.paste) { const p = readPlain(o.paste); p.title = o.q || p.title || 'New character'; const d = o.kind === 'char' ? sortChar([p]) : sortWorld(p, [], [], []); return { ...d, name: p.title, sources: [] }; }
    step('Finding the right page…', 8);
    const at = fromLink(o.q) || await fromName(o.q, o.kind, signal);
    if (await isRealPerson(at, signal)) throw { msg: 'That looks like a real person. This app is for fictional characters only.' };
    if (!at.wp) at.site = (await get(at.api, { action: 'query', meta: 'siteinfo' }, signal)).query.general.sitename;
    const series = (at.site || '').replace(/\s*(wiki|fandom|database|encyclopedia|\|).*$/i, '').trim();
    if (o.kind === 'char') {
      if (!at.page) throw { msg: 'That link goes to a whole wiki. Paste the character’s own page, or build it as a world.' };
      step(`Reading ${at.page}…`, 30);
      const main = await read(at, at.page, signal), base = main.title.toLowerCase(), first = base.split(' ')[0];
      const kids = arr((await get(at.api, { action: 'query', list: 'allpages', apprefix: main.title + '/', aplimit: 30 }, signal)).query?.allpages).map(p => p.title);
      const more = [...new Set([...kids, ...main.links])].filter(l => { const t = l.toLowerCase(); return t !== base && !/^(file|category|template|user|special):/i.test(l) && (t.startsWith(base + '/') || ((t.startsWith(first) || t.startsWith(base)) && /('s|’s) |relationships|history of/.test(t))) && topicOf('char', [l.split('/').pop()]) && !/gallery|image|quotes/i.test(t); }).slice(0, 6);
      if (more.length) step('Reading the rest of their pages…', 60);
      const extra = await batch(more, 3, l => read(at, l, signal, undefined, [l.split('/').pop()]));
      for (const x of extra) if (x.intro) x.secs.unshift({ path: [more.find(l => l.toLowerCase() === x.title.toLowerCase())?.split('/').pop() || x.title], text: x.intro });
      const d = sortChar([main, ...extra]);
      if (!d.personality && !d.backstory) throw { msg: 'That page has almost nothing on it. Try a different link.' };
      let circle = [];
      if (!at.wp) { step('Meeting the people around them…', 78); circle = await around(at, main.title, [main, ...extra].flatMap(p => p.links), signal); }
      return { ...d, circle, series: at.wp ? (at.desc || '') : series, sources: stamp(at, [main, ...extra]) };
    }
    step(`Reading ${at.page || at.site}…`, 14);
    const main = at.page ? await read(at, at.page, signal) : { title: series || 'World', intro: '', secs: [], info: [], links: [], url: '' };
    let cast = [], places = [], groups = [];
    if (!at.wp) {
      step('Finding who and what matters most…', 28);
      const [c, p, g] = [await top(at, ['Main characters', 'Major characters', 'Protagonists', 'Characters'], 6, signal), await top(at, ['Locations', 'Places', 'Settings', 'Cities', 'Countries'], 8, signal), await top(at, ['Organizations', 'Factions', 'Groups', 'Organisations', 'Clans'], 6, signal)];
      const all = [...new Set([...c, ...await top(at, ['Characters'], 14, signal)])].slice(0, 12);
      step('Meeting the cast…', 45); cast = await batch(all, 4, t => read(at, t, signal));
      step('Walking through the places…', 78); places = await batch(p, 4, t => read(at, t, signal, 0)); groups = await batch(g, 4, t => read(at, t, signal, 0));
    }
    const d = sortWorld(main, cast, places, groups, at);
    if (!d.premise && !d.cast.length) throw { msg: 'There wasn’t enough on that page to build a world. Try the series’ own Fandom page.' };
    return { ...d, name: series || main.title.replace(/\s*\(.*?\)$/, ''), series: '', sources: stamp(at, [main, ...cast, ...places, ...groups]) };
  }
  function sortWorld(m, cast, places, groups, at) {
    const by = k => m.secs.filter(s => topicOf('world', s.path) === k), brief = p => ({ name: p.title, text: clip(p.intro, 420) });
    return {
      name: m.title, tagline: firstLine(m.intro), premise: [clip(m.intro, 1800), spread(by('premise'), 4500)].filter(Boolean).join('\n\n'), rules: spread(by('rules'), 4200), look: spread(by('look'), 900),
      history: by('history').slice(0, 10).map(s => ({ text: (s.path.length > 1 ? s.path[s.path.length - 1] + ': ' : '') + clip(s.text, 420) })),
      cast: cast.map(p => person(p, at ? p.url : '')),
      places: places.map(brief).filter(x => x.text), groups: groups.map(brief).filter(x => x.text),
      facts: m.info.filter(i => !DULL.test(i.about)).slice(0, 8).map(i => ({ about: i.about, text: clip(i.text, 200) })).concat(by('facts').flatMap(s => s.text.split('\n')).filter(t => t.length > 25).slice(0, 8).map(t => ({ about: 'Trivia', text: clip(t, 260) }))),
      ...feel(m.title, m.intro + m.secs.map(s => s.text).join(' ') + places.map(p => p.intro).join(' ')),
    };
  }
  return { card, fromLink, readHtml, readPlain, ageOf, topicOf };
})();
