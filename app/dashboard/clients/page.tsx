import { redirect } from "next/navigation";
import { getSession } from "../../../lib/session";
import { can } from "../../../lib/permissions";
import { prisma } from "../../../lib/prisma";
import { createAjuanAction } from "../../actions/ajuan";
import { logoutAction } from "../../actions/auth";
import { getSubscriptionEval } from "../../../lib/subscription";
import {
  JENIS_AKTA_OPTIONS,
  STATUS_LABELS,
  STATUS_COLORS,
} from "../../../lib/services/ajuan.service";

export default async function ClientsPage({
  searchParams,
}: {
  searchParams?: { success?: string; error?: string };
}) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!can(session, "input_client")) redirect("/dashboard");

  const subEval = await getSubscriptionEval(session.tenantId);
  if (subEval.status === "LOCKED") {
    if (session.role !== "NOTARIS") redirect("/login");
    redirect("/dashboard");
  }

  let recentAjuan: Awaited<ReturnType<typeof prisma.ajuan.findMany>> = [];
  let dbError = false;

  try {
    recentAjuan = await prisma.ajuan.findMany({
      where: { tenantId: session.tenantId },
      orderBy: { createdAt: "desc" },
      take: 30,
    });
  } catch {
    dbError = true;
  }

  const successMsg = searchParams?.success;
  const errorMsg = searchParams?.error;

  const navLinks = [
    { href: "/dashboard", label: "Dashboard" },
    can(session, "process_ajuan") && { href: "/dashboard/ajuan", label: "Ajuan" },
    can(session, "input_client") && { href: "/dashboard/clients", label: "Klien", active: true },
    can(session, "manage_staff") && { href: "/dashboard/staff", label: "Staff" },
  ].filter(Boolean) as { href: string; label: string; active?: boolean }[];

  return (
    <main className="min-h-screen bg-gray-50">
      <nav className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <h1 className="text-lg font-bold text-gray-800 tracking-wider">NOTARY OS</h1>
          <div className="flex gap-4 text-sm">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className={
                  link.active
                    ? "text-gray-800 font-semibold border-b-2 border-gray-800 pb-0.5"
                    : "text-gray-500 hover:text-gray-800"
                }
              >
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

      <div className="max-w-4xl mx-auto px-6 py-10 space-y-8">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Input Klien</h2>
          <p className="text-sm text-gray-500 mt-1">Daftarkan pengajuan baru untuk klien.</p>
        </div>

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

        {/* Input form */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-4">
            Buat Pengajuan Baru
          </h3>
          <form action={createAjuanAction} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Nama Klien <span className="text-red-500">*</span>
                </label>
                <input
                  name="namaKlien"
                  type="text"
                  required
                  placeholder="Budi Santoso"
                  className="w-full border border-gray-300 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-800"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Jenis Akta <span className="text-red-500">*</span>
                </label>
                <select
                  name="jenisAkta"
                  required
                  className="w-full border border-gray-300 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-800 bg-white"
                >
                  <option value="">— Pilih Jenis Akta —</option>
                  {JENIS_AKTA_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Deadline (opsional)
                </label>
                <input
                  name="deadline"
                  type="date"
                  className="w-full border border-gray-300 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-800"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Nilai Transaksi (opsional)
                </label>
                <input
                  name="nilaiTransaksi"
                  type="number"
                  min="0"
                  step="1000"
                  placeholder="0"
                  className="w-full border border-gray-300 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-800"
                />
              </div>
            </div>

            <button
              type="submit"
              className="bg-gray-900 text-white px-5 py-2 rounded-lg text-sm font-semibold hover:bg-gray-700 transition"
            >
              Daftarkan Pengajuan
            </button>
          </form>
        </div>

        {/* Recent submissions */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100">
            <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
              Riwayat Pengajuan ({recentAjuan.length})
            </h3>
          </div>

          {dbError ? (
            <div className="px-6 py-6 text-sm text-yellow-700">Database belum terhubung.</div>
          ) : recentAjuan.length === 0 ? (
            <div className="px-6 py-10 text-center text-gray-400 text-sm">
              Belum ada pengajuan. Gunakan form di atas untuk mendaftarkan klien.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
                  <tr>
                    <th className="px-6 py-3 text-left">Kode</th>
                    <th className="px-6 py-3 text-left">Klien</th>
                    <th className="px-6 py-3 text-left">Jenis Akta</th>
                    <th className="px-6 py-3 text-left">Status</th>
                    <th className="px-6 py-3 text-left">Deadline</th>
                    <th className="px-6 py-3 text-left"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {recentAjuan.map((a) => (
                    <tr key={a.id} className="hover:bg-gray-50 transition">
                      <td className="px-6 py-4 font-mono text-xs text-gray-500">
                        {a.kodeAjuan ?? "—"}
                      </td>
                      <td className="px-6 py-4 text-gray-800 font-medium">{a.judul}</td>
                      <td className="px-6 py-4 text-gray-600">
                        {a.jenisAkta || <span className="text-gray-300">—</span>}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-block text-xs font-semibold px-2 py-1 rounded-full ${
                            STATUS_COLORS[a.status] ?? "bg-gray-100 text-gray-700"
                          }`}
                        >
                          {STATUS_LABELS[a.status] ?? a.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-gray-400 text-xs">
                        {a.deadline
                          ? new Date(a.deadline).toLocaleDateString("id-ID", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })
                          : "—"}
                      </td>
                      <td className="px-6 py-4">
                        <a
                          href={`/dashboard/ajuan/${a.id}`}
                          className="text-xs text-gray-500 hover:text-gray-800 underline"
                        >
                          Detail
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
