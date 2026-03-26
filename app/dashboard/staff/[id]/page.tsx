import { redirect } from "next/navigation";
import { getSession } from "../../../../lib/session";
import { can } from "../../../../lib/permissions";
import { getSubscriptionEval } from "../../../../lib/subscription";
import {
  getStaff,
  POSITION_LABELS,
  StaffPositionKey,
} from "../../../../lib/services/staff.service";
import { updateStaffAction } from "../../../actions/staff";
import { logoutAction } from "../../../actions/auth";

const POSITIONS: { value: StaffPositionKey; label: string }[] = [
  { value: "ADMIN", label: "Admin" },
  { value: "LEGAL_STAFF", label: "Legal Staff" },
  { value: "NOTARIS_ASSISTANT", label: "Asisten Notaris" },
  { value: "FINANCE", label: "Keuangan" },
  { value: "CUSTOMER_SERVICE", label: "Customer Service" },
];

export default async function EditStaffPage({
  params,
  searchParams,
}: {
  params: { id: string };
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

  const staff = await getStaff(params.id, session.tenantId);
  if (!staff) redirect("/dashboard/staff");

  const navLinks = [
    { href: "/dashboard", label: "Dashboard" },
    can(session, "process_ajuan") && { href: "/dashboard/ajuan", label: "Ajuan" },
    can(session, "input_client") && { href: "/dashboard/clients", label: "Klien" },
    can(session, "manage_staff") && { href: "/dashboard/staff", label: "Staff" },
  ].filter(Boolean) as { href: string; label: string; active?: boolean }[];

  const successMsg = searchParams?.success;
  const errorMsg = searchParams?.error;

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
                className="text-gray-500 hover:text-gray-800"
              >
                {link.label}
              </a>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-gray-600">{session.email}</span>
          <form action={logoutAction}>
            <button type="submit" className="text-sm text-gray-500 hover:text-gray-800 underline">
              Keluar
            </button>
          </form>
        </div>
      </nav>

      <div className="max-w-2xl mx-auto px-6 py-10 space-y-6">
        <div className="flex items-center gap-3">
          <a href="/dashboard/staff" className="text-sm text-gray-400 hover:text-gray-700">
            ← Kembali ke Daftar Staff
          </a>
        </div>

        <div>
          <h2 className="text-2xl font-bold text-gray-800">Edit Staff</h2>
          <p className="text-sm text-gray-500 mt-1">{staff.email}</p>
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

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <form action={updateStaffAction} className="space-y-5">
            <input type="hidden" name="staffId" value={staff.id} />

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Nama Staff <span className="text-red-500">*</span>
              </label>
              <input
                name="name"
                type="text"
                required
                defaultValue={staff.name ?? ""}
                placeholder="Nama lengkap staff"
                className="w-full border border-gray-300 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-800"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <p className="text-sm text-gray-500 bg-gray-50 border border-gray-200 rounded-lg px-4 py-2">
                {staff.email}
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Username</label>
              <p className="text-sm text-gray-500 bg-gray-50 border border-gray-200 rounded-lg px-4 py-2 font-mono">
                {staff.username ?? "—"}
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Jabatan</label>
              <select
                name="position"
                defaultValue={staff.position ?? ""}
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

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">No WhatsApp</label>
              <input
                name="phone"
                type="text"
                defaultValue={staff.phone ?? ""}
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
                defaultValue={staff.address ?? ""}
                placeholder="Alamat lengkap staff"
                rows={3}
                className="w-full border border-gray-300 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-800 resize-none"
              />
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="submit"
                className="bg-gray-900 text-white px-5 py-2 rounded-lg text-sm font-semibold hover:bg-gray-700 transition"
              >
                Simpan Perubahan
              </button>
              <a
                href="/dashboard/staff"
                className="px-5 py-2 rounded-lg text-sm font-semibold border border-gray-300 text-gray-600 hover:bg-gray-50 transition"
              >
                Batal
              </a>
            </div>
          </form>
        </div>
      </div>
    </main>
  );
}
