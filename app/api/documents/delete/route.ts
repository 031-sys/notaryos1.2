import { NextRequest, NextResponse } from "next/server";
import { getSession } from "../../../../lib/session";
import { can } from "../../../../lib/permissions";
import { prisma } from "../../../../lib/prisma";
import { deleteObject } from "../../../../lib/storage";

export async function DELETE(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!can(session, "process_ajuan")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { documentId } = await req.json().catch(() => ({}));
  if (!documentId) return NextResponse.json({ error: "Missing documentId" }, { status: 400 });

  const doc = await prisma.document.findFirst({
    where: { id: documentId, tenantId: session.tenantId },
  });
  if (!doc) return NextResponse.json({ error: "Not found" }, { status: 404 });

  try {
    await deleteObject(doc.objectPath);
  } catch {
    // Continue even if object deletion fails
  }

  await prisma.document.delete({ where: { id: documentId } });
  return NextResponse.json({ success: true });
}
