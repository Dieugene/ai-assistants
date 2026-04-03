import { createContext, useContext, useState, type ReactNode } from "react";

interface SourceListContextValue {
  sourceListId: string | null;
  setSourceListId: (id: string | null) => void;
}

const SourceListContext = createContext<SourceListContextValue>({
  sourceListId: null,
  setSourceListId: () => {},
});

export function SourceListProvider({ children }: { children: ReactNode }) {
  const [sourceListId, setSourceListId] = useState<string | null>(null);
  return (
    <SourceListContext.Provider value={{ sourceListId, setSourceListId }}>
      {children}
    </SourceListContext.Provider>
  );
}

export function useSourceList() {
  return useContext(SourceListContext);
}
