export interface EmailSendResult {
  sent: boolean;
  reason?: string;
}

/** Sends a transactional report email via Resend when RESEND_API_KEY is configured. */
export async function sendReportEmail(params: {
  to: string;
  reportUrl: string;
  monthlySavingsUsd: number;
  annualSavingsUsd: number;
}): Promise<EmailSendResult> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return { sent: false, reason: "RESEND_API_KEY not configured" };
  }

  const from = process.env.RESEND_FROM_EMAIL || "TokenTrim <onboarding@resend.dev>";
  const monthly = Math.round(params.monthlySavingsUsd).toLocaleString("en-US");
  const annual = Math.round(params.annualSavingsUsd).toLocaleString("en-US");

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: `Your LLM Cost Audit: $${monthly}/mo ($${annual}/yr) potential savings`,
        html: `
          <div style="font-family: system-ui, sans-serif; line-height: 1.5; max-width: 560px;">
            <h2>Your TokenTrim LLM Cost Report Is Ready</h2>
            <p>Based on your workload breakdown, you could save <strong>$${monthly}/month ($${annual}/year)</strong>.</p>
            <p>
              <a href="${params.reportUrl}" style="display:inline-block;padding:10px 18px;background:#059669;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:600;">
                View Your Report
              </a>
            </p>
            <p style="font-size:12px;color:#666;">Note: Your email and company name are stripped from the public share link so you can share the savings breakdown safely.</p>
          </div>
        `,
      }),
      signal: AbortSignal.timeout(6000),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      return { sent: false, reason: `Resend HTTP ${res.status}: ${errText.slice(0, 120)}` };
    }
    return { sent: true };
  } catch (err) {
    return {
      sent: false,
      reason: err instanceof Error ? err.message : "Email request failed",
    };
  }
}
