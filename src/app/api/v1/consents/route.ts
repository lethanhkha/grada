import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { PRIVACY_POLICY_VERSION, TERMS_VERSION } from "@/lib/legal";
import { requireUser } from "@/server/access/guards";
import { assertSameOrigin, getClientIp, jsonError, jsonOk } from "@/server/http/response";
import { checkRateLimit } from "@/server/rate-limit";

const consentSchema = z.object({
  policyVersion: z.string().trim().min(1).max(40).default(PRIVACY_POLICY_VERSION),
  termsVersion: z.string().trim().min(1).max(40).default(TERMS_VERSION),
  purpose: z.enum(["CORE_SERVICE", "MARKETING"]).default("CORE_SERVICE"),
  method: z
    .enum(["REGISTER_FORM", "GUEST_EXAM_FORM", "OAUTH_ONBOARDING", "PROFILE_UPDATE"])
    .default("REGISTER_FORM"),
});

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const principal = await requireUser();
    const ip = getClientIp(request);

    await checkRateLimit({
      key: `consents:${principal.id}:${ip}`,
      limit: 20,
      windowSeconds: 300,
    });

    const rawBody = await request.json().catch(() => ({}));
    const body = consentSchema.parse(rawBody);
    const userAgent = request.headers.get("user-agent")?.slice(0, 300) ?? null;

    const consent = await prisma.userConsent.create({
      data: {
        userId: principal.id,
        policyVersion: body.policyVersion,
        termsVersion: body.termsVersion,
        purpose: body.purpose,
        ipAddress: ip,
        userAgent,
        method: body.method,
      },
      select: {
        id: true,
        policyVersion: true,
        termsVersion: true,
        purpose: true,
        consentedAt: true,
      },
    });

    return jsonOk({ consent }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
