import { describe, it, expect } from "vitest";
import { generateToken, hashToken, secureCompare } from "../../lib/crypto";

describe("crypto utilities", () => {
  describe("generateToken", () => {
    it("should generate a URL-safe base64 string", () => {
      const token = generateToken(32);
      expect(typeof token).toBe("string");
      expect(token.length).toBeGreaterThan(0);
      expect(/^[A-Za-z0-9_-]+$/.test(token)).toBe(true);
    });

    it("should generate unique tokens on each call", () => {
      const t1 = generateToken(32);
      const t2 = generateToken(32);
      expect(t1).not.toBe(t2);
    });

    it("should generate tokens of expected length", () => {
      const token = generateToken(16);
      expect(token.length).toBeGreaterThan(16);
    });
  });

  describe("hashToken", () => {
    it("should produce a consistent hash for the same input", () => {
      const token = "test-token-123";
      const h1 = hashToken(token);
      const h2 = hashToken(token);
      expect(h1).toBe(h2);
    });

    it("should produce different hashes for different inputs", () => {
      const h1 = hashToken("token-a");
      const h2 = hashToken("token-b");
      expect(h1).not.toBe(h2);
    });

    it("should produce a fixed-length hex string", () => {
      const h = hashToken("any-token");
      expect(/^[0-9a-f]{64}$/.test(h)).toBe(true);
    });

    it("should not be reversible (one-way)", () => {
      const h = hashToken("secret-token");
      expect(h).not.toBe("secret-token");
      expect(h.length).toBeLessThan(100);
    });
  });

  describe("secureCompare", () => {
    it("should return true for identical strings", () => {
      expect(secureCompare("abc", "abc")).toBe(true);
    });

    it("should return false for different strings", () => {
      expect(secureCompare("abc", "abd")).toBe(false);
    });

    it("should return false for different lengths", () => {
      expect(secureCompare("abc", "abcd")).toBe(false);
    });

    it("should handle empty strings", () => {
      expect(secureCompare("", "")).toBe(true);
      expect(secureCompare("", "a")).toBe(false);
    });
  });

  describe("hash + compare integration", () => {
    it("should verify a token against its hash", () => {
      const token = "guest-credential-12345";
      const hash = hashToken(token);
      const incomingHash = hashToken(token);
      expect(secureCompare(hash, incomingHash)).toBe(true);
    });

    it("should reject a wrong token", () => {
      const hash = hashToken("correct-token");
      const wrongHash = hashToken("wrong-token");
      expect(secureCompare(hash, wrongHash)).toBe(false);
    });
  });
});
