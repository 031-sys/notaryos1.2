import { prisma } from "../prisma";
import { AjuanStatus } from "@prisma/client";

export const JENIS_AKTA_OPTIONS: string[] = [
  "Akta Jual Beli",
  "Akta Hibah",
  "Akta Waris",
  "Akta Pendirian PT",
  "Akta Perubahan PT",
  "Akta Pendirian CV",
  "Akta Perubahan CV",
  "Akta Perjanjian",
  "Akta Kuasa",
  "Akta Fidusia",
  "PPJB",
  "Lainnya",
];

export const STATUS_LABELS: Record<AjuanStatus, string> = {
  PENGAJUAN_DIBUAT: "Pengajuan Dibuat",
  VERIFIKASI_DOKUMEN: "Verifikasi Dokumen",
  PENYUSUNAN_DRAFT: "Penyusunan Draft",
  REVIEW_KOREKSI: "Review & Koreksi",
  SIAP_TANDA_TANGAN: "Siap Tanda Tangan",
  PROSES_TANDA_TANGAN: "Proses Tanda Tangan",
  SELESAI_ARSIP: "Selesai & Arsip",
};

export const STATUS_COLORS: Record<AjuanStatus, string> = {
  PENGAJUAN_DIBUAT: "bg-blue-100 text-blue-800",
  VERIFIKASI_DOKUMEN: "bg-yellow-100 text-yellow-800",
  PENYUSUNAN_DRAFT: "bg-orange-100 text-orange-800",
  REVIEW_KOREKSI: "bg-purple-100 text-purple-800",
  SIAP_TANDA_TANGAN: "bg-cyan-100 text-cyan-800",
  PROSES_TANDA_TANGAN: "bg-indigo-100 text-indigo-800",
  SELESAI_ARSIP: "bg-green-100 text-green-800",
};

export const AJUAN_STATUS_ORDER: AjuanStatus[] = [
  "PENGAJUAN_DIBUAT",
  "VERIFIKASI_DOKUMEN",
  "PENYUSUNAN_DRAFT",
  "REVIEW_KOREKSI",
  "SIAP_TANDA_TANGAN",
  "PROSES_TANDA_TANGAN",
  "SELESAI_ARSIP",
];

const STATUS_ORDER = AJUAN_STATUS_ORDER;

function getNextStatus(current: AjuanStatus): AjuanStatus | null {
  const idx = STATUS_ORDER.indexOf(current);
  if (idx === -1 || idx === STATUS_ORDER.length - 1) return null;
  return STATUS_ORDER[idx + 1];
}

export async function createAjuan(params: {
  tenantId: string;
  namaKlien: string;
  jenisAkta: string;
  deadline: Date | null;
  nilaiTransaksi: number | null;
}) {
  const { tenantId, namaKlien, jenisAkta, deadline, nilaiTransaksi } = params;

  const count = await prisma.ajuan.count({ where: { tenantId } });
  const kodeAjuan = `AJU-${String(count + 1).padStart(4, "0")}`;

  return prisma.ajuan.create({
    data: {
      tenantId,
      kodeAjuan,
      judul: namaKlien,
      jenisAkta,
      deadline,
      nilaiTransaksi,
    },
  });
}

export async function validateAjuan(params: {
  ajuanId: string;
  tenantId: string;
  validatedBy: string;
  note: string | null;
}) {
  const { ajuanId, tenantId, validatedBy, note } = params;

  const ajuan = await prisma.ajuan.findFirst({
    where: { id: ajuanId, tenantId },
  });

  if (!ajuan) throw new Error("Ajuan tidak ditemukan.");

  const now = new Date();

  return prisma.$transaction([
    prisma.ajuan.update({
      where: { id: ajuanId },
      data: {
        status: "VERIFIKASI_DOKUMEN",
        validatedAt: now,
        validatedBy,
        validationNote: note,
      },
    }),
    prisma.trackingLog.create({
      data: {
        ajuanId,
        catatan: note ?? "Dokumen divalidasi",
        validatedAt: now,
        validatedBy,
      },
    }),
  ]);
}

export async function pickupAjuan(params: {
  ajuanId: string;
  tenantId: string;
  pickedUpBy: string;
  pickupProofUrl: string | null;
}) {
  const { ajuanId, tenantId, pickedUpBy, pickupProofUrl } = params;

  const ajuan = await prisma.ajuan.findFirst({
    where: { id: ajuanId, tenantId },
  });

  if (!ajuan) throw new Error("Ajuan tidak ditemukan.");
  if (ajuan.status !== "SELESAI_ARSIP") {
    throw new Error("Ajuan belum selesai dan tidak dapat diambil.");
  }

  const now = new Date();

  return prisma.$transaction([
    prisma.ajuan.update({
      where: { id: ajuanId },
      data: {
        isPickedUp: true,
        pickedUpAt: now,
        pickedUpBy,
        pickupProofUrl,
      },
    }),
    prisma.trackingLog.create({
      data: {
        ajuanId,
        catatan: `Dokumen diambil oleh ${pickedUpBy}`,
        validatedAt: now,
        validatedBy: pickedUpBy,
        attachmentUrl: pickupProofUrl,
      },
    }),
  ]);
}

export async function advanceAjuanStatus(
  ajuanId: string,
  tenantId: string,
  advancedBy: string,
  catatan: string | null
) {
  const ajuan = await prisma.ajuan.findFirst({
    where: { id: ajuanId, tenantId },
  });

  if (!ajuan) throw new Error("Ajuan tidak ditemukan.");

  const nextStatus = getNextStatus(ajuan.status);
  if (!nextStatus) throw new Error("Ajuan sudah pada status akhir.");

  const now = new Date();

  return prisma.$transaction([
    prisma.ajuan.update({
      where: { id: ajuanId },
      data: { status: nextStatus },
    }),
    prisma.trackingLog.create({
      data: {
        ajuanId,
        catatan: catatan ?? `Status diperbarui ke ${STATUS_LABELS[nextStatus]}`,
        validatedAt: now,
        validatedBy: advancedBy,
      },
    }),
  ]);
}
