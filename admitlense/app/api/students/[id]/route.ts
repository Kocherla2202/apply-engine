import { NextResponse } from "next/server";
import { deleteStudent } from "@/lib/store";

export const dynamic = "force-dynamic";

// "Delete my data": removes the encrypted record entirely.
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ok = await deleteStudent(id);
  return NextResponse.json({ deleted: ok }, { status: ok ? 200 : 404 });
}
