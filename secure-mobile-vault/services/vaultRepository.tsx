import * as Crypto from "expo-crypto";
import { Folder, getDatabase, VaultItem } from "./database";
import { deleteVaultItemFiles } from "./fileStorage";

export function generateId(): string {
  return Crypto.randomUUID();
}

function now(): string {
  return new Date().toISOString();
}

// VAULT ITEMS

export interface CreateVaultItemInput {
  name: string;
  file_type: "photo" | "video" | "file";
  mime_type: string;
  file_size: number;
  file_extension: string;
  encrypted_path: string;
  thumbnail_path?: string;
  folder_id?: string;
}


export async function createVaultItem(
  input: CreateVaultItemInput,
): Promise<VaultItem> {
  const db = await getDatabase();
  const id = generateId();
  const timestamp = now();

  const result = await db.runAsync(
    `INSERT INTO vault_items (
      id, name, file_type, mime_type, file_size, file_extension,
      encrypted_path, thumbnail_path, folder_id, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.name,
      input.file_type,
      input.mime_type,
      input.file_size,
      input.file_extension,
      input.encrypted_path,
      input.thumbnail_path || null,
      input.folder_id || null,
      timestamp,
      timestamp,
    ],
  );

  return getVaultItemById(id) as Promise<VaultItem>;
}

export async function getVaultItemById(id: string): Promise<VaultItem | null> {
  const db = await getDatabase();
  return db.getFirstAsync<VaultItem>("SELECT * FROM vault_items WHERE id = ?", [
    id,
  ]);
}

export async function getActiveVaultItems(): Promise<VaultItem[]> {
  const db = await getDatabase();
  return db.getAllAsync<VaultItem>(
    "SELECT * FROM vault_items WHERE deleted_at IS NULL ORDER BY created_at DESC",
  );
}

export async function getVaultItemsByType(
  fileType: "photo" | "video" | "file",
): Promise<VaultItem[]> {
  const db = await getDatabase();
  return db.getAllAsync<VaultItem>(
    "SELECT * FROM vault_items WHERE file_type = ? AND deleted_at IS NULL ORDER BY created_at DESC",
    [fileType],
  );
}

export async function getVaultItemsByFolder(
  folderId: string | null,
): Promise<VaultItem[]> {
  const db = await getDatabase();
  if (folderId === null) {
    return db.getAllAsync<VaultItem>(
      "SELECT * FROM vault_items WHERE folder_id IS NULL AND deleted_at IS NULL ORDER BY created_at DESC",
    );
  }
  return db.getAllAsync<VaultItem>(
    "SELECT * FROM vault_items WHERE folder_id = ? AND deleted_at IS NULL ORDER BY created_at DESC",
    [folderId],
  );
}

export async function getFavoriteVaultItems(): Promise<VaultItem[]> {
  const db = await getDatabase();
  return db.getAllAsync<VaultItem>(
    "SELECT * FROM vault_items WHERE is_favorite = 1 AND deleted_at IS NULL ORDER BY created_at DESC",
  );
}

export async function permanentlyDeleteVaultItem(id: string): Promise<void> {
  const db = await getDatabase();
  const item = await getVaultItemById(id);

  if (item) {
    await deleteVaultItemFiles(id, item.thumbnail_path);

    await db.runAsync("DELETE FROM vault_items WHERE id = ?", [id]);
  }
}

export async function toggleFavorite(id: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    "UPDATE vault_items SET is_favorite = 1 - is_favorite, updated_at = ? WHERE id = ?",
    [now(), id],
  );
}

export async function moveToFolder(
  itemId: string,
  folderId: string | null,
): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    "UPDATE vault_items SET folder_id = ?, updated_at = ? WHERE id = ?",
    [folderId, now(), itemId],
  );
}

export async function renameVaultItem(
  id: string,
  newName: string,
): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    "UPDATE vault_items SET name = ?, updated_at = ? WHERE id = ?",
    [newName, now(), id],
  );
}

//FOLDERS

export interface CreateFolderInput {
  name: string;
  color?: string;
  icon?: string;
  parent_id?: string;
}

export async function createFolder(input: CreateFolderInput): Promise<Folder> {
  const db = await getDatabase();
  const id = generateId();
  const timestamp = now();

  await db.runAsync(
    `INSERT INTO folders (id, name, color, icon, parent_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.name,
      input.color || null,
      input.icon || null,
      input.parent_id || null,
      timestamp,
      timestamp,
    ]
  );

  return getFolderById(id) as Promise<Folder>;
}

export async function getFolderById(id: string): Promise<Folder | null> {
  const db = await getDatabase();
  return db.getFirstAsync<Folder>('SELECT * FROM folders WHERE id = ?', [id]);
}