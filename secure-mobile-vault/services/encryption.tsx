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
