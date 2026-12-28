import { Provider as TooltipProvider } from "@radix-ui/react-tooltip";
import React from "react";
import ReactDOM from "react-dom/client";
import { LazyMotion } from "framer-motion";
import App, { preloadScreen, initialScreen } from "./App";
import { prefetchConfig } from "./lib/store";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { api, startClient } from "./lib/api";
import { holdFormsWhileWriting, keepFromSending } from "./lib/composing";
import { I18nFromConfig } from "./lib/i18n/provider";
import { initializeTelemetry } from "./lib/telemetry";
import "./index.css";
import "./lib/visibility";
import "./lib/titleBar";
import "./lib/passwordMode";
import "./lib/undoKeys";

const loadMotionFeatures = () =>
  import("./lib/motionFeatures").then((features) => features.default);

function render() {
  ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
    <React.StrictMode>
      <ErrorBoundary app>
        <I18nFromConfig>
          <TooltipProvider delayDuration={150} skipDelayDuration={300}>
            <LazyMotion strict features={loadMotionFeatures}>
              <App />
            </LazyMotion>
          </TooltipProvider>
        </I18nFromConfig>
      </ErrorBoundary>
    </React.StrictMode>,
  );
}

window.addEventListener("keydown", keepFromSending, true);
holdFormsWhileWriting(window);

// Telemetry stays gated until local policy resolves; the shell must not await that IPC.
startClient(() => {
  prefetchConfig();
  preloadScreen(initialScreen());
  void initializeTelemetry(api);
  render();
});
