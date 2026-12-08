import { ApiError, assertSameOrigin, errorResponse, json, readJsonBody } from "@/lib/errors";
import { sendMail } from "@/lib/mailer";
import { clientKey, createLimiter } from "@/lib/rate-limit";
import { createSignupCode, SIGNUP_CODE_TTL_SECONDS } from "@/lib/signup-codes";
import { requiredString } from "@/lib/validation";

// 5 requests per IP per 15 minutes, and one request per 30 seconds overall so
// the supervisor's inbox cannot be flooded.
const limitPerIp = createLimiter(
  5,
  15 * 60 * 1000,
  "Too many requests. Please wait a few minutes and try again."
);
const limitGlobal = createLimiter(
  1,
  30 * 1000,
  "A code was just requested. Please wait 30 seconds and try again."
);

/**
 * A receptionist types the hospital's Gmail; if it is the supervisor's address
 * (SUPERVISOR_EMAIL), a one-time code is emailed there. The receptionist never
 * sees the code: the supervisor reads it out. Any other address gets the same
 * response and no email.
 */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    limitPerIp(clientKey(request));

    const body = await readJsonBody(request);
    const email = requiredString(body.email, "Email", 200).toLowerCase();
    const supervisor = process.env.SUPERVISOR_EMAIL?.trim().toLowerCase();

    if (!supervisor) {
      throw new ApiError(503, "Sign up is not enabled. Set SUPERVISOR_EMAIL in .env.local.");
    }

    if (email === supervisor) {
      limitGlobal("all");

      const { code, ttlSeconds } = await createSignupCode("email request");

      await sendMail(
        supervisor,
        "AlimaCare receptionist sign-up code",
        `Someone is requesting a receptionist account.\n\n` +
          `Sign-up code: ${code}\n\n` +
          `It expires in ${ttlSeconds} seconds and works once. ` +
          `Only give it to the receptionist you expect. If you did not expect this, ignore this email.`
      );
    }

    return json({ sent: true, ttlSeconds: SIGNUP_CODE_TTL_SECONDS });
  } catch (error) {
    return errorResponse(error);
  }
}
