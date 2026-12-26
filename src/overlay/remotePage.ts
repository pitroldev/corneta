/** The other end of `mountPage`: a page of an overlay that draws what the app tells it to. */
import type { Locale } from "../lib/i18n/locale";
import { wearCss } from "./code/css";
import { codeDraws, extraCss } from "./code/options";
import type { Problem } from "./code/protocol";
import { loadFonts, needsFontFiles } from "./fonts";
import { filesOf, type Surface } from "./look";
import { createShelf, hangPictures } from "./media";
import { views } from "./preview";
import { letterIn, type AppWord, type Letter, type PageWord } from "./remote";
import { looksIn } from "./settings";

/** Where the app's own window lives on each system, in development and in the demo. */
const APP =
  /^(?:tauri:\/\/localhost|https?:\/\/(?:tauri\.)?localhost(?::\d+)?|http:\/\/127\.0\.0\.1(?::\d+)?)$/;

export function answerApp(surface: Surface, lang: Locale): void {
  const tell = (word: PageWord) => {
    const letter: Letter<PageWord> = { corneta: word };
    parent.postMessage(letter, "*");
  };
  const asked = new Map<string, (blob: Blob | null) => void>();
  const shelf = createShelf(
    (file) =>
      new Promise((resolve) => {
        asked.set(file, resolve);
        tell({ did: "ask", file });
      }),
  );
  const setting = {
    host: document.body,
    lang,
    quiet: true,
    onOpen: () => tell({ did: "start" }),
    onProblem: (problem: Problem) => tell({ did: "fail", problem }),
  };
  let view: ReturnType<typeof views> | null = null;
  let drawn = false;

  function obey(word: AppWord) {
    switch (word.do) {
      case "update": {
        const { settings, counters } = word;
        const coded = codeDraws(settings.overlayCode, surface);
        // The two ways of drawing start from different pages.
        if (view && coded !== drawn) return location.reload();
        drawn = coded;
        view ??= views({
          surface,
          body: document.body,
          lang,
          width: innerWidth,
          shelf,
          setting,
          coded,
        });
        const looks = looksIn(settings, surface);
        if (looks.some(needsFontFiles)) loadFonts();
        hangPictures(document.body, looks.flatMap(filesOf), shelf.open);
        wearCss(extraCss(settings.overlayCode, surface));
        return view.update(settings, counters);
      }
      case "replay":
        return view?.replay(word.options);
      case "exit":
        return view?.exit();
      case "file":
        asked.get(word.file)?.(word.blob);
        return asked.delete(word.file);
    }
  }
  addEventListener("message", ({ source, origin, data }) => {
    if (source !== parent || !APP.test(origin)) return;
    const word = letterIn<AppWord>(data);
    if (word) obey(word);
  });
  tell({ did: "ready" });
}
