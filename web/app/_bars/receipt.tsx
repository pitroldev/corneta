"use client";

import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type SyntheticEvent,
} from "react";
import { flushSync } from "react-dom";
import { useCalm, useSeen } from "./hooks";

/** How long an item stays up before the bill goes on to the next one. */
const TURN = 3400;
/** Items a phone shows before the visitor asks for the others. */
const FIRST = 5;

/** Keeps to the items on screen: the marked one never scrolls away with the paper. */
const nearest = (item: number, shown: ReadonlySet<number>) =>
  [...shown].reduce(
    (best, i) =>
      best < 0 || Math.abs(i - item) < Math.abs(best - item) ? i : best,
    -1,
  );

export interface ReceiptCopy {
  shop: string;
  hint: string;
  /** Takes {n}. */
  more: string;
  zero: string;
  total: string;
  pay: string;
  nothing: string;
  /** Name and what it does. */
  items: readonly (readonly string[])[];
}

/** The bill and, on wide screens, what one of its items does in big letters beside it. */
export function Receipt({
  copy,
  children,
}: {
  copy: ReceiptCopy;
  children: ReactNode;
}) {
  const aside = useRef<HTMLParagraphElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const shown = useRef(new Set<number>());
  const [now, setNow] = useState(0);
  const [seen, setSeen] = useState(false);
  const [picked, setPicked] = useState(false);
  const [whole, setWhole] = useState(false);
  const calm = useCalm();

  useSeen(
    aside,
    (visible) => {
      setSeen(visible);
      if (!visible) setPicked(false);
    },
    "0px",
  );

  useEffect(() => {
    if (!seen) return;
    const rows = [...list.current!.children];
    const visible = shown.current;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, intersectionRatio } of entries) {
          const row = rows.indexOf(target);
          if (intersectionRatio > 0.98) visible.add(row);
          else visible.delete(row);
        }
        setNow((last) =>
          visible.size && !visible.has(last) ? nearest(last, visible) : last,
        );
      },
      { rootMargin: "-10% 0px 0px", threshold: 1 },
    );
    for (const row of rows) observer.observe(row);
    return () => {
      observer.disconnect();
      visible.clear();
    };
  }, [seen]);

  useEffect(() => {
    if (!seen || picked || calm) return;
    const timer = setInterval(() => {
      const rows = [...shown.current].sort((a, b) => a - b);
      setNow((last) => rows.find((i) => i > last) ?? rows[0] ?? last);
    }, TURN);
    return () => clearInterval(timer);
  }, [seen, picked, calm]);

  const unfold = () => {
    flushSync(() => setWhole(true));
    list
      .current!.querySelector<HTMLElement>("[data-extra] summary")!
      .focus({ preventScroll: true });
  };

  const pick = ({ target }: SyntheticEvent) => {
    const row = (target as Element).closest("li");
    if (!row) return;
    setNow([...list.current!.children].indexOf(row));
    setPicked(true);
  };

  const [name, text] = copy.items[now];
  return (
    <>
      <div className="b-price-copy">
        {children}
        {/* The same words are inside the item, for whoever listens to the page. */}
        <p ref={aside} className="b-item" aria-hidden="true">
          <span key={now}>
            <b>{name}</b>
            {text}
          </span>
        </p>
      </div>
      <div className="b-printer">
        <div className="b-paper" data-whole={whole || undefined}>
          <h3>{copy.shop}</h3>
          <p>{copy.hint}</p>
          <ul ref={list} role="list" onPointerOver={pick} onFocus={pick}>
            {copy.items.map(([name, text], i) => (
              <li
                key={name}
                data-now={i === now ? "" : undefined}
                data-extra={i < FIRST ? undefined : ""}
              >
                <details>
                  <summary>
                    <span>{name}</span>
                    <b>{copy.zero}</b>
                  </summary>
                  <p>{text}</p>
                </details>
              </li>
            ))}
          </ul>
          <button type="button" className="b-more" onClick={unfold}>
            <span>
              {copy.more.replace("{n}", String(copy.items.length - FIRST))}
            </span>
            <b>{copy.zero}</b>
          </button>
          <dl>
            <div>
              <dt>{copy.total}</dt>
              <dd>{copy.zero}</dd>
            </div>
            <div>
              <dt>{copy.pay}</dt>
              <dd>{copy.nothing}</dd>
            </div>
          </dl>
        </div>
      </div>
    </>
  );
}
