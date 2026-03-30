const STORAGE_KEY = "os-shell-grid-v1";

export function getInstalledIds(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const p = JSON.parse(raw) as unknown;
    return Array.isArray(p) ? p.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function addInstalledId(id: string): void {
  const s = new Set(getInstalledIds());
  s.add(id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify([...s]));
}

export function removeInstalledId(id: string): void {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(getInstalledIds().filter((x) => x !== id)),
  );
}
