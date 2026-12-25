import {
  apiJson,
  clientAddress,
  errorResponse,
  readJson,
  requiredString,
} from "@/lib/server/http";
import {
  exchangeCode,
  extendToken,
  instagramApp,
  openSignedCode,
} from "@/lib/server/instagram-login";
import { rateLimit } from "@/lib/server/rate-limit";
import { createApiTelemetryContext } from "@/lib/server/telemetry-reporter";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const telemetry = createApiTelemetryContext(
    request,
    "instagram_exchange",
    "instagram",
  );
  try {
    await rateLimit(`instagram:exchange:${clientAddress(request)}`, 20, 60_000);
    const app = instagramApp();
    const body = await readJson<{ code?: unknown; codeVerifier?: unknown }>(
      request,
    );
    const code = openSignedCode(
      app,
      requiredString(body.code, "code"),
      requiredString(body.codeVerifier, "codeVerifier", 128),
    );
    const { accessToken } = await exchangeCode(app, code);
    return apiJson(await extendToken(app, accessToken), telemetry);
  } catch (error) {
    return errorResponse(error, telemetry);
  }
}
