import { registerAdmin } from "@/lib/auth";
import {
  assertSameOrigin,
  errorResponse,
  json,
  readJsonBody,
} from "@/lib/errors";
import { clientKey, createLimiter } from "@/lib/rate-limit";
import { requiredString } from "@/lib/validation";

// 10 attempts per IP per 15 minutes.
const recordAttempt = createLimiter(
  10,
  15 * 60 * 1000,
  "Too many attempts. Please wait a few minutes and try again."
);

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    recordAttempt(clientKey(request));

    const body = await readJsonBody(request);
    const username = requiredString(body.username, "Username", 40);
    const password = requiredString(body.password, "Password", 200);
    const signupCode = requiredString(body.signupCode, "Sign-up code", 200);

    const session = await registerAdmin(username, password, signupCode);

    return json({ username: session.username, expiresAt: session.expiresAt }, 201);
  } catch (error) {
    return errorResponse(error);
  }
}
