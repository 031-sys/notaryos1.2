import { NextRequest, NextResponse } from "next/server";
import { getSession } from "../../../../lib/session";
import { can } from "../../../../lib/permissions";
import { prisma } from "../../../../lib/prisma";
import { getPresignedDownloadUrl } from "../../../../lib/storage";

export async function GET(
  _req: NextRequest,
  { params }: { params: { ajuanId: string } }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const canAccess = can(session, "process_ajuan") || can(session, "input_client");
  if (!canAccess) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const ajuan = await prisma.ajuan.findFirst({
    where: { id: params.ajuanId, tenantId: session.tenantId },
  });
  if (!ajuan) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const docs = await prisma.document.findMany({
    where: { ajuanId: params.ajuanId, tenantId: session.tenantId },
    orderBy: { createdAt: "desc" },
  });

  const docsWithUrls = await Promise.all(
    docs.map(async (doc) => {
      let downloadUrl: string | null = null;
      try {
        downloadUrl = await getPresignedDownloadUrl(doc.objectPath);
      } catch {
        downloadUrl = null;
      }
      return { ...doc, downloadUrl };
    })
  );

  return NextResponse.json({ documents: docsWithUrls });
}

export async function POST(
  req: NextRequest,
  { params }: { params: { ajuanId: string } }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const canAccess = can(session, "process_ajuan") || can(session, "input_client");
  if (!canAccess) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const ajuan = await prisma.ajuan.findFirst({
    where: { id: params.ajuanId, tenantId: session.tenantId },
  });
  if (!ajuan) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const { name, objectPath, contentType, size } = body;

  if (!name || !objectPath) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  const doc = await prisma.document.create({
    data: {
      tenantId: session.tenantId,
      ajuanId: params.ajuanId,
      name,
      objectPath,
      contentType: contentType || "application/octet-stream",
      size: size || 0,
      uploadedBy: session.name,
    },
  });

  return NextResponse.json({ document: doc }, { status: 201 });
}
