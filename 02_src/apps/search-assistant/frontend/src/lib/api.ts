import type {
  AuthResponse,
  Session,
  ChatMessage,
  SourceList,
} from "@/types";

const BASE_URL = "";

function getToken(): string | null {
  return localStorage.getItem("token");
}

function authHeaders(): Record<string, string> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  return headers;
}

async function handleResponse<T>(response: Response): Promise<T> {
  if (response.status === 401) {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.location.href = "/login";
    throw new Error("Unauthorized");
  }
  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Ошибка сервера" }));
    throw new Error(error.detail || `HTTP ${response.status}`);
  }
  return response.json();
}

export const api = {
  async login(username: string, password: string): Promise<AuthResponse> {
    const response = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    return handleResponse<AuthResponse>(response);
  },

  async getSessions(): Promise<Session[]> {
    const response = await fetch(`${BASE_URL}/api/sessions`, {
      headers: authHeaders(),
    });
    return handleResponse<Session[]>(response);
  },

  async createSession(title?: string): Promise<Session> {
    const response = await fetch(`${BASE_URL}/api/sessions`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ title: title || "Новый поиск" }),
    });
    return handleResponse<Session>(response);
  },

  async deleteSession(sessionId: string): Promise<void> {
    const response = await fetch(`${BASE_URL}/api/sessions/${sessionId}`, {
      method: "DELETE",
      headers: authHeaders(),
    });
    if (response.status === 401) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.location.href = "/login";
    }
    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: "Ошибка" }));
      throw new Error(error.detail || `HTTP ${response.status}`);
    }
  },

  async renameSession(sessionId: string, title: string): Promise<Session> {
    const response = await fetch(`${BASE_URL}/api/sessions/${sessionId}`, {
      method: "PATCH",
      headers: authHeaders(),
      body: JSON.stringify({ title }),
    });
    return handleResponse<Session>(response);
  },

  async getMessages(sessionId: string): Promise<ChatMessage[]> {
    const response = await fetch(
      `${BASE_URL}/api/sessions/${sessionId}/messages`,
      { headers: authHeaders() },
    );
    return handleResponse<ChatMessage[]>(response);
  },

  sendMessageSSE(
    sessionId: string,
    content: string,
    abortSignal?: AbortSignal,
    sourceListId?: string | null,
  ): Response | Promise<Response> {
    const body: Record<string, unknown> = { content };
    if (sourceListId) {
      body.source_list_id = sourceListId;
    }
    return fetch(`${BASE_URL}/api/chat/${sessionId}`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify(body),
      signal: abortSignal,
    });
  },

  // --- Source Lists ---

  async getSourceLists(): Promise<SourceList[]> {
    const response = await fetch(`${BASE_URL}/api/source-lists`, {
      headers: authHeaders(),
    });
    return handleResponse<SourceList[]>(response);
  },

  async getSourceList(id: string): Promise<SourceList> {
    const response = await fetch(`${BASE_URL}/api/source-lists/${id}`, {
      headers: authHeaders(),
    });
    return handleResponse<SourceList>(response);
  },

  async createSourceList(name: string, urls: string[]): Promise<SourceList> {
    const response = await fetch(`${BASE_URL}/api/source-lists`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ name, urls }),
    });
    return handleResponse<SourceList>(response);
  },

  async updateSourceList(
    id: string,
    data: { name?: string; urls?: string[] },
  ): Promise<SourceList> {
    const response = await fetch(`${BASE_URL}/api/source-lists/${id}`, {
      method: "PATCH",
      headers: authHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse<SourceList>(response);
  },

  async deleteSourceList(id: string): Promise<void> {
    const response = await fetch(`${BASE_URL}/api/source-lists/${id}`, {
      method: "DELETE",
      headers: authHeaders(),
    });
    if (response.status === 401) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.location.href = "/login";
    }
    if (!response.ok) {
      const error = await response
        .json()
        .catch(() => ({ detail: "Ошибка" }));
      throw new Error(error.detail || `HTTP ${response.status}`);
    }
  },

  async importSourceListFile(id: string, file: File): Promise<SourceList> {
    const token = getToken();
    const headers: Record<string, string> = {};
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
    const formData = new FormData();
    formData.append("file", file);
    const response = await fetch(`${BASE_URL}/api/source-lists/${id}/import`, {
      method: "POST",
      headers,
      body: formData,
    });
    return handleResponse<SourceList>(response);
  },
};
