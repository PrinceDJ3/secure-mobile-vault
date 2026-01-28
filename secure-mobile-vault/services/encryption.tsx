import { Buffer } from 'buffer';
import * as CryptoJS from 'crypto-js';
import * as ExpoCrypto from 'expo-crypto';

const KEY_LENGTH = 256; // bits
const IV_LENGTH = 16; // bytes (128 bits for AES)
const SALT_LENGTH = 32; 
const PBKDF2_ITERATIONS = 10000;  

export interface EncryptedData {
  ciphertext: string; 
  iv: string; 
  hmac: string; 
}

export interface EncryptionKey {
  key: Buffer;
  salt: string; 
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


export function generateSalt(): string {
  return randomBytes(SALT_LENGTH).toString('base64');
}

// Derive encryption key from password/PIN 

export function deriveKey(password: string, salt: string): Buffer {
  const saltWordArray = CryptoJS.enc.Base64.parse(salt);
  const derivedKey = CryptoJS.PBKDF2(password, saltWordArray, {
    keySize: KEY_LENGTH / 32, 
    iterations: PBKDF2_ITERATIONS,
    hasher: CryptoJS.algo.SHA256,
  });
  return wordArrayToBuffer(derivedKey);
}


export function generateEncryptionKey(password: string): EncryptionKey {
  const salt = generateSalt();
  const key = deriveKey(password, salt);
  return { key, salt };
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

  const ciphertext = encrypted.ciphertext.toString(CryptoJS.enc.Base64);
  const ivBase64 = iv.toString('base64');

  // Create HMAC for authentication (encrypt-then-MAC)
  const hmac = CryptoJS.HmacSHA256(
    ivBase64 + ciphertext,
    keyWordArray
  ).toString(CryptoJS.enc.Base64);

  return {
    ciphertext,
    iv: ivBase64,
    hmac,
  };
}

export function decrypt(encryptedData: EncryptedData, key: Buffer): Buffer {
  const { ciphertext, iv, hmac } = encryptedData;

  const keyWordArray = bufferToWordArray(key);

  // Verify HMAC 
  const computedHmac = CryptoJS.HmacSHA256(
    iv + ciphertext,
    keyWordArray
  ).toString(CryptoJS.enc.Base64);

  if (computedHmac !== hmac) {
    throw new Error('HMAC verification failed - data may have been tampered with');
  }

  const ivWordArray = CryptoJS.enc.Base64.parse(iv);
  const ciphertextWordArray = CryptoJS.enc.Base64.parse(ciphertext);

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

// verification token to check if the key is correct

export function createKeyCheck(key: Buffer): string {
  const testData = Buffer.from('VAULT_KEY_CHECK', 'utf8');
  const encrypted = encrypt(testData, key);
  return JSON.stringify(encrypted);
}

export function verifyKey(key: Buffer, keyCheck: string): boolean {
  try {
    const encryptedData: EncryptedData = JSON.parse(keyCheck);
    const decrypted = decrypt(encryptedData, key);
    return decrypted.toString('utf8') === 'VAULT_KEY_CHECK';
  } catch {
    return false;
  }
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
