import { cpus } from "node:os";
import { groupQuestions } from "../src/lib/chatQuestions";
import { parseChatSession } from "../src/lib/report";
import type { ChatMessage } from "../src/lib/types";

function measure(name: string, warmup: number, runs: number, run: () => void) {
  const times: number[] = [];
  for (let i = 0; i < warmup + runs; i++) {
    const start = performance.now();
    run();
    if (i >= warmup) times.push(performance.now() - start);
  }
  times.sort((a, b) => a - b);
  const ms = (p: number) => times[Math.ceil(runs * p) - 1].toFixed(4);
  console.log(`${name} (${runs} runs) p50 ${ms(0.5)} ms, p95 ${ms(0.95)} ms`);
}

console.log(process.version, cpus()[0]?.model);
const empty = new Set<string>();
const warmup = 1000;
const runs = 3000;
const retained = 400;
const arrivals = 3;
const length = retained + arrivals * (warmup + runs - 1);
const messages = Array.from({ length }, (_, i): ChatMessage => {
  const text = i % 10 ? `Great round ${i}` : `When is round ${i % 70}?`;
  return {
    id: String(i),
    platform: "twitch",
    source: "main",
    author: `viewer${i % 213}`,
    text,
    fragments: [{ kind: "text", text }],
    badges: [],
    ts: i * 100,
  };
});
let end = retained;
measure("Group 400 messages with 3 new per refresh", warmup, runs, () => {
  const batch = messages.slice(end - retained, end);
  end += arrivals;
  const groups = groupQuestions(
    batch,
    batch[retained - 1].ts,
    null,
    empty,
    empty,
  );
  if (groups.length !== 7) throw new Error("Unexpected question groups");
});

const lines = Array.from({ length: 100_000 }, (_, i) =>
  JSON.stringify({
    t: i * 100,
    p: "twitch",
    s: "main",
    a: `viewer${i % 1000}`,
    u: String(i % 1000),
    i: String(i),
    m: `Great round ${i}`,
  }),
);
for (const moderated of [false, true]) {
  if (moderated)
    lines.push(
      JSON.stringify({
        t: 10_000_000,
        moderation: {
          platform: "twitch",
          source: "main",
          scope: "user",
          authorId: "42",
          author: "viewer42",
        },
      }),
    );
  const raw = new TextEncoder().encode(lines.join("\n")).buffer;
  const label = moderated ? "one user removal" : "no removals";
  measure(`Parse 100,000 replay messages (${label})`, 5, 25, () => {
    const { messages } = parseChatSession(raw);
    if (messages.length !== 100_000 || !!messages[42].deleted !== moderated)
      throw new Error("Unexpected replay messages");
  });
}
