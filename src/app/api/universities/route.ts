import { NextRequest, NextResponse } from "next/server";
import { listUniversities } from "@/lib/universities";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q") ?? undefined;
  const category = req.nextUrl.searchParams.get("category") ?? undefined;

  try {
    const items = await listUniversities({ q, category });
    return NextResponse.json({ items, total: items.length });
  } catch (err) {
    console.error("[GET /api/universities]", err);
    return NextResponse.json(
      { error: "Failed to load universities" },
      { status: 500 }
    );
  }
}
