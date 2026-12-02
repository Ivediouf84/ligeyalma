import { NextResponse } from "next/server";
import { getAppSettings } from "@/lib/quotas";

export async function GET() {
  try {
    const settings = await getAppSettings();
    return NextResponse.json({ settings });
  } catch (error) {
    console.error("GET /api/settings error:", error);
    return NextResponse.json({ settings: null });
  }
}
