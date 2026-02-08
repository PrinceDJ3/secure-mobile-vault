import { Buffer } from "buffer";
import React, { createContext, useContext, useState } from "react";

interface VaultContextValue {
  encryptionKey: Buffer | null;
  setEncryptionKey: (key: Buffer | null) => void;
}

const VaultContext = createContext<VaultContextValue>({
  encryptionKey: null,
  setEncryptionKey: () => {},
});

export function VaultProvider({ children }: { children: React.ReactNode }) {
  const [encryptionKey, setEncryptionKey] = useState<Buffer | null>(null);

  return (
    <VaultContext.Provider value={{ encryptionKey, setEncryptionKey }}>
      {children}
    </VaultContext.Provider>
  );
}

export function useVault() {
  const context = useContext(VaultContext);
  if (!context) {
    throw new Error("useVault must be used within a VaultProvider");
  }
  return context;
}
