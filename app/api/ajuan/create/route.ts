import { NextRequest, NextResponse } from "next/server";
import { getSession } from "../../../../lib/session";
import { can } from "../../../../lib/permissions";
import { createAjuan } from "../../../../lib/services/ajuan.service";

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!can(session, "input_client")) {
    return NextResponse.json({ error: "Tidak memiliki izin." }, { status: 403 });
  }

  let body: { namaKlien?: string; jenisAkta?: string; deadline?: string; nilaiTransaksi?: number };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Body tidak valid." }, { status: 400 });
  }

  const { namaKlien, jenisAkta, deadline, nilaiTransaksi } = body;

  if (!namaKlien || !jenisAkta) {
    return NextResponse.json({ error: "namaKlien dan jenisAkta wajib diisi." }, { status: 400 });
  }

  try {
    const ajuan = await createAjuan({
      tenantId: session.tenantId,
      namaKlien,
      jenisAkta,
      deadline: deadline ? new Date(deadline) : null,
      nilaiTransaksi: nilaiTransaksi ?? null,
    });
    return NextResponse.json({ success: true, ajuan });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal membuat ajuan." },
      { status: 500 }
    );
  }
}
