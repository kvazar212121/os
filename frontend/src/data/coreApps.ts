export type CoreAppKind = "notes" | "docs" | "media" | "gallery" | "calc";

export type CoreAppCategory = "all" | "write" | "signal" | "tool";

export type CoreAppDef = {
  id: string;
  title: string;
  tagline: string;
  glyph: string;
  kind: CoreAppKind;
  categoryId: CoreAppCategory;
};

export const CORE_CATEGORIES: { id: CoreAppCategory; label: string }[] = [
  { id: "all", label: "Hammasi" },
  { id: "write", label: "Matn" },
  { id: "signal", label: "Signal" },
  { id: "tool", label: "Asbob" },
];

export const CORE_APPS: CoreAppDef[] = [
  {
    id: "core-notes",
    title: "Bloknot",
    tagline: "Tez eslatmalar — mahalliy xotira.",
    glyph: "◇",
    kind: "notes",
    categoryId: "write",
  },
  {
    id: "core-docs",
    title: "Hujjatlar",
    tagline: "Bir nechta matn hujjatlari va nomlari.",
    glyph: "▣",
    kind: "docs",
    categoryId: "write",
  },
  {
    id: "core-media",
    title: "Signal",
    tagline: "Audio va video fayllarni mahalliy ijro.",
    glyph: "◉",
    kind: "media",
    categoryId: "signal",
  },
  {
    id: "core-gallery",
    title: "Raster",
    tagline: "Rasmlarni kadrlab ko‘rish.",
    glyph: "⬡",
    kind: "gallery",
    categoryId: "signal",
  },
  {
    id: "core-calc",
    title: "Hisob",
    tagline: "Oddiy kalkulyator.",
    glyph: "±",
    kind: "calc",
    categoryId: "tool",
  },
];
