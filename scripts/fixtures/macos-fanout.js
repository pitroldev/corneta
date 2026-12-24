async function check() {
  const { invoke } = globalThis.__TAURI__.core;
  let snapshot;
  await globalThis.__TAURI__.event.listen("engine://status", ({ payload }) => {
    snapshot = payload;
  });
  async function waitFor(label, ready) {
    const until = Date.now() + 60_000;
    while (!snapshot || !ready(snapshot)) {
      if (Date.now() >= until) {
        const states = Object.values(snapshot?.targets ?? {}).map(
          (t) => t.state,
        );
        throw new Error(
          `Timed out waiting for ${label}: ${snapshot?.state}, ${states}, ingest=${snapshot?.ingestLive}, manual standby=${snapshot?.forcedBrb}`,
        );
      }
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
  async function phase(name) {
    const result = await fetch("/" + name, { method: "POST" });
    if (!result.ok) throw new Error(await result.text());
  }
  const config = await invoke("get_config");
  if (config.revision || config.targets.length || config.profiles.length)
    throw new Error("Expected a fresh Contributor configuration");
  config.mode = "passthrough";
  config.ingest.host = "127.0.0.1";
  config.ingest.port = 19383;
  config.ingest.key = "corneta-fixture";
  Object.assign(config.settings, {
    language: "en",
    brbEnabled: true,
    youtubeAutoLive: false,
    chatAutoConnect: false,
    recordVideo: false,
  });
  config.targets = ["healthy", "interrupted"].map((id, index) => ({
    id,
    platformId: "custom",
    name: id,
    enabled: true,
    protocol: "rtmp",
    ingestUrl: `rtmp://127.0.0.1:${19381 + index}/live/fixture`,
    hasKey: false,
    encoding: { action: "copy", encoder: "software" },
  }));
  await invoke("save_config", { config });
  const refused = await invoke("start_engine").then(
    () => false,
    () => true,
  );
  if (!refused)
    throw new Error("Expected the occupied ingest port to block startup");
  await waitFor(
    "an actionable ingest port error",
    (s) => s.state === "error" && s.errorCode === "ingest_port_in_use",
  );
  const repaired = await invoke("pick_ingest_port");
  const saved = await invoke("get_config");
  if (
    repaired.ingest.port === config.ingest.port ||
    saved.ingest.port !== repaired.ingest.port
  )
    throw new Error("Expected Corneta to persist a different ingest port");
  await invoke("obs_autoconfigure");
  const both = (s, state) =>
    s.targets.healthy?.state === state &&
    s.targets.interrupted?.state === state;
  try {
    await invoke("start_engine");
    await invoke("obs_set_stream", { start: true });
    await waitFor("both live outputs", (s) => s.ingestLive && both(s, "live"));
    await phase("disconnect");
    await waitFor(
      "isolated reconnect",
      (s) =>
        s.targets.healthy?.state === "live" &&
        s.targets.interrupted?.state === "reconnecting",
    );
    await phase("reconnect");
    await waitFor("both reconnected outputs", (s) => both(s, "live"));
    for (const holdStandby of [false, true]) {
      if (holdStandby) await phase("stall-reader");
      await invoke("obs_set_stream", { start: false });
      await waitFor(
        "automatic standby",
        (s) => !s.ingestLive && both(s, "brb"),
      );
      await phase("standby");
      await invoke("set_force_brb", { on: true });
      await invoke("obs_set_stream", { start: true });
      await waitFor(
        "standby with the source restored",
        (s) => s.ingestLive && s.forcedBrb && both(s, "brb"),
      );
      if (holdStandby) await phase("manual");
      await invoke("set_force_brb", { on: false });
      await waitFor(
        "return to live video",
        (s) => s.ingestLive && !s.forcedBrb && both(s, "live"),
      );
      await phase("restored");
    }
    await phase("quit");
    await waitFor("both outputs after the refused quit", (s) =>
      both(s, "live"),
    );
    await phase("restored");
  } finally {
    try {
      await invoke("obs_set_stream", { start: false });
    } finally {
      await invoke("stop_engine");
    }
  }
  await waitFor("session shutdown", (s) => s.state === "stopped");
  await phase("stopped");
  globalThis.location.replace("/rehearsal.html");
}

check().catch((e) =>
  fetch("/failed", { method: "POST", body: String(e?.message ?? e) }),
);
