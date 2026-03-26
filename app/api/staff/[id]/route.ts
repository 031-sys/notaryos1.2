import { NextRequest, NextResponse } from "next/server";
import { getSession } from "../../../../lib/session";
import { can } from "../../../../lib/permissions";
import { deleteStaff } from "../../../../lib/services/staff.service";

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getSession();

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!can(session, "manage_staff")) {
    return NextResponse.json(
      { error: "Anda tidak memiliki izin untuk menghapus staff." },
      { status: 403 }
    );
  }

  const staffId = params.id;
  if (!staffId) {
    return NextResponse.json({ error: "ID staff tidak valid." }, { status: 400 });
  }

  try {
    await deleteStaff(staffId, session.tenantId);
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal menghapus staff.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
