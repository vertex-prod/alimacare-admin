import { withAdmin } from "@/lib/api-route";
import { json } from "@/lib/errors";
import { createSignupCode } from "@/lib/signup-codes";

export async function POST(request: Request) {
  return withAdmin(
    request,
    async (session) => json(await createSignupCode(session.username), 201),
    { mutation: true }
  );
}
