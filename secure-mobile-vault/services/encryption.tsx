import { Buffer } from 'buffer';
import * as CryptoJS from 'crypto-js';
import * as ExpoCrypto from 'expo-crypto';

const IV_LENGTH = 16; // bytes (128 bits for AES)

export interface EncryptedData {
  ciphertext: string; 
  iv: string; 
  hmac: string; 
}

// Convert Buffer to CryptoJS WordArray & Convert CryptoJS WordArray to Buffer

function bufferToWordArray(buffer: Buffer): CryptoJS.lib.WordArray {
  return CryptoJS.lib.WordArray.create(buffer as unknown as number[]);
}

function wordArrayToBuffer(wordArray: CryptoJS.lib.WordArray): Buffer {
  return Buffer.from(wordArray.toString(CryptoJS.enc.Hex), 'hex');
}


function randomBytes(length: number): Buffer {
  const bytes = ExpoCrypto.getRandomBytes(length);
  return Buffer.from(bytes);
}

// Encrypt & decrypt using AES-256-CBC with HMAC authentication

export function encrypt(data: Buffer, key: Buffer): EncryptedData {
  const iv = randomBytes(IV_LENGTH);
  
  const keyWordArray = bufferToWordArray(key);
  const ivWordArray = bufferToWordArray(iv);
  const dataWordArray = bufferToWordArray(data);

  const encrypted = CryptoJS.AES.encrypt(dataWordArray, keyWordArray, {
    iv: ivWordArray,
    mode: CryptoJS.mode.CBC,
    padding: CryptoJS.pad.Pkcs7,
  });

  // Use Buffer base64 consistently to avoid mismatch with CryptoJS base64 after pack/unpack
  const ciphertext = wordArrayToBuffer(encrypted.ciphertext).toString('base64');
  const ivBase64 = iv.toString('base64');

  // Create HMAC for authentication (encrypt-then-MAC)
  const hmacWordArray = CryptoJS.HmacSHA256(
    ivBase64 + ciphertext,
    keyWordArray
  );
  const hmac = wordArrayToBuffer(hmacWordArray).toString('base64');

  return {
    ciphertext,
    iv: ivBase64,
    hmac,
  };
}

export function decrypt(encryptedData: EncryptedData, key: Buffer): Buffer {
  const { ciphertext, iv, hmac } = encryptedData;

  const keyWordArray = bufferToWordArray(key);
  const computedHmacWordArray = CryptoJS.HmacSHA256(
    iv + ciphertext,
    keyWordArray
  );
  const computedHmac = wordArrayToBuffer(computedHmacWordArray).toString('base64');

  if (computedHmac !== hmac) {
    throw new Error('HMAC verification failed - data may have been tampered with');
  }
  
  const ivWordArray = bufferToWordArray(Buffer.from(iv, 'base64'));
  const ciphertextWordArray = bufferToWordArray(Buffer.from(ciphertext, 'base64'));

  const decrypted = CryptoJS.AES.decrypt(
    { ciphertext: ciphertextWordArray } as CryptoJS.lib.CipherParams,
    keyWordArray,
    {
      iv: ivWordArray,
      mode: CryptoJS.mode.CBC,
      padding: CryptoJS.pad.Pkcs7,
    }
  );

  return wordArrayToBuffer(decrypted);
}

// Encrypt a string and return base64 encoded result

export function encryptString(plaintext: string, key: Buffer): EncryptedData {
  const data = Buffer.from(plaintext, 'utf8');
  return encrypt(data, key);
}

// Decrypt to a string

export function decryptString(encryptedData: EncryptedData, key: Buffer): string {
  const decrypted = decrypt(encryptedData, key);
  return decrypted.toString('utf8');
}

/**
 * Pack encrypted data into a single buffer for file storage
 */
export function packEncryptedData(encryptedData: EncryptedData): Buffer {
  const iv = Buffer.from(encryptedData.iv, 'base64');
  const hmac = Buffer.from(encryptedData.hmac, 'base64');
  const ciphertext = Buffer.from(encryptedData.ciphertext, 'base64');

  return Buffer.concat([iv, hmac, ciphertext]);
}

/**
 * Unpack encrypted data from a buffer
 */
export function unpackEncryptedData(packed: Buffer): EncryptedData {
  const HMAC_LENGTH = 32;

  const iv = packed.subarray(0, IV_LENGTH);
  const hmac = packed.subarray(IV_LENGTH, IV_LENGTH + HMAC_LENGTH);
  const ciphertext = packed.subarray(IV_LENGTH + HMAC_LENGTH);

  return {
    iv: iv.toString('base64'),
    hmac: hmac.toString('base64'),
    ciphertext: ciphertext.toString('base64'),
  };
}
