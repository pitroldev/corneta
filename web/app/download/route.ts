import { RELEASES_URL } from "../../lib/download";
import { latestInstallerUrl } from "../../lib/server/download";

export async function GET(request?: Request) {
  const platform = request
    ? new URL(request.url).searchParams.get("platform")
    : null;
  if (
    platform !== null &&
    platform !== "darwin-aarch64" &&
    platform !== "darwin-x86_64" &&
    platform !== "windows-x86_64"
  ) {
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
        ? "public, max-age=0, s-maxage=300"
        : "no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex",
    },
  });
}
