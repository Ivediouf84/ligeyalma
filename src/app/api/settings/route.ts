import { NextResponse } from "next/server";
import { getAppSettings } from "@/lib/quotas";

export async function GET() {
  try {
    const settings = await getAppSettings();
    return NextResponse.json(
      { settings },
      {
        headers: {
          // Shift /api/settings traffic from 10GB Origin quota to 100GB CDN quota
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      }
    );
  } catch (error) {
    console.error("GET /api/settings error:", error);
    return NextResponse.json({ settings: null });
  }
}
