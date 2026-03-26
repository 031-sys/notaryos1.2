import { NextRequest, NextResponse } from "next/server";
import { getSession } from "../../../../lib/session";
import { can } from "../../../../lib/permissions";
import { sessionCan } from "../../../../lib/permission";
import { pickupAjuan } from "../../../../lib/services/ajuan.service";

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!can(session, "process_ajuan")) {
    return NextResponse.json({ success: false, message: "Akses ditolak" }, { status: 403 });
  }
  if (!sessionCan(session, "ajuan.process")) {
    return NextResponse.json({ success: false, message: "Akses ditolak" }, { status: 403 });
  }

  let body: { ajuanId?: string; pickedUpBy?: string; pickupProofUrl?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Body tidak valid." }, { status: 400 });
  }

  const { ajuanId, pickedUpBy, pickupProofUrl } = body;
  if (!ajuanId || !pickedUpBy) {
    return NextResponse.json({ error: "ajuanId dan pickedUpBy wajib diisi." }, { status: 400 });
  }

  try {
    const result = await pickupAjuan({
      ajuanId,
      tenantId: session.tenantId,
      pickedUpBy,
      pickupProofUrl: pickupProofUrl ?? null,
    });
    return NextResponse.json({ success: true, ajuan: result[0] });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal mencatat pengambilan." },
      { status: 500 }
    );
  }
}
