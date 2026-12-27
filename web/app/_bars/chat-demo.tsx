"use client";

import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { SendHorizontal } from "lucide-react";
import { barOf, BARS, type BarId } from "./bars";
import {
  CHAT_IDS,
  Crowd,
  MESSAGE_LIMIT,
  type ChatId,
  type ChatLine,
  type ChatScript,
} from "./crowd";
import { useCalm, useSeen } from "./hooks";
import { Logo } from "./logo";
import { barStyle } from "./slots";

export interface ChatCopy {
  names: Record<BarId, string>;
  panel: string;
  field: string;
  hint: string;
  first: string;
  send: string;
  sent: string;
}

const KEEP = 32;
/** A message shows in its own chat for a moment before it leaves for the window. */
const LINGER = 240;
const FLIGHT = 520;

const colors = (id: ChatId) =>
  ({ "--c": barOf(id).color, "--m": barOf(id).mark }) as CSSProperties;

/** Flies a copy of `card` from where `from` is to where `to` is, and only then shows `to`. */
function fly(
  card: Element,
  from: Element,
  to: Element,
  sky: Element,
  wait: number,
) {
  const [a, b, o] = [from, to, sky].map((node) => node.getBoundingClientRect());
  const copy = card.cloneNode(true) as HTMLElement;
  copy.style.width = `${card.getBoundingClientRect().width}px`;
  sky.append(copy);
  to.animate([{ opacity: 0 }, { opacity: 0 }], wait + FLIGHT);
  copy
    .animate(
      [
        { translate: `${a.left - o.left}px ${a.top - o.top}px` },
        { translate: `${b.left - o.left}px ${b.top - o.top}px` },
      ],
      {
        duration: FLIGHT,
        delay: wait,
        easing: "cubic-bezier(.55,0,.15,1)",
        fill: "both",
      },
    )
    .finished.catch(() => {})
    .finally(() => copy.remove());
}

const rise = (list: Element, wait: number) => {
  const row = list.lastElementChild as HTMLElement;
  const gap = parseFloat(getComputedStyle(list).rowGap) || 0;
  list.animate(
    [{ translate: `0 ${row.offsetHeight + gap}px` }, { translate: "none" }],
    { duration: 220, delay: wait, easing: "ease-out", fill: "backwards" },
  );
};

/** Three separate chats, and the one window that reads and answers all of them. */
export function ChatDemo({
  copy,
  script,
  sample,
  children,
}: {
  copy: ChatCopy;
  script: ChatScript;
  /** What everything shows before the pretend chat starts, and without JavaScript. */
  sample: readonly ChatLine[];
  children: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const sky = useRef<HTMLDivElement>(null);
  const feed = useRef<HTMLUListElement>(null);
  const crowd = useRef<Crowd>(null);
  const answers = useRef(0);
  const shown = useRef(sample.at(-1)?.id);
  const [lines, setLines] = useState(sample);
  const [seen, setSeen] = useState(false);
  const [text, setText] = useState(copy.first);
  const [sent, setSent] = useState(false);
  const calm = useCalm();

  const add = (line: ChatLine) =>
    setLines((now) => [...now, line].slice(-KEEP));

  useSeen(root, setSeen, "-30% 0px");

  const speak = useEffectEvent(() => {
    crowd.current ??= new Crowd(script);
    if (answers.current > 0) {
      answers.current--;
      add(crowd.current.next("reply"));
    } else if (!calm) add(crowd.current.next());
  });

  useEffect(() => {
    if (!seen) return;
    let timer: ReturnType<typeof setTimeout>;
    const plan = () => {
      const wait = answers.current
        ? 420 + Math.random() * 340
        : 1000 + Math.random() * 900;
      timer = setTimeout(() => {
        speak();
        plan();
      }, wait);
    };
    plan();
    return () => clearTimeout(timer);
  }, [seen, sent]);

  useLayoutEffect(() => {
    const newest = lines.at(-1);
    const fresh = newest && newest.id !== shown.current;
    shown.current = newest?.id;
    // While the bars travel there is no column for a message to fly to or from.
    const away =
      document.documentElement.dataset.bars &&
      dock.current?.dataset.docked === undefined;
    if (!fresh || calm || away || !sky.current || !feed.current) return;
    const row = feed.current.lastElementChild!;
    const columns = CHAT_IDS.filter(
      (id) => newest.mine || id === newest.platform,
    ).map((id) => root.current!.querySelector(`[data-chat="${id}"]`)!);
    for (const [i, column] of columns.entries()) {
      const card = column.lastElementChild!;
      if (newest.mine) fly(card, row, card, sky.current, i * 60);
      else fly(card, card, row, sky.current, LINGER);
      rise(column, newest.mine ? FLIGHT + i * 60 : 0);
    }
    rise(feed.current, newest.mine ? 0 : LINGER + FLIGHT - 160);
  }, [lines, calm]);

  return (
    <div ref={root} className="b-chat">
      <div className="b-chat-title">{children}</div>
      <div
        ref={dock}
        className="b-chat-columns"
        data-dock="chat"
        data-face="flat"
        data-cap=""
      >
        {BARS.map((bar, i) => (
          <i key={bar.id} data-bar={bar.id} style={barStyle(bar, i)}>
            <span className="b-cap">
              <Logo id={bar.id} />
              <b>{copy.names[bar.id]}</b>
            </span>
          </i>
        ))}
        {CHAT_IDS.map((id) => (
          <ul key={id} role="list" data-chat={id} aria-label={copy.names[id]}>
            {lines
              .filter((line) => line.mine || line.platform === id)
              .slice(-9)
              .map((line) => (
                <li key={line.id} data-mine={line.mine || undefined}>
                  <b style={{ color: line.color }}>{line.name}</b>
                  {line.text}
                </li>
              ))}
          </ul>
        ))}
      </div>
      <div className="b-chat-window">
        <header>
          <h3>{copy.panel}</h3>
          {CHAT_IDS.map((id) => (
            <span key={id} className="b-tile" style={colors(id)}>
              <Logo id={id} />
            </span>
          ))}
        </header>
        <div className="b-chat-feed">
          <ul ref={feed} role="list">
            {lines.slice(-14).map((line) => (
              <li key={line.id} data-mine={line.mine || undefined}>
                {(line.mine ? CHAT_IDS : [line.platform]).map((id) => (
                  <span key={id} className="b-tile" style={colors(id)}>
                    <Logo id={id} />
                  </span>
                ))}
                <p>
                  <b style={{ color: line.color }}>{line.name}</b> {line.text}
                </p>
              </li>
            ))}
          </ul>
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            crowd.current ??= new Crowd(script);
            const line = crowd.current.mine(text);
            if (!line) return;
            answers.current = 4;
            add(line);
            setText("");
            setSent(true);
          }}
        >
          <input
            type="text"
            name="message"
            value={text}
            maxLength={MESSAGE_LIMIT}
            aria-label={copy.field}
            placeholder={copy.hint}
            autoComplete="off"
            enterKeyHint="send"
            onChange={(event) => {
              setText(event.target.value);
              setSent(false);
            }}
          />
          <button type="submit">
            <SendHorizontal aria-hidden="true" />
            {copy.send}
          </button>
        </form>
        <p role="status" className="sr-only">
          {sent && copy.sent}
        </p>
      </div>
      <div ref={sky} className="b-chat-sky" aria-hidden="true" />
    </div>
  );
}
