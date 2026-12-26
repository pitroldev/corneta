/** Pages to start from, each one showing something different that code can do. */
import type { Locale } from "../../../../lib/i18n/locale";
import { inLanguage } from "../../../../overlay/code/slots";
import type { Surface } from "../../../../overlay/look";
import type { CodePage } from "../../../../overlay/saved";

export interface Starter {
  id: string;
  html: string;
  css: string;
  js?: string;
}

const CHAT = [
  {
    id: "line",
    html: `<div class="line">
  {badges} <b>{name}</b> {message}
</div>`,
    css: `.line {
  padding: 0.3em 0.75em;
  border-left: 0.25em solid {color};
  border-radius: 0.35em;
  background: rgba(14, 11, 6, 0.8);
  color: #fff;
  animation: enter 0.25s ease-out;
}
.line b {
  color: {color};
}
.line[data-highlight] {
  outline: 0.12em solid {color1};
}
.leaving {
  animation: leave 0.3s ease-in forwards;
}

@keyframes enter {
  from {
    opacity: 0;
    transform: translateX(-1em);
  }
}
@keyframes leave {
  to {
    opacity: 0;
    transform: translateX(-1em);
  }
}`,
  },
  {
    id: "bubbles",
    html: `<div class="bubble">
  <i>{initial}</i>
  <p>
    <b>{name}</b>
    <span>{message}</span>
  </p>
</div>`,
    css: `body {
  width: min(27em, 100%);
}
.bubble {
  display: flex;
  align-items: flex-end;
  gap: 0.5em;
  max-width: 88%;
  animation: pop 0.4s cubic-bezier(0.2, 1.6, 0.4, 1);
  transform-origin: left bottom;
}
.bubble i {
  flex: none;
  display: grid;
  place-items: center;
  width: 1.9em;
  height: 1.9em;
  border: 0.12em solid #fff;
  border-radius: 50%;
  background: {color};
  color: #fff;
  font-style: normal;
  font-weight: 800;
  text-shadow: 0 0 0.2em rgba(0, 0, 0, 0.7);
}
.bubble p {
  margin: 0;
  padding: 0.5em 0.95em 0.55em;
  border-radius: 1.2em 1.2em 1.2em 0.25em;
  background: #fff;
  color: #1d1a26;
  box-shadow: 0 0.15em 0.6em rgba(0, 0, 0, 0.35);
}
.bubble b {
  display: table;
  padding: 0 0.6em;
  border-radius: 1em;
  background: {color};
  color: #fff;
  font-size: 0.72em;
  text-shadow: 0 0 0.25em rgba(0, 0, 0, 0.7);
}
.bubble.right {
  align-self: flex-end;
  flex-direction: row-reverse;
  transform-origin: right bottom;
}
.bubble.right p {
  border-radius: 1.2em 1.2em 0.25em 1.2em;
  background: #ffeec2;
}

@keyframes pop {
  from {
    opacity: 0;
    transform: scale(0.3);
  }
}`,
    js: `let right = false;

document.addEventListener("corneta", ({ detail }) => {
  if (detail.type !== "message") return;
  detail.element.classList.toggle("right", right);
  right = !right;
});`,
  },
  {
    id: "terminal",
    html: `<section class="terminal">
  <header>chat.exe</header>
  <main>
    <template>
      <p><b>{name}</b><i>:~$</i> {message}</p>
    </template>
  </main>
</section>`,
    css: `.terminal {
  width: min(27em, 100%);
  border: 0.12em solid #3cff8f;
  border-radius: 0.4em;
  overflow: hidden;
  background: rgba(3, 14, 8, 0.92);
  color: #b9ffd2;
  font-family: "Corneta JetBrains Mono", monospace;
  font-weight: 500;
  box-shadow: 0 0 1.6em rgba(60, 255, 143, 0.35);
}
.terminal header {
  padding: 0.2em 0.8em;
  background: #3cff8f;
  color: #03140a;
  font-size: 0.8em;
  font-weight: 800;
}
.terminal main {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  height: 14em;
  padding: 0.6em 0.8em;
  overflow: hidden;
}
.terminal p {
  margin: 0.1em 0;
  animation: enter 0.15s steps(3);
}
.terminal b {
  color: #3cff8f;
}
.terminal i {
  opacity: 0.6;
  font-style: normal;
}
.terminal p:last-of-type::after {
  content: "▋";
  margin-left: 0.2em;
  color: #3cff8f;
  animation: blink 1s steps(2, jump-none) infinite;
}

@keyframes enter {
  from {
    opacity: 0;
  }
}
@keyframes blink {
  to {
    opacity: 0;
  }
}`,
  },
  {
    id: "ticker",
    html: `<section class="ticker">
  <strong>[[live]]</strong>
  <main>
    <template>
      <p><b>{name}</b> {message}</p>
    </template>
  </main>
</section>`,
    css: `.ticker {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  display: flex;
  background: rgba(14, 11, 6, 0.92);
  border-top: 0.15em solid {color1};
  color: #fff;
  line-height: 2.2;
}
.ticker strong {
  padding: 0 1em;
  background: {color1};
  color: #14100a;
  font-weight: 900;
}
.ticker main {
  position: relative;
  flex: 1;
  display: flex;
  justify-content: flex-end;
  overflow: hidden;
  white-space: nowrap;
}
.ticker p {
  flex: none;
  margin: 0;
  padding: 0 1.2em;
  border-left: 0.12em solid rgba(255, 255, 255, 0.2);
  overflow: hidden;
  max-width: 60em;
  animation: arrive 0.9s ease-out;
}
.ticker b {
  margin-right: 0.3em;
  color: {color};
}

@keyframes arrive {
  from {
    max-width: 0;
    padding: 0;
    opacity: 0;
  }
}`,
  },
  {
    id: "notes",
    html: `<div class="note">
  <b>{name}</b>
  <p>{message}</p>
</div>`,
    css: `body {
  flex-flow: row wrap;
  place-content: flex-end flex-start;
  align-items: flex-end;
  gap: 0.5em;
}
.note {
  width: 8.5em;
  min-height: 5.4em;
  padding: 0.55em 0.7em 0.7em;
  background: var(--paper, #ffe27a);
  color: #2b2413;
  font-family: "Corneta Patrick Hand", cursive;
  font-weight: 400;
  line-height: 1.1;
  box-shadow: 0 0.4em 0.7em rgba(0, 0, 0, 0.4);
  transform: rotate(var(--tilt, -2deg));
  animation: stick 0.35s cubic-bezier(0.2, 1.5, 0.4, 1);
}
.note b {
  font-size: 0.85em;
  text-decoration: underline;
}
.note p {
  margin: 0.2em 0 0;
}

@keyframes stick {
  from {
    opacity: 0;
    transform: scale(1.8) rotate(12deg);
  }
}`,
    js: `const papers = ["#ffe27a", "#ffb3c7", "#a8e6cf", "#a7d8ff", "#ffcf9f"];
let last = 0;

document.addEventListener("corneta", ({ detail }) => {
  if (detail.type !== "message") return;
  const { style } = detail.element;
  style.setProperty("--paper", papers[last++ % papers.length]);
  style.setProperty("--tilt", (Math.random() * 10 - 5).toFixed(1) + "deg");
});`,
  },
  {
    id: "roles",
    html: `<div class="line">
  <b>{name}</b> {message}
</div>`,
    css: `.line {
  --sign: "";
  --back: #1a130c;
  --front: #fff;
  padding: 0.35em 0.8em;
  border-radius: 0.6em;
  background: var(--back);
  color: var(--front);
  animation: enter 0.3s ease-out;
}
.line b {
  color: {color};
}
.line b::before {
  content: var(--sign);
}
.line[data-role] b {
  color: inherit;
}
.line[data-role="host"] {
  --sign: "👑 ";
  --back: linear-gradient(90deg, #ff5a36, #ffb323);
  --front: #1f1200;
}
.line[data-role="mod"] {
  --sign: "🛡️ ";
  --back: #0f5132;
}
.line[data-role="vip"] {
  --sign: "💎 ";
  --back: #6b21a8;
}
.line[data-role="sub"] {
  --sign: "⭐ ";
  --back: #1e3a8a;
}
.line[data-role="new"] {
  --sign: "👋 ";
  --back: #fff;
  --front: #1a130c;
}

@keyframes enter {
  from {
    opacity: 0;
    transform: translateY(1em);
  }
}`,
  },
  {
    id: "rpg",
    html: `<div class="box">
  <b>{name}</b>
  <p>{message}</p>
</div>`,
    css: `.box {
  width: min(25em, 100%);
  padding: 0.5em 0.9em 0.6em;
  border: 0.18em solid #fff;
  border-radius: 0.5em;
  background: linear-gradient(#3347d1, #0d1250);
  box-shadow: 0 0 0 0.14em #0d1250;
  color: #fff;
  font-family: "Corneta Pixelify Sans", monospace;
  font-weight: 500;
  text-shadow: 0.08em 0.08em 0 #060a33;
  animation: open 0.25s steps(5);
}
.box b {
  color: #ffe27a;
}
.box p {
  margin: 0;
}
.box:last-of-type p::after {
  content: " ▼";
  font-size: 0.7em;
  animation: blink 1s steps(2, jump-none) infinite;
}

@keyframes open {
  from {
    transform: scaleY(0.05);
  }
}
@keyframes blink {
  to {
    opacity: 0;
  }
}`,
  },
] as const satisfies readonly Starter[];

const ALERTS = [
  {
    id: "poster",
    html: `<div class="poster">
  <div>{image}</div>
  <h1>{phrase}</h1>
  <p>{message}</p>
</div>`,
    css: `.poster {
  max-width: 26em;
  color: #fff;
  text-align: center;
  text-shadow: 0 0.06em 0 #000, 0 0 0.5em rgba(0, 0, 0, 0.8);
  animation: enter 0.6s cubic-bezier(0.2, 1.6, 0.4, 1);
}
.poster .picture {
  height: 6.5em;
  animation: swing 2.4s ease-in-out infinite;
}
.poster h1 {
  margin: 0.15em 0 0;
  font-family: "Corneta Anton", sans-serif;
  font-size: 2em;
  font-weight: 400;
  line-height: 1.1;
  text-transform: uppercase;
}
.poster h1 b {
  color: {color1};
  font-weight: 400;
}
.poster p {
  margin: 0.3em 0 0;
}
.leaving {
  animation: leave 0.3s ease-in forwards;
}

@keyframes enter {
  from {
    opacity: 0;
    transform: scale(0.2);
  }
}
@keyframes swing {
  50% {
    transform: translateY(-0.4em) rotate(4deg);
  }
}
@keyframes leave {
  to {
    opacity: 0;
    transform: scale(0.6);
  }
}`,
  },
  {
    id: "versus",
    html: `<div class="versus">
  <small>[[challenger]]</small>
  <h1>{name}</h1>
  <p>{phrase}</p>
</div>`,
    css: `.versus {
  position: fixed;
  left: 0;
  width: 100%;
  padding: 0.9em 0 1.1em;
  color: #fff;
  text-align: center;
  text-shadow: 0.06em 0.08em 0 rgba(0, 0, 0, 0.6);
}
.versus::before {
  content: "";
  position: absolute;
  inset: 0 -5%;
  z-index: -1;
  background: linear-gradient(90deg, {color1}, {color2});
  border: solid #fff;
  border-width: 0.18em 0;
  transform: skewY(-2deg);
  animation: band 0.3s ease-out;
}
.versus small {
  display: block;
  font-size: 1em;
  font-weight: 800;
  letter-spacing: 0.3em;
  text-transform: uppercase;
  animation: slam 0.3s 0.2s both;
}
.versus h1 {
  margin: 0;
  font-family: "Corneta Russo One", sans-serif;
  font-size: 3.4em;
  font-style: italic;
  font-weight: 400;
  line-height: 1.05;
  text-transform: uppercase;
  animation: slam 0.3s 0.35s both;
}
.versus p {
  margin: 0;
  animation: slam 0.3s 0.5s both;
}
.leaving {
  animation: leave 0.25s ease-in forwards;
}

@keyframes band {
  from {
    transform: skewY(-2deg) scaleX(0);
  }
}
@keyframes slam {
  from {
    opacity: 0;
    transform: scale(2.4);
  }
}
@keyframes leave {
  to {
    transform: translateX(100%);
  }
}`,
  },
  {
    id: "news",
    html: `<div class="news">
  <strong>[[breaking]]</strong>
  <section>
    <h1>{phrase}</h1>
    <p>{message}</p>
  </section>
</div>`,
    css: `.news {
  width: 27em;
  max-width: 100%;
  filter: drop-shadow(0 0.3em 0.6em rgba(0, 0, 0, 0.5));
}
.news strong {
  display: table;
  padding: 0.1em 0.8em;
  background: #d90429;
  color: #fff;
  font-weight: 900;
  letter-spacing: 0.08em;
  animation: unroll 0.3s ease-out both;
}
.news section {
  padding: 0.5em 0.9em 0.6em;
  border-bottom: 0.25em solid #d90429;
  background: #fff;
  color: #14100a;
  animation: unroll 0.5s 0.25s ease-out both;
}
.news h1 {
  margin: 0;
  font-family: "Corneta Oswald", sans-serif;
  font-size: 1.4em;
  font-weight: 700;
  line-height: 1.15;
  text-transform: uppercase;
}
.news p {
  margin: 0.2em 0 0;
  font-size: 0.8em;
}
.leaving {
  animation: roll 0.35s ease-in forwards;
}

@keyframes unroll {
  from {
    clip-path: inset(0 100% 0 0);
  }
  to {
    clip-path: inset(0);
  }
}
@keyframes roll {
  to {
    clip-path: inset(0 100% 0 0);
  }
}`,
  },
  {
    id: "achievement",
    html: `<div class="achievement">
  <i>{emoji}</i>
  <section>
    <small>[[achievement]]</small>
    <b>{phrase}</b>
  </section>
</div>`,
    css: `.achievement {
  display: flex;
  align-items: center;
  padding: 0.3em;
  border-radius: 3em;
  background: #20242b;
  color: #fff;
  box-shadow: 0 0.3em 1em rgba(0, 0, 0, 0.5);
  animation: pop 0.45s cubic-bezier(0.2, 1.6, 0.4, 1);
}
.achievement i {
  flex: none;
  display: grid;
  place-items: center;
  width: 2em;
  height: 2em;
  border-radius: 50%;
  background: {color};
  font-size: 1.4em;
  font-style: normal;
}
.achievement section {
  max-width: 24em;
  padding: 0 1.4em 0 0.7em;
  overflow: hidden;
  line-height: 1.25;
  animation: open 0.7s 0.5s ease-in-out both;
}
.achievement small,
.achievement section > b {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.achievement small {
  color: {color1};
  font-size: 0.72em;
}
.leaving section {
  animation: close 0.5s ease-in-out forwards;
}
.leaving {
  animation: shrink 0.3s 0.45s ease-in forwards;
}

@keyframes pop {
  from {
    transform: scale(0);
  }
}
@keyframes open {
  from {
    max-width: 0;
    padding: 0;
  }
}
@keyframes close {
  to {
    max-width: 0;
    padding: 0;
  }
}
@keyframes shrink {
  to {
    transform: scale(0);
  }
}`,
  },
  {
    id: "ticket",
    html: `<div class="ticket">
  <main>
    <small>{platform}</small>
    <h1>{phrase}</h1>
    <p>{message}</p>
  </main>
  <aside>{amount}</aside>
</div>`,
    css: `.ticket {
  display: flex;
  color: #2a1c0a;
  filter: drop-shadow(0 0.3em 0.5em rgba(0, 0, 0, 0.5));
  animation: enter 0.6s cubic-bezier(0.2, 1.4, 0.4, 1);
}
.ticket main,
.ticket aside {
  --hole: 0.5em;
  padding: 0.7em 1.2em 0.8em;
  background: #fff1d0;
}
.ticket main {
  max-width: 20em;
  border-radius: 0.4em 0 0 0.4em;
  -webkit-mask:
    radial-gradient(circle at 100% 0, transparent var(--hole), #000 0) top / 100% 51% no-repeat,
    radial-gradient(circle at 100% 100%, transparent var(--hole), #000 0) bottom / 100% 51% no-repeat;
}
.ticket aside {
  --hole: 0.25em;
  display: grid;
  place-items: center;
  border-left: 0.06em dashed #b98f4a;
  border-radius: 0 0.2em 0.2em 0;
  color: #c2410c;
  font-size: 2em;
  font-weight: 900;
  -webkit-mask:
    radial-gradient(circle at 0 0, transparent var(--hole), #000 0) top / 100% 51% no-repeat,
    radial-gradient(circle at 0 100%, transparent var(--hole), #000 0) bottom / 100% 51% no-repeat;
}
.ticket small {
  font-size: 0.65em;
  font-weight: 800;
  letter-spacing: 0.15em;
  text-transform: uppercase;
}
.ticket h1 {
  margin: 0;
  font-family: "Corneta Alfa Slab One", serif;
  font-size: 1.15em;
  font-weight: 400;
  line-height: 1.2;
}
.ticket p {
  margin: 0.2em 0 0;
  font-size: 0.8em;
}

@keyframes enter {
  from {
    opacity: 0;
    transform: translateY(-3em) rotate(-8deg);
  }
}`,
  },
  {
    id: "typing",
    html: `<div class="typing">
  <h1>{phrase}</h1>
  <p>{message}</p>
</div>`,
    css: `.typing {
  min-width: 14em;
  max-width: 26em;
  padding: 0.7em 1.1em 0.8em;
  border: 0.14em solid {color1};
  border-radius: 0.4em;
  background: rgba(8, 8, 14, 0.92);
  color: #fff;
  font-family: "Corneta Share Tech Mono", monospace;
}
.typing h1 {
  min-height: 1.2em;
  margin: 0;
  color: {color1};
  font-size: 1.4em;
  font-weight: 400;
  line-height: 1.2;
}
.typing h1::after {
  content: "▋";
  animation: blink 0.8s steps(2, jump-none) infinite;
}
.typing p {
  margin: 0.3em 0 0;
  font-weight: 400;
}

@keyframes blink {
  to {
    opacity: 0;
  }
}`,
    js: `const title = document.querySelector(".typing h1");
const letters = [...title.textContent];
title.textContent = "";

letters.forEach((letter, i) => {
  setTimeout(() => (title.textContent += letter), i * 45);
});`,
  },
] as const satisfies readonly Starter[];

const HIGHLIGHT = [
  {
    id: "quote",
    html: `<figure>
  <blockquote>{message}</blockquote>
  <figcaption>{name}</figcaption>
</figure>`,
    css: `figure {
  position: relative;
  max-width: 28em;
  margin: 0;
  padding: 0.9em 1.6em 0.9em 3.2em;
  border-radius: 0.5em;
  background: rgba(14, 11, 6, 0.88);
  color: #fff;
  animation: enter 0.5s ease-out;
}
figure::before {
  content: "“";
  position: absolute;
  top: 0.12em;
  left: 0.16em;
  color: {color1};
  font-family: "Corneta Abril Fatface", serif;
  font-size: 4.6em;
  line-height: 1;
}
blockquote {
  margin: 0;
  font-family: "Corneta Playfair Display", serif;
  font-size: 1.25em;
  font-style: italic;
  line-height: 1.3;
}
figcaption {
  margin-top: 0.35em;
  color: {color1};
  font-weight: 800;
}
figcaption::before {
  content: "— ";
}

@keyframes enter {
  from {
    opacity: 0;
    transform: translateY(1.5em);
  }
}`,
  },
  {
    id: "paper",
    html: `<div class="paper">
  <p>{message}</p>
  <b>{name}</b>
</div>`,
    css: `.paper {
  position: relative;
  max-width: 24em;
  padding: 1.5em 1.5em 0.9em;
  background: repeating-linear-gradient(#fffbe9 0 1.45em, #bcd3e6 1.45em 1.5em);
  color: #28324a;
  font-family: "Corneta Caveat", cursive;
  font-size: 1.3em;
  font-weight: 700;
  line-height: 1.5em;
  box-shadow: 0 0.4em 0.9em rgba(0, 0, 0, 0.45);
  transform: rotate(-1.5deg);
  animation: drop 0.5s cubic-bezier(0.2, 1.4, 0.4, 1);
}
.paper::before {
  content: "";
  position: absolute;
  top: -0.6em;
  left: calc(50% - 2.5em);
  width: 5em;
  height: 1.2em;
  background: rgba(255, 226, 122, 0.75);
  transform: rotate(-2deg);
}
.paper p {
  margin: 0;
}
.paper b {
  display: block;
  color: #c2410c;
  text-align: right;
}

@keyframes drop {
  from {
    opacity: 0;
    transform: translateY(-4em) rotate(10deg);
  }
}`,
  },
  {
    id: "subtitle",
    html: `<p class="subtitle"><b>{name}:</b> {message}</p>`,
    css: `.subtitle {
  --edge: 0.06em;
  max-width: 28em;
  margin: 0;
  color: #fff;
  font-size: 1.4em;
  font-weight: 800;
  text-align: center;
  text-shadow:
    var(--edge) 0 #000,
    calc(-1 * var(--edge)) 0 #000,
    0 var(--edge) #000,
    0 calc(-1 * var(--edge)) #000,
    0 0.12em 0.3em #000;
  animation: enter 0.3s ease-out;
}
.subtitle b {
  color: #ffe600;
}

@keyframes enter {
  from {
    opacity: 0;
  }
}`,
  },
  {
    id: "notification",
    html: `<div class="notification">
  <i>{logo}</i>
  <section>
    <small><span>{platform}</span> · [[now]]</small>
    <b>{name}</b>
    <p>{message}</p>
  </section>
</div>`,
    css: `.notification {
  display: flex;
  gap: 0.7em;
  width: 21em;
  max-width: 100%;
  padding: 0.7em 0.9em;
  border-radius: 1.2em;
  background: rgba(246, 246, 250, 0.95);
  color: #16161c;
  line-height: 1.25;
  box-shadow: 0 0.4em 1.4em rgba(0, 0, 0, 0.4);
  animation:
    slide 0.45s cubic-bezier(0.2, 1.3, 0.4, 1),
    buzz 0.12s 0.5s 4;
}
.notification i {
  flex: none;
  display: grid;
  place-items: center;
  width: 2.3em;
  height: 2.3em;
  border-radius: 0.6em;
  background: #16161c;
  color: {platform};
}
.notification i .logo {
  height: 1.3em;
}
.notification small {
  display: block;
  color: #6a6a78;
  font-size: 0.68em;
}
.notification b {
  font-weight: 800;
}
.notification p {
  margin: 0;
  font-weight: 500;
}

@keyframes slide {
  from {
    opacity: 0;
    transform: translateY(-3em) scale(0.8);
  }
}
@keyframes buzz {
  50% {
    transform: translateX(0.15em) rotate(0.6deg);
  }
}`,
  },
] as const satisfies readonly Starter[];

const COUNTER = [
  {
    id: "scoreboard",
    html: `<div class="score">
  <span>{name}</span>
  <strong>{value}</strong>
</div>`,
    css: `.score {
  overflow: hidden;
  min-width: 4em;
  border: 0.08em solid #55555f;
  border-radius: 0.25em;
  background: #0a0a0d;
  text-align: center;
}
.score span {
  display: block;
  padding: 0.2em 0.6em;
  background: #2a2a31;
  color: #fff;
  font-size: 0.42em;
  font-weight: 800;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
.score strong {
  display: block;
  padding: 0 0.25em;
  color: #ff3b30;
  font-family: "Corneta VT323", monospace;
  font-size: 1.7em;
  font-weight: 400;
  line-height: 1;
  text-shadow: 0 0 0.3em #ff3b30;
}
.changed strong {
  animation: flash 0.15s steps(2, jump-none) 6;
}

@keyframes flash {
  to {
    opacity: 0.1;
  }
}`,
  },
  {
    id: "flap",
    html: `<div class="flap">
  <span>{name}</span>
  <strong>{value}</strong>
</div>`,
    css: `.flap {
  display: flex;
  align-items: center;
  gap: 0.4em;
  color: #fff;
  font-weight: 800;
  text-shadow: 0 0 0.3em rgba(0, 0, 0, 0.8);
}
.flap span {
  font-size: 0.6em;
}
.flap strong {
  position: relative;
  min-width: 1.5em;
  padding: 0 0.25em;
  border-radius: 0.15em;
  background: linear-gradient(#3b3b42 50%, #26262b 50%);
  font-family: "Corneta Bebas Neue", sans-serif;
  font-size: 1.5em;
  font-weight: 400;
  line-height: 1.25;
  text-align: center;
  text-shadow: none;
  box-shadow: 0 0.12em 0.3em rgba(0, 0, 0, 0.5);
}
.flap strong::after {
  content: "";
  position: absolute;
  inset: calc(50% - 0.02em) 0 auto;
  height: 0.04em;
  background: #0b0b0d;
}
.changed strong {
  animation: flip 0.5s ease-out;
}

@keyframes flip {
  0% {
    transform: perspective(4em) rotateX(90deg);
  }
  60% {
    transform: perspective(4em) rotateX(-18deg);
  }
}`,
  },
  {
    id: "tally",
    html: `<div class="tally">
  <span>{name}</span>
  <p class="marks"></p>
</div>`,
    css: `.tally {
  padding: 0.35em 0.7em 0.45em;
  border: 0.12em solid #8a5a33;
  border-radius: 0.2em;
  background: #24382f;
  color: #f4f1e6;
  font-family: "Corneta Gochi Hand", cursive;
  font-weight: 400;
}
.tally span {
  font-size: 0.6em;
}
.marks {
  display: flex;
  flex-wrap: wrap;
  gap: 0.15em 0.12em;
  max-width: 9em;
  min-height: 0.8em;
  margin: 0;
}
.marks i {
  width: 0.09em;
  height: 0.75em;
  border-radius: 0.05em;
  background: currentColor;
}
.marks i:nth-child(5n) {
  height: 1.05em;
  margin: -0.15em 0.55em 0 -0.52em;
  transform: rotate(-62deg);
}
.changed .marks i:last-child {
  animation: scratch 0.3s ease-out;
}

@keyframes scratch {
  from {
    height: 0;
  }
}`,
    js: `document.addEventListener("corneta", ({ detail }) => {
  if (detail.type !== "counter") return;
  const count = Math.min(Math.max(detail.value, 0), 60);
  const marks = Array.from({ length: count }, () => document.createElement("i"));
  detail.element.querySelector(".marks").replaceChildren(...marks);
});`,
  },
  {
    id: "tombstone",
    html: `<div class="tombstone">
  <small>R.I.P.</small>
  <strong>{value}</strong>
  <span>{name}</span>
</div>`,
    css: `.tombstone {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 3.4em;
  padding: 0.7em 0.7em 0.5em;
  border: 0.08em solid #55585f;
  border-bottom: 0.25em solid #3f7a3a;
  border-radius: 2em 2em 0 0;
  background: linear-gradient(120deg, #a5a9b1, #757982);
  color: #22252b;
  font-family: "Corneta Grenze Gotisch", serif;
  text-shadow: 0 0.04em 0 rgba(255, 255, 255, 0.45);
}
.tombstone small {
  font-size: 0.5em;
}
.tombstone strong {
  font-size: 1.6em;
  font-weight: 700;
  line-height: 0.95;
}
.tombstone span {
  font-size: 0.55em;
}
.changed {
  animation: thud 0.4s ease-out;
}

@keyframes thud {
  0% {
    transform: translateY(-1em);
  }
  50% {
    transform: translateY(0) scaleY(0.88);
  }
}`,
  },
] as const satisfies readonly Starter[];

export const STARTERS = {
  chat: CHAT,
  alerts: ALERTS,
  highlight: HIGHLIGHT,
  counter: COUNTER,
} as const satisfies Record<Surface, readonly Starter[]>;
export type StarterId = (typeof STARTERS)[Surface][number]["id"];

const script = (type: string, has: string, act: string) =>
  `document.addEventListener("corneta", ({ detail }) => {
  if (detail.type !== "${type}") return;
  // detail: ${has}, element
  ${act}
});`;
/** A first script, with what the page tells it and something to do about it. */
export const SCRIPTS: Record<Surface, string> = {
  chat: script(
    "message",
    "name, text, color, platform, role",
    `if (detail.text.includes("gg")) detail.element.style.fontSize = "2em";`,
  ),
  alerts: script(
    "alert",
    "kind, name, amount, text, platform",
    `if (detail.kind === "raid") detail.element.style.fontSize = "2em";`,
  ),
  highlight: script(
    "message",
    "name, text, color, platform, role",
    `if (detail.role === "sub") detail.element.style.outline = "4px solid gold";`,
  ),
  counter: script(
    "counter",
    "name, value, before",
    `if (detail.value % 10 === 0) detail.element.style.fontSize = "1.5em";`,
  ),
};

/** Words of a page that a viewer reads. */
export type StarterText =
  "live" | "challenger" | "breaking" | "achievement" | "now";

/** A page to start from, with its words as somebody using this language would write them. */
export function pageFrom(
  { html, css, js }: Starter,
  surface: Surface,
  lang: Locale,
  say: (text: StarterText) => string,
): CodePage {
  const spoken = (code: string) =>
    code.replace(/\[\[(\w+)\]\]/g, (_, text) => say(text as StarterText));
  return {
    html: inLanguage(spoken(html), surface, lang),
    css: inLanguage(css, surface, lang),
    ...(js && { js }),
  };
}
