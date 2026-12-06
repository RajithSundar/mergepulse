import { NextRequest, NextResponse } from "next/server";
import { getRepositoryDetail } from "@/lib/queries";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ owner: string; name: string }> }
) {
  const { owner, name } = await context.params;
  if (!owner || !name) {
    return NextResponse.json({ error: "Missing owner or name" }, { status: 400 });
  }

  try {
    const detail = await getRepositoryDetail(owner, name);
    if (!detail) {
      return NextResponse.json({ error: "Repository not found" }, { status: 404 });
    }
    return NextResponse.json(detail);
  } catch (err) {
    console.error("[GET /api/repos/[owner]/[name]]", err);
    return NextResponse.json(
      { error: "Failed to load repository" },
      { status: 500 }
    );
  }
}
