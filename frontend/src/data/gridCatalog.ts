export type GridCategory = {
  id: string;
  label: string;
};

export type GridApp = {
  id: string;
  title: string;
  tagline: string;
  categoryId: string;
  glyph: string;
  /** LIVE tarmoqda sinxronlash uchun (foydalanuvchiga ko‘rsatilmaydi) */
  runtimeImage?: string;
  defaultPortMap?: string;
  /** Demo ochilish */
  webEntry?: string;
};

export const GRID_CATEGORIES: GridCategory[] = [
  { id: "all", label: "Hammasi" },
  { id: "dev", label: "Yaratuv" },
  { id: "web", label: "Tarmoq" },
  { id: "media", label: "Signal" },
  { id: "sys", label: "Qobiq" },
  { id: "fun", label: "Bo‘shliq" },
];

export const GRID_APPS: GridApp[] = [
  {
    id: "aurora-desk",
    title: "Aurora Desk",
    tagline: "Chiziqli ish maydoni, bulut ulanishsiz.",
    categoryId: "dev",
    glyph: "⬡",
    runtimeImage: "nginx:alpine",
    defaultPortMap: "7780:80",
  },
  {
    id: "pulse-sail",
    title: "Pulse Sail",
    tagline: "Yengil tarmoq ko‘rinish vaqt jumlalari.",
    categoryId: "web",
    glyph: "◇",
    webEntry: "https://example.com",
  },
  {
    id: "echo-core",
    title: "Echo Core",
    tagline: "Minimal sinxron modul, holat tekshiruvi.",
    categoryId: "sys",
    glyph: "◎",
    runtimeImage: "hello-world",
  },
  {
    id: "vault-scribe",
    title: "Vault Scribe",
    tagline: "Matn va eslatmalar — mahalliy xotira.",
    categoryId: "dev",
    glyph: "✧",
  },
  {
    id: "photon-loop",
    title: "Photon Loop",
    tagline: "Signal oqimi va vizualizatsiya.",
    categoryId: "media",
    glyph: "✦",
  },
  {
    id: "guardian-ring",
    title: "Guardian Ring",
    tagline: "Kirish filtrlari va sektor nazorati.",
    categoryId: "sys",
    glyph: "⎔",
  },
  {
    id: "arcade-drift",
    title: "Arcade Drift",
    tagline: "Qisqa sessiya, reaksiya testlari.",
    categoryId: "fun",
    glyph: "◈",
    webEntry: "https://example.org",
  },
  {
    id: "cache-node",
    title: "Cache Node",
    tagline: "Tezkor vaqtinchalik saqlash.",
    categoryId: "sys",
    glyph: "⬢",
    runtimeImage: "redis:alpine",
    defaultPortMap: "6379:6379",
  },
];
