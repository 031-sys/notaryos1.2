import { redirect } from "next/navigation";
import { getSession } from "../../../lib/session";
import { can } from "../../../lib/permissions";
import { prisma } from "../../../lib/prisma";
import { logoutAction } from "../../actions/auth";
import { STATUS_LABELS, STATUS_COLORS } from "../../../lib/services/ajuan.service";
import { getSubscriptionEval } from "../../../lib/subscription";

export default async function AjuanPage({
  searchParams,
}: {
  searchParams?: { success?: string; error?: string };
}) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!can(session, "process_ajuan")) redirect("/dashboard");

  const subEval = await getSubscriptionEval(session.tenantId);
  if (subEval.status === "LOCKED") {
    if (session.role !== "NOTARIS") redirect("/login");
    redirect("/dashboard");
  }

  let ajuanList: Awaited<ReturnType<typeof prisma.ajuan.findMany>> = [];
  let dbError = false;

  try {
    ajuanList = await prisma.ajuan.findMany({
      where: { tenantId: session.tenantId },
      orderBy: { updatedAt: "desc" },
      include: { trackingLogs: { orderBy: { createdAt: "desc" }, take: 1 } },
    });
  } catch {
    dbError = true;
  }

  const successMsg = searchParams?.success;
  const errorMsg = searchParams?.error;

  const navLinks = [
    { href: "/dashboard", label: "Dashboard" },
    can(session, "process_ajuan") && { href: "/dashboard/ajuan", label: "Ajuan", active: true },
    can(session, "input_client") && { href: "/dashboard/clients", label: "Klien" },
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

      <div className="max-w-5xl mx-auto px-6 py-10 space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Proses Ajuan</h2>
          <p className="text-sm text-gray-500 mt-1">Kelola dan perbarui status setiap pengajuan klien.</p>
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

        {dbError ? (
          <div className="bg-yellow-50 border border-yellow-200 text-yellow-800 text-sm rounded-lg px-4 py-3">
            Database belum terhubung.
          </div>
        ) : ajuanList.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 px-6 py-14 text-center text-gray-400 text-sm">
            Belum ada ajuan. Staff CS dapat membuat ajuan baru melalui menu Klien.
          </div>
        ) : (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
                <tr>
                  <th className="px-5 py-3 text-left">Kode</th>
                  <th className="px-5 py-3 text-left">Klien</th>
                  <th className="px-5 py-3 text-left">Jenis Akta</th>
                  <th className="px-5 py-3 text-left">Status</th>
                  <th className="px-5 py-3 text-left">Deadline</th>
                  <th className="px-5 py-3 text-left">Nilai</th>
                  <th className="px-5 py-3 text-left"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {ajuanList.map((ajuan) => {
                  const isOverdue =
                    ajuan.deadline &&
                    new Date(ajuan.deadline) < new Date() &&
                    ajuan.status !== "SELESAI_ARSIP";
                  return (
                    <tr key={ajuan.id} className="hover:bg-gray-50 transition">
                      <td className="px-5 py-4 font-mono text-xs text-gray-500">
                        {ajuan.kodeAjuan ?? "—"}
                      </td>
                      <td className="px-5 py-4 font-medium text-gray-800">{ajuan.judul}</td>
                      <td className="px-5 py-4 text-gray-600 text-xs">
                        {ajuan.jenisAkta || "—"}
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-block text-xs font-semibold px-2 py-1 rounded-full ${
                            STATUS_COLORS[ajuan.status] ?? "bg-gray-100 text-gray-700"
                          }`}
                        >
                          {STATUS_LABELS[ajuan.status] ?? ajuan.status}
                        </span>
                      </td>
                      <td className={`px-5 py-4 text-xs ${isOverdue ? "text-red-600 font-semibold" : "text-gray-400"}`}>
                        {ajuan.deadline
                          ? new Date(ajuan.deadline).toLocaleDateString("id-ID", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })
                          : "—"}
                        {isOverdue && <span className="ml-1 text-red-500">⚠</span>}
                      </td>
                      <td className="px-5 py-4 text-xs text-gray-500">
                        {ajuan.nilaiTransaksi
                          ? `Rp ${ajuan.nilaiTransaksi.toLocaleString("id-ID")}`
                          : "—"}
                      </td>
                      <td className="px-5 py-4">
                        <a
                          href={`/dashboard/ajuan/${ajuan.id}`}
                          className="text-xs bg-gray-900 text-white px-3 py-1.5 rounded-lg hover:bg-gray-700 transition whitespace-nowrap"
                        >
                          Proses →
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </main>
  );
}
