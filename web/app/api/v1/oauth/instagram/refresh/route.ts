import {
  apiJson,
  clientAddress,
  errorResponse,
  readJson,
  requiredString,
} from "@/lib/server/http";
import { extendToken, instagramApp } from "@/lib/server/instagram-login";
import { rateLimit } from "@/lib/server/rate-limit";
import { createApiTelemetryContext } from "@/lib/server/telemetry-reporter";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const telemetry = createApiTelemetryContext(
    request,
    "instagram_refresh",
    "instagram",
  );
  try {
    await rateLimit(`instagram:refresh:${clientAddress(request)}`, 60, 60_000);
    const app = instagramApp();
    const body = await readJson<{ accessToken?: unknown }>(request);
    const accessToken = requiredString(body.accessToken, "accessToken");
    return apiJson(await extendToken(app, accessToken), telemetry);
  } catch (error) {
    return errorResponse(error, telemetry);
  }
}
