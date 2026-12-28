import { Component, type ErrorInfo, type ReactNode } from "react";
import { captureException } from "../../lib/telemetry";

/** The summary stands where GO LIVE was, so one that cannot be drawn has to give the place back. */
export class EndedGuard extends Component<
  { children: ReactNode; onFailed: () => void },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, { componentStack }: ErrorInfo) {
    captureException(error, {
      handled: true,
      severity: "error",
      error_code: "screen_render_failed",
      stage: "screen_render",
      screen_id: "golive",
      component_stack: componentStack ?? undefined,
    });
    this.props.onFailed();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
