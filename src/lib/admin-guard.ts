export const ALLOWED_ADMIN_PHONES = ["782124456", "782532353"] as const;

export function extractSenegalLast9(value?: string | null): string {
  if (!value) return "";
  return value.replace(/\D/g, "").slice(-9);
}

export function isAllowedAdminUser(
  user?: { isAdmin?: boolean; phone?: string | null; email?: string | null } | null
): boolean {
  if (!user || !user.isAdmin) return false;
  const phone9 = extractSenegalLast9(user.phone);
  const email9 = extractSenegalLast9(user.email);
  return (
    (ALLOWED_ADMIN_PHONES as readonly string[]).includes(phone9) ||
    (ALLOWED_ADMIN_PHONES as readonly string[]).includes(email9)
  );
}
