import type { Locale, T } from "@/lib/i18n";
import {
  barNames,
  chatScript,
  gameScript,
  lookCopy,
  pauseWords,
} from "@/lib/live-copy";
import { BrbDemo } from "../_bars/brb-demo";
import { ChatDemo } from "../_bars/chat-demo";
import { Crowd } from "../_bars/crowd";
import { DeckDemo } from "../_bars/deck-demo";
import { DropDemo } from "../_bars/drop-demo";
import { GameDemo } from "../_bars/game-demo";
import { Lines } from "../_bars/lines";
import { LookDemo } from "../_bars/look-demo";
import { dice } from "../_bars/math";

/** The stream itself, cut across the platforms: one falls and the rest stay up. */
export function Drop({ t }: { t: T }) {
  return (
    <section id="recursos" className="b-drop">
      <DropDemo
        copy={{
          names: barNames(t),
          hint: t("drop.hint"),
          kill: t("drop.kill"),
          gone: t("drop.gone"),
          back: t("drop.back"),
        }}
      />
      <div className="b-drop-copy">
        <h2 className="b-h2">
          <Lines text={t("drop.title")} tones={["ink", "brass"]} />
        </h2>
        <p>
          {t("drop.text")} <b>{t("drop.hint")}</b>
        </p>
      </div>
    </section>
  );
}

export function Brb({ t }: { t: T }) {
  return (
    <section className="b-brb">
      <BrbDemo
        copy={{
          screen: pauseWords(t),
          close: t("brb.close"),
          open: t("brb.open"),
        }}
      >
        <h2 className="b-h2">
          <Lines text={t("brb.title")} />
        </h2>
        <div>
          <p>{t("brb.text")}</p>
          <small>{t("brb.honest")}</small>
        </div>
      </BrbDemo>
    </section>
  );
}

/** Messages leave their own chats and land in one window. */
export function Chat({ t }: { t: T }) {
  const script = chatScript(t);
  const crowd = new Crowd(script, dice(11), 1);
  return (
    <section>
      <ChatDemo
        script={script}
        sample={Array.from({ length: 24 }, () => crowd.next())}
        copy={{
          names: barNames(t),
          panel: t("chat.panel"),
          field: t("chat.field"),
          hint: t("chat.hint"),
          first: t("chat.first"),
          send: t("chat.send"),
          sent: t("chat.sent"),
        }}
      >
        <h2 className="b-h2">
          <Lines text={t("chat.title")} tones={["cream", "night"]} />
        </h2>
        <p>{t("chat.text")}</p>
      </ChatDemo>
    </section>
  );
}

/** The same chats over the game, where only the streamer sees them. */
export function GameChat({ t, soon }: { t: T; soon: boolean }) {
  const script = gameScript(t);
  const crowd = new Crowd(script, dice(4), 1);
  return (
    <section id="chat-no-jogo">
      <GameDemo
        script={script}
        sample={Array.from({ length: 4 }, () => crowd.next())}
        copy={{
          mine: t("over.mine"),
          live: t("bars.live"),
          hide: t("over.hide"),
          show: t("over.show"),
          corner: t("over.corner"),
        }}
      >
        <h2 className="b-h2">
          <Lines text={t("over.title")} />
        </h2>
        <div>
          <p>{t("over.text")}</p>
          <small>
            {soon && <b>{t("soon.part")} </b>}
            {t("over.honest")}
          </small>
        </div>
      </GameDemo>
    </section>
  );
}

/** What viewers see on top of the stream, in the style the channel wants. */
export function Look({
  t,
  locale,
  soon,
}: {
  t: T;
  locale: Locale;
  soon: boolean;
}) {
  return (
    <section id="estilos">
      <LookDemo copy={lookCopy(t, locale)}>
        <h2 className="b-h2">
          <Lines text={t("look.title")} />
        </h2>
        <div>
          <p>{t("look.text")}</p>
          {soon && (
            <small>
              <b>{t("soon.part")}</b>
            </small>
          )}
        </div>
      </LookDemo>
    </section>
  );
}

export function Phone({ t }: { t: T }) {
  return (
    <section id="celular">
      <DeckDemo
        copy={{
          names: barNames(t),
          screen: pauseWords(t),
          onAir: t("deck.onair"),
          offAir: t("deck.offair"),
          steady: t("deck.steady"),
          keys: {
            mark: t("deck.key.mark"),
            brb: t("bars.brb"),
            mic: t("deck.key.mic"),
            scene: t("deck.key.scene"),
            note: t("deck.key.note"),
            end: t("deck.key.end"),
          },
          mark: t("deck.mark"),
          marked: t("deck.marked"),
          brbOff: t("deck.brb.off"),
          brbOn: t("deck.brb.on"),
          micOpen: t("deck.mic.open"),
          micMuted: t("deck.mic.muted"),
          deaths: t("deck.deaths"),
          more: t("deck.more"),
          less: t("deck.less"),
          sceneGame: t("deck.scene.game"),
          sceneTalk: t("deck.scene.talk"),
          note: t("deck.note"),
          noteText: t("deck.note.text"),
          noteSent: t("deck.note.sent"),
          end: t("deck.end"),
          again: t("deck.again"),
          againText: t("deck.again.text"),
        }}
      >
        <h2 className="b-h2">
          <Lines text={t("deck.title")} tones={["ink", "brass"]} />
        </h2>
        <p>
          <b>{t("deck.text")}</b> {t("deck.how")}
        </p>
      </DeckDemo>
    </section>
  );
}
