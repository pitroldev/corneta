// The pretend chat every demo shares. Nothing typed here is stored or sent anywhere.

export const CHAT_IDS = ["kick", "youtube", "twitch"] as const;

export type ChatId = (typeof CHAT_IDS)[number];

export interface Person {
  name: string;
  platform: ChatId;
  color: string;
}

export interface ChatScript {
  people: readonly Person[];
  you: string;
  idle: readonly string[];
  reply: readonly string[];
}

export interface ChatLine extends Person {
  id: number;
  text: string;
  mine?: boolean;
}

export const MESSAGE_LIMIT = 40;

/** Deals every message before repeating one, and never lets the same people talk in a row. */
export class Crowd {
  private readonly piles = new Map<string, string[]>();
  private readonly recent: string[] = [];
  private last: ChatId | null = null;

  constructor(
    private readonly script: ChatScript,
    private readonly random: () => number = Math.random,
    private id = 100,
  ) {}

  private deal(kind: "idle" | "reply") {
    let pile = this.piles.get(kind);
    if (!pile?.length) {
      pile = [...this.script[kind]];
      for (let i = pile.length - 1; i > 0; i--) {
        const j = Math.floor(this.random() * (i + 1));
        [pile[i], pile[j]] = [pile[j], pile[i]];
      }
      this.piles.set(kind, pile);
    }
    return pile.pop() ?? "";
  }

  next(kind: "idle" | "reply" = "idle"): ChatLine {
    const ready = this.script.people.filter(
      ({ name, platform }) =>
        platform !== this.last && !this.recent.includes(name),
    );
    const person = ready[Math.floor(this.random() * ready.length)];
    this.last = person.platform;
    this.recent.push(person.name);
    if (this.recent.length > 4) this.recent.shift();
    return { ...person, id: this.id++, text: this.deal(kind) };
  }

  /** What the visitor wrote, or nothing when it was blank. */
  mine(text: string): ChatLine | null {
    const clean = text.replace(/\s+/g, " ").trim().slice(0, MESSAGE_LIMIT);
    if (!clean) return null;
    return {
      id: this.id++,
      name: this.script.you,
      platform: "twitch",
      color: "#ffb323",
      text: clean,
      mine: true,
    };
  }
}
