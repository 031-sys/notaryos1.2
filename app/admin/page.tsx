import { redirect } from "next/navigation";
import { getSession } from "../../lib/session";
import { PLAN_CONFIG } from "../../lib/plan";

export default async function AdminPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "SUPER_ADMIN") {
    redirect("/dashboard");
  }

  return (
    <main className="min-h-screen bg-gray-50">
      <nav className="bg-white border-b border-gray-200 px-6 py-4">
        <h1 className="text-lg font-bold text-gray-800 tracking-wider">
          NOTARY OS – Super Admin
        </h1>
      </nav>

      <div className="max-w-4xl mx-auto px-6 py-10">
        <h2 className="text-2xl font-bold text-gray-800 mb-1">
          Panel Super Admin
        </h2>
        <p className="text-gray-500 text-sm mb-8">
          Kelola paket, harga, dan batas fitur.
        </p>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-4">
            Konfigurasi Paket (Read-only Placeholder)
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead className="bg-gray-100 text-gray-600 uppercase text-xs">
                <tr>
                  <th className="px-4 py-3 text-left">Paket</th>
                  <th className="px-4 py-3 text-left">Harga</th>
                  <th className="px-4 py-3 text-left">Maks Staf</th>
                  <th className="px-4 py-3 text-left">Maks Transaksi</th>
                  <th className="px-4 py-3 text-left">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {Object.entries(PLAN_CONFIG).map(([key, cfg]) => (
                  <tr key={key}>
                    <td className="px-4 py-3 font-medium">{key}</td>
                    <td className="px-4 py-3">
                      {cfg.price
                        ? `Rp ${cfg.price.toLocaleString("id-ID")}`
                        : "Gratis"}
                    </td>
                    <td className="px-4 py-3">{cfg.maxStaff}</td>
                    <td className="px-4 py-3">
                      {cfg.maxTransaksi ?? "Tidak terbatas"}
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs text-gray-400 italic">
                        Edit (segera hadir)
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="mt-6 bg-yellow-50 border border-yellow-200 rounded-xl p-5 text-sm text-yellow-800">
          <strong>Catatan:</strong> Halaman ini hanya dapat diakses oleh
          SUPER_ADMIN. Fitur edit harga dan batas fitur akan tersedia di versi
          berikutnya.
        </div>
      </div>
    </main>
  );
}
