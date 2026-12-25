import { clientAddress, errorResponse } from "@/lib/server/http";
import {
  instagramApp,
  loginChallenge,
  loginDialogUrl,
  redirectWithoutTrace,
} from "@/lib/server/instagram-login";
import { rateLimit } from "@/lib/server/rate-limit";
import { createApiTelemetryContext } from "@/lib/server/telemetry-reporter";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const telemetry = createApiTelemetryContext(
    request,
    "instagram_start",
    "instagram",
  );
  try {
    await rateLimit(`instagram:start:${clientAddress(request)}`, 20, 60_000);
    return redirectWithoutTrace(
      loginDialogUrl(instagramApp(), loginChallenge(request)),
      telemetry,
    );
  } catch (error) {
    return errorResponse(error, telemetry);
  }
}
