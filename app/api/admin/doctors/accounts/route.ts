import { withAdmin } from "@/lib/api-route";
import { createDoctorAccount, listDoctorAccounts } from "@/lib/doctor-accounts";
import { json, readJsonBody } from "@/lib/errors";

export async function GET(request: Request) {
  return withAdmin(request, async () => {
    const accounts = await listDoctorAccounts();

    return json({ accounts });
  });
}

export async function POST(request: Request) {
  return withAdmin(
    request,
    async () => {
      const body = await readJsonBody(request);

      const account = await createDoctorAccount({
        fullName: String(body.fullName ?? ""),
        email: String(body.email ?? ""),
        password: String(body.password ?? ""),
        specialty: String(body.specialty ?? ""),
        department: String(body.department ?? ""),
      });

      return json({ account }, 201);
    },
    { mutation: true }
  );
}
