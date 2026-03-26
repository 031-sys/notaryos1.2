import { redirect, notFound } from "next/navigation";
import { getSession } from "../../../../lib/session";
import { can } from "../../../../lib/permissions";
import { sessionCan } from "../../../../lib/permission";
import { prisma } from "../../../../lib/prisma";
import { getSubscriptionEval } from "../../../../lib/subscription";
import {
  validateAjuanAction,
  pickupAjuanAction,
  advanceAjuanAction,
} from "../../../actions/ajuan";
import { logoutAction } from "../../../actions/auth";
import {
  STATUS_LABELS,
  STATUS_COLORS,
  AJUAN_STATUS_ORDER,
} from "../../../../lib/services/ajuan.service";
import DocumentSection from "./DocumentSection";

export default async function AjuanDetailPage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams?: { success?: string; error?: string };
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const canProcess = can(session, "process_ajuan") && sessionCan(session, "ajuan.process");
  const canView = canProcess || can(session, "input_client");
  if (!canView) redirect("/dashboard");

  const subEval = await getSubscriptionEval(session.tenantId);
  if (subEval.status === "LOCKED") {
    if (session.role !== "NOTARIS") redirect("/login");
    redirect("/dashboard");
  }

  const ajuan = await prisma.ajuan.findFirst({
    where: { id: params.id, tenantId: session.tenantId },
    include: {
      trackingLogs: { orderBy: { createdAt: "asc" } },
    },
  });

  if (!ajuan) notFound();

  const successMsg = searchParams?.success;
  const errorMsg = searchParams?.error;

  const currentIdx = AJUAN_STATUS_ORDER.indexOf(
    ajuan.status as (typeof AJUAN_STATUS_ORDER)[number]
  );
  const isFirst = ajuan.status === "PENGAJUAN_DIBUAT";
  const isFinal = ajuan.status === "SELESAI_ARSIP";
  const isPrePickup = ajuan.status === "PROSES_TANDA_TANGAN";
  const canAdvanceGeneric = canProcess && !isFinal && !isFirst && !isPrePickup;
  const nextStatus =
    !isFinal && currentIdx >= 0
      ? AJUAN_STATUS_ORDER[currentIdx + 1]
      : null;

  const returnTo = `/dashboard/ajuan/${params.id}`;

  const navLinks = [
    { href: "/dashboard", label: "Dashboard" },
    can(session, "process_ajuan") && { href: "/dashboard/ajuan", label: "Ajuan" },
    can(session, "input_client") && { href: "/dashboard/clients", label: "Klien" },
    can(session, "manage_staff") && { href: "/dashboard/staff", label: "Staff" },
  ].filter(Boolean) as { href: string; label: string }[];

  return (
    <main className="min-h-screen bg-gray-50">
      <nav className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <h1 className="text-lg font-bold text-gray-800 tracking-wider">NOTARY OS</h1>
          <div className="flex gap-4 text-sm">
            {navLinks.map((link) => (
              <a key={link.href} href={link.href} className="text-gray-500 hover:text-gray-800">
                {link.label}
              </a>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-sm text-gray-600">{session.name}</p>
            {session.position && (
              <p className="text-xs text-gray-400">{session.position.replace(/_/g, " ")}</p>
            )}
          </div>
          <form action={logoutAction}>
            <button type="submit" className="text-sm text-gray-500 hover:text-gray-800 underline">
              Keluar
            </button>
          </form>
        </div>
      </nav>

      <div className="max-w-3xl mx-auto px-6 py-10 space-y-6">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-sm text-gray-400">
          <a href="/dashboard/ajuan" className="hover:text-gray-700">← Kembali ke Daftar Ajuan</a>
        </div>

        {/* Alerts */}
        {successMsg && (
          <div className="bg-green-50 border border-green-300 text-green-800 text-sm rounded-lg px-4 py-3">
            {decodeURIComponent(successMsg)}
          </div>
        )}
        {errorMsg && (
          <div className="bg-red-50 border border-red-300 text-red-800 text-sm rounded-lg px-4 py-3">
            {decodeURIComponent(errorMsg)}
          </div>
        )}

        {/* Header card */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <p className="font-mono text-xs text-gray-400 mb-1">{ajuan.kodeAjuan ?? "—"}</p>
              <h2 className="text-xl font-bold text-gray-800">{ajuan.judul}</h2>
              <p className="text-sm text-gray-500 mt-0.5">{ajuan.jenisAkta || "Jenis akta tidak ditentukan"}</p>
            </div>
            <span
              className={`text-sm font-semibold px-4 py-1.5 rounded-full ${
                STATUS_COLORS[ajuan.status] ?? "bg-gray-100 text-gray-700"
              }`}
            >
              {STATUS_LABELS[ajuan.status] ?? ajuan.status}
            </span>
          </div>

          <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
            <InfoCell
              label="Nomor Akta"
              value={ajuan.nomorAkta ?? "—"}
            />
            <InfoCell
              label="Deadline"
              value={
                ajuan.deadline
                  ? new Date(ajuan.deadline).toLocaleDateString("id-ID", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })
                  : "—"
              }
              highlight={
                ajuan.deadline &&
                new Date(ajuan.deadline) < new Date() &&
                !isFinal
                  ? "red"
                  : undefined
              }
            />
            <InfoCell
              label="Nilai Transaksi"
              value={
                ajuan.nilaiTransaksi
                  ? `Rp ${ajuan.nilaiTransaksi.toLocaleString("id-ID")}`
                  : "—"
              }
            />
            <InfoCell
              label="Dibuat"
              value={new Date(ajuan.createdAt).toLocaleDateString("id-ID", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            />
          </div>
        </div>

        {/* Status pipeline */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-4">
            Alur Status
          </h3>
          <div className="flex flex-wrap gap-2">
            {AJUAN_STATUS_ORDER.map((status, i) => {
              const done = currentIdx > i;
              const active = currentIdx === i;
              return (
                <div key={status} className="flex items-center gap-2">
                  <span
                    className={`text-xs px-3 py-1 rounded-full font-medium ${
                      active
                        ? (STATUS_COLORS[status] ?? "bg-gray-200 text-gray-700") + " ring-2 ring-offset-1 ring-current"
                        : done
                        ? "bg-green-100 text-green-700"
                        : "bg-gray-100 text-gray-400"
                    }`}
                  >
                    {done ? "✓ " : ""}{STATUS_LABELS[status]}
                  </span>
                  {i < AJUAN_STATUS_ORDER.length - 1 && (
                    <span className="text-gray-300 text-xs">→</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Validation info */}
        {ajuan.validatedAt && (
          <div className="bg-blue-50 border border-blue-100 rounded-xl p-5 text-sm">
            <p className="font-semibold text-blue-800 mb-1">Validasi Dokumen</p>
            <p className="text-blue-700">
              Divalidasi oleh <strong>{ajuan.validatedBy}</strong> pada{" "}
              {new Date(ajuan.validatedAt).toLocaleString("id-ID")}
            </p>
            {ajuan.validationNote && (
              <p className="text-blue-600 italic mt-1">{ajuan.validationNote}</p>
            )}
          </div>
        )}

        {/* Pickup info */}
        {ajuan.isPickedUp && (
          <div className="bg-green-50 border border-green-100 rounded-xl p-5 text-sm">
            <p className="font-semibold text-green-800 mb-1">Pengambilan Dokumen</p>
            <p className="text-green-700">
              Diambil oleh <strong>{ajuan.pickedUpBy}</strong> pada{" "}
              {ajuan.pickedUpAt ? new Date(ajuan.pickedUpAt).toLocaleString("id-ID") : "—"}
            </p>
            {ajuan.pickupProofUrl && (
              <a
                href={ajuan.pickupProofUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-green-600 underline mt-1 inline-block"
              >
                Lihat Bukti Pengambilan
              </a>
            )}
          </div>
        )}

        {/* Document Management */}
        <DocumentSection
          ajuanId={ajuan.id}
          canUpload={canProcess || can(session, "input_client")}
          canDelete={canProcess}
        />

        {/* Action panel — only for process_ajuan permission */}
        {canProcess && !isFinal && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-5">
            <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
              Tindakan
            </h3>

            {/* STEP 1: Validate */}
            {isFirst && (
              <form action={validateAjuanAction} className="space-y-3">
                <input type="hidden" name="ajuanId" value={ajuan.id} />
                <input type="hidden" name="returnTo" value={returnTo} />
                <p className="text-sm text-gray-600">
                  Validasi dokumen klien untuk melanjutkan ke tahap Verifikasi Dokumen.
                </p>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Catatan Validasi (opsional)
                  </label>
                  <input
                    name="note"
                    type="text"
                    placeholder="Semua dokumen lengkap..."
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-800"
                  />
                </div>
                <button
                  type="submit"
                  className="bg-blue-600 text-white px-5 py-2 rounded-lg text-sm font-semibold hover:bg-blue-700 transition"
                >
                  ✓ Validasi Dokumen
                </button>
              </form>
            )}

            {/* MIDDLE steps: generic advance */}
            {canAdvanceGeneric && nextStatus && (
              <form action={advanceAjuanAction} className="space-y-3">
                <input type="hidden" name="ajuanId" value={ajuan.id} />
                <input type="hidden" name="returnTo" value={returnTo} />
                <p className="text-sm text-gray-600">
                  Lanjutkan ke status:{" "}
                  <strong>{STATUS_LABELS[nextStatus]}</strong>
                </p>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Catatan (opsional)
                  </label>
                  <input
                    name="catatan"
                    type="text"
                    placeholder="Tambah catatan proses..."
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-800"
                  />
                </div>
                <button
                  type="submit"
                  className="bg-gray-900 text-white px-5 py-2 rounded-lg text-sm font-semibold hover:bg-gray-700 transition"
                >
                  Lanjut → {STATUS_LABELS[nextStatus]}
                </button>
              </form>
            )}

            {/* LAST step: Pickup */}
            {isPrePickup && (
              <form action={pickupAjuanAction} className="space-y-3">
                <input type="hidden" name="ajuanId" value={ajuan.id} />
                <input type="hidden" name="returnTo" value={returnTo} />
                <p className="text-sm text-gray-600">
                  Catat pengambilan dokumen oleh klien untuk menyelesaikan proses.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      Nama Pengambil <span className="text-red-500">*</span>
                    </label>
                    <input
                      name="pickedUpBy"
                      type="text"
                      required
                      placeholder="Nama klien atau kuasa"
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-800"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      URL Bukti Foto (opsional)
                    </label>
                    <input
                      name="pickupProofUrl"
                      type="url"
                      placeholder="https://..."
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-800"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="bg-green-600 text-white px-5 py-2 rounded-lg text-sm font-semibold hover:bg-green-700 transition"
                >
                  ✓ Catat Pengambilan & Selesaikan
                </button>
              </form>
            )}
          </div>
        )}

        {isFinal && (
          <div className="bg-green-50 border border-green-200 rounded-xl px-6 py-4 text-sm text-green-800 font-semibold text-center">
            ✓ Ajuan selesai dan telah diarsip.
          </div>
        )}

        {/* Tracking log */}
        {ajuan.trackingLogs.length > 0 && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-4">
              Riwayat Proses
            </h3>
            <div className="space-y-3">
              {ajuan.trackingLogs.map((log) => (
                <div key={log.id} className="flex gap-3 text-sm">
                  <div className="mt-1 w-2 h-2 rounded-full bg-gray-400 flex-shrink-0" />
                  <div>
                    <p className="text-gray-700">
                      {log.catatan ?? "Proses dilanjutkan"}
                      {log.validatedBy && (
                        <span className="text-gray-400 ml-1">— oleh {log.validatedBy}</span>
                      )}
                    </p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {new Date(log.createdAt).toLocaleString("id-ID")}
                    </p>
                    {log.attachmentUrl && (
                      <a
                        href={log.attachmentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-blue-600 underline mt-0.5 inline-block"
                      >
                        Lihat lampiran
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

function InfoCell({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: "red" | "green";
}) {
  return (
    <div>
      <p className="text-xs text-gray-400 uppercase tracking-wide mb-0.5">{label}</p>
      <p
        className={`font-medium ${
          highlight === "red"
            ? "text-red-600"
            : highlight === "green"
            ? "text-green-600"
            : "text-gray-800"
        }`}
      >
        {value}
      </p>
    </div>
  );
}
