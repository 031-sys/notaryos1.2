import { redirect } from "next/navigation";
import { getSession } from "../../../lib/session";
import { can } from "../../../lib/permissions";
import {
  listStaff,
  getCurrentPlan,
  countStaff,
  POSITION_LABELS,
  StaffPositionKey,
} from "../../../lib/services/staff.service";
import { createStaffAction } from "../../actions/staff";
import { logoutAction } from "../../actions/auth";
import DeleteStaffButton from "./DeleteStaffButton";
import { getSubscriptionEval } from "../../../lib/subscription";

const POSITIONS: { value: StaffPositionKey; label: string }[] = [
  { value: "ADMIN", label: "Admin" },
  { value: "LEGAL_STAFF", label: "Legal Staff" },
  { value: "NOTARIS_ASSISTANT", label: "Asisten Notaris" },
  { value: "FINANCE", label: "Keuangan" },
  { value: "CUSTOMER_SERVICE", label: "Customer Service" },
];

export default async function StaffPage({
  searchParams,
}: {
  searchParams?: { success?: string; error?: string };
}) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!can(session, "manage_staff")) redirect("/dashboard");

  const subEval = await getSubscriptionEval(session.tenantId);
  if (subEval.status === "LOCKED") {
    if (session.role !== "NOTARIS") redirect("/login");
    redirect("/dashboard");
  }

  let staffList: Awaited<ReturnType<typeof listStaff>> = [];
  let plan: Awaited<ReturnType<typeof getCurrentPlan>> | null = null;
  let currentCount = 0;
  let dbError = false;

  try {
    [staffList, plan, currentCount] = await Promise.all([
      listStaff(session.tenantId),
      getCurrentPlan(session.tenantId),
      countStaff(session.tenantId),
    ]);
  } catch {
    dbError = true;
  }

  const limitReached = plan !== null && currentCount >= plan.maxStaff;
  const successMsg = searchParams?.success;
  const errorMsg = searchParams?.error;

  const navLinks = [
    { href: "/dashboard", label: "Dashboard" },
    can(session, "process_ajuan") && { href: "/dashboard/ajuan", label: "Ajuan" },
    can(session, "input_client") && { href: "/dashboard/clients", label: "Klien" },
    can(session, "manage_staff") && { href: "/dashboard/staff", label: "Staff", active: true },
  ].filter(Boolean) as { href: string; label: string; active?: boolean }[];

  return (
    <main className="min-h-screen bg-gray-50">
      <nav className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <h1 className="text-lg font-bold text-gray-800 tracking-wider">
            NOTARY OS
          </h1>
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
          <span className="text-sm text-gray-600">{session.email}</span>
          <form action={logoutAction}>
            <button
              type="submit"
              className="text-sm text-gray-500 hover:text-gray-800 underline"
            >
              Keluar
            </button>
          </form>
        </div>
      </nav>

      <div className="max-w-4xl mx-auto px-6 py-10 space-y-8">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-800">
              Manajemen Staff
            </h2>
            <p className="text-sm text-gray-500 mt-1">
              {dbError
                ? "Database belum terhubung."
                : plan
                ? `${currentCount} / ${plan.maxStaff} staff digunakan · sumber: ${plan.source}`
                : ""}
            </p>
          </div>
          {plan && (
            <div
              className={`text-xs font-semibold px-3 py-1 rounded-full ${
                limitReached
                  ? "bg-red-100 text-red-700"
                  : "bg-green-100 text-green-700"
              }`}
            >
              {limitReached
                ? "Limit Tercapai"
                : `Sisa ${plan.maxStaff - currentCount} slot`}
            </div>
          )}
        </div>

        {/* Feedback banners */}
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

        {/* Add Staff Form */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-4">
            Tambah Staff Baru
          </h3>

          {limitReached ? (
            <div className="bg-yellow-50 border border-yellow-200 text-yellow-800 text-sm rounded-lg px-4 py-3">
              Limit staff tercapai. Upgrade paket untuk menambah lebih banyak
              staff.
            </div>
          ) : (
            <form action={createStaffAction} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Nama Staff <span className="text-red-500">*</span>
                </label>
                <input
                  name="name"
                  type="text"
                  required
                  placeholder="Nama lengkap staff"
                  className="w-full border border-gray-300 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-800"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Email Staff
                  </label>
                  <input
                    name="email"
                    type="email"
                    required
                    placeholder="staff@example.com"
                    className="w-full border border-gray-300 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-800"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Jabatan
                  </label>
                  <select
                    name="position"
                    required
                    className="w-full border border-gray-300 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-800 bg-white"
                  >
                    <option value="">— Pilih Jabatan —</option>
                    {POSITIONS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Password
                </label>
                <input
                  name="password"
                  type="password"
                  required
                  placeholder="Minimal 6 karakter"
                  className="w-full border border-gray-300 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-800"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    No Telp / WhatsApp <span className="text-red-500">*</span>
                  </label>
                  <input
                    name="phone"
                    type="text"
                    required
                    placeholder="08xxxxxxxxxx"
                    pattern="^08[0-9]{8,13}$"
                    title="Gunakan format 08xxxxxxxxxx"
                    className="w-full border border-gray-300 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-800"
                  />
                  <p className="text-xs text-gray-400 mt-1">Format: 08xxxxxxxxxx</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Alamat <span className="text-gray-400 font-normal">(opsional)</span>
                  </label>
                  <textarea
                    name="address"
                    placeholder="Alamat lengkap staff (opsional)"
                    rows={2}
                    className="w-full border border-gray-300 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-800 resize-none"
                  />
                </div>
              </div>

              <p className="text-xs text-gray-400">
                Username akan digenerate otomatis (format: staff-xxxx) dan
                diberikan kepada staff.
              </p>
              <button
                type="submit"
                className="bg-gray-900 text-white px-5 py-2 rounded-lg text-sm font-semibold hover:bg-gray-700 transition"
              >
                Buat Akun Staff
              </button>
            </form>
          )}
        </div>

        {/* Staff List */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100">
            <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
              Daftar Staff ({staffList.length})
            </h3>
          </div>

          {staffList.length === 0 ? (
            <div className="px-6 py-10 text-center text-gray-400 text-sm">
              Belum ada staff. Tambah staff pertama Anda di atas.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
                  <tr>
                    <th className="px-6 py-3 text-left">Username</th>
                    <th className="px-6 py-3 text-left">Email</th>
                    <th className="px-6 py-3 text-left">No WA</th>
                    <th className="px-6 py-3 text-left">Jabatan</th>
                    <th className="px-6 py-3 text-left">Dibuat</th>
                    <th className="px-6 py-3 text-left"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {staffList.map((staff) => (
                    <tr key={staff.id} className="hover:bg-gray-50 transition">
                      <td className="px-6 py-4 font-mono text-gray-700">
                        {staff.username ?? "—"}
                      </td>
                      <td className="px-6 py-4 text-gray-600">
                        <p className="font-medium text-gray-800">{staff.name || staff.email}</p>
                        {staff.name && <p className="text-xs text-gray-400">{staff.email}</p>}
                      </td>
                      <td className="px-6 py-4 text-gray-600">
                        {staff.phone ?? <span className="text-gray-300 text-xs">—</span>}
                      </td>
                      <td className="px-6 py-4">
                        {staff.position ? (
                          <span className="inline-block text-xs bg-gray-100 text-gray-700 px-2 py-1 rounded-full">
                            {POSITION_LABELS[staff.position as StaffPositionKey] ??
                              staff.position}
                          </span>
                        ) : (
                          <span className="text-gray-300 text-xs">—</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-gray-400">
                        {new Date(staff.createdAt).toLocaleDateString("id-ID", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-3">
                          <a
                            href={`/dashboard/staff/${staff.id}`}
                            className="text-gray-500 hover:text-gray-800 text-xs font-medium underline"
                          >
                            Edit
                          </a>
                          <DeleteStaffButton
                            staffId={staff.id}
                            displayName={staff.username ?? staff.email}
                          />
                        </div>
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
