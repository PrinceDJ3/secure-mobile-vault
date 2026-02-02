import { Buffer } from "buffer";
import {
  createKeyCheck,
  decrypt,
  decryptString,
  deriveKey,
  encrypt,
  encryptString,
  packEncryptedData,
  unpackEncryptedData,
  verifyKey,
} from "../services/encryption";

jest.mock("expo-crypto", () => ({
  getRandomBytes: (length: number) =>
    Uint8Array.from({ length }, (_, i) => (i * 31 + 17) % 256),
}));

describe("encryption", () => {
  it("derives a 32-byte key from password and salt", () => {
    const salt = "dGVzdC1zYWx0LWJhc2U2NA==";
    const key = deriveKey("password123", salt);
    expect(key).toBeInstanceOf(Buffer);
    expect(key.length).toBe(32);
  });

  it("encrypts and decrypts buffer data", () => {
    const key = Buffer.alloc(32, 1);
    const plaintext = Buffer.from("vault-data");
    const encrypted = encrypt(plaintext, key);
    const decrypted = decrypt(encrypted, key);
    expect(decrypted.toString("utf8")).toBe("vault-data");
  });

  it("encrypts and decrypts string data", () => {
    const key = Buffer.alloc(32, 2);
    const encrypted = encryptString("hello-world", key);
    const decrypted = decryptString(encrypted, key);
    expect(decrypted).toBe("hello-world");
  });

  it("rejects tampered ciphertext via HMAC", () => {
    const key = Buffer.alloc(32, 3);
    const encrypted = encrypt(Buffer.from("secure"), key);
    const tampered = { ...encrypted, ciphertext: encrypted.ciphertext.slice(1) + "A" };
    expect(() => decrypt(tampered, key)).toThrow(
      "HMAC verification failed - data may have been tampered with"
    );
  });

  it("packs and unpacks encrypted data without loss", () => {
    const key = Buffer.alloc(32, 4);
    const encrypted = encrypt(Buffer.from("packed"), key);
    const packed = packEncryptedData(encrypted);
    const unpacked = unpackEncryptedData(packed);
    expect(unpacked).toEqual(encrypted);
  });

  it("creates and verifies key check", () => {
    const key = Buffer.alloc(32, 5);
    const keyCheck = createKeyCheck(key);
    expect(verifyKey(key, keyCheck)).toBe(true);
    expect(verifyKey(Buffer.alloc(32, 6), keyCheck)).toBe(false);
  });
});
