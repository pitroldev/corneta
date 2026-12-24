/* global Audio, Blob, document, Image, localStorage, window */
localStorage.setItem("corneta.welcomed", "1");
localStorage.setItem(
  "corneta.legal.accepted",
  JSON.stringify({
    version: document.currentScript.dataset.version,
    at: new Date().toISOString(),
  }),
);

async function checkRehearsal() {
  const { invoke } = window.__TAURI__.core;
  let report;
  const unlisten = await window.__TAURI__.event.listen(
    "rehearsal://progress",
    ({ payload }) => {
      report = payload;
    },
  );
  async function waitFor(label, read) {
    const end = Date.now() + 60_000;
    do {
      const value = read();
      if (value) return value;
      await new Promise((resolve) => setTimeout(resolve, 100));
    } while (Date.now() < end);
    throw new Error(
      `Timed out waiting for ${label}, rehearsal phase ${report?.phase}`,
    );
  }
  async function click(label) {
    const button = await waitFor(label, () =>
      [...document.querySelectorAll("button")].find(
        (b) =>
          !b.disabled &&
          !b.closest("[inert]") &&
          b.getClientRects().length &&
          b.textContent.trim() === label,
      ),
    );
    button.click();
  }
  async function checkImage(img, width, height) {
    try {
      await img.decode();
    } catch (error) {
      throw new Error(
        `WebKit could not decode the ${width} × ${height} JPEG: ${error.message}`,
        { cause: error },
      );
    }
    if (img.naturalWidth !== width || img.naturalHeight !== height)
      throw new Error(
        `Unexpected preview size ${img.naturalWidth} × ${img.naturalHeight}`,
      );
    const prefix = "data:image/jpeg;base64,";
    if (!img.src.startsWith(prefix)) throw new Error("Expected a JPEG preview");
    const response = await fetch("/preview", {
      method: "POST",
      body: img.src.slice(prefix.length),
    });
    if (!response.ok)
      throw new Error("The local receiver rejected the preview");
  }

  await click("Rehearse");
  await click("Start the rehearsal");
  await waitFor(
    "automatic OBS rehearsal",
    () =>
      report?.phase === "sending" && report.obsStarted && report.signalArrived,
  );
  await Promise.all(
    [1, 2].map(async () => {
      const image = new Image();
      image.src = "data:image/jpeg;base64," + (await invoke("capture_frame"));
      await checkImage(image, 320, 180);
    }),
  );
  await waitFor("completed rehearsal", () => report?.phase === "done");
  if (
    report.cancelled ||
    !report.hasAudio ||
    !(report.signalKbps > 0) ||
    report.targets.length !== 2 ||
    report.targets.some((t) => t.outcome !== "skipped" || t.route !== null)
  )
    throw new Error("Unexpected local rehearsal result");
  const dialog = await waitFor("local-only verdict", () =>
    [...document.querySelectorAll('[role="dialog"]')].find((el) =>
      el.textContent.includes("Local signal received"),
    ),
  );
  const preview = await waitFor("displayed rehearsal thumbnail", () =>
    dialog.querySelector('img[src^="data:image/jpeg;base64,"]'),
  );
  await checkImage(preview, 480, 270);

  const config = await invoke("get_config");
  config.settings.encoderApp = "streamlabs";
  await invoke("save_config", { config });
  report = undefined;
  await click("Rehearse again");
  await waitFor("manual rehearsal", () => report?.phase === "waitingObs");
  if (report.obsStarted)
    throw new Error("The manual rehearsal took control of OBS");
  await click("Stop the rehearsal");
  await waitFor(
    "cancelled rehearsal",
    () => report?.phase === "done" && report.cancelled,
  );
  await waitFor("visible cancellation", () =>
    dialog.textContent.includes("Rehearsal stopped"),
  );
  if (report.signalArrived || report.thumbnail)
    throw new Error(
      "Expected the manual rehearsal to stop before receiving any video",
    );
  unlisten();
  const result = await fetch("/rehearsed", { method: "POST" });
  if (!result.ok) throw new Error("Rehearsal fixture rejected completion");

  const before = await invoke("get_config");
  const reportFile = { name: "corneta-report.csv", label: "CSV", ext: "csv" };
  for (const [command, ...args] of [
    ["export_diagnostics"],
    ["export_config"],
    ["import_config"],
    [
      "save_text_file",
      new TextEncoder().encode("fixture"),
      {
        headers: { "x-corneta-file": window.btoa(JSON.stringify(reportFile)) },
      },
    ],
  ]) {
    if ((await invoke(command, ...args)) !== false)
      throw new Error(`Expected cancellation from ${command}`);
  }
  if (JSON.stringify(await invoke("get_config")) !== JSON.stringify(before))
    throw new Error("Cancelling native file panels changed the configuration");
  dialog.querySelector('button[aria-label="Close"]').click();
  await click("Settings");
  const general = await waitFor("General settings tab", () =>
    [...document.querySelectorAll('[role="tab"]')].find(
      (tab) => tab.textContent.trim() === "General",
    ),
  );
  general.focus();
  await click("Export diagnostics");
  const panels = await fetch("/panels", { method: "POST" });
  if (!panels.ok) throw new Error("Native file panel verification failed");

  // Closing hides Corneta in the menu bar, where shortcuts, the phone and the chat still use the page.
  await window.__TAURI__.window.getCurrentWindow().close();
  await waitFor("hidden page", () => document.visibilityState === "hidden");
  const speech = await invoke("read_question", {
    text: "How much time is left?",
    locale: "en",
  });
  const audio = new Audio(
    URL.createObjectURL(new Blob([speech], { type: "audio/wav" })),
  );
  let heard = false;
  audio.onended = () => (heard = true);
  await audio.play();
  await waitFor("question read aloud by the hidden page", () => heard);
  let answers = 0;
  const end = Date.now() + 20_000;
  while (Date.now() < end) {
    await invoke("get_config");
    answers += 1;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  if (answers < 15)
    throw new Error(`The hidden page answered ${answers} times in 20 seconds`);
  const background = await fetch("/background", { method: "POST" });
  if (!background.ok) throw new Error("Background fixture rejected completion");
}

window.addEventListener("DOMContentLoaded", () =>
  checkRehearsal().catch((error) =>
    fetch("/failed", { method: "POST", body: String(error?.message ?? error) }),
  ),
);
