import { NextResponse } from "next/server";
import { getAppSettings } from "@/lib/quotas";

export async function GET() {
  try {
    const settings = await getAppSettings();
    return NextResponse.json(
      { settings },
      {
        headers: {
          // Shift /api/settings traffic to Netlify durable CDN cache while preserving 60s freshness
          "Cache-Control": "public, max-age=60, s-maxage=60, stale-while-revalidate=300",
          "Netlify-CDN-Cache-Control": "public, durable, max-age=60, stale-while-revalidate=300",
        },
      }
    );
  } catch (error) {
    console.error("GET /api/settings error:", error);
    return NextResponse.json({ settings: null });
  }
}
