import { Buffer } from "buffer";
import {
  decrypt,
  encrypt,
  packEncryptedData,
  unpackEncryptedData,
} from "../services/encryption";

// Deterministic IVs make assertions on encrypted output reproducible.
// Jest only allows out-of-scope vars in mock factories when prefixed with `mock`.
let mockRandomCounter = 0;
jest.mock("expo-crypto", () => ({
  getRandomBytes: (length: number) => {
    const bytes = new Uint8Array(length);
    for (let i = 0; i < length; i++) {
      bytes[i] = (i * 31 + 17 + mockRandomCounter) % 256;
    }
    return bytes;
  },
}));

const IV_LENGTH = 16;
const HMAC_LENGTH = 32;

beforeEach(() => {
  mockRandomCounter = 0;
});

describe("encrypt / decrypt (Buffer round-trip)", () => {
  it("round-trips arbitrary buffer data", () => {
    const key = Buffer.alloc(32, 1);
    const plaintext = Buffer.from("vault-data");

    const encrypted = encrypt(plaintext, key);
    const decrypted = decrypt(encrypted, key);

    expect(decrypted.toString("utf8")).toBe("vault-data");
  });

  it("round-trips empty data", () => {
    const key = Buffer.alloc(32, 7);
    const encrypted = encrypt(Buffer.alloc(0), key);
    const decrypted = decrypt(encrypted, key);

    expect(decrypted.length).toBe(0);
  });

  it("round-trips binary data with non-utf8 bytes", () => {
    const key = Buffer.alloc(32, 9);
    const plaintext = Buffer.from([0x00, 0xff, 0x10, 0x80, 0x7f, 0xab]);

    const encrypted = encrypt(plaintext, key);
    const decrypted = decrypt(encrypted, key);

    expect(decrypted.equals(plaintext)).toBe(true);
  });

  it("produces ciphertext different from plaintext", () => {
    const key = Buffer.alloc(32, 2);
    const plaintext = Buffer.from("super secret payload");
    const encrypted = encrypt(plaintext, key);

    expect(encrypted.ciphertext).not.toBe(plaintext.toString("base64"));
    expect(Buffer.from(encrypted.ciphertext, "base64").equals(plaintext)).toBe(
      false
    );
  });

  it("returns iv of 16 bytes and hmac of 32 bytes (base64-decoded)", () => {
    const key = Buffer.alloc(32, 4);
    const encrypted = encrypt(Buffer.from("size-check"), key);

    expect(Buffer.from(encrypted.iv, "base64").length).toBe(IV_LENGTH);
    expect(Buffer.from(encrypted.hmac, "base64").length).toBe(HMAC_LENGTH);
  });

  it("uses a fresh IV for each encryption", () => {
    const key = Buffer.alloc(32, 5);
    const data = Buffer.from("same-input");

    const first = encrypt(data, key);
    mockRandomCounter = 100;
    const second = encrypt(data, key);

    expect(first.iv).not.toBe(second.iv);
    expect(first.ciphertext).not.toBe(second.ciphertext);
    expect(first.hmac).not.toBe(second.hmac);
  });
});

describe("utf-8 round-trip via Buffer", () => {
  it("round-trips an ascii string", () => {
    const key = Buffer.alloc(32, 2);
    const encrypted = encrypt(Buffer.from("hello-world", "utf8"), key);

    expect(decrypt(encrypted, key).toString("utf8")).toBe("hello-world");
  });

  it("round-trips multi-byte unicode characters", () => {
    const key = Buffer.alloc(32, 8);
    const message = "héllo 🌍 — secrets ✦";

    const encrypted = encrypt(Buffer.from(message, "utf8"), key);
    expect(decrypt(encrypted, key).toString("utf8")).toBe(message);
  });
});

describe("HMAC authentication", () => {
  it("rejects tampered ciphertext", () => {
    const key = Buffer.alloc(32, 3);
    const encrypted = encrypt(Buffer.from("secure"), key);
    const tampered = {
      ...encrypted,
      ciphertext: encrypted.ciphertext.slice(1) + "A",
    };

    expect(() => decrypt(tampered, key)).toThrow(
      "HMAC verification failed - data may have been tampered with"
    );
  });

  it("rejects tampered IV", () => {
    const key = Buffer.alloc(32, 3);
    const encrypted = encrypt(Buffer.from("secure"), key);
    const ivBytes = Buffer.from(encrypted.iv, "base64");
    ivBytes[0] = ivBytes[0] ^ 0xff;
    const tampered = {
      ...encrypted,
      iv: ivBytes.toString("base64"),
    };

    expect(() => decrypt(tampered, key)).toThrow(
      "HMAC verification failed - data may have been tampered with"
    );
  });

  it("rejects a tampered HMAC", () => {
    const key = Buffer.alloc(32, 3);
    const encrypted = encrypt(Buffer.from("secure"), key);
    const hmacBytes = Buffer.from(encrypted.hmac, "base64");
    hmacBytes[0] = hmacBytes[0] ^ 0x01;
    const tampered = {
      ...encrypted,
      hmac: hmacBytes.toString("base64"),
    };

    expect(() => decrypt(tampered, key)).toThrow(
      "HMAC verification failed - data may have been tampered with"
    );
  });

  it("rejects decryption with the wrong key", () => {
    const key = Buffer.alloc(32, 1);
    const wrongKey = Buffer.alloc(32, 2);
    const encrypted = encrypt(Buffer.from("secret"), key);

    expect(() => decrypt(encrypted, wrongKey)).toThrow(
      "HMAC verification failed - data may have been tampered with"
    );
  });
});

describe("packEncryptedData / unpackEncryptedData", () => {
  it("packs and unpacks without loss", () => {
    const key = Buffer.alloc(32, 4);
    const encrypted = encrypt(Buffer.from("packed"), key);

    const packed = packEncryptedData(encrypted);
    const unpacked = unpackEncryptedData(packed);

    expect(unpacked).toEqual(encrypted);
  });

  it("packs in iv | hmac | ciphertext order", () => {
    const key = Buffer.alloc(32, 6);
    const encrypted = encrypt(Buffer.from("layout"), key);
    const packed = packEncryptedData(encrypted);

    const ivBytes = Buffer.from(encrypted.iv, "base64");
    const hmacBytes = Buffer.from(encrypted.hmac, "base64");
    const ciphertextBytes = Buffer.from(encrypted.ciphertext, "base64");

    expect(packed.length).toBe(
      ivBytes.length + hmacBytes.length + ciphertextBytes.length
    );
    expect(packed.slice(0, IV_LENGTH).equals(ivBytes)).toBe(true);
    expect(
      packed.slice(IV_LENGTH, IV_LENGTH + HMAC_LENGTH).equals(hmacBytes)
    ).toBe(true);
    expect(packed.slice(IV_LENGTH + HMAC_LENGTH).equals(ciphertextBytes)).toBe(
      true
    );
  });

  it("supports a full encrypt -> pack -> unpack -> decrypt cycle", () => {
    const key = Buffer.alloc(32, 10);
    const message = Buffer.from("end-to-end roundtrip", "utf8");

    const encrypted = encrypt(message, key);
    const packed = packEncryptedData(encrypted);
    const unpacked = unpackEncryptedData(packed);

    expect(decrypt(unpacked, key).equals(message)).toBe(true);
  });
});
