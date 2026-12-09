import "server-only";

/**
 * The patient app sends the push and SMS alerts ("go to Station 2", "you're
 * next", "it's your turn"). This app writes straight to the database, so it
 * asks the patient app to check the queue after every change that patients
 * should hear about. Needs PATIENT_APP_URL and NOTIFY_SECRET; without them it
 * does nothing and patients still see updates on their ticket page. Never
 * throws.
 */
export async function notifyPatientApp(): Promise<void> {
  const base = process.env.PATIENT_APP_URL?.replace(/\/$/, "");
  const secret = process.env.NOTIFY_SECRET;
  if (!base || !secret) return;

  try {
    await fetch(`${base}/api/internal/notify`, {
      method: "POST",
      headers: { Authorization: `Bearer ${secret}` },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    console.error("Could not notify the patient app:", error);
  }
}
