import { create } from "zustand";
import { useShallow } from "zustand/react/shallow";
import {
  ACCOUNT_PROVIDERS,
  accountProvider,
  type AccountPlatform,
} from "../platforms";
import { api } from "./api";
import { titleAccounts } from "./destinationLine";
import { isRunning, streamedTargets } from "./liveTargets";
import { readinessContext } from "./readiness";
import { useStore } from "./store";
import type { State } from "./store/types";
import {
  afterSending,
  infoSignature,
  ownFor,
  pendingInfo,
  type InfoSettings,
  type SentInfo,
} from "./streamInfo";
import { errMsg, within } from "./utils";

const SENT_KEY = "corneta.streamInfo.sent";
/** A broadcast that opens with the picture takes a moment to show up on its platform. */
const SECOND_SEND_MS = 15_000;
/** Longer than any platform takes to answer, cover included. */
const ANSWER_MS = 90_000;
/** The reason of an update that got no answer, which the screen words. */
export const NO_ANSWER = "no answer";

interface Trouble {
  reason: string;
  /** False when the platform took the update except for this part. */
  refused: boolean;
  /** What was sent and in which live, since another title or another live leaves it behind. */
  about: string;
}
type Troubles = Partial<Record<AccountPlatform, Trouble>>;

/** What the streamer approved with GO LIVE, the only thing that goes out by itself. */
interface Opening {
  settings: InfoSettings;
  /** The accounts that were asked to show something newer since. */
  newer: readonly AccountPlatform[];
}

interface LiveInfo {
  sent: SentInfo;
  busy: boolean;
  /** Null once all of it went, and in a live that this window did not see begin. */
  opening: Opening | null;
  /** What went wrong in the last update, by platform. */
  troubles: Troubles;
}

export const useLiveInfo = create<LiveInfo>(() => ({
  sent: {},
  busy: false,
  opening: null,
  troubles: {},
}));

type Who = Pick<
  State,
  "config" | "chatLogin" | "snapshot" | "targetsSignature"
>;

const signature = (settings: InfoSettings, id: AccountPlatform) =>
  infoSignature(settings, accountProvider(id)!);

function remember(sent: SentInfo) {
  useLiveInfo.setState({ sent });
  try {
    localStorage.setItem(SENT_KEY, JSON.stringify(sent));
  } catch {
    /* The next live only sends the same title again. */
  }
}

const noteSent = (ids: readonly AccountPlatform[], settings: InfoSettings) =>
  remember({
    ...useLiveInfo.getState().sent,
    ...Object.fromEntries(ids.map((id) => [id, signature(settings, id)])),
  });

/** What was approved for the start of the live must not undo what these are asked to show now. */
function noteNewer(ids: readonly AccountPlatform[]) {
  const { opening } = useLiveInfo.getState();
  if (opening)
    useLiveInfo.setState({
      opening: { ...opening, newer: [...opening.newer, ...ids] },
    });
}

/** A change these platforms already got some other way, such as the category of the open game. */
export function noteReached(
  ids: readonly AccountPlatform[],
  before: InfoSettings,
  after: InfoSettings,
) {
  const { sent, opening } = useLiveInfo.getState();
  if (opening) {
    const { streamCategory } = after;
    const settings = { ...opening.settings, streamCategory };
    useLiveInfo.setState({ opening: { ...opening, settings } });
  }
  // One that still waits for something else keeps waiting.
  noteSent(
    ids.filter((id) => sent[id] === signature(before, id)),
    after,
  );
}

interface Reach {
  /** The accounts this live's title goes to. */
  all: AccountPlatform[];
  /** The ones that take a new title now; the others open the live with it. */
  now: AccountPlatform[];
}

export function titleReach({
  config,
  chatLogin,
  snapshot,
  targetsSignature,
}: Who): Reach {
  if (!config) return { all: [], now: [] };
  const onAir = snapshot.state === "live";
  const signedIn = ACCOUNT_PROVIDERS.filter(
    ({ id }) => chatLogin[id].state === "connected",
  ).map(({ id }) => id);
  const { opensLive } = readinessContext(config.settings, chatLogin);
  const all = titleAccounts(
    isRunning(snapshot)
      ? streamedTargets(targetsSignature, config.targets)
      : config.targets,
    signedIn,
  );
  return {
    all,
    now: all.filter((id) =>
      onAir
        ? !accountProvider(id)!.streamInfo.fixedOnAir
        : !opensLive.includes(id),
    ),
  };
}

/** The accounts that show something older than this. */
const older = (who: Who, settings: InfoSettings, sent: SentInfo) =>
  pendingInfo(
    settings,
    titleReach(who).now.map((id) => accountProvider(id)!),
    sent,
  );

/** The accounts that only get what is written here if someone asks. */
export function waitingInfo(
  who: Who,
  { sent, opening }: Pick<LiveInfo, "sent" | "opening">,
): AccountPlatform[] {
  const settings = who.config?.settings;
  if (!settings) return [];
  return older(who, settings, sent).filter(
    (id) =>
      !opening ||
      opening.newer.includes(id) ||
      signature(settings, id) !== signature(opening.settings, id),
  );
}

/** The accounts whose trouble is still about what is written here, in the live of now. */
export function troubledNow(who: Who, troubles: Troubles): AccountPlatform[] {
  const settings = who.config?.settings;
  if (!settings) return [];
  return titleReach(who).now.filter(
    (id) => troubles[id]?.about === about(who, settings, id),
  );
}

export function useTitleReach(): Reach {
  const all = useStore(useShallow((s) => titleReach(s).all));
  const now = useStore(useShallow((s) => titleReach(s).now));
  return { all, now };
}

export function useWaitingInfo(): AccountPlatform[] {
  const info = useLiveInfo(
    useShallow(({ sent, opening }) => ({ sent, opening })),
  );
  return useStore(useShallow((s) => waitingInfo(s, info)));
}

export function useTroubles() {
  const troubles = useLiveInfo((s) => s.troubles);
  const ids = useStore(useShallow((s) => troubledNow(s, troubles)));
  return ids.map((id) => ({ id, ...troubles[id]! }));
}

let updates: Promise<unknown> = Promise.resolve();

/**
 * Sends title, category, tags and cover to these accounts, and answers with the ones that took all
 * of it. One update goes at a time, each with what was written when it was asked for.
 */
export function sendInfo(
  ids: readonly AccountPlatform[],
): Promise<AccountPlatform[]> {
  noteNewer(ids);
  return inTurn((settings, still) =>
    update(ids.filter(still), settings, still),
  );
}

const liveNow = ({ snapshot }: Pick<State, "snapshot">) =>
  isRunning(snapshot)
    ? (snapshot.operationId ?? snapshot.startedAt ?? "running")
    : null;

const about = (
  who: Pick<State, "snapshot">,
  settings: InfoSettings,
  id: AccountPlatform,
) => JSON.stringify([liveNow(who), signature(settings, id)]);

/** Whether nobody else signed in to this account since the update was asked for. */
type Still = (id: AccountPlatform) => boolean;

/** Drops what was asked for during a live that ended before its turn. */
function inTurn(
  task: (settings: InfoSettings, still: Still) => Promise<AccountPlatform[]>,
): Promise<AccountPlatform[]> {
  const asked = useStore.getState();
  const live = liveNow(asked);
  const settings = asked.config?.settings;
  const still: Still = (id) =>
    useStore.getState().signIns[id] === asked.signIns[id];
  const done = updates.then(() =>
    settings && (live === null || live === liveNow(useStore.getState()))
      ? task(settings, still)
      : [],
  );
  updates = done.catch(() => {});
  return done;
}

/** With `triesAgain`, a refusal is kept quiet because another try is on its way. */
async function update(
  ids: readonly AccountPlatform[],
  settings: InfoSettings,
  still: Still,
  triesAgain = false,
): Promise<AccountPlatform[]> {
  if (ids.length === 0) return [];
  useLiveInfo.setState({ busy: true, troubles: {} });
  let told: [AccountPlatform, Omit<Trouble, "about">][];
  try {
    const results = await within(
      api.setStreamInfo({
        title: settings.streamTitle.trim() || undefined,
        category: settings.streamCategory.trim() || undefined,
        overrides: ownFor(settings.streamOverrides, ids),
        platforms: [...ids],
      }),
      ANSWER_MS,
      NO_ANSWER,
    );
    // A platform with no place for any of it does not answer.
    told = ids.flatMap((id) => {
      const { ok = true, error, warn } = results[id] ?? {};
      const reason = (ok ? warn : error) ?? "";
      return ok && !reason ? [] : [[id, { reason, refused: !ok }]];
    });
  } catch (error) {
    told = ids.map((id) => [id, { reason: errMsg(error), refused: true }]);
  }
  const store = useStore.getState();
  // What an account answered says nothing about another one that signed in meanwhile.
  const same = ids.filter(still);
  const troubles = told.filter(([id]) => same.includes(id));
  const refused = troubles
    .filter(([, trouble]) => trouble.refused)
    .map(([id]) => id);
  const reached = same.filter((id) => !refused.includes(id));
  const left = {
    ...settings,
    streamOverrides: afterSending(settings.streamOverrides, reached),
  };
  useLiveInfo.setState({
    busy: false,
    troubles: Object.fromEntries(
      troubles
        .filter(([, trouble]) => !triesAgain || !trouble.refused)
        .map(([id, trouble]) => [
          id,
          { ...trouble, about: about(store, left, id) },
        ]),
    ),
  });
  if (reached.length === 0) return [];
  noteSent(reached, left);
  const { streamOverrides } = store.config!.settings;
  // Tags that someone took out during this update still have to go in the next one.
  const cleared = afterSending(
    streamOverrides,
    reached.filter((id) => settings.streamOverrides[id]?.tags?.length === 0),
  );
  if (cleared !== streamOverrides)
    store.setSettings({ streamOverrides: cleared });
  return same.filter((id) => !troubles.some(([troubled]) => troubled === id));
}

function readSent(settings: InfoSettings): SentInfo {
  try {
    const saved = localStorage.getItem(SENT_KEY);
    if (saved) return JSON.parse(saved) as SentInfo;
  } catch {
    /* An unreadable record counts as none. */
  }
  // A title from before this record may have been changed on the platform since, so it stays there.
  return Object.fromEntries(
    ACCOUNT_PROVIDERS.map(({ id }) => [id, signature(settings, id)]),
  );
}

/** Another window or the phone saved this title, and sent it to the accounts of this live too. */
function noteElsewhere(before: State["config"], now: State) {
  const { config } = now;
  if (!before || !config || config.revision <= before.revision) return;
  const changed = titleReach(now).all.filter(
    (id) => signature(config.settings, id) !== signature(before.settings, id),
  );
  if (changed.length === 0) return;
  noteNewer(changed);
  noteSent(changed, config.settings);
}

/** Another account, or one that never got a title from here. */
function forgetNewLogins(before: State["signIns"], now: State["signIns"]) {
  const fresh = ACCOUNT_PROVIDERS.filter(({ id }) => before[id] !== now[id]);
  if (fresh.length === 0) return;
  const { troubles, sent } = structuredClone(useLiveInfo.getState());
  for (const { id } of fresh) {
    delete troubles[id];
    delete sent[id];
  }
  useLiveInfo.setState({ troubles });
  remember(sent);
  // GO LIVE approved the title for whoever was signed in then.
  noteNewer(fresh.map(({ id }) => id));
}

/** Takes the title along when a live starts, whoever starts it: the screen, a shortcut or the phone. */
export function bindLiveInfo(): () => void {
  let second: ReturnType<typeof setTimeout> | undefined;
  /** Whatever is typed after GO LIVE is a draft, which only goes when someone asks. */
  const sendOpening = (isLast: boolean) => {
    const asked = useStore.getState();
    return inTurn(async (_, still) => {
      // While it waited, an update may have taken the same title there, or another account came.
      const { opening, sent } = useLiveInfo.getState();
      if (!opening) return [];
      if (isLast) useLiveInfo.setState({ opening: null });
      const ids = older(asked, opening.settings, sent).filter(
        (id) => !opening.newer.includes(id),
      );
      return update(ids, opening.settings, still, !isLast);
    });
  };
  const { config } = useStore.getState();
  if (config) remember(readSent(config.settings));
  const unsubscribe = useStore.subscribe((now, before) => {
    if (now.config !== before.config) {
      if (now.config && !before.config) remember(readSent(now.config.settings));
      else noteElsewhere(before.config, now);
    }
    if (now.signIns !== before.signIns)
      forgetNewLogins(before.signIns, now.signIns);
    if (now.entering && !before.entering && now.config)
      useLiveInfo.setState({
        opening: { settings: now.config.settings, newer: [] },
      });
    const running = isRunning(now.snapshot);
    // The end of the last live may only be told once the next one was asked for.
    if (
      !now.entering &&
      !running &&
      (before.entering || isRunning(before.snapshot))
    )
      useLiveInfo.setState({ opening: null });
    const { state } = now.snapshot;
    if (state === before.snapshot.state) return;
    clearTimeout(second);
    if (state === "starting") void sendOpening(false);
    else if (state === "live")
      second = setTimeout(() => void sendOpening(true), SECOND_SEND_MS);
  });
  return () => {
    clearTimeout(second);
    unsubscribe();
  };
}
