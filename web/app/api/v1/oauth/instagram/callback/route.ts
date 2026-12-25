import { clientAddress, errorResponse } from "@/lib/server/http";
import {
  desktopCallbackUrl,
  instagramApp,
  loginChallenge,
  redirectWithoutTrace,
} from "@/lib/server/instagram-login";
import { rateLimit } from "@/lib/server/rate-limit";
import { createApiTelemetryContext } from "@/lib/server/telemetry-reporter";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const telemetry = createApiTelemetryContext(
    request,
    "instagram_callback",
    "instagram",
  );
  try {
    await rateLimit(`instagram:callback:${clientAddress(request)}`, 20, 60_000);
    return redirectWithoutTrace(
      desktopCallbackUrl(
        instagramApp(),
        loginChallenge(request),
        new URL(request.url).searchParams,
      ),
      telemetry,
    );
  } catch (error) {
    return errorResponse(error, telemetry);
  }
}
