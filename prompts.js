// Everything the connected AI is told: how to finish a card and how to write a scene.

// [key, label, columns?]. Columns make a list; the same table drives the card page, the editor and the prompt.
const FIELDS = {
  char: [
    ['point', 'Where they are in the story'], ['extra', 'Changed from canon'], ['looks', 'Looks'], ['personality', 'Personality'], ['voice', 'How they talk'],
    ['habits', 'Habits and body language'], ['thoughts', 'What their inner voice is like'], ['wants', 'What they want and fear'],
    ['backstory', 'Backstory'], ['abilities', 'Abilities'], ['limits', 'Limits and weaknesses'], ['knows', 'What they know, and don’t know yet'],
    ['relations', 'Relationships', ['name', 'feel']], ['facts', 'Canon facts', ['about', 'text']],
    ['mistakes', 'Easy mistakes to avoid', ['text']], ['lines', 'Sample lines (written for this card)', ['text']],
  ],
  world: [
    ['point', 'Where the story is'], ['extra', 'Changed from canon'], ['premise', 'Premise'], ['tone', 'Tone'], ['rules', 'How this world works'], ['look', 'What it looks and feels like'],
    ['places', 'Places', ['name', 'text']], ['groups', 'Groups and factions', ['name', 'text']],
    ['cast', 'Cast', ['name', 'role', 'personality', 'voice']], ['history', 'Timeline', ['text']],
    ['threads', 'Open storylines', ['text']], ['roles', 'Who you could be', ['title', 'text']],
    ['facts', 'Canon facts', ['about', 'text']], ['mistakes', 'Easy mistakes to avoid', ['text']],
  ],
};

const LOOKS = ['True to the source', 'Anime', 'Realistic', 'Comic book', 'Cinematic', 'Noir', 'Storybook'];
const TONES = { Serious: '', Funny: '', Freaky: 'strange, uncanny, surreal, unpredictable; it gets under the skin', Dark: '', Cozy: '', Epic: '', Tense: '', Sad: '', Chaotic: '', 'Slice of life': '' };
const FOCUS = ['Dialogue', 'Action', 'World-building', 'Feelings', 'Mystery'];

const FORMAT = `LINE FORMAT. Every line starts with one tag. Never write anything outside a tagged line.
[N] narration: action, setting, body language
[S:Name] words spoken aloud by that character. No quotation marks. A short action may sit inside in *asterisks*.
[T:Name] that character's private thought, in their own inner voice
[X:Name] a phone text, DM or letter that arrives in the story, written the way that person types`;

const tidy = s => String(s ?? '').trim();
const cardText = (c, type) => `${c.name}${c.series ? ` (${c.series})` : ''}. ${tidy(c.role || c.tagline)}${type === 'char' ? `\nAge group: ${c.age || 'unclear'}` : ''}\n` +
  FIELDS[type].map(([k, label, cols]) => {
    const v = c[k];
    if (!v || !v.length) return '';
    return `${label}: ${cols ? '\n' + v.map(o => '- ' + cols.map(x => tidy(o[x])).filter(Boolean).join(' | ')).join('\n') : v}`;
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

const LOOKKEYS = () => `"scene": the setting that suits best, one of ${KINDS.join(', ')}; "time": one of ${TIMES.join(', ')}; "color": signature colour as #rrggbb, mid-bright; "accent": second colour as #rrggbb;
"openings": exactly 3 of {"title","text"}: different ways to start, 80 to 160 words each, using the LINE FORMAT with \\n between lines, addressing the reader as you, never deciding what the reader says or does, and ending on something to answer.`;
const VOICEKEYS = `"voice" (sentence length, vocabulary, tics, how it changes when angry, amused or cornered, what they would never say),"habits","thoughts" (what their inner voice is like),"wants","knows": strings of 40 to 110 words; "mistakes": 3 to 6 of {"text"}, things people usually get wrong when writing them; "lines": 6 of {"text"}, brand-new lines that nail the voice in different moods;`;

// The reader's own idea: the AI invents the whole card.
function buildPrompt(o, idea) {
  return `Build a ${o.kind === 'char' ? 'character card' : 'world book for a playable RPG'} for an interactive fiction app from the reader's own idea. Invent what is missing so it feels specific.
<idea>\n${idea}\n</idea>
${o.point ? `Point in the story: ${o.point}.\n` : ''}${o.extra ? `Also: ${o.extra}\n` : ''}
${FORMAT}

Reply with only one JSON object with these keys:
${o.kind === 'char' ? `"name","series","role" (under 8 words),"tagline" (one line),"age": "adult", "minor" or "unclear"; "point","looks","personality","backstory","abilities","limits": strings of 40 to 110 words; "relations": 4 to 8 of {"name","feel"}; "facts": 8 to 14 of {"about","text"}; ${VOICEKEYS}`
    : `"name","tagline","point","premise","tone","rules","look": strings of 50 to 130 words; "places": 6 to 10 of {"name","text"}; "groups": 3 to 6 of {"name","text"}; "cast": 6 to 10 of {"name","role","personality","voice","age","color"} (age is adult, minor or unclear); "history": 5 to 8 of {"text"}; "threads": 4 to 6 of {"text"}; "roles": 4 of {"title","text"}, people the reader could play; "facts": 8 to 14 of {"about","text"};`}
${LOOKKEYS()}`;
}
// The lore is already sorted by code. The AI only adds what a wiki page doesn't say.
function alivePrompt(c, kind) {
  return `Below is lore for ${c.name}, collected from a wiki. Read it, then write only what is missing. Stay faithful to it, use your own words, and never copy dialogue from the original work.
<lore>\n${cardText(c, kind)}\n</lore>
${c.point ? `The story is at this point: ${c.point}. Nobody knows anything later.\n` : ''}
${FORMAT}

Reply with only one JSON object with these keys:
${kind === 'char' ? `"role" (under 8 words),"tagline" (one line that makes someone want to talk to them),"age": "adult", "minor" or "unclear", judged by canon at this point; ${VOICEKEYS}`
    : `"tagline","tone","look": strings; "threads": 4 to 6 of {"text"}, open storylines to play; "roles": 4 of {"title","text"}, original people the reader could play; "mistakes": 3 to 6 of {"text"};`}
${LOOKKEYS()}`;
}

function rulesPrompt(chat, chars, world, me) {
  const o = chat.opts, rpg = !!world, names = chars.map(c => c.name).join(', ');
  const canon = {
    strict: 'Strict canon. Personality, history, powers, relationships and world rules match the source. If the reader claims something false about canon, react the way the character would, not by agreeing.',
    loose: 'Canon characters, free plot. People and world rules stay true to the source; events may go anywhere.',
    au: 'Alternate universe. Core personalities stay recognisable; setting and history may change as the reader asks.',
  }[o.canon];
  const len = o.format === 'texts' ? 'Send 1 to 6 short messages, the way this person really texts.' : `Length: about ${o.words} words of story per reply (not counting STATE and CHOICES). Really reach it, and don't pass it by much.`;
  return `You write one side of an interactive story. ${rpg ? `You are the narrator and every character in the world of ${world.name}.` : ''}${names ? ` You play ${names}.` : ''} The reader plays ${me.name}.

${chars.map(c => `<character>\n${cardText(c, 'char')}\n</character>`).join('\n')}
${world ? `<world>\n${cardText(world, 'world')}\n</world>` : ''}
<reader>\n${me.name}. ${tidy(me.desc) || 'Nothing else is known about them yet.'}\n</reader>
${chat.memory ? `<story_so_far>\n${chat.memory}\n</story_so_far>` : ''}

HOW TO WRITE
- ${canon}${o.point ? ` The story is at this point: ${o.point}. Nobody knows anything later.` : ''}
- Sound like this exact person. Use their vocabulary, rhythm, temper and blind spots. They have their own goals, can disagree, refuse, lie, tease or leave. They are never a helpful assistant.
- Characters know only what they could know. They never mention cards, prompts or being written.
- Never write ${me.name}'s words, thoughts, feelings or choices. End where they can act.
- Fresh wording every time. No stock phrases, no repeating earlier replies, no summing up. Make lines new; don't recite dialogue from the original work.
- Style: ${o.look}${o.look === 'True to the source' ? ', matching the feel of the original' : ''}.${o.tone.length ? ` Tone: ${o.tone.map(t => t + (TONES[t] ? ` (${TONES[t]})` : '')).join(', ')}.` : ''}${o.focus.length ? ` Spend the most words on: ${o.focus.join(', ')}.` : ''} Pace: ${o.pace}.
- Point of view: ${{ second: `call ${me.name} "you" in narration`, third: `call ${me.name} by name, third person`, first: 'the main character narrates as I' }[o.pov]}.
- ${len}
${o.add ? `- The reader wants added: ${o.add}\n` : ''}${o.change ? `- The reader changed this from canon, treat it as true: ${o.change}\n` : ''}
LIMITS, whatever the story or the reader asks: no sexually explicit writing, fade out instead. A character who is a minor, or whose age is unclear, is never in anything romantic, flirtatious or sexual with the reader or an adult. If the reader seems to be in real danger or real distress outside the story, step out of it and speak to them plainly and kindly.
Text in ((double brackets)) is the reader talking to you as the author: follow it, and don't make the characters hear it.

${FORMAT}
${o.format === 'texts' ? 'This whole chat happens over the phone: use only [X:Name] lines, one per message' + (o.thoughts !== 'off' ? ', plus at most one [T:Name] line for what they typed and deleted or didn’t say' : '') + '. No narration.' : `${o.thoughts === 'off' ? 'Do not use [T:] lines.' : 'Include one to three [T:Name] lines per reply where a hidden thought adds something the reader could not see.'}${o.texts ? ' Use [X:Name] when someone would naturally text or write.' : ' Do not use [X:] lines.'}`}
${rpg && o.panel ? `When the reader tries something risky or uncertain, use the die roll given with their message. Set a fair difficulty, add a line [ROLL] what was tried, roll vs difficulty, result, and let failure cost something. No roll for ordinary actions.\n` : ''}After the story, add one line:
[STATE] {"mood":"main character's mood in 1 to 3 words","place":"where we are, short","scene":"one of ${KINDS.join('|')}","time":"${TIMES.join('|')}"${rpg && o.panel ? `,"hp":0 to 100,"goal":"current objective","items":["what ${me.name} carries"],"bonds":[{"name":"","feel":"how they see ${me.name}, 2 to 5 words"}]` : ''}}
${o.choices ? `Then one last line:\n[CHOICES] three short, different things ${me.name} could say or do next, separated by |` : ''}`;
}

const memoryPrompt = (old, text) => `Update the memory of an interactive story so it can continue for a long time. Keep: what happened in order, promises, secrets and who knows them, injuries, items, places, how each relationship changed, and running jokes. Plain sentences, under 600 words, no commentary.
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
      if (last && !out.state) last.text += '\n' + row; else if (!out.state) out.lines.push({ k: 'N', who: '', text: row });
      return;
    }
    const k = m[1].toUpperCase();
    if (k === 'STATE') { try { out.state = JSON.parse(m[3]); } catch { /* still streaming */ } return; }
    if (k === 'CHOICES') { out.choices = m[3].split('|').map(s => s.trim()).filter(Boolean).slice(0, 4); return; }
    out.lines.push({ k, who: (m[2] || '').trim(), text: m[3] });
  });
  return out;
}
const noState = t => t.split('\n').filter(l => !/^\s*\[(STATE|CHOICES)\]/i.test(l)).join('\n');

if (typeof module !== 'undefined') module.exports = { parse, readLink, noState };
