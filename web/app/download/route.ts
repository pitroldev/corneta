import { RELEASES_URL } from "../../lib/download";
import {
  isInstallerPlatform,
  latestInstallerUrl,
} from "../../lib/server/download";

export async function GET(request?: Request) {
  const platform = request
    ? new URL(request.url).searchParams.get("platform")
    : null;
  if (platform !== null && !isInstallerPlatform(platform)) {
    return new Response(null, {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  }
  const installerUrl = await latestInstallerUrl(platform ?? "windows-x86_64");
  return new Response(null, {
    status: 302,
    headers: {
      Location: installerUrl ?? RELEASES_URL,
      "Cache-Control": installerUrl
        ? "public, max-age=0, s-maxage=300, stale-while-revalidate=600"
        : "no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex",
    },
  });
}
