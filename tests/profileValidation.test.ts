import { describe, expect, it } from "vitest";
import {
  getPasswordStrength,
  validatePasswordChange,
  validateProfileUpdate,
} from "@/lib/profileValidation";

describe("Profile & Password Validation Helpers", () => {
  it("normalizes +880 phone numbers and validates profile fields", () => {
    const res = validateProfileUpdate({
      name: "  Arafat Rahman ",
      email: "ARAFAT@Example.com",
      phone: "+880 1712-345678",
      college: "Notre Dame College",
      hscBatch: "HSC 2026",
      group: "Science",
      district: "Dhaka",
      address: "Motijheel, Dhaka",
      bio: "Aiming for DU A Unit",
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.name).toBe("Arafat Rahman");
      expect(res.data.email).toBe("arafat@example.com");
      expect(res.data.phone).toBe("01712345678");
      expect(res.data.college).toBe("Notre Dame College");
    }
  });

  it("rejects invalid emails and non-Bangladesh phone numbers", () => {
    expect(
      validateProfileUpdate({
        name: "Test User",
        email: "bad-email",
        phone: "01712345678",
      }).ok
    ).toBe(false);

    expect(
      validateProfileUpdate({
        name: "Test User",
        email: "user@example.com",
        phone: "123456",
      }).ok
    ).toBe(false);
  });

  it("enforces password change rules (length, confirmation match, distinctness)", () => {
    expect(
      validatePasswordChange({
        currentPassword: "",
        newPassword: "newpass1",
        confirmPassword: "newpass1",
      }).ok
    ).toBe(false);

    expect(
      validatePasswordChange({
        currentPassword: "oldpass1",
        newPassword: "123",
        confirmPassword: "123",
      }).ok
    ).toBe(false);

    expect(
      validatePasswordChange({
        currentPassword: "oldpass1",
        newPassword: "newpass1",
        confirmPassword: "mismatch",
      }).ok
    ).toBe(false);

    expect(
      validatePasswordChange({
        currentPassword: "samepass",
        newPassword: "samepass",
        confirmPassword: "samepass",
      }).ok
    ).toBe(false);

    expect(
      validatePasswordChange({
        currentPassword: "oldpass1",
        newPassword: "NewStrong!2",
        confirmPassword: "NewStrong!2",
      }).ok
    ).toBe(true);
  });

  it("computes password strength accurately", () => {
    expect(getPasswordStrength("abc").label).toBe("weak");
    expect(getPasswordStrength("abcdef12").label).toBe("fair");
    expect(getPasswordStrength("EnglishCap#2026").label).toBe("strong");
  });
});
