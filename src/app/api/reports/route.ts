import { NextResponse } from "next/server";
import { analyzeWorkloads } from "@/lib/cost-engine";
import { sendReportEmail } from "@/lib/email";
import { checkRateLimit, extractClientIp } from "@/lib/rate-limit";
import { saveReportRecord } from "@/lib/storage";
import { LeadCaptureSchema } from "@/lib/types";

export async function POST(request: Request) {
  const ip = extractClientIp(request);
  const rate = checkRateLimit(ip, "reports", 5, 60 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: `Too many saved reports from this IP. Please wait ${rate.retryAfterSec}s before saving another.`,
      },
      { status: 429 }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = LeadCaptureSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Please provide a valid email and workload.",
      },
      { status: 400 }
    );
  }

  // Recompute deterministically on the server so report totals cannot be forged
  const report = analyzeWorkloads(parsed.data.workloads);
  const saved = await saveReportRecord({
    email: parsed.data.email,
    companyName: parsed.data.companyName,
    role: parsed.data.role,
    monthlySpendBand: parsed.data.monthlySpendBand,
    workloads: parsed.data.workloads,
    report,
  });

  const origin =
    process.env.NEXT_PUBLIC_APP_URL ||
    request.headers.get("origin") ||
    "http://localhost:3000";
  const publicUrl = `${origin.replace(/\/$/, "")}/report/${saved.id}`;

  const emailResult = await sendReportEmail({
    to: parsed.data.email,
    reportUrl: publicUrl,
    monthlySavingsUsd: report.totalMonthlySavings,
    annualSavingsUsd: report.totalAnnualSavings,
  });

  return NextResponse.json({
    ok: true,
    id: saved.id,
    publicUrl,
    emailSent: emailResult.sent,
    emailNote: emailResult.reason ?? null,
  });
}
