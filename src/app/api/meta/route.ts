import { NextResponse } from "next/server";
import { getIndexMeta } from "@/lib/queries";

export async function GET() {
  try {
    const meta = await getIndexMeta();
    return NextResponse.json(meta);
  } catch (err) {
    console.error("[GET /api/meta]", err);
    return NextResponse.json(
      { error: "Failed to load index metadata" },
      { status: 500 }
    );
  }
}
