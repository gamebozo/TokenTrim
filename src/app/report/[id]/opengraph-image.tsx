import { ImageResponse } from "next/og";
import { getPublicReportById } from "@/lib/storage";

export const alt = "TokenTrim LLM Cost Optimization Report";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

function fmtUsd(value: number): string {
  return "$" + Math.round(value).toLocaleString("en-US");
}

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const record = await getPublicReportById(id);

  const annual = record ? fmtUsd(record.report.totalAnnualSavings) : "$0";
  const monthlySaved = record ? fmtUsd(record.report.totalMonthlySavings) : "$0";
  const current = record ? fmtUsd(record.report.currentMonthlySpend) : "$0";
  const optimized = record ? fmtUsd(record.report.optimizedMonthlySpend) : "$0";
  const pct = record ? Math.round(record.report.savingsPct) : 0;
  const lineCount = record ? record.workloads.length : 0;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px",
          backgroundColor: "#09090b",
          color: "#fafafa",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "10px",
                backgroundColor: "#047857",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "24px",
                fontWeight: 700,
              }}
            >
              T
            </div>
            <div style={{ fontSize: "28px", fontWeight: 700 }}>TokenTrim by Meterline</div>
          </div>
          <div
            style={{
              fontSize: "20px",
              color: "#a1a1aa",
              border: "1px solid #27272a",
              padding: "8px 18px",
              borderRadius: "999px",
            }}
          >
            {lineCount} Workload{lineCount === 1 ? "" : "s"} Audited
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div style={{ fontSize: "24px", color: "#34d399", fontWeight: 600 }}>
            ESTIMATED ANNUAL LLM API SAVINGS
          </div>
          <div style={{ fontSize: "86px", fontWeight: 800, lineHeight: 1.05 }}>
            {annual}/yr ({pct}% off)
          </div>
          <div style={{ fontSize: "30px", color: "#d4d4d8" }}>
            {current}/mo → {optimized}/mo ({monthlySaved}/mo saved)
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: "20px",
            color: "#71717a",
            borderTop: "1px solid #27272a",
            paddingTop: "20px",
          }}
        >
          <span>Model Right-Sizing • Prompt Caching • Batch 24h • Routing</span>
          <span>No PII Exposed</span>
        </div>
      </div>
    ),
    size
  );
}
