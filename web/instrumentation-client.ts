import {
  captureSitePageView,
  editorialContentIdFromDocument,
  installSiteTelemetryListeners,
} from "./lib/client/telemetry";
import { siteRoute } from "./lib/telemetry-schema";

// The phone camera shows the inside of a house, and its address has the key to a computer.
const isPrivate = /\/camera\/?$/.test(window.location.pathname);

// Install early listeners before hydration; the page view loads the SDK once the page is idle.
if (!isPrivate) {
  installSiteTelemetryListeners();
  void captureSitePageView(
    window.location.pathname,
    editorialContentIdFromDocument(),
  );
}

export function onRouterTransitionStart(url: string) {
  // Count the initial document here; the article island owns its page view to avoid duplicates.
  const { routeId } = siteRoute(url);
  if (routeId === "help_article" || routeId === "guide_article") return;
  void captureSitePageView(url);
}
