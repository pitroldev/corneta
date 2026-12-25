import type { ReplayChatGap, ReplayChatMessage, SessionSample } from "./types";

export interface ClipSignal {
  t: number;
  kind: "requests" | "reactions" | "activity";
  count: number;
  score: number;
}

const SECOND = 1000;
const WINDOW = 10 * SECOND;
const BASELINE = 90 * SECOND;
const STEP = 2 * SECOND;
const REQUEST =
  /^(?:!clip(?:a|e)?\b|clip[!. ]*$)|\b(?:clippa+|clipa+|clipem|clip it|clip this|someone clip|faz um clipe|corta essa|clipea(?:lo|la)?|clipeen(?:lo|la)?|(?:haz|hagan|saca|saquen) (?:un )?clip)\b/iu;
const REACTION =
  /\b(?:k{3,}|(?:ha){2,}h*|(?:rs){2,}|jaja(?:ja|j)+|lmao+|rofl|lol+|pog(?:gers|champ)?|omg+|wtf+|wow+|uau+|mds+|meu deus|caraca+|nossa+|eita+|brabo+|insano+|que isso|nao acredito|que jogada|no way|let'?s go+|incredible|amazing|xd+|vamo{2,}s*|dios mio|increible|impresionante|no puede ser|no lo puedo creer|no ma(?:nches|mes)|que jugada|que locura|madre mia)\b|[😂🤣😱🤯🔥👏💀😮😲🙌]/iu;
const BOT =
  /^(?:nightbot|streamelements|streamlabs|moobot|fossabot|wizebot|botrix)$/i;

type Eligible = (candidate: ClipSignal) => boolean;

// Nearby peaks compete for one slot, even when the strongest happens late in the stream.
function strongest(candidates: ClipSignal[], eligible?: Eligible) {
  const selected: ClipSignal[] = [];
  for (const peak of candidates.sort(
    (a, b) => b.score - a.score || a.t - b.t,
  )) {
    if (
      selected.every((other) => Math.abs(other.t - peak.t) >= 90 * SECOND) &&
      (!eligible || eligible(peak))
    )
      selected.push(peak);
    if (selected.length === 5) break;
  }
  return selected;
}

interface Reaction {
  t: number;
  author: string;
  first: boolean;
  phrase?: string;
}

/** Use one vote per participant in a sliding window. Never export chat text or author identifiers. */
export function reactionPeaks(
  messages: readonly ReplayChatMessage[],
  gaps: readonly ReplayChatGap[],
  eligible?: Eligible,
): ClipSignal[] {
  const responses: Reaction[] = [];
  const candidates: ClipSignal[] = [];
  const participants = new Map<string, number>();
  const requests = new Map<string, number>();
  const phrases = new Set<string>();
  let left = 0;
  let baseline = 0;
  let background = 0;
  let gap = 0;
  let resume = -Infinity;
  for (const message of messages) {
    if (message.deleted || message.sys || !Number.isFinite(message.t)) continue;
    const name = message.a.trim().toLowerCase();
    if (!name || BOT.test(name)) continue;
    const text = message.m
      .slice(0, 512)
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .trim();
    if (!text || /https?:\/\/|www\./i.test(text)) continue;
    if (/^[!/]/.test(text) && !/^!clip(?:a|e)?\b/i.test(text)) continue;
    const request =
      REQUEST.test(text) && !/\b(?:nao|no|dont|don't)\s+clip/i.test(text);
    if (!request && !REACTION.test(text)) continue;
    const { t } = message;
    while (gap < gaps.length && gaps[gap].from <= t) {
      resume = Math.max(resume, gaps[gap++].t);
    }
    if (t < resume) continue;
    const author = message.p + ":" + name;
    while (
      left < responses.length &&
      (responses[left].t <= t - WINDOW || responses[left].t < resume)
    ) {
      const prior = responses[left++];
      if (prior.phrase) phrases.delete(prior.phrase);
      if (prior.first) background++;
      if (participants.get(prior.author) === prior.t)
        participants.delete(prior.author);
      if (requests.get(prior.author) === prior.t) requests.delete(prior.author);
    }
    while (
      baseline < left &&
      (responses[baseline].t <= t - WINDOW - BASELINE ||
        responses[baseline].t < resume)
    ) {
      if (responses[baseline++].first) background--;
    }
    // Long identical chants can contain reaction emotes even when the scene is unrelated.
    const phrase =
      text.length >= 24 ? text.toLowerCase().replace(/\s+/g, " ") : undefined;
    if (phrase) {
      if (phrases.has(phrase)) continue;
      phrases.add(phrase);
    }
    // Count a regular once per ten-second baseline bucket, even if they never stop posting.
    const previous = participants.get(author);
    responses.push({
      t,
      author,
      phrase,
      first: previous == null || previous < t - (t % WINDOW),
    });
    participants.set(author, t);
    if (request) requests.set(author, t);
    const people = participants.size;
    const wanted = requests.size;
    const elapsed = t - Math.max(messages[0].t, resume);
    if (wanted < 2 && (people < 4 || elapsed < 30 * SECOND)) continue;
    const measured = Math.max(WINDOW, Math.min(BASELINE, elapsed - WINDOW));
    const expected = (background * WINDOW) / measured;
    const lift = (people - expected) / Math.sqrt(expected + 1);
    if (wanted < 2 && (lift < 3 || people < expected * 1.7)) continue;
    candidates.push({
      t,
      kind: wanted >= 2 ? "requests" : "reactions",
      count: wanted >= 2 ? wanted : people,
      score: Math.max(0, lift) + Math.min(6, wanted * 2) + Math.log2(people),
    });
  }
  return strongest(candidates, eligible);
}

/** Without a saved chat, require sustained volume across several independent samples. */
export function activityPeaks(
  samples: readonly SessionSample[],
  eligible?: Eligible,
): ClipSignal[] {
  const candidates: ClipSignal[] = [];
  let start = 0;
  let left = 0;
  let baseline = 0;
  let background = 0;
  for (let i = 0; i < samples.length; i++) {
    const { t, chat } = samples[i];
    const dt = i ? t - samples[i - 1].t : STEP;
    if (
      chat == null ||
      !Number.isSafeInteger(chat) ||
      chat < 0 ||
      dt < SECOND ||
      dt > 3 * STEP
    ) {
      start = left = baseline = i + 1;
      background = 0;
      continue;
    }
    while (left < i && samples[left].t <= t - WINDOW)
      background += samples[left++].chat!;
    while (baseline < left && samples[baseline].t <= t - WINDOW - BASELINE)
      background -= samples[baseline++].chat!;
    if (t - samples[start].t < 40 * SECOND) continue;
    let count = 0;
    let active = 0;
    let largest = 0;
    for (let j = left; j <= i; j++) {
      const n = samples[j].chat!;
      count += n;
      if (n) active++;
      largest = Math.max(largest, n);
    }
    if (count < 12 || active < 3 || largest > count * 0.6) continue;
    const expected =
      (background * WINDOW) / (samples[left].t - samples[baseline].t);
    const lift = (count - expected) / Math.sqrt(expected + 1);
    if (lift < 4 || count < expected * 3) continue;
    // A lasting change in chat speed is weak evidence of a specific scene.
    let after = 0;
    let observed = 0;
    for (
      let j = i + 1;
      j < samples.length && samples[j].t <= t + 3 * WINDOW;
      j++
    ) {
      const next = samples[j];
      const elapsed = next.t - samples[j - 1].t;
      if (next.chat == null || elapsed < SECOND || elapsed > 3 * STEP) break;
      if (next.t <= t + WINDOW) continue;
      after += next.chat;
      observed += elapsed;
    }
    if (observed >= WINDOW && (after * WINDOW) / observed > count * 0.6)
      continue;
    candidates.push({ t, kind: "activity", count, score: lift });
  }
  return strongest(candidates, eligible);
}
