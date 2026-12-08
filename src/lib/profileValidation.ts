export interface ProfileUpdateInput {
  name?: unknown;
  email?: unknown;
  phone?: unknown;
  college?: unknown;
  hscBatch?: unknown;
  group?: unknown;
  district?: unknown;
  address?: unknown;
  bio?: unknown;
}

export interface NormalizedProfileUpdate {
  name: string;
  email: string;
  phone: string;
  college: string;
  hscBatch: string;
  group: string;
  district: string;
  address: string;
  bio: string;
}

export function normalizeBdPhonePure(input: string): string {
  const digits = input.replace(/\D/g, "");
  if (digits.startsWith("8801") && digits.length === 13) {
    return digits.slice(2);
  }
  return digits;
}

export function isValidBdPhonePure(phone: string): boolean {
  return /^01[3-9]\d{8}$/.test(normalizeBdPhonePure(phone));
}

export function validateProfileUpdate(
  input: ProfileUpdateInput
): { ok: true; data: NormalizedProfileUpdate } | { ok: false; error: string } {
  const name = String(input?.name || "").trim();
  const email = String(input?.email || "").trim().toLowerCase();
  const phone = normalizeBdPhonePure(String(input?.phone || ""));
  const college = String(input?.college || "").trim();
  const hscBatch = String(input?.hscBatch || "").trim();
  const group = String(input?.group || "").trim();
  const district = String(input?.district || "").trim();
  const address = String(input?.address || "").trim();
  const bio = String(input?.bio || "").trim();

  if (name.length < 2 || name.length > 80) {
    return { ok: false, error: "Full name must be between 2 and 80 characters." };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: "Please enter a valid email address." };
  }
  if (!isValidBdPhonePure(phone)) {
    return {
      ok: false,
      error: "Please enter a valid Bangladesh mobile number (01XXXXXXXXX).",
    };
  }
  if (college.length > 120) {
    return { ok: false, error: "College / institution name must be 120 characters or less." };
  }
  if (hscBatch.length > 40) {
    return { ok: false, error: "Batch label must be 40 characters or less." };
  }
  if (group.length > 40) {
    return { ok: false, error: "Academic group must be 40 characters or less." };
  }
  if (district.length > 60) {
    return { ok: false, error: "District name must be 60 characters or less." };
  }
  if (address.length > 240) {
    return { ok: false, error: "Address must be 240 characters or less." };
  }
  if (bio.length > 240) {
    return { ok: false, error: "Study goal / bio must be 240 characters or less." };
  }

  return {
    ok: true,
    data: {
      name,
      email,
      phone,
      college,
      hscBatch,
      group,
      district,
      address,
      bio,
    },
  };
}

export function validatePasswordChange(input: {
  currentPassword?: unknown;
  newPassword?: unknown;
  confirmPassword?: unknown;
}):
  | { ok: true; currentPassword: string; newPassword: string }
  | { ok: false; error: string } {
  const currentPassword = String(input?.currentPassword || "");
  const newPassword = String(input?.newPassword || "");
  const confirmPassword = String(input?.confirmPassword || "");

  if (!currentPassword) {
    return { ok: false, error: "Please enter your current password." };
  }
  if (newPassword.length < 6 || newPassword.length > 100) {
    return {
      ok: false,
      error: "New password must be between 6 and 100 characters long.",
    };
  }
  if (newPassword !== confirmPassword) {
    return { ok: false, error: "New password and confirmation do not match." };
  }
  if (newPassword === currentPassword) {
    return {
      ok: false,
      error: "New password must be different from your current password.",
    };
  }

  return { ok: true, currentPassword, newPassword };
}

export function getPasswordStrength(password: string): {
  score: 0 | 1 | 2 | 3;
  label: "weak" | "fair" | "strong";
} {
  if (!password || password.length < 6) {
    return { score: password ? 1 : 0, label: "weak" };
  }
  let checks = 0;
  if (password.length >= 8) checks++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) checks++;
  if (/\d/.test(password)) checks++;
  if (/[^A-Za-z0-9]/.test(password)) checks++;

  if (checks >= 3) return { score: 3, label: "strong" };
  if (checks >= 1) return { score: 2, label: "fair" };
  return { score: 1, label: "weak" };
}
