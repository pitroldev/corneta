import { create } from "zustand";
import { accountProvider } from "../platforms";
import type { AccountPlatform } from "../platforms";
import { api } from "./api";
import { encoderApp } from "./encoder";
import { findFirstCategory, sameCategory } from "./gameCategory";
import { runWhenIdle } from "./idle";
import { noteReached, titleReach } from "./liveInfo";
import { useStore } from "./store";
import type { CategorySuggestion } from "./types";

const LOOK_EVERY_MS = 15_000;
/** A name no platform knew may only have met one that was offline. */
const SEARCH_AGAIN_MS = 5 * 60_000;
const SHOW_CHANGED_MS = 6_000;

interface OpenGame {
  /** Category of the game on screen, while the streamer has not said whether to use it. */
  offer: CategorySuggestion | null;
  busy: boolean;
  changed: { game: string; platforms: AccountPlatform[] } | null;
}

export const useOpenGame = create<OpenGame>(() => ({
  offer: null,
  busy: false,
  changed: null,
}));

/** The last game the streamer answered about; it is asked about again only after another one. */
let answered: string | null = null;
let searched: {
  names: string;
  category: CategorySuggestion | null;
  at: number;
} | null = null;

async function categoryOf(names: string[]): Promise<CategorySuggestion | null> {
  const all = names.join("\n");
  const fresh =
    searched?.names === all &&
    (searched.category || Date.now() - searched.at < SEARCH_AGAIN_MS);
  if (!fresh) {
    const category = await findFirstCategory(names, api.searchStreamCategories);
    searched = { names: all, category, at: Date.now() };
  }
  return searched?.category ?? null;
}

/** The ones that this live, or the next one, goes to. An account alone may be another channel. */
const inTheLive = (platforms: readonly AccountPlatform[]) => {
  const { now } = titleReach(useStore.getState());
  return platforms.filter((id) => now.includes(id));
};

async function look(): Promise<void> {
  const state = useStore.getState();
  const { config, obsEnv } = state;
  const canChange = titleReach(state).now.some(
    (id) => accountProvider(id)!.streamInfo.games,
  );
  if (!config || !canChange || encoderApp(config.settings, obsEnv) !== "obs") {
    useOpenGame.setState({ offer: null });
    return;
  }
  const names = await api.capturedGame();
  const category = names.length > 0 ? await categoryOf(names) : null;
  if (useOpenGame.getState().busy) return;
  if (category && category.name !== answered) answered = null;
  const current = useStore.getState().config?.settings.streamCategory ?? "";
  const wanted =
    category &&
    answered === null &&
    !sameCategory(category.name, current) &&
    inTheLive(category.platforms).length > 0;
  useOpenGame.setState({ offer: wanted ? category : null });
}

/** Watches for a game to offer until the returned function is called. */
export function watchOpenGame(): () => void {
  const refresh = () => {
    if (!document.hidden) void look().catch(() => {});
  };
  const cancelFirst = runWhenIdle(refresh);
  const timer = setInterval(refresh, LOOK_EVERY_MS);
  document.addEventListener("visibilitychange", refresh);
  return () => {
    cancelFirst();
    clearInterval(timer);
    document.removeEventListener("visibilitychange", refresh);
  };
}

export function keepCategory(): void {
  answered = useOpenGame.getState().offer?.name ?? answered;
  useOpenGame.setState({ offer: null });
}

/** Tells how many of the platforms took it; rejects with the reason when none did. */
export async function changeCategory(): Promise<{
  took: number;
  asked: number;
} | null> {
  const { offer, busy } = useOpenGame.getState();
  if (!offer || busy) return null;
  // It may have been offered before a live began or a platform left it.
  const asked = inTheLive(offer.platforms);
  if (asked.length === 0) {
    useOpenGame.setState({ offer: null });
    return null;
  }
  useOpenGame.setState({ busy: true });
  try {
    const results = await api.setStreamInfo({
      category: offer.name,
      platforms: asked,
    });
    // A category on its own either goes whole or comes back as a warning.
    const reason = (id: AccountPlatform) =>
      results[id]?.error ?? results[id]?.warn;
    const platforms = asked.filter((id) => results[id]?.ok && !reason(id));
    if (platforms.length === 0)
      throw new Error(asked.map(reason).find(Boolean));
    answered = offer.name;
    const { config, setSettings } = useStore.getState();
    setSettings({ streamCategory: offer.name });
    if (config)
      noteReached(platforms, config.settings, {
        ...config.settings,
        streamCategory: offer.name,
      });
    const changed = { game: offer.name, platforms };
    useOpenGame.setState({ offer: null, changed });
    setTimeout(() => {
      if (useOpenGame.getState().changed === changed)
        useOpenGame.setState({ changed: null });
    }, SHOW_CHANGED_MS);
    return { took: platforms.length, asked: asked.length };
  } finally {
    useOpenGame.setState({ busy: false });
  }
}
