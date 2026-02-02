import * as Crypto from "expo-crypto";
import { VaultItem } from "../services/database";
import {
  createVaultItem,
  getVaultItemsByFolder,
  toggleFavorite,
} from "../services/vaultRepository";
import { getDatabase } from "../services/database";

jest.mock("expo-crypto", () => ({
  randomUUID: jest.fn(),
}));

jest.mock("../services/database", () => ({
  getDatabase: jest.fn(),
}));

type MockDb = {
  runAsync: jest.Mock;
  getAllAsync: jest.Mock;
  getFirstAsync: jest.Mock;
};

const mockDb: MockDb = {
  runAsync: jest.fn(),
  getAllAsync: jest.fn(),
  getFirstAsync: jest.fn(),
};

const FIXED_NOW = "2026-01-01T00:00:00.000Z";

describe("vaultRepository", () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date(FIXED_NOW));
    jest.clearAllMocks();
    (getDatabase as jest.Mock).mockResolvedValue(mockDb);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("creates a vault item and returns the stored record", async () => {
    (Crypto.randomUUID as jest.Mock).mockReturnValue("vault-1");

    const storedItem: VaultItem = {
      id: "vault-1",
      name: "Passport",
      name_encrypted: 0,
      file_type: "photo",
      mime_type: "image/jpeg",
      file_size: 1024,
      file_extension: "jpg",
      encrypted_path: "/secure/passport.enc",
      thumbnail_path: null,
      folder_id: null,
      is_favorite: 0,
      deleted_at: null,
      created_at: FIXED_NOW,
      updated_at: FIXED_NOW,
    };

    mockDb.getFirstAsync.mockResolvedValue(storedItem);

    const result = await createVaultItem({
      name: "Passport",
      file_type: "photo",
      mime_type: "image/jpeg",
      file_size: 1024,
      file_extension: "jpg",
      encrypted_path: "/secure/passport.enc",
    });

    expect(mockDb.runAsync).toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO vault_items"),
      [
        "vault-1",
        "Passport",
        "photo",
        "image/jpeg",
        1024,
        "jpg",
        "/secure/passport.enc",
        null,
        null,
        FIXED_NOW,
        FIXED_NOW,
      ],
    );
    expect(result).toEqual(storedItem);
  });

  it("queries folder items using the correct SQL", async () => {
    mockDb.getAllAsync.mockResolvedValue([]);

    await getVaultItemsByFolder(null);
    expect(mockDb.getAllAsync).toHaveBeenCalledWith(
      expect.stringContaining("folder_id IS NULL"),
    );

    await getVaultItemsByFolder("folder-1");
    expect(mockDb.getAllAsync).toHaveBeenCalledWith(
      expect.stringContaining("folder_id = ?"),
      ["folder-1"],
    );
  });

  it("toggles favorites using the current timestamp", async () => {
    await toggleFavorite("vault-3");

    expect(mockDb.runAsync).toHaveBeenCalledWith(
      "UPDATE vault_items SET is_favorite = 1 - is_favorite, updated_at = ? WHERE id = ?",
      [FIXED_NOW, "vault-3"],
    );
  });
});
