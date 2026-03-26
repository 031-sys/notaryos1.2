"use server";

import { redirect } from "next/navigation";
import { getSession } from "../../lib/session";
import { can } from "../../lib/permissions";
import { sessionCan } from "../../lib/permission";
import {
  createAjuan,
  validateAjuan,
  pickupAjuan,
  advanceAjuanStatus,
} from "../../lib/services/ajuan.service";

export async function createAjuanAction(formData: FormData) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!can(session, "input_client")) redirect("/dashboard");

  const namaKlien = (formData.get("namaKlien") as string)?.trim();
  const jenisAkta = (formData.get("jenisAkta") as string)?.trim();
  const deadlineRaw = formData.get("deadline") as string;
  const nilaiRaw = formData.get("nilaiTransaksi") as string;

  if (!namaKlien || !jenisAkta) {
    redirect("/dashboard/clients?error=Nama+klien+dan+jenis+akta+wajib+diisi.");
  }

  const deadline = deadlineRaw ? new Date(deadlineRaw) : null;
  const nilaiTransaksi = nilaiRaw ? parseFloat(nilaiRaw) : null;

  try {
    await createAjuan({ tenantId: session.tenantId, namaKlien, jenisAkta, deadline, nilaiTransaksi });
  } catch {
    redirect("/dashboard/clients?error=Gagal+membuat+ajuan.");
  }

  redirect("/dashboard/clients?success=Pengajuan+klien+berhasil+dibuat.");
}

export async function validateAjuanAction(formData: FormData) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!can(session, "process_ajuan")) redirect("/dashboard");
  if (!sessionCan(session, "ajuan.process")) redirect("/dashboard?error=Akses+ditolak");

  const ajuanId = formData.get("ajuanId") as string;
  const note = (formData.get("note") as string)?.trim() || null;
  const returnTo = (formData.get("returnTo") as string) || "/dashboard/ajuan";

  if (!ajuanId) redirect(`${returnTo}?error=ID+ajuan+tidak+valid.`);

  try {
    await validateAjuan({ ajuanId, tenantId: session.tenantId, validatedBy: session.name, note });
  } catch (err: unknown) {
    const msg = encodeURIComponent(err instanceof Error ? err.message : "Gagal memvalidasi.");
    redirect(`${returnTo}?error=${msg}`);
  }

  redirect(`${returnTo}?success=Ajuan+berhasil+divalidasi.`);
}

export async function pickupAjuanAction(formData: FormData) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!can(session, "process_ajuan")) redirect("/dashboard");
  if (!sessionCan(session, "ajuan.process")) redirect("/dashboard?error=Akses+ditolak");

  const ajuanId = formData.get("ajuanId") as string;
  const pickedUpBy = (formData.get("pickedUpBy") as string)?.trim();
  const pickupProofUrl = (formData.get("pickupProofUrl") as string)?.trim() || null;
  const returnTo = (formData.get("returnTo") as string) || "/dashboard/ajuan";

  if (!ajuanId || !pickedUpBy) {
    redirect(`${returnTo}?error=Nama+pengambil+wajib+diisi.`);
  }

  try {
    await pickupAjuan({ ajuanId, tenantId: session.tenantId, pickedUpBy, pickupProofUrl });
  } catch (err: unknown) {
    const msg = encodeURIComponent(err instanceof Error ? err.message : "Gagal mencatat pengambilan.");
    redirect(`${returnTo}?error=${msg}`);
  }

  redirect(`${returnTo}?success=Pengambilan+dokumen+berhasil+dicatat.`);
}

export async function advanceAjuanAction(formData: FormData) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!can(session, "process_ajuan")) redirect("/dashboard");
  if (!sessionCan(session, "ajuan.process")) redirect("/dashboard?error=Akses+ditolak");

  const ajuanId = formData.get("ajuanId") as string;
  const catatan = (formData.get("catatan") as string)?.trim() || null;
  const returnTo = (formData.get("returnTo") as string) || "/dashboard/ajuan";

  if (!ajuanId) redirect(`${returnTo}?error=ID+ajuan+tidak+valid.`);

  try {
    await advanceAjuanStatus(ajuanId, session.tenantId, session.name, catatan);
  } catch (err: unknown) {
    const msg = encodeURIComponent(err instanceof Error ? err.message : "Gagal memproses ajuan.");
    redirect(`${returnTo}?error=${msg}`);
  }

  redirect(`${returnTo}?success=Status+ajuan+berhasil+diperbarui.`);
}
