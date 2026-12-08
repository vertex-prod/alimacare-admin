import "server-only";

import nodemailer from "nodemailer";

import { ApiError } from "./errors";

/** Sends one plain-text email through the SMTP account in .env.local. */
export async function sendMail(to: string, subject: string, text: string): Promise<void> {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    throw new ApiError(
      503,
      "Email is not configured. Set SMTP_HOST, SMTP_USER and SMTP_PASS in .env.local."
    );
  }

  const port = Number(process.env.SMTP_PORT ?? 465);
  const transport = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  try {
    await transport.sendMail({
      from: process.env.SMTP_FROM || user,
      to,
      subject,
      text,
    });
  } catch (error) {
    console.error("Failed to send sign-up code email:", error);
    throw new ApiError(502, "Could not send the email. Please try again.");
  }
}
