/** Runs the scripts of a page that was put together by hand, which the browser leaves alone. */

/** An address that never answers must not hold the rest of the page forever. */
const PATIENCE = 8000;

const RUNS = /^(?:|module|text\/javascript|application\/(?:x-)?javascript)$/i;

/** Every script that would run, in order. What is left in the page is a template or data. */
export const scriptsIn = (root: ParentNode): HTMLScriptElement[] =>
  [...root.querySelectorAll("script")].filter(
    ({ type, noModule }) => !noModule && RUNS.test(type.trim()),
  );

/** The libraries a page starts with can load before anything of it is on the screen. */
export function splitLibraries(
  scripts: readonly HTMLScriptElement[],
): [libraries: HTMLScriptElement[], rest: HTMLScriptElement[]] {
  const own = scripts.findIndex((script) => !script.hasAttribute("src"));
  const at = own < 0 ? scripts.length : own;
  return [scripts.slice(0, at), scripts.slice(at)];
}

const loaded = (script: HTMLScriptElement): Promise<void> =>
  new Promise((resolve) => {
    script.onload = script.onerror = () => resolve();
    setTimeout(resolve, PATIENCE);
  });

/**
 * An address with the code itself. About what a page without an origin runs in any other way, WebKit
 * says no more than "Script error.", and Chromium does not tell where a typing mistake is.
 */
export const addressOf = (code: string, name: string): string => {
  const whole = code.replace(/\p{Surrogate}/gu, "\ufffd");
  return `data:text/javascript;charset=utf-8,${encodeURIComponent(`${whole}\n//# sourceURL=${name}`)}`;
};

/** Runs them one after the other, as a page that is loading does. */
export async function runScripts(
  scripts: readonly HTMLScriptElement[],
): Promise<void> {
  for (const old of scripts) {
    const script = document.createElement("script");
    for (const name of old.getAttributeNames())
      script.setAttribute(name, old.getAttribute(name)!);
    // One made by hand would otherwise run whenever it arrives.
    script.async = old.hasAttribute("async") && old.hasAttribute("src");
    script.textContent = old.textContent;
    // The address would change what a module means by "./".
    if (!script.src && script.type !== "module" && old.textContent.trim())
      script.src = addressOf(old.textContent, "corneta-page.js");
    const waits = script.src && !script.async && loaded(script);
    if (old.isConnected) old.replaceWith(script);
    else {
      old.remove();
      document.head.append(script);
    }
    if (waits) await waits;
  }
}

/** What the browser calls the code of the JS tab when something in it goes wrong. */
export const CODE = "corneta-code.js";

export async function runCode(code: string): Promise<void> {
  if (!code.trim()) return;
  const script = document.createElement("script");
  script.src = addressOf(code, CODE);
  const ran = loaded(script);
  document.head.append(script);
  await ran;
}
