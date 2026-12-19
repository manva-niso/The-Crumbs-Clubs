import { Resend } from "resend";

export interface EmailPayload {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

/**
 * Sends a transactional email via Resend when RESEND_API_KEY is configured,
 * otherwise logs cleanly to stdout so local development works without keys.
 */
export async function sendTransactionalEmail(payload: EmailPayload): Promise<{
  sent: boolean;
  stubbed: boolean;
}> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || "The Crumbs Club <hello@thecrumbsclub.example>";

  if (!apiKey) {
    console.info("[email:stub]", {
      from,
      to: payload.to,
      subject: payload.subject,
      text: payload.text,
    });
    return { sent: true, stubbed: true };
  }

  try {
    const resend = new Resend(apiKey);
    await resend.emails.send({
      from,
      to: payload.to,
      subject: payload.subject,
      text: payload.text,
      html: payload.html,
    });
    return { sent: true, stubbed: false };
  } catch (err) {
    console.error("[email:error]", err);
    return { sent: false, stubbed: false };
  }
}
