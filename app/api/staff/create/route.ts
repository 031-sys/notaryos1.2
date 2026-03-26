import { NextRequest, NextResponse } from "next/server";
import { getSession } from "../../../../lib/session";
import { can } from "../../../../lib/permissions";
import { sessionCan } from "../../../../lib/permission";
import {
  createStaff,
  StaffPositionKey,
} from "../../../../lib/services/staff.service";

export async function POST(req: NextRequest) {
  const session = await getSession();

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!can(session, "manage_staff") || !sessionCan(session, "staff.create")) {
    return NextResponse.json(
      { success: false, message: "Akses ditolak" },
      { status: 403 }
    );
  }

  let body: { name?: string; email?: string; password?: string; position?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Body tidak valid." }, { status: 400 });
  }

  const { name, email, password, position } = body;

  if (!email || !password) {
    return NextResponse.json(
      { error: "Email dan password wajib diisi." },
      { status: 400 }
    );
  }

  if (password.length < 6) {
    return NextResponse.json(
      { error: "Password minimal 6 karakter." },
      { status: 400 }
    );
  }

  const host = req.headers.get("host");
  const protocol = host?.includes("localhost") ? "http" : "https";
  const baseUrl = host ? `${protocol}://${host}` : "http://localhost:3000";
  const loginUrl = `${baseUrl}/login`;

  try {
    const staff = await createStaff({
      tenantId: session.tenantId,
      name: name?.trim() ?? "",
      email: email.trim().toLowerCase(),
      password,
      position: position as StaffPositionKey | undefined,
    });

    const message = `Halo 👋\n\nAkun staff Anda telah dibuat.\n\nEmail: ${email}\nPassword: ${password}\n\nLogin di:\n${loginUrl}\n\nJangan bagikan data ini.`;

    return NextResponse.json({
      success: true,
      staff: {
        id: staff.id,
        email: staff.email,
        username: staff.username,
        role: staff.role,
        position: staff.position,
      },
      whatsappMessage: message,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal membuat staff.";
    const isLimitError = msg.includes("Limit staff");
    return NextResponse.json(
      { error: msg },
      { status: isLimitError ? 402 : 500 }
    );
  }
}
