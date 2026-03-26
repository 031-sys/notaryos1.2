import type { SessionPayload } from "./session";

type Permission =
  | "input_client"
  | "process_ajuan"
  | "manage_staff"
  | "view_reports"
  | "manage_billing";

const ROLE_PERMISSIONS: Record<string, Permission[]> = {
  NOTARIS: [
    "input_client",
    "process_ajuan",
    "manage_staff",
    "view_reports",
    "manage_billing",
  ],
  SUPER_ADMIN: [
    "input_client",
    "process_ajuan",
    "manage_staff",
    "view_reports",
    "manage_billing",
  ],
  STAFF: ["input_client", "process_ajuan"],
  CLIENT: [],
};

const POSITION_EXTRA_PERMISSIONS: Record<string, Permission[]> = {
  ADMIN: ["manage_staff", "view_reports"],
  LEGAL_STAFF: ["process_ajuan"],
  NOTARIS_ASSISTANT: ["process_ajuan", "input_client"],
  FINANCE: ["view_reports", "manage_billing"],
  CUSTOMER_SERVICE: ["input_client"],
};

export function can(session: SessionPayload, permission: Permission): boolean {
  const rolePerms = ROLE_PERMISSIONS[session.role] ?? [];
  if (rolePerms.includes(permission)) return true;

  if (session.position) {
    const posPerms = POSITION_EXTRA_PERMISSIONS[session.position] ?? [];
    if (posPerms.includes(permission)) return true;
  }

  return false;
}

export function getDefaultRoute(session: SessionPayload): string {
  if (can(session, "process_ajuan")) return "/dashboard";
  if (can(session, "input_client")) return "/dashboard/clients";
  return "/dashboard";
}
