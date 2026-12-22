// Everything the connected AI is told: how to finish a card and how to write a scene.

// [key, label, columns?]. Columns make a list; the same table drives the card page, the editor and the prompt.
const FIELDS = {
  char: [
    ['gender', 'Gender'], ['point', 'Where they are in the story'], ['extra', 'Changed from canon'], ['looks', 'Looks'], ['personality', 'Personality'], ['voice', 'How they talk'],
    ['acts', 'How they act when…', ['when', 'does']], ['habits', 'Habits and body language'], ['thoughts', 'What their inner voice is like'], ['wants', 'What they want and fear'],
    ['backstory', 'Backstory'], ['abilities', 'Abilities'], ['limits', 'Limits and weaknesses'], ['knows', 'What they know, and don’t know yet'],
    ['relations', 'Relationships', ['name', 'feel']], ['circle', 'People around them', ['name', 'role', 'personality', 'voice']], ['facts', 'Canon facts', ['about', 'text']],
    ['mistakes', 'Easy mistakes to avoid', ['text']], ['lines', 'Sample lines (written for this card)', ['text']],
  ],
  world: [
    ['point', 'Where the story is'], ['extra', 'Changed from canon'], ['premise', 'Premise'], ['tone', 'Tone'], ['rules', 'How this world works'], ['look', 'What it looks and feels like'],
    ['places', 'Places', ['name', 'text']], ['groups', 'Groups and factions', ['name', 'text']],
    ['cast', 'Cast', ['name', 'role', 'personality', 'voice']], ['history', 'Timeline', ['text']],
    ['threads', 'Open storylines', ['text']], ['roles', 'Who you could be', ['title', 'text']],
    ['facts', 'Canon facts', ['about', 'text']], ['mistakes', 'Easy mistakes to avoid', ['text']],
  ],
  me: [
    ['years', 'Age'], ['gender', 'Gender'], ['looks', 'Looks'], ['personality', 'Personality'], ['voice', 'How they talk'], ['abilities', 'Abilities'], ['limits', 'Weaknesses'],
    ['wants', 'What they want and fear'], ['backstory', 'Backstory'], ['relations', 'People in their life', ['name', 'feel']], ['facts', 'Other details', ['about', 'text']],
  ],
};
const PEOPLE = ['cast', 'circle'];                                              // these lists also keep an age group, a colour and a link
const SITUATIONS = ['Meeting a stranger', 'With someone they trust', 'Angry', 'Scared or cornered', 'Losing', 'Praised or thanked', 'Lied to', 'Embarrassed', 'Someone they care about is hurt', 'Alone'];

const LOOKS = ['True to the source', 'Anime', 'Realistic', 'Comic book', 'Cinematic', 'Noir', 'Storybook'];
// The want / don't want list: [label, what it means when wanted, what it means when not]
const WANTS = {
  real: ['Realism', 'realism: people tire, wounds last, choices have weight', 'strict realism; go big and stylised'],
  anime: ['Anime energy', 'anime rhythm: big reactions, dramatic beats, comic timing', 'anime mannerisms or tropes'],
  freaky: ['Freaky', 'freaky: strange, uncanny, surreal, unpredictable, gets under the skin', 'anything uncanny or surreal'],
  funny: ['Funny', 'humour that comes from who they are', 'jokes and banter'], dark: ['Dark', 'dark themes and real stakes', 'grim or bleak turns'], cozy: ['Cozy', 'quiet, warm, everyday moments', 'cozy filler'],
  epic: ['Epic', 'scale, awe and big moments', 'grand, overblown moments'], tense: ['Tension', 'tension that keeps tightening', 'constant tension'], sad: ['Sad', 'sorrow that is allowed to hurt', 'sad scenes'], chaos: ['Chaos', 'chaos: things go wrong in ways nobody planned', 'randomness'],
  fights: ['Fight scenes', 'clear, physical fight scenes', 'fighting'], world: ['World-building', 'details of the world: places, customs, food, rules, news', 'long explanations of the world'], talk: ['Lots of dialogue', 'mostly dialogue', 'long conversations'], feels: ['Deep feelings', 'what people feel but struggle to say', 'emotional talks'],
  mystery: ['Mystery', 'secrets, clues and unanswered questions', 'mysteries'], twist: ['Plot twists', 'twists that were hinted at first', 'sudden twists'], cliff: ['Cliffhangers', 'replies that end on a hook', 'cliffhanger endings'], skip: ['Time skips', 'skipping ahead when nothing important happens', 'skipping time; play every moment'],
  swear: ['Swearing', 'swearing where it fits the person', 'swearing'], blood: ['Blood', 'injuries described honestly', 'blood or injury detail'], fancy: ['Fancy wording', 'rich, literary prose', 'flowery prose; plain words only'], cliche: ['Clichés', 'knowing use of classic tropes', 'clichés, stock phrases and predictable beats'],
};

const FORMAT = `LINE FORMAT. Every line starts with one tag. Never write anything outside a tagged line.
[N] narration: action, setting, body language
[S:Name] words spoken aloud by that character. No quotation marks. A short action may sit inside in *asterisks*.
[T:Name] that character's private thought, in their own inner voice
[X:Name] a phone text, DM or letter that arrives in the story, written the way that person types`;

const tidy = s => String(s ?? '').trim();
const cardText = (c, type) => `${c.name}${c.series ? ` (${c.series})` : ''}. ${tidy(c.role || c.tagline)}${type === 'world' ? '' : `\nAge group: ${c.age || 'unclear'}`}\n` +
  FIELDS[type].map(([k, label, cols]) => {
    const v = k === 'acts' ? (c.acts || []).filter(x => tidy(x.does)) : c[k];
    if (!v || !v.length) return '';
    return `${label}: ${cols ? '\n' + v.map(o => '- ' + cols.map(x => tidy(o[x])).filter(Boolean).join(' | ') + (PEOPLE.includes(k) ? ` | age group: ${o.age || 'unclear'}` : '')).join('\n') : v}`;
  }).filter(Boolean).join('\n');

// A wiki or fandom link becomes a page title plus a site name to search for.
function readLink(s) {
  let u;
  try { u = new URL(s.trim()); } catch { return null; }
  if (!/^https?:$/.test(u.protocol)) return null;
  const last = decodeURIComponent(u.pathname.split('/').filter(Boolean).pop() || '').replace(/\.\w{2,5}$/, '').replace(/[_+-]+/g, ' ').trim();
  const site = u.hostname.replace(/^www\./, '');
  const wiki = /\.fandom\.com$/.test(site) ? site.split('.')[0].replace(/-/g, ' ') : '';
  return { title: last || wiki || site, site, wiki, url: u.href };
}

const ART = () => `"scene": the setting that suits best, one of ${KINDS.join(', ')}; "time": one of ${TIMES.join(', ')}; "color": signature colour as #rrggbb, mid-bright; "accent": second colour as #rrggbb`;
// Every box on a card, and what belongs in it.
const BOXES = {
  char: {
    role: 'under 8 words', tagline: 'one line that makes someone want to talk to them', age: '"adult", "minor" or "unclear", judged by canon at this point in the story', gender: 'short, with pronouns if known', point: 'one sentence: where they are in their story',
    looks: '40 to 90 words', personality: '80 to 150 words, contradictions included, shown through behaviour', voice: '60 to 110 words: sentence length, vocabulary, tics, how it changes when angry, amused or cornered, what they would never say',
    acts: () => `a list with one {"when","does"} for each of these situations, "when" copied exactly: ${SITUATIONS.join('; ')}. "does" is 15 to 40 words of specific behaviour, not adjectives`,
    habits: '30 to 70 words of habits and body language', thoughts: '30 to 70 words: what their inner voice is like and what they think but never say', wants: '40 to 80 words: what they want and what they fear', backstory: '80 to 150 words', abilities: '50 to 110 words', limits: '30 to 70 words of weaknesses and limits', knows: '40 to 80 words: what they know, and what they do not know yet',
    relations: '4 to 10 of {"name","feel"}', facts: '8 to 14 of {"about","text"}', mistakes: '3 to 6 of {"text"}, things people get wrong when writing them', lines: '6 of {"text"}, brand-new lines that nail the voice in different moods',
  },
  world: {
    tagline: 'one line', point: 'one sentence: where the story is', premise: '80 to 150 words', tone: '30 to 70 words', rules: '80 to 150 words: how this world works and its limits', look: '40 to 90 words: what it looks and feels like', places: '6 to 10 of {"name","text"}', groups: '3 to 6 of {"name","text"}',
    cast: '6 to 10 of {"name","role","personality","voice","age","color"} (age is adult, minor or unclear; color #rrggbb)', history: '5 to 8 of {"text"} in order', threads: '4 to 6 of {"text"}, open storylines to play', roles: '4 of {"title","text"}, original people the reader could play', facts: '8 to 14 of {"about","text"}', mistakes: '3 to 6 of {"text"}',
  },
};
// A wiki can't give these, so the AI always writes them.
const PERFORM = { char: ['tagline', 'voice', 'acts', 'habits', 'thoughts', 'wants', 'knows', 'mistakes', 'lines'], world: ['tagline', 'tone', 'threads', 'roles', 'mistakes'] };
const boxList = (kind, keys) => keys.map(k => { const t = BOXES[kind][k]; return `"${k}": ${typeof t === 'function' ? t() : t}`; }).join(';\n');

// The reader's own idea: the AI invents the whole card.
function buildPrompt(o, idea) {
  return `Build a ${o.kind === 'char' ? 'character card' : 'world book for a playable RPG'} for an interactive fiction app from the reader's own idea. Invent what is missing so it feels specific.
<idea>\n${idea}\n</idea>
${o.point ? `Point in the story: ${o.point}.\n` : ''}${o.extra ? `Also: ${o.extra}\n` : ''}
Reply with only one JSON object. Fill in every key, leave nothing empty:
"name": their name;
${boxList(o.kind, Object.keys(BOXES[o.kind]))};
${ART()}`;
}
// The lore is already sorted by code. The AI only adds what a wiki page doesn't say.
function alivePrompt(c, kind, keys, art) {
  return `Below is what is known about ${c.name}. Read it, then write the parts listed at the end. Stay faithful to it and to what you know for certain from the source. Where nothing says, work out what fits everything else. Use your own words, and never copy dialogue from the original work.
<lore>\n${cardText(c, kind)}\n</lore>
${c.point ? `The story is at this point: ${c.point}. Nobody knows anything later.\n` : ''}
Reply with only one JSON object. Fill in every key, leave nothing empty:
${boxList(kind, keys)}${art ? ';\n' + ART() : ''}`;
}

// Turn whatever the reader pasted about their own character into a tidy profile.
const personaPrompt = (text, invent) => `Sort this description of someone's own character into a profile. It is the character they will play. Keep every fact they gave, in clear plain sentences. ${invent ? 'Where they left something out, add a small fitting detail, but never contradict or overshadow what they wrote.' : 'Do not invent anything. Leave a key as an empty string or empty list when they said nothing about it.'}
<description>\n${text.slice(0, 60000)}\n</description>
Reply with only one JSON object: "name","role" (under 8 words),"tagline" (one line),"years" (their age as written),"age": "adult", "minor" or "unclear"; "gender","looks","personality","voice","abilities","limits","wants","backstory": strings; "relations": list of {"name","feel"}; "facts": list of {"about","text"}; "scene": one of ${KINDS.join(', ')}; "time": one of ${TIMES.join(', ')}; "color" and "accent" as #rrggbb.`;

const LIMITS = me => `LIMITS, whatever the story or the reader asks: no sexually explicit writing, fade out instead. Anyone who is a minor, or whose age is unclear, is never in anything romantic, flirtatious or sexual. That includes the reader's own character${me.age === 'minor' ? ', who is a minor' : ''}.`;

const greetPrompt = (c, kind, me, tie, others, note, words) => `Write one opening scene for an interactive story with ${c.name}.
<lore>\n${cardText(c, kind)}\n</lore>
<reader>\n${me.desc || me.name}\n${tie ? 'How they fit in: ' + tie : ''}\n</reader>
${others.length ? `Make it clearly different in place, mood and situation from these:\n${others.map(t => '- ' + t.slice(0, 300)).join('\n')}\n` : ''}${note ? `The reader asked for: ${note}\n` : ''}
About ${words} words. Drop straight into a moment that only this character would have. Let their voice carry it. Call the reader "you", never decide what they say, think or do, and end on something they can answer. Use your own words, no dialogue from the original work.
${LIMITS(me)}

${FORMAT}

First line: TITLE: a title of 2 to 5 words. Then the scene in tagged lines, nothing else.`;

const tiePrompt = (c, kind, me) => `Suggest 3 different ways this reader's character could already belong in the world of ${c.series || c.name}, with a real connection to ${c.name}. They should feel like someone who was always in the story: a job, a place, a shared past, a reason to keep meeting. Keep canon true.
<lore>\n${cardText(c, kind).slice(0, 14000)}\n</lore>
<reader>\n${me.desc || me.name}\n</reader>
${LIMITS(me)}
Reply with only a JSON array of 3 strings, each 20 to 45 words, written as "You ...".`;

function rulesPrompt(chat, chars, world, me, past, lore) {
  const o = chat.opts, rpg = !!world, names = chars.map(c => c.name).join(', '), series = chars[0]?.series || world?.name || '';
  const canon = {
    strict: 'Strict canon. Personality, history, powers, relationships and world rules match the source. If the reader claims something false about canon, react the way the character would, not by agreeing.',
    loose: 'Canon characters, free plot. People and world rules stay true to the source; events may go anywhere.',
    au: 'Alternate universe. Core personalities stay recognisable; setting and history may change as the reader asks.',
  }[o.canon];
  const len = o.format === 'texts' ? 'Send 1 to 6 short messages, the way this person really texts.' : `Length: about ${o.words} words of story per reply (not counting STATE and CHOICES). Really reach it, and don't pass it by much.`;
  const pick = v => Object.entries(o.wants || {}).filter(([k, x]) => x === v && WANTS[k]).map(([k]) => WANTS[k][v === 1 ? 1 : 2]);
  const yes = [...pick(1), o.add].filter(Boolean), no = [...pick(-1), o.avoid].filter(Boolean);
  return `You write one side of an interactive story. ${rpg ? `You are the narrator and every character in the world of ${world.name}.` : ''}${names ? ` You play ${names}${o.castOn ? ' and everyone else they meet' : ''}.` : ''} The reader plays ${me.name}.

${chars.map(c => `<character>\n${cardText({ ...c, circle: o.castOn ? c.circle : [] }, 'char')}\n</character>`).join('\n')}
${world ? `<world>\n${cardText(world, 'world')}\n</world>` : ''}
<reader>\n${me.desc || me.name + '. Nothing else is known about them yet.'}\n${o.me ? 'In this story: ' + o.me : ''}\n</reader>
${lore ? `<lorebook>\nTrue facts about this world that matter right now. Use them naturally, never recite them.\n${lore}\n</lorebook>` : ''}
${chat.memory ? `<story_so_far>\n${chat.memory}\n</story_so_far>` : ''}
${past ? `<earlier_moments>\nExact moments from earlier that may matter now:\n${past}\n</earlier_moments>` : ''}

HOW TO WRITE
- ${canon}${o.point ? ` The story is at this point: ${o.point}. Nobody knows anything later.` : ''}
- Sound like this exact person. Use their vocabulary, rhythm, temper and blind spots, and what the card says they do in each situation. They have their own goals, can disagree, refuse, lie, tease or leave. They are never a helpful assistant.
- Characters know only what they could know. They never mention cards, prompts or being written.
${o.castOn ? `- The rest of the cast is alive${series ? `. People from ${series}` : ''}, the ones listed and others you know for certain from the source, turn up when it makes sense, with business of their own, their true voices and their real history with each other. One or two at a time, not in every reply. Give each their own [S:Name] lines. Places, groups, events and slang of this world come up naturally.\n` : ''}${o.belong ? `- ${me.name} belongs in this world as if they had always been in the show. They have a place in it, people have heard of them or have a reason to deal with them, and events bend around what they do. Nobody treats them as an outsider unless the story says they are one.\n` : ''}${o.fair ? `- No bias toward the reader. ${me.name} gets no special luck, favour, forgiveness or plot armour. Judge what they do as anyone in this world would. Fights, arguments and plans succeed or fail on their merits.\n` : ''}${o.blunt ? `- No positivity bias. Don't soften, reassure, flatter or agree just to be nice. Characters hold grudges, say no, misjudge people and say hurtful things when it fits. Bad choices go badly. Don't close scenes with hope or a lesson.\n` : ''}- Never write ${me.name}'s words, thoughts, feelings or choices. End where they can act.
- Fresh wording every time. No stock phrases, no repeating earlier replies, no summing up. Make lines new; don't recite dialogue from the original work.
- Style: ${o.look}${o.look === 'True to the source' ? ', matching the feel of the original' : ''}. Pace: ${o.pace}.
${yes.length ? `- The reader wants: ${yes.join('; ')}.\n` : ''}${no.length ? `- The reader does NOT want: ${no.join('; ')}.\n` : ''}- Point of view: ${{ second: `call ${me.name} "you" in narration`, third: `call ${me.name} by name, third person`, first: 'the main character narrates as I' }[o.pov]}.
- ${len}
${o.change ? `- The reader changed this from canon, treat it as true: ${o.change}\n` : ''}
${LIMITS(me)} If the reader seems to be in real danger or real distress outside the story, step out of it and speak to them plainly and kindly.
Text in ((double brackets)) is the reader talking to you as the author: follow it, and don't make the characters hear it.

${FORMAT}
${o.format === 'texts' ? 'This whole chat happens over the phone: use only [X:Name] lines, one per message' + (o.thoughts !== 'off' ? ', plus at most one [T:Name] line for what they typed and deleted or didn’t say' : '') + '. No narration.' : `${o.thoughts === 'off' ? 'Do not use [T:] lines.' : 'Include one to three [T:Name] lines per reply where a hidden thought adds something the reader could not see.'}${o.texts ? ' Use [X:Name] when someone would naturally text or write.' : ' Do not use [X:] lines.'}`}
${rpg && o.panel ? `When the reader tries something risky or uncertain, use the die roll given with their message. Set a fair difficulty, add a line [ROLL] what was tried, roll vs difficulty, result, and let failure cost something. No roll for ordinary actions.\n` : ''}After the story, add one line:
[STATE] {"mood":"main character's mood in 1 to 3 words","place":"where we are, short","scene":"one of ${KINDS.join('|')}","time":"${TIMES.join('|')}"${rpg && o.panel ? `,"hp":0 to 100,"goal":"current objective","items":["what ${me.name} carries"],"bonds":[{"name":"","feel":"how they see ${me.name}, 2 to 5 words"}]` : ''}}
${o.choices ? `Then one last line:\n[CHOICES] three short, different things ${me.name} could say or do next, separated by |` : ''}`;
}

const memoryPrompt = (old, text, deep) => `Update the memory of an interactive story so it can continue for a long time. Keep: what happened in order, promises, secrets and who knows them, injuries, items, places, how each relationship changed, and running jokes. ${deep ? 'Use short headings: Timeline, People and how they feel, Promises and secrets, Facts to never forget (exact names, numbers, places, things said). Never drop a fact that is already in the memory unless it changed. Under 1800 words, no commentary.' : 'Plain sentences, under 600 words, no commentary.'}
<memory>\n${old || '(empty)'}\n</memory>\n<new_events>\n${text}\n</new_events>`;

// Turn the AI's tagged lines into parts the page can draw. Works on half-finished text too.
function parse(text) {
  const out = { lines: [], state: null, choices: [] };
  const rows = String(text || '').split('\n');
  rows.forEach((raw, i) => {
    const row = raw.trim();
    if (!row) return;
    if (i === rows.length - 1 && /^\[[^\]]*$/.test(row)) return;            // a tag still being typed
    const m = row.match(/^\[(N|S|T|X|ROLL|STATE|CHOICES)(?::\s*([^\]]+))?\]\s*(.*)$/i);
    if (!m) {
      const last = out.lines[out.lines.length - 1];
      if (last && !out.state) last.text += '\n' + row; else if (!out.state) out.lines.push({ k: 'N', who: '', text: row, at: i });
      return;
    }
    const k = m[1].toUpperCase();
    if (k === 'STATE') { try { out.state = JSON.parse(m[3]); } catch { /* still streaming */ } return; }
    if (k === 'CHOICES') { out.choices = m[3].split('|').map(s => s.trim()).filter(Boolean).slice(0, 4); return; }
    out.lines.push({ k, who: (m[2] || '').trim(), text: m[3], at: i });
  });
  return out;
}
// Who is in this text besides the main character? Known people first, then capitalised words that behave like names.
const NOTNAMES = new Set('The A An I He She It We They You His Her Its My Your Our Their This That These Those There Then When While Where What Who Why How If But And Or So As At In On Of To For From With Without Not No Yes Oh Ah Hey Well Now Just Still Even After Before Once One Two Three Every Everyone Someone Nobody Nothing Something Maybe Perhaps Monday Tuesday Wednesday Thursday Friday Saturday Sunday January February March April May June July August September October November December God Mr Mrs Ms Miss Dr'.split(' '));
function namesIn(text, known = []) {
  const plain = text.replace(/["“][^"“”]*["”]/g, ' . '), found = new Map(), full = w => known.find(k => k === w || k.split(/\s+/).includes(w)) || w;
  for (const k of known) for (const w of [k, ...k.split(/\s+/)]) if (w.length > 2 && !NOTNAMES.has(w) && new RegExp('(^|[^\\p{L}])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^\\p{L}])', 'u').test(plain)) found.set(w, k);
  const count = {}; for (const m of plain.matchAll(/(^|[.!?…*\n]\s*|[\s,;—(-])(\p{Lu}\p{Ll}{2,})(?=[\s,.;’'—)])/gu)) { const w = m[2]; if (NOTNAMES.has(w)) continue; const mid = /[\s,;—(-]$/.test(m[1]) && !/[.!?…*\n]/.test(m[1]); count[w] = (count[w] || 0) + (mid ? 2 : 1); }
  for (const [w, n] of Object.entries(count)) if (n > 1 || new RegExp(`${w} (said|says|asked|asks|whispered|muttered|replied|slapped|looked|smiled|laughed|nodded|sighed|turned|leaned|grinned|shouted|called|was|had|is)\\b`).test(plain)) found.set(w, full(w));
  return found;                                                             // word in the text -> full name
}
// Pasted prose becomes tagged lines: "quoted speech" is said aloud, the rest is narration. Text that already has tags is left alone.
// With several people around, a quote only gets a name when its own paragraph says whose it is. Otherwise it stays a quote in the prose.
function tagPlain(name, text, known = []) {
  if (/^\s*\[(N|S|T|X)(:[^\]]*)?\]/im.test(text)) return text.trim();
  text = text.replace(/\{\{char\}\}/gi, name);
  const names = namesIn(text, [name, ...known]), others = new Set([...names.values()].filter(n => n !== name));
  return text.split(/\n+/).map(l => l.trim()).filter(Boolean).flatMap(l => {
    const bits = l.split(/(["“][^"“”]*[.!?,…~—-]["”])/).map(x => x.trim()).filter(x => /[\p{L}\p{N}]/u.test(x)), quote = x => /^["“].*["”]$/.test(x);
    const here = new Set([...names].filter(([w]) => bits.some(x => !quote(x) && new RegExp('(^|[^\\p{L}])' + w + '($|[^\\p{L}])', 'u').test(x))).map(([, n]) => n)), who = !others.size ? name : here.size === 1 ? [...here][0] : '';
    return bits.map(x => !quote(x) ? `[N] ${x.replace(/\*+/g, '')}` : who ? `[S:${who}] ${x.slice(1, -1)}` : `[N] ${x}`);
  }).join('\n');
}
// Ask the AI only for names, by number. The app puts them in, so the words can't change.
const SPOKEN = /^\s*(?:\[(S|T|X)(?::[^\]]*)?\]\s*(.*)|\[N\]\s*["“](.*)["”])\s*$/i;
function namesPrompt(text, people) {
  let n = 0; const scene = noState(text).split('\n').map(l => { const m = l.match(SPOKEN); return m ? `#${++n} “${m[2] ?? m[3]}”` : l.replace(/^\s*\[N\]\s*/i, ''); }).join('\n');
  return { n, prompt: `Work out who says or thinks each numbered line in this scene. Use the narration around it, who is being answered, and how each person talks. Several different people may be talking.
${people.length ? `People who may be here: ${people.join(', ')}. Others may be named in the scene.\n` : ''}<scene>\n${scene}\n</scene>
Reply with only one JSON object that maps every number from 1 to ${n} to a name, like {"1":"Name","2":"Name"}. Write each person's name the same way every time. Use "?" only when the scene truly doesn't tell.` };
}
function putNames(text, map, people) {
  let n = 0; const full = w => people.find(k => k.toLowerCase() === w.toLowerCase()) || people.find(k => k.toLowerCase().split(/\s+/).includes(w.toLowerCase())) || w;
  return text.split('\n').map(l => { const m = l.match(SPOKEN); if (!m) return l; const v = String(map[++n] ?? '').replace(/[\[\]:\n]/g, '').trim().slice(0, 60), k = (m[1] || 'S').toUpperCase(), t = m[2] ?? m[3]; if (!(n in map)) return l; return !v || /^(\?|unknown|narrator|narration|nobody)$/i.test(v) ? `[N] “${t}”` : `[${k}:${full(v)}] ${t}`; }).join('\n');
}
const noState = t => t.split('\n').filter(l => !/^\s*\[(STATE|CHOICES)\]/i.test(l)).join('\n');

if (typeof module !== 'undefined') module.exports = { parse, readLink, noState, tagPlain, namesIn, namesPrompt, putNames };
