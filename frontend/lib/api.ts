import { API_URL } from "./config";
import { getSupabase } from "./supabase";

export type Role = "owner" | "admin" | "member";
export type Visibility = "private" | "workspace";
export type DocStatus = "processing" | "ready" | "failed";

export interface Workspace {
  id: string;
  name: string;
  role: Role;
  member_count: number;
}
export interface Me {
  id: string;
  email: string;
  workspaces: Workspace[];
  is_platform_admin: boolean;
}

export interface DailyUsage {
  date: string;
  input_tokens: number;
  output_tokens: number;
  requests: number;
}
export interface UsageTotals {
  input_tokens: number;
  output_tokens: number;
  requests: number;
}
export interface WorkspaceUsage {
  days: number;
  totals: UsageTotals;
  daily: DailyUsage[];
  members: (UsageTotals & { user_id: string; email: string; role: Role; last_used: string | null })[];
}
export interface AdminWorkspaceRow extends UsageTotals {
  id: string;
  name: string;
  created_at: string;
  owner_email: string | null;
  members: number;
  documents: number;
  conversations: number;
  all_time_input_tokens: number;
  all_time_output_tokens: number;
  last_used: string | null;
}
export interface AdminUserRow extends UsageTotals {
  id: string;
  email: string;
  full_name: string | null;
  company: string | null;
  provider: string;
  email_confirmed: boolean;
  created_at: string;
  last_sign_in_at: string | null;
  workspaces: { id: string; name: string; role: Role }[];
}
export interface AdminOverview {
  days: number;
  totals: UsageTotals & {
    users: number;
    new_users: number;
    workspaces: number;
    documents: number;
    conversations: number;
    questions: number;
  };
  daily: DailyUsage[];
  workspaces: AdminWorkspaceRow[];
  users: AdminUserRow[];
}
export interface Member {
  user_id: string;
  email: string;
  role: Role;
  joined_at: string;
}
export interface Invite {
  id: string;
  email: string;
  role: "admin" | "member";
  created_at: string;
}
export interface DocumentItem {
  id: string;
  filename: string;
  file_type: string;
  visibility: Visibility;
  status: DocStatus;
  error: string | null;
  chunk_count: number;
  size_bytes: number;
  created_at: string;
  uploader_email: string | null;
  is_owner: boolean;
}
export interface Source {
  n: number;
  document_id: string;
  filename: string;
  location: string;
  snippet: string;
  score: number;
}
export interface Conversation {
  id: string;
  title: string;
  updated_at: string;
}
export interface Message {
  id: number | string;
  role: "user" | "assistant";
  content: string;
  sources: Source[];
  created_at?: string;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

let activeWorkspaceId: string | null = null;
export function setActiveWorkspaceId(id: string | null) {
  activeWorkspaceId = id;
}

async function headers(extra?: HeadersInit): Promise<Record<string, string>> {
  const { data } = await getSupabase().auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new ApiError(401, "Your session has expired. Please sign in again.");
  const h: Record<string, string> = { Authorization: `Bearer ${token}` };
  if (activeWorkspaceId) h["X-Workspace-Id"] = activeWorkspaceId;
  return { ...h, ...(extra as Record<string, string>) };
}

async function errorFrom(res: Response): Promise<ApiError> {
  let message = res.statusText || "Request failed";
  try {
    const body = await res.json();
    if (typeof body.detail === "string") message = body.detail;
    else if (Array.isArray(body.detail)) message = body.detail.map((d: { msg: string }) => d.msg).join(", ");
  } catch {
    /* non-JSON body */
  }
  return new ApiError(res.status, message);
}

const NETWORK_ERROR =
  "Can't reach the server. If it was idle it may be waking up — please retry in about 30 seconds.";

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { ...init, headers: await headers(init.headers) });
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(0, NETWORK_ERROR);
  }
  if (!res.ok) throw await errorFrom(res);
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export const api = {
  me: () => request<Me>("/me"),
  createWorkspace: (name: string) => request<Workspace>("/workspaces", json("POST", { name })),
  renameWorkspace: (name: string) => request<void>("/workspace", json("PATCH", { name })),
  deleteWorkspace: () => request<void>("/workspace", { method: "DELETE" }),

  workspaceUsage: (days: number) => request<WorkspaceUsage>(`/workspace/usage?days=${days}`),
  adminOverview: (days: number) => request<AdminOverview>(`/admin/overview?days=${days}`),

  members: () => request<{ members: Member[]; invites: Invite[] }>("/workspace/members"),
  invite: (email: string, role: "admin" | "member") => request<Invite>("/workspace/invites", json("POST", { email, role })),
  revokeInvite: (id: string) => request<void>(`/workspace/invites/${id}`, { method: "DELETE" }),
  changeRole: (userId: string, role: "admin" | "member") =>
    request<void>(`/workspace/members/${userId}`, json("PATCH", { role })),
  removeMember: (userId: string) => request<void>(`/workspace/members/${userId}`, { method: "DELETE" }),

  documents: () => request<DocumentItem[]>("/documents"),
  deleteDocument: (id: string) => request<void>(`/documents/${id}`, { method: "DELETE" }),

  conversations: () => request<Conversation[]>("/conversations"),
  conversation: (id: string) => request<{ conversation: Conversation; messages: Message[] }>(`/conversations/${id}`),
  renameConversation: (id: string, title: string) => request<void>(`/conversations/${id}`, json("PATCH", { title })),
  deleteConversation: (id: string) => request<void>(`/conversations/${id}`, { method: "DELETE" }),
};

/** Upload with progress events (fetch has no upload progress). */
export async function uploadDocument(
  file: File,
  visibility: Visibility,
  onProgress: (fraction: number) => void,
): Promise<DocumentItem> {
  const h = await headers();
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_URL}/documents`);
    Object.entries(h).forEach(([k, v]) => xhr.setRequestHeader(k, v));
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => {
      let body: { detail?: unknown } = {};
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        /* ignore */
      }
      if (xhr.status >= 200 && xhr.status < 300) resolve(body as DocumentItem);
      else reject(new ApiError(xhr.status, typeof body.detail === "string" ? body.detail : "Upload failed"));
    };
    xhr.onerror = () => reject(new ApiError(0, NETWORK_ERROR));
    const form = new FormData();
    form.append("file", file);
    form.append("visibility", visibility);
    xhr.send(form);
  });
}

export interface StreamHandlers {
  onMeta?: (data: { conversation_id: string; title: string }) => void;
  onDelta: (text: string) => void;
  onDone: (data: { message_id: number; answer: string; sources: Source[] }) => void;
  onError: (message: string) => void;
}

/** POST /chat/stream and parse the Server-Sent Events. */
export async function streamChat(
  body: { question: string; conversation_id?: string | null },
  handlers: StreamHandlers,
  signal: AbortSignal,
) {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/chat/stream`, {
      method: "POST",
      headers: await headers({ "Content-Type": "application/json" }),
      body: JSON.stringify(body),
      signal,
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") return;
    handlers.onError(e instanceof ApiError ? e.message : NETWORK_ERROR);
    return;
  }
  if (!res.ok || !res.body) {
    handlers.onError((await errorFrom(res)).message);
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let sep;
      while ((sep = buffer.indexOf("\n\n")) !== -1) {
        const raw = buffer.slice(0, sep);
        buffer = buffer.slice(sep + 2);
        let event = "message";
        let data = "";
        for (const line of raw.split("\n")) {
          if (line.startsWith("event: ")) event = line.slice(7);
          else if (line.startsWith("data: ")) data += line.slice(6);
        }
        if (!data) continue;
        const payload = JSON.parse(data);
        if (event === "meta") handlers.onMeta?.(payload);
        else if (event === "delta") handlers.onDelta(payload.text);
        else if (event === "done") handlers.onDone(payload);
        else if (event === "error") handlers.onError(payload.detail);
      }
    }
  } catch (e) {
    if ((e as Error).name !== "AbortError") handlers.onError("The connection was interrupted. Please try again.");
  }
}
