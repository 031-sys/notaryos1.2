import type { SessionPayload } from "./session";

export const ROLE_PERMISSIONS: Record<string, string[]> = {
  ADMIN: ["*"],
  LEGAL: ["ajuan.process", "doc.upload", "doc.sign", "dashboard.view"],
  LEGAL_STAFF: ["ajuan.process", "doc.upload", "doc.sign", "dashboard.view"],
  CS: ["client.create", "client.view", "ajuan.create", "dashboard.view"],
  CUSTOMER_SERVICE: ["client.create", "client.view", "ajuan.create", "dashboard.view"],
};

export function hasPermission(
  role: string | undefined,
  permission: string
): boolean {
  if (!role) return false;
  if (role === "ADMIN") return true;
  const perms = ROLE_PERMISSIONS[role];
  if (!perms) return false;
  if (perms.includes("*")) return true;
  return perms.includes(permission);
}

export function sessionCan(
  session: SessionPayload,
  permission: string
): boolean {
  if (session.role === "NOTARIS" || session.role === "SUPER_ADMIN") return true;
  return hasPermission(session.position, permission);
}
