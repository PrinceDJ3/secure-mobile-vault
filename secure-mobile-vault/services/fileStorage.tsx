import { Buffer } from "buffer";
import * as FileSystem from "expo-file-system/legacy";
import { decrypt, encrypt, packEncryptedData, unpackEncryptedData } from "./encryption";

const FS = FileSystem as any;

// Base directory for vault storage
const VAULT_DIRECTORY = `${FS.documentDirectory}vault/`;
const FILES_DIRECTORY = `${VAULT_DIRECTORY}files/`;
const THUMBNAILS_DIRECTORY = `${VAULT_DIRECTORY}thumbnails/`;


export async function initialiseVaultStorage(): Promise<void> {
  await ensureDirectoryExists(VAULT_DIRECTORY);
  await ensureDirectoryExists(FILES_DIRECTORY);
  await ensureDirectoryExists(THUMBNAILS_DIRECTORY);
}

async function ensureDirectoryExists(directory: string): Promise<void> {
  const info = await FS.getInfoAsync(directory);
  if (!info.exists) {
    await FS.makeDirectoryAsync(directory, { intermediates: true });
  }
}

 // Generate the file path for an encrypted file
export function getEncryptedFilePath(id: string): string {
  return `${FILES_DIRECTORY}${id}.enc`;
}


export function getThumbnailPath(id: string): string {
  return `${THUMBNAILS_DIRECTORY}${id}_thumb.enc`;
}


export async function saveEncryptedFile(
  id: string,
  data: Buffer,
  key: Buffer,
): Promise<string> {
  const encryptedData = encrypt(data, key);
  const packed = packEncryptedData(encryptedData);
  const filePath = getEncryptedFilePath(id);

  await FS.writeAsStringAsync(filePath, packed.toString("base64"), {
    encoding: FS.EncodingType.Base64,
  });

  return filePath;
}


//Read and decrypt a file from storage
 
export async function readEncryptedFile(
  filePath: string,
  key: Buffer,
): Promise<Buffer> {
  const base64Content = await FS.readAsStringAsync(filePath, {
    encoding: FS.EncodingType.Base64,
  });

  const packed = Buffer.from(base64Content, "base64");
  const encryptedData = unpackEncryptedData(packed);

  return decrypt(encryptedData, key);
}

export async function saveThumbnail(
  id: string,
  data: Buffer,
  key: Buffer,
): Promise<string> {
  const encryptedData = encrypt(data, key);
  const packed = packEncryptedData(encryptedData);
  const filePath = getThumbnailPath(id);

  await FS.writeAsStringAsync(filePath, packed.toString("base64"), {
    encoding: FS.EncodingType.Base64,
  });

  return filePath;
}

export async function readThumbnail(
  filePath: string,
  key: Buffer,
): Promise<Buffer> {
  return readEncryptedFile(filePath, key);
}

export async function deleteEncryptedFile(filePath: string): Promise<void> {
  const info = await FS.getInfoAsync(filePath);
  if (info.exists) {
    await FS.deleteAsync(filePath);
  }
}

export async function deleteVaultItemFiles(
  id: string,
  thumbnailPath: string | null,
): Promise<void> {
  const filePath = getEncryptedFilePath(id);
  await deleteEncryptedFile(filePath);

  if (thumbnailPath) {
    await deleteEncryptedFile(thumbnailPath);
  }
}

export async function importAndEncryptFile(
  sourceUri: string,
  id: string,
  key: Buffer,
): Promise<{ filePath: string; fileSize: number }> {
  const base64Content = await FS.readAsStringAsync(sourceUri, {
    encoding: FS.EncodingType.Base64,
  });

  const fileData = Buffer.from(base64Content, "base64");
  const fileSize = fileData.length;

  const filePath = await saveEncryptedFile(id, fileData, key);

  return { filePath, fileSize };
}

export async function exportDecryptedFile(
  encryptedPath: string,
  id: string,
  extension: string,
  key: Buffer,
): Promise<string> {
  const decryptedData = await readEncryptedFile(encryptedPath, key);

  const tempDir = `${FS.cacheDirectory}temp/`;
  await ensureDirectoryExists(tempDir);

  const outputFileName = extension ? `${id}.${extension}` : id;
  const outputPath = `${tempDir}${outputFileName}`;

  await FS.writeAsStringAsync(outputPath, decryptedData.toString("base64"), {
    encoding: FS.EncodingType.Base64,
  });

  return outputPath;
}

export async function cleanupTempFiles(): Promise<void> {
  const tempDir = `${FS.cacheDirectory}temp/`;
  const info = await FS.getInfoAsync(tempDir);

  if (info.exists) {
    await FS.deleteAsync(tempDir, { idempotent: true });
  }
}