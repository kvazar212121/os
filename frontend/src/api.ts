const apiKey = import.meta.env.VITE_API_KEY as string | undefined;

function headers(json = false): HeadersInit {
  const h: Record<string, string> = { Accept: "application/json" };
  if (json) {
    h["Content-Type"] = "application/json";
  }
  if (apiKey) {
    h["X-API-Key"] = apiKey;
  }
  return h;
}

export type APIContainer = {
  Id: string;
  Image: string;
  State?: string;
  Status?: string;
  Names?: string[];
};

export type APIImage = {
  Id: string;
  RepoTags?: string[];
  Size?: number;
};

export async function fetchContainers(): Promise<APIContainer[]> {
  const r = await fetch("/api/containers", { headers: headers() });
  if (!r.ok) {
    throw new Error(await r.text());
  }
  return r.json();
}

export async function fetchImages(): Promise<APIImage[]> {
  const r = await fetch("/api/images", { headers: headers() });
  if (!r.ok) {
    throw new Error(await r.text());
  }
  return r.json();
}

export async function fetchBackendMeta(): Promise<{ mode: string }> {
  const r = await fetch("/api/meta", { headers: headers() });
  if (!r.ok) {
    return { mode: "unknown" };
  }
  return r.json();
}

export async function startContainer(id: string): Promise<void> {
  const r = await fetch(`/api/containers/${encodeURIComponent(id)}/start`, {
    method: "POST",
    headers: headers(),
  });
  if (!r.ok) {
    throw new Error(await r.text());
  }
}

export async function stopContainer(id: string): Promise<void> {
  const r = await fetch(`/api/containers/${encodeURIComponent(id)}/stop`, {
    method: "POST",
    headers: headers(),
  });
  if (!r.ok) {
    throw new Error(await r.text());
  }
}

export async function removeContainer(id: string, force: boolean): Promise<void> {
  const q = force ? "?force=true" : "";
  const r = await fetch(`/api/containers/${encodeURIComponent(id)}${q}`, {
    method: "DELETE",
    headers: headers(),
  });
  if (!r.ok) {
    throw new Error(await r.text());
  }
}

export async function runContainer(body: {
  image: string;
  name?: string;
  portPublish?: string;
}): Promise<{ id: string }> {
  const r = await fetch("/api/containers/run", {
    method: "POST",
    headers: headers(true),
    body: JSON.stringify({
      image: body.image,
      name: body.name || "",
      portPublish: body.portPublish || "",
    }),
  });
  if (!r.ok) {
    throw new Error(await r.text());
  }
  return r.json();
}

export function logsWebSocketUrl(containerId: string): string {
  const proto = location.protocol === "https:" ? "wss:" : "ws:";
  const u = new URL(
    `/api/containers/${encodeURIComponent(containerId)}/logs/stream`,
    `${proto}//${location.host}`,
  );
  if (apiKey) {
    u.searchParams.set("apiKey", apiKey);
  }
  return u.toString();
}
