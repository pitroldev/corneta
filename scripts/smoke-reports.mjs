// Real Chromium + built worker smoke test. Uses a disposable browser profile;
// never reads Corneta's desktop configuration, reports, recordings or accounts.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import {
  access,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import { preview } from "vite";

const browser =
  process.argv[2] ??
  process.env.CORNETA_CHROMIUM_PATH ??
  (process.platform === "darwin"
    ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
    : "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe");
const locale = process.env.CORNETA_SMOKE_LOCALE || "pt-BR";
const labels = {
  en: {
    consent: "Turn both off",
    usage: "Send usage data",
    crashes: "Send crash reports",
    reports: "Reports",
    moments: "Moments",
    display: "Display",
    questions: "Questions only",
    questionPanel: "Questions & audio",
    download: "Download",
    noVideo: "This stream was not recorded",
  },
  "pt-BR": {
    consent: "Desligar as duas",
    usage: "Enviar dados de uso",
    crashes: "Enviar relatórios de falha",
    reports: "Relatórios",
    moments: "Momentos",
    display: "Exibição",
    questions: "Só perguntas",
    questionPanel: "Perguntas e fone",
    download: "Baixar",
    noVideo: "Essa live não foi gravada",
  },
  es: {
    consent: "Desactivar las dos",
    usage: "Enviar datos de uso",
    crashes: "Enviar informes de fallos",
    reports: "Informes",
    moments: "Momentos",
    display: "Vista",
    questions: "Solo preguntas",
    questionPanel: "Preguntas y auriculares",
    download: "Descargar",
    noVideo: "Este stream no se grabó",
  },
}[locale];
assert(labels, "Smoke locale must be pt-BR, en or es");
const output = process.env.CORNETA_SMOKE_OUTPUT_DIR
  ? path.resolve(process.env.CORNETA_SMOKE_OUTPUT_DIR)
  : await mkdtemp(path.join(tmpdir(), "corneta-smoke-result-"));
await mkdir(output, { recursive: true });
const screenshot = path.join(output, `report-${locale}.png`);
const reportFile = path.join(output, `result-${locale}.json`);
await access(browser);
const profile = await mkdtemp(path.join(tmpdir(), "corneta-browser-smoke-"));
const server = await preview({
  preview: { host: "127.0.0.1", port: 0, open: false },
});
const address = server.httpServer.address();
const base = `http://127.0.0.1:${address.port}`;
const child = spawn(
  browser,
  [
    "--headless=new",
    "--no-first-run",
    "--disable-background-networking",
    "--remote-debugging-port=0",
    `--user-data-dir=${profile}`,
    "about:blank",
  ],
  { windowsHide: true, stdio: "ignore" },
);
child.on("error", (error) => {
  console.error(error);
  process.exitCode = 1;
});
let socket;
let stage = "browser-start";
let captureScreenshot;
let browserVersion;
let pending;
try {
  let port;
  for (let attempt = 0; attempt < 100; attempt++) {
    try {
      port = Number(
        (
          await readFile(path.join(profile, "DevToolsActivePort"), "utf8")
        ).split("\n")[0],
      );
      break;
    } catch {
      await pause(100);
    }
  }
  assert(port, "Browser debugging endpoint did not start");
  const tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  socket = new WebSocket(
    tabs.find((tab) => tab.type === "page").webSocketDebuggerUrl,
  );
  await once(socket, "open");
  let serial = 0;
  pending = new Map();
  const errors = [];
  const call = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++serial;
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`CDP timeout: ${method}`));
      }, 20_000);
      pending.set(id, { resolve, reject, timer });
      socket.send(JSON.stringify({ id, method, params }));
    });
  socket.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    const request = pending.get(message.id);
    if (request) {
      pending.delete(message.id);
      clearTimeout(request.timer);
      if (message.error) request.reject(new Error(message.error.message));
      else request.resolve(message.result);
    }
    if (message.method === "Runtime.exceptionThrown")
      errors.push(message.params.exceptionDetails.text);
    if (message.method === "Fetch.requestPaused") {
      const local = new URL(message.params.request.url).origin === base;
      void call(local ? "Fetch.continueRequest" : "Fetch.failRequest", {
        requestId: message.params.requestId,
        ...(local ? {} : { errorReason: "BlockedByClient" }),
      }).catch(() => {});
    }
  });
  const evaluate = async (expression) => {
    const result = await call("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    assert(!result.exceptionDetails, JSON.stringify(result.exceptionDetails));
    return result.result.value;
  };
  const until = async (expression) => {
    for (let attempt = 0; attempt < 100; attempt++) {
      if (await evaluate(expression)) return;
      await pause(100);
    }
    throw new Error(`UI condition timed out: ${expression}`);
  };
  const resize = (width, height) =>
    call("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: false,
    });
  const press = async (key, windowsVirtualKeyCode, text) => {
    const event = { key, code: key, windowsVirtualKeyCode };
    await call("Input.dispatchKeyEvent", { type: "keyDown", ...event, text });
    await call("Input.dispatchKeyEvent", { type: "keyUp", ...event });
  };
  await call("Runtime.enable");
  await call("Page.enable");
  browserVersion = (await call("Browser.getVersion")).product;
  captureScreenshot = async () => {
    const capture = await call("Page.captureScreenshot", { format: "png" });
    await writeFile(screenshot, Buffer.from(capture.data, "base64"));
  };
  await call("Fetch.enable", {
    patterns: [{ urlPattern: "https://*" }, { urlPattern: "http://*" }],
  });
  await resize(1080, 800);
  const legal = await readFile("src/lib/legal.ts", "utf8");
  const version = legal.match(/LEGAL_ACCEPT_VERSION = "([^"]+)"/)[1];
  await call("Page.addScriptToEvaluateOnNewDocument", {
    source: `
    Object.defineProperty(navigator, "languages", { get: () => [${JSON.stringify(locale)}] });
    Object.defineProperty(navigator, "language", { get: () => ${JSON.stringify(locale)} });
    localStorage.setItem("corneta.welcomed", "1");
    localStorage.setItem("corneta.legal.accepted", JSON.stringify({ version: ${JSON.stringify(version)}, at: new Date().toISOString() }));
  `,
  });
  stage = "consent";
  await call("Page.navigate", { url: base });
  // Dismiss the notice through its real UI, in this disposable profile only.
  await until(
    `[...document.querySelectorAll('button')].some(button => button.textContent.trim() === ${JSON.stringify(labels.consent)})`,
  );
  const consentDefaults = await evaluate(
    `(() => {
      const switches = [...document.querySelectorAll('[role="dialog"] [role="switch"]')];
      return ${JSON.stringify([labels.usage, labels.crashes])}.map(label =>
        switches.find(toggle => toggle.getAttribute('aria-label') === label)?.getAttribute('aria-checked')
      );
    })()`,
  );
  assert.deepEqual(
    consentDefaults,
    ["false", "true"],
    "Fresh desktop preferences must opt in to usage and opt out of crash reports",
  );
  await evaluate(
    `[...document.querySelectorAll('button')].find(button => button.textContent.trim() === ${JSON.stringify(labels.consent)}).click()`,
  );
  await until(`!document.querySelector('[role="dialog"]')`);
  stage = "report-list";
  await until(
    `[...document.querySelectorAll('button')].some(button => (button.getAttribute('aria-label') || button.textContent).includes(${JSON.stringify(labels.reports)}))`,
  );
  await evaluate(
    `[...document.querySelectorAll('button')].find(button => (button.getAttribute('aria-label') || button.textContent).includes(${JSON.stringify(labels.reports)})).click()`,
  );
  await until(`document.querySelectorAll('[data-session]').length > 1`);
  assert(
    await evaluate(
      `document.querySelectorAll('[data-session]')[1].getBoundingClientRect().bottom <= innerHeight`,
    ),
    "Earlier streams must show in the default window without scrolling",
  );
  await resize(1440, 600);
  const previousScroll = await evaluate(
    `(() => { const scroller = document.getElementById('screen-scroll'); scroller.scrollTop = scroller.scrollHeight; return scroller.scrollTop; })()`,
  );
  assert(
    previousScroll > 0,
    "The list must actually be scrolled before testing report navigation",
  );
  stage = "report-open-top";
  const session = await evaluate(
    `(() => { const latest = document.querySelector('[data-session]'); latest.click(); return latest.dataset.session; })()`,
  );
  const download = `[...document.querySelectorAll('button')].find(button => button.textContent.trim() === ${JSON.stringify(labels.download)} && !button.disabled)`;
  await until(`!!${download}`);
  await until(`document.getElementById('screen-scroll').scrollTop <= 1`);
  assert(
    await evaluate(
      `document.body.textContent.includes(${JSON.stringify(labels.noVideo)})`,
    ),
    "Synthetic no-video state must be visible",
  );
  await resize(1080, 800);
  assert(
    await evaluate(
      `[...document.querySelectorAll('h3')].find(title => title.textContent === ${JSON.stringify(labels.moments)}).closest('.grid').getBoundingClientRect().bottom <= innerHeight`,
    ),
    "Audience and moments must fit the default window without scrolling",
  );
  await resize(1440, 1000);
  stage = "download-keyboard-focus";
  await call("Page.bringToFront");
  await evaluate(`${download}.focus()`);
  await press("Enter", 13, "\r");
  await until(`!!document.activeElement?.closest('[role="menu"]')`);
  await press("Escape", 27);
  await until(`!document.querySelector('[role="menu"]')`);
  assert(
    await evaluate(`document.activeElement === ${download}`),
    "Escape must return the focus to the download button",
  );
  await press("Enter", 13, "\r");
  await until(`!!document.activeElement?.closest('[role="menu"]')`);
  await press("End", 35);
  await press("Enter", 13, "\r");
  await until(`!!document.activeElement?.closest('[role="dialog"]')`);
  await press("Escape", 27);
  await until(`!document.querySelector('[role="dialog"]')`);
  await until(`document.activeElement === ${download}`);
  // Browser zoom/text scaling: avoid a horizontal document scrollbar or clipped
  // main story when a streamer uses larger fonts.
  await evaluate(`document.documentElement.style.fontSize = '20px'`);
  await evaluate(
    `new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))`,
  );
  assert(
    await evaluate(
      `document.getElementById('screen-scroll').scrollWidth <= document.getElementById('screen-scroll').clientWidth + 1`,
    ),
    "Large-font story must not overflow horizontally",
  );
  await evaluate(`document.documentElement.style.fontSize = ''`);
  await captureScreenshot();
  stage = "report-back-focus";
  await evaluate(`document.querySelector('article header button').click()`);
  await until(
    `document.activeElement?.dataset.session === ${JSON.stringify(session)}`,
  );

  const assets = await readdir("dist/assets");
  stage = "camera-worker";
  const cameraWorker = assets.find((file) =>
    /^camera\.worker-.*\.js$/.test(file),
  );
  assert(cameraWorker, "Built camera worker is missing");
  const cameraResult = await evaluate(`(async () => {
    const worker = new Worker('/assets/${cameraWorker}', { type: 'module' });
    try {
      const context = new OffscreenCanvas(320, 180).getContext('2d');
      const oval = (color, x, y, width, height) => {
        context.fillStyle = color;
        context.beginPath();
        context.ellipse(x, y, width, height, 0, 0, 2 * Math.PI);
        context.fill();
      };
      context.fillStyle = '#50606f';
      context.fillRect(0, 0, 320, 180);
      oval('#322319', 200, 89, 45, 52);
      oval('#e0ac8c', 200, 100, 36, 45);
      for (const x of [185, 215]) {
        oval('#3c281e', x, 85, 9, 2);
        oval('#f5f5f5', x, 94, 7, 4);
        oval('#281e19', x, 94, 3, 4);
      }
      oval('#be8269', 200, 109, 5, 5);
      oval('#aa4646', 200, 124, 14, 4);
      const { data: rgba } = context.getImageData(0, 0, 320, 180);
      const { faces, gray } = await new Promise((resolve, reject) => {
        worker.onmessage = event => resolve(event.data);
        worker.onerror = () => reject(Error('Camera worker failed'));
        worker.postMessage({ width: 320, height: 180, rgba }, [rgba.buffer]);
      });
      return {
        centers: faces.map(face => [face.x + face.width / 2, face.y + face.height / 2].map(at => Math.round(at / 20) * 20)),
        pixels: gray.length,
        detached: rgba.byteLength === 0,
      };
    } finally { worker.terminate(); }
  })()`);
  assert.deepEqual(cameraResult, {
    centers: [[200, 100]],
    pixels: 320 * 180,
    detached: true,
  });

  stage = "large-report-worker";
  const workerFile = assets.find((file) =>
    /^report\.worker-.*\.js$/.test(file),
  );
  assert(workerFile, "Built report worker is missing");
  const result = await evaluate(`(async () => {
    const worker = new Worker('/assets/${workerFile}', { type: 'module' });
    let serial = 0;
    const run = task => new Promise((resolve, reject) => {
      worker.onmessage = event => event.data.error ? reject(Error(event.data.error)) : resolve(event.data.result);
      worker.onerror = () => reject(Error('Worker failed'));
      worker.postMessage({ id: ++serial, task }, task.raw instanceof ArrayBuffer ? [task.raw] : []);
    });
    try {
      const raw = [{kind:'meta',id:'1786151052661',startedAt:1000,mode:'per-platform',platforms:[]}];
      for(let i=0;i<14400;i++) raw.push({kind:'sample',t:1000+i*2000,cpu:50+(i%30),targets:[]});
      raw.push({kind:'end',endedAt:28801000});
      const bytes = new TextEncoder().encode(raw.map(line=>JSON.stringify(line)).join('\\n')).buffer;
      const start = performance.now();
      const detail = await run({kind:'analyze',raw:bytes,locale:'pt-BR'});
      const analysisMs = performance.now()-start;
      const chat = Array.from({length:10000},(_,i)=>JSON.stringify({t:i,m:'message '+i,i:String(i),p:'twitch'}));
      chat.push(JSON.stringify({t:20000,del:'5000'}));
      const page = await run({kind:'chat',raw:chat.join('\\n'),epoch:5100});
      const latePage = await run({kind:'chatPage',epoch:9000});
      const exported = await run({kind:'export',changes:{markers:detail.data.markers,offsetMs:detail.data.offsetMs,recordingsDeleted:false},format:'json',anonymous:true,locale:'pt-BR'});
      if(!(exported.content instanceof Uint8Array))throw Error("Expected a transferred report");
      JSON.parse(new TextDecoder().decode(exported.content));
      await run({kind:"clearChat"});
      if((await run({kind:"chatPage",epoch:5100})).total!==0)throw Error("Retained chat after clear");
      return {samples:detail.data.samples.length,detached:bytes.byteLength===0,pageSize:page.messages.length,latePageSize:latePage.messages.length,seekChangedPage:latePage.messages.some(message=>message.i==='9000')&&!page.messages.some(message=>message.i==='9000'),total:page.total,deleted:page.messages.find(message=>message.i==='5000').deleted,exportBytes:exported.content.length,analysisMs};
    } finally { worker.terminate(); }
  })()`);
  assert.equal(result.samples, 14400);
  assert.equal(result.detached, true);
  assert.equal(result.total, 10000);
  assert.equal(result.deleted, true);
  assert(result.pageSize <= 700);
  assert(result.latePageSize <= 700);
  assert(result.seekChangedPage);
  assert(result.exportBytes > 0);
  stage = "small-chat-window";
  await resize(320, 600);
  await call("Page.navigate", { url: base + "/chat.html" });
  await until("!!document.querySelector('button[aria-haspopup=menu]')");
  assert.equal(await evaluate("document.documentElement.lang"), locale);
  await evaluate(
    "document.querySelector('button[aria-haspopup=menu]').click()",
  );
  const displayItem = `[...document.querySelectorAll('[role=menuitem]')].find(item => item.textContent.trim() === ${JSON.stringify(labels.display)})`;
  await until(`!!${displayItem}`);
  await evaluate(`${displayItem}.click()`);
  await until("!!document.getElementById('popout-settings')");
  assert(
    await evaluate(
      "document.getElementById('popout-settings').getBoundingClientRect().height<=361 && document.documentElement.scrollWidth<=321",
    ),
    "Floating chat settings must fit the viewport",
  );
  await press("Escape", 27);
  await until("!document.getElementById('popout-settings')");
  stage = "small-chat-questions";
  await evaluate(
    `document.querySelector('button[aria-label^=${JSON.stringify(labels.questions)}]').click()`,
  );
  await until(
    `[...document.querySelectorAll('section')].some(panel => panel.getAttribute("aria-label") === ${JSON.stringify(labels.questionPanel)} && panel.clientHeight > 0)`,
  );
  assert(
    await evaluate("document.documentElement.scrollWidth<=321"),
    "Floating chat questions must fit the viewport",
  );
  stage = "deck-welcome";
  await call("Page.navigate", { url: base + "/deck.html" });
  await until("!!document.querySelector('.deck-root h1')");
  assert.equal(await evaluate("document.documentElement.lang"), locale);
  assert(
    await evaluate(
      "!!document.querySelector('link[rel=manifest]') && document.documentElement.scrollWidth<=321",
    ),
    "Deck must show an installable layout without overflow",
  );
  assert.deepEqual(errors, []);
  const summary = {
    outcome: "passed",
    locale,
    browserVersion,
    ...result,
    reportOpenedAtTop: true,
    noVideo: true,
    keyboardFocusRestored: true,
    largeTextNoOverflow: true,
    telemetryDefaults: "usage-off-crashes-on",
  };
  await writeFile(reportFile, JSON.stringify(summary, null, 2) + "\n");
  console.log(JSON.stringify({ ...summary, screenshot }, null, 2));
} catch (error) {
  await captureScreenshot?.().catch(() => {});
  // Only constants/counters and the synthetic fixture screenshot are uploadable.
  // Never include exception messages, console text, requests, tokens or profiles.
  await writeFile(
    reportFile,
    JSON.stringify(
      { outcome: "failed", locale, stage, browserVersion },
      null,
      2,
    ) + "\n",
  );
  throw error;
} finally {
  for (const request of pending?.values() || []) clearTimeout(request.timer);
  socket?.close();
  child.kill();
  await new Promise((resolve) => server.httpServer.close(resolve));
  await rm(profile, {
    recursive: true,
    force: true,
    maxRetries: 10,
    retryDelay: 200,
  });
}
