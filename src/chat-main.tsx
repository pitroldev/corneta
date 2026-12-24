import { LazyMotion, MotionConfig } from "framer-motion";
import { Toaster } from "./components/Toaster";
import { Provider as TooltipProvider } from "@radix-ui/react-tooltip";
import React from "react";
import ReactDOM from "react-dom/client";
import { ChatPopout } from "./screens/ChatPopout";
import { crashText } from "./components/ErrorBoundary";
import { IS_TAURI, startClient } from "./lib/api";
import { I18nFromConfig } from "./lib/i18n/provider";
import { redactTelemetryText } from "./lib/telemetry-schema";
import "./index.css";
import "./lib/visibility";
import "./lib/titleBar";
import "./lib/undoKeys";

// Keep this entry independent of App so the popout does not load engine, navigation or shortcut setup.
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null; errorId: string | null }
> {
  state = { error: null as Error | null, errorId: null as string | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error, info: React.ErrorInfo) {
    if (IS_TAURI)
      void import("@tauri-apps/api/event")
        .then(({ emitTo }) =>
          emitTo("main", "chat://render-error", {
            message: redactTelemetryText(error.message, 500),
            stack: redactTelemetryText(info.componentStack ?? "", 2000),
          }),
        )
        .catch(() => undefined);
  }
  render() {
    if (this.state.error) {
      const text = crashText();
      return (
        <div
          style={{
            padding: 16,
            font: "13px system-ui",
            color: "#fcf3e3",
            background: "#14100a",
            height: "100vh",
            overflow: "auto",
          }}
        >
          <strong>{text.chatTitle}</strong>
          <p style={{ color: "#ff8a6a" }}>
            {redactTelemetryText(this.state.error.message || "UI error", 500)}
          </p>
          {this.state.errorId && (
            <p style={{ color: "#c6b69b" }}>
              {text.errorId}: {this.state.errorId}
            </p>
          )}
          <details style={{ marginTop: 8 }}>
            <summary>{text.details}</summary>
            <pre
              style={{ whiteSpace: "pre-wrap", marginTop: 8, color: "#ff8a6a" }}
            >
              {redactTelemetryText(
                String(this.state.error.stack || this.state.error),
                4_000,
              )}
            </pre>
          </details>
        </div>
      );
    }
    return this.props.children;
  }
}

function render() {
  ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
    <React.StrictMode>
      <ErrorBoundary>
        <I18nFromConfig>
          <TooltipProvider delayDuration={150} skipDelayDuration={300}>
            <MotionConfig reducedMotion="user">
              <LazyMotion
                strict
                features={() =>
                  import("./lib/motionFeatures").then((m) => m.default)
                }
              >
                <ChatPopout />
                <Toaster compact />
              </LazyMotion>
            </MotionConfig>
          </TooltipProvider>
        </I18nFromConfig>
      </ErrorBoundary>
    </React.StrictMode>,
  );
}

startClient(render);
