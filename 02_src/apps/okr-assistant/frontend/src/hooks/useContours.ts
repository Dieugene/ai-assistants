import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Contour, ContourSummary, Level } from "@/types";

export interface UseContoursResult {
  contours: ContourSummary[];
  loading: boolean;
  error: Error | null;
  refetch: () => Promise<void>;
  createContour: (
    level: Level,
    horizon: string,
    title: string,
  ) => Promise<Contour>;
  deleteContour: (id: string) => Promise<void>;
}

export function useContours(): UseContoursResult {
  const [contours, setContours] = useState<ContourSummary[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<Error | null>(null);

  const refetch = useCallback(async (): Promise<void> => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getContours();
      setContours(data);
    } catch (e) {
      setError(e instanceof Error ? e : new Error(String(e)));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  const createContour = useCallback(
    async (level: Level, horizon: string, title: string): Promise<Contour> => {
      const created = await api.createContour(level, horizon, title);
      // Best-effort sync; the server returns a Contour, not ContourSummary,
      // so refetch to get counts.
      void refetch();
      return created;
    },
    [refetch],
  );

  const deleteContour = useCallback(
    async (id: string): Promise<void> => {
      await api.deleteContour(id);
      setContours((prev) => prev.filter((c) => c.id !== id));
    },
    [],
  );

  return { contours, loading, error, refetch, createContour, deleteContour };
}
