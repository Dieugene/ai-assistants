import type {
  Artifact,
  Contour,
  ContourDetail,
  ContourPatch,
  ContourSummary,
  ExportResponse,
  Level,
  LoginResponse,
  SseEvent,
  User,
} from "@/types";
import { parseSSEStream } from "./sse";

const BASE_URL = ""; // dev: via Vite proxy; prod: via nginx

function getToken(): string | null {
  return localStorage.getItem("token");
}

function authHeaders(): Record<string, string> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  return headers;
}

function handleUnauthorized(): void {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
  window.location.href = "/login";
}

async function handleResponse<T>(response: Response): Promise<T> {
  if (response.status === 401) {
    handleUnauthorized();
    throw new Error("Unauthorized");
  }
  if (!response.ok) {
    const err = await response
      .json()
      .catch(() => ({ detail: "Ошибка сервера" }));
    throw new Error(
      (err as { detail?: string }).detail ?? `HTTP ${response.status}`,
    );
  }
  return response.json() as Promise<T>;
}

async function handleEmpty(response: Response): Promise<void> {
  if (response.status === 401) {
    handleUnauthorized();
    throw new Error("Unauthorized");
  }
  if (!response.ok) {
    const err = await response
      .json()
      .catch(() => ({ detail: "Ошибка сервера" }));
    throw new Error(
      (err as { detail?: string }).detail ?? `HTTP ${response.status}`,
    );
  }
}

export const api = {
  // ---------- Auth ----------
  async login(username: string, password: string): Promise<LoginResponse> {
    const response = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    if (!response.ok) {
      const err = await response
        .json()
        .catch(() => ({ detail: "Ошибка сервера" }));
      throw new Error(
        (err as { detail?: string }).detail ?? `HTTP ${response.status}`,
      );
    }
    return response.json() as Promise<LoginResponse>;
  },

  async getMe(): Promise<User> {
    const response = await fetch(`${BASE_URL}/api/auth/me`, {
      headers: authHeaders(),
    });
    const data = await handleResponse<{ user: User } | User>(response);
    // backend spec says `{user}` — accept both shapes defensively
    if ("user" in (data as { user?: User })) {
      return (data as { user: User }).user;
    }
    return data as User;
  },

  // ---------- Contours ----------
  async getContours(): Promise<ContourSummary[]> {
    const response = await fetch(`${BASE_URL}/api/contours`, {
      headers: authHeaders(),
    });
    return handleResponse<ContourSummary[]>(response);
  },

  async createContour(
    level: Level,
    horizon: string,
    title: string,
  ): Promise<Contour> {
    const response = await fetch(`${BASE_URL}/api/contours`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ level, horizon, title }),
    });
    return handleResponse<Contour>(response);
  },

  async getContour(id: string): Promise<ContourDetail> {
    const response = await fetch(`${BASE_URL}/api/contours/${id}`, {
      headers: authHeaders(),
    });
    return handleResponse<ContourDetail>(response);
  },

  async patchContour(id: string, patch: ContourPatch): Promise<Contour> {
    const response = await fetch(`${BASE_URL}/api/contours/${id}`, {
      method: "PATCH",
      headers: authHeaders(),
      body: JSON.stringify(patch),
    });
    return handleResponse<Contour>(response);
  },

  async deleteContour(id: string): Promise<void> {
    const response = await fetch(`${BASE_URL}/api/contours/${id}`, {
      method: "DELETE",
      headers: authHeaders(),
    });
    return handleEmpty(response);
  },

  async getArtifacts(contourId: string): Promise<Artifact[]> {
    const response = await fetch(
      `${BASE_URL}/api/contours/${contourId}/artifacts`,
      { headers: authHeaders() },
    );
    return handleResponse<Artifact[]>(response);
  },

  async patchArtifact(
    contourId: string,
    artifactId: string,
    dataPatch: Record<string, unknown>,
  ): Promise<Artifact> {
    const response = await fetch(
      `${BASE_URL}/api/contours/${contourId}/artifacts/${artifactId}`,
      {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify({ data_json: dataPatch }),
      },
    );
    return handleResponse<Artifact>(response);
  },

  // ---------- Export ----------
  async exportContour(id: string): Promise<ExportResponse> {
    const response = await fetch(`${BASE_URL}/api/contours/${id}/export`, {
      method: "POST",
      headers: authHeaders(),
    });
    return handleResponse<ExportResponse>(response);
  },

  fileUrl(fileId: string): string {
    return `${BASE_URL}/api/files/${fileId}`;
  },

  // ---------- Chat / SSE ----------
  async sendMessageSSE(
    contourId: string,
    message: string,
    signal: AbortSignal | undefined,
    onEvent: (event: SseEvent) => void,
  ): Promise<void> {
    const response = await fetch(`${BASE_URL}/api/chat/${contourId}`, {
      method: "POST",
      headers: {
        ...authHeaders(),
        Accept: "text/event-stream",
      },
      body: JSON.stringify({ message }),
      signal,
    });

    if (response.status === 401) {
      handleUnauthorized();
      throw new Error("Unauthorized");
    }
    if (!response.ok) {
      const err = await response
        .json()
        .catch(() => ({ detail: "Ошибка сервера" }));
      throw new Error(
        (err as { detail?: string }).detail ?? `HTTP ${response.status}`,
      );
    }

    for await (const event of parseSSEStream(response, signal)) {
      onEvent(event);
      if (event.type === "done") break;
    }
  },
};
