import * as SQLite from 'expo-sqlite';

const DATABASE_NAME = 'secure_vault.db';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const database = await SQLite.openDatabaseAsync(DATABASE_NAME);
      await initializeDatabase(database);
      return database;
    })();
  }
  return dbPromise;
}

async function initializeDatabase(database: SQLite.SQLiteDatabase): Promise<void> {
  await database.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    -- Table 1: vault_items
    CREATE TABLE IF NOT EXISTS vault_items (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      name_encrypted INTEGER DEFAULT 0,
      file_type TEXT NOT NULL,
      mime_type TEXT,
      file_size INTEGER,
      file_extension TEXT,
      encrypted_path TEXT NOT NULL,
      thumbnail_path TEXT,
      folder_id TEXT,
      is_favorite INTEGER DEFAULT 0,
      deleted_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (folder_id) REFERENCES folders(id) ON DELETE SET NULL
    );

    -- Table 2: folders
    CREATE TABLE IF NOT EXISTS folders (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      color TEXT,
      icon TEXT,
      parent_id TEXT,
      deleted_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (parent_id) REFERENCES folders(id) ON DELETE CASCADE
    );

    -- Table 3: tags
    CREATE TABLE IF NOT EXISTS tags (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      color TEXT,
      created_at TEXT NOT NULL
    );

    -- Table 4: vault_item_tags
    CREATE TABLE IF NOT EXISTS vault_item_tags (
      vault_item_id TEXT NOT NULL,
      tag_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (vault_item_id, tag_id),
      FOREIGN KEY (vault_item_id) REFERENCES vault_items(id) ON DELETE CASCADE,
      FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE
    );

  -- Table 5: settings
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );

    -- Table 6: encryption_metadata
    CREATE TABLE IF NOT EXISTS encryption_metadata (
      id INTEGER PRIMARY KEY,
      key_salt TEXT NOT NULL, 
      key_check TEXT NOT NULL,
      algorithm TEXT DEFAULT 'AES-256-CBC',
      created_at TEXT NOT NULL
    );

    -- Indexes
    CREATE INDEX IF NOT EXISTS idx_vault_items_deleted_at ON vault_items(deleted_at);
    CREATE INDEX IF NOT EXISTS idx_vault_items_folder_id ON vault_items(folder_id);
    CREATE INDEX IF NOT EXISTS idx_vault_items_file_type ON vault_items(file_type);
    CREATE INDEX IF NOT EXISTS idx_folders_parent_id ON folders(parent_id);
  `);
}

export async function closeDatabase(): Promise<void> {
  if (dbPromise) {
    const db = await dbPromise;
    await db.closeAsync();
    dbPromise = null;
  }
}

// Types for database entities
export interface VaultItem {
  id: string;
  name: string;
  name_encrypted: number;
  file_type: 'photo' | 'video' | 'file';
  mime_type: string | null;
  file_size: number | null;
  file_extension: string | null;
  encrypted_path: string;
  thumbnail_path: string | null;
  folder_id: string | null;
  is_favorite: number;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Folder {
  id: string;
  name: string;
  color: string | null;
  icon: string | null;
  parent_id: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Tag {
  id: string;
  name: string;
  color: string | null;
  created_at: string;
}

export interface VaultItemTag {
  vault_item_id: string;
  tag_id: string;
  created_at: string;
}

export interface Setting {
  key: string;
  value: string | null;
}

export interface EncryptionMetadata {
  id: number;
  key_salt: string;
  key_check: string;
  algorithm: string;
  created_at: string;
}
