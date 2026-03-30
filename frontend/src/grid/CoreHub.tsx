import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CORE_APPS,
  CORE_CATEGORIES,
  type CoreAppCategory,
  type CoreAppDef,
  type CoreAppKind,
} from "../data/coreApps";
import styles from "./CoreHub.module.css";

const NOTES_KEY = "os-shell-core-notes-v1";
const DOCS_KEY = "os-shell-core-docs-v1";

type DocItem = { id: string; title: string; body: string; updatedAt: number };

function loadNotes(): string {
  try {
    return localStorage.getItem(NOTES_KEY) ?? "";
  } catch {
    return "";
  }
}

function saveNotes(text: string) {
  try {
    localStorage.setItem(NOTES_KEY, text);
  } catch {
    /* ignore */
  }
}

function loadDocs(): DocItem[] {
  try {
    const raw = localStorage.getItem(DOCS_KEY);
    if (!raw) {
      return [];
    }
    const p = JSON.parse(raw) as unknown;
    if (!Array.isArray(p)) {
      return [];
    }
    return p
      .filter(
        (x): x is DocItem =>
          x != null &&
          typeof x === "object" &&
          typeof (x as DocItem).id === "string" &&
          typeof (x as DocItem).title === "string" &&
          typeof (x as DocItem).body === "string",
      )
      .map((d) => ({ ...d, updatedAt: typeof d.updatedAt === "number" ? d.updatedAt : Date.now() }));
  } catch {
    return [];
  }
}

function saveDocs(list: DocItem[]) {
  try {
    localStorage.setItem(DOCS_KEY, JSON.stringify(list));
  } catch {
    /* ignore */
  }
}

function catLabel(id: CoreAppCategory) {
  return CORE_CATEGORIES.find((c) => c.id === id)?.label ?? id;
}

function useDebouncedEffect(value: string, ms: number, onSave: (v: string) => void) {
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => onSave(value), ms);
    return () => clearTimeout(t);
  }, [value, ms, onSave]);
}

function NotesRunner({ onBack, title }: { onBack: () => void; title: string }) {
  const [text, setText] = useState(() => loadNotes());
  const persist = useCallback((v: string) => saveNotes(v), []);
  useDebouncedEffect(text, 400, persist);

  return (
    <div className={styles.runner}>
      <div className={styles.runnerHead}>
        <button type="button" className={styles.backBtn} onClick={onBack}>
          ← Orqaga
        </button>
        <h2 className={styles.runnerTitle}>{title}</h2>
      </div>
      <div className={styles.runnerBody}>
        <textarea
          className={styles.pad}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Bu yerda yozing… matn brauzer xotirasida saqlanadi."
          spellCheck={false}
        />
        <p className={styles.hint}>Avtomatik saqlanadi (bu qurilma, mahalliy).</p>
      </div>
    </div>
  );
}

function DocsRunner({ onBack, title }: { onBack: () => void; title: string }) {
  const [docs, setDocs] = useState<DocItem[]>(() => loadDocs());
  const [activeId, setActiveId] = useState<string | null>(() => loadDocs()[0]?.id ?? null);

  const active = docs.find((d) => d.id === activeId) ?? null;

  const sync = useCallback((next: DocItem[]) => {
    setDocs(next);
    saveDocs(next);
  }, []);

  const newDoc = () => {
    const d: DocItem = {
      id: `d-${Date.now()}`,
      title: "Nomsiz hujjat",
      body: "",
      updatedAt: Date.now(),
    };
    sync([d, ...docs]);
    setActiveId(d.id);
  };

  const updateActive = (patch: Partial<Pick<DocItem, "title" | "body">>) => {
    if (!active) {
      return;
    }
    const next = docs.map((d) =>
      d.id === active.id ? { ...d, ...patch, updatedAt: Date.now() } : d,
    );
    sync(next);
  };

  const removeActive = () => {
    if (!active || !confirm("Hujjat o‘chirilsinmi?")) {
      return;
    }
    const next = docs.filter((d) => d.id !== active.id);
    sync(next);
    setActiveId(next[0]?.id ?? null);
  };

  return (
    <div className={styles.runner}>
      <div className={styles.runnerHead}>
        <button type="button" className={styles.backBtn} onClick={onBack}>
          ← Orqaga
        </button>
        <h2 className={styles.runnerTitle}>{title}</h2>
      </div>
      <div className={styles.runnerBody}>
        <div className={styles.toolbarRow}>
          <button type="button" className={styles.miniBtn} onClick={newDoc}>
            Yangi hujjat
          </button>
          <button
            type="button"
            className={styles.miniBtn}
            onClick={removeActive}
            disabled={!active}
          >
            O‘chirish
          </button>
        </div>
        <div className={styles.docsLayout}>
          <div className={styles.docList}>
            {docs.length === 0 && (
              <p className={styles.hint} style={{ padding: "0.5rem" }}>
                Hujjat yo‘q — «Yangi hujjat» bosing.
              </p>
            )}
            {docs.map((d) => (
              <button
                key={d.id}
                type="button"
                className={`${styles.docRow} ${d.id === activeId ? styles.docRowActive : ""}`}
                onClick={() => setActiveId(d.id)}
              >
                {d.title || "(nomsiz)"}
              </button>
            ))}
          </div>
          <div>
            {active ? (
              <>
                <input
                  className={styles.docTitleInput}
                  value={active.title}
                  onChange={(e) => updateActive({ title: e.target.value })}
                  placeholder="Sarlavha"
                />
                <textarea
                  className={styles.pad}
                  style={{ minHeight: 260 }}
                  value={active.body}
                  onChange={(e) => updateActive({ body: e.target.value })}
                  placeholder="Matn…"
                  spellCheck={false}
                />
              </>
            ) : (
              <p className={styles.hint}>Ro‘yxatdan hujjat tanlang yoki yangisini yarating.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function MediaRunner({ onBack, title }: { onBack: () => void; title: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [kind, setKind] = useState<"audio" | "video" | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (url?.startsWith("blob:")) {
        URL.revokeObjectURL(url);
      }
    };
  }, [url]);

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) {
      return;
    }
    if (url?.startsWith("blob:")) {
      URL.revokeObjectURL(url);
    }
    const u = URL.createObjectURL(f);
    setUrl(u);
    if (f.type.startsWith("video/")) {
      setKind("video");
    } else {
      setKind("audio");
    }
  };

  return (
    <div className={styles.runner}>
      <div className={styles.runnerHead}>
        <button type="button" className={styles.backBtn} onClick={onBack}>
          ← Orqaga
        </button>
        <h2 className={styles.runnerTitle}>{title}</h2>
      </div>
      <div className={styles.runnerBody}>
        <div className={styles.toolbarRow}>
          <button type="button" className={styles.miniBtn} onClick={() => fileRef.current?.click()}>
            Fayl tanlash
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="audio/*,video/*"
            hidden
            onChange={onPick}
          />
        </div>
        <div className={styles.mediaBox}>
          {!url && <p className={styles.hint}>Audio yoki video fayl tanlang — ijro ushbu qurilmada.</p>}
          {url && kind === "audio" && (
            <audio className={styles.mediaControls} controls src={url} />
          )}
          {url && kind === "video" && (
            <video className={styles.video} controls src={url} />
          )}
        </div>
      </div>
    </div>
  );
}

function GalleryRunner({ onBack, title }: { onBack: () => void; title: string }) {
  const [items, setItems] = useState<{ id: string; url: string }[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  useEffect(() => {
    return () => {
      itemsRef.current.forEach((i) => URL.revokeObjectURL(i.url));
    };
  }, []);

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files?.length) {
      return;
    }
    setItems((prev) => {
      prev.forEach((i) => URL.revokeObjectURL(i.url));
      return Array.from(files).map((f) => ({
        id: `${f.name}-${f.size}-${Math.random().toString(36).slice(2)}`,
        url: URL.createObjectURL(f),
      }));
    });
  };

  return (
    <div className={styles.runner}>
      <div className={styles.runnerHead}>
        <button type="button" className={styles.backBtn} onClick={onBack}>
          ← Orqaga
        </button>
        <h2 className={styles.runnerTitle}>{title}</h2>
      </div>
      <div className={styles.runnerBody}>
        <div className={styles.toolbarRow}>
          <button type="button" className={styles.miniBtn} onClick={() => fileRef.current?.click()}>
            Rasmlar tanlash
          </button>
          <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={onPick} />
        </div>
        {items.length === 0 ? (
          <p className={styles.hint}>Bir yoki bir nechta rasm faylini qo‘shing.</p>
        ) : (
          <div className={styles.galleryGrid}>
            {items.map((i) => (
              <img key={i.id} className={styles.thumb} src={i.url} alt="" loading="lazy" />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

type Op = "+" | "-" | "*" | "/";

function applyOp(a: number, b: number, o: Op): number {
  switch (o) {
    case "+":
      return a + b;
    case "-":
      return a - b;
    case "*":
      return a * b;
    case "/":
      return b === 0 ? Number.NaN : a / b;
    default:
      return b;
  }
}

function formatNum(n: number): string {
  if (!Number.isFinite(n)) {
    return "0";
  }
  const s = String(n);
  if (s.length > 14) {
    return n.toExponential(6);
  }
  return s;
}

function CalcRunner({ onBack, title }: { onBack: () => void; title: string }) {
  const [display, setDisplay] = useState("0");
  const stored = useRef<number | null>(null);
  const pendingOp = useRef<Op | null>(null);
  const newEntry = useRef(true);

  const readDisplay = () => Number.parseFloat(display.replace(",", "."));

  const digit = (d: string) => {
    setDisplay((prev) => {
      if (newEntry.current) {
        newEntry.current = false;
        return d === "." ? "0." : d;
      }
      if (d === "." && prev.includes(".")) {
        return prev;
      }
      if (prev === "0" && d !== ".") {
        return d;
      }
      const next = prev + d;
      return next.length > 14 ? prev : next;
    });
  };

  const inputOp = (o: Op) => {
    const cur = readDisplay();
    if (!Number.isFinite(cur)) {
      return;
    }
    if (stored.current != null && pendingOp.current != null && !newEntry.current) {
      const res = applyOp(stored.current, cur, pendingOp.current);
      setDisplay(formatNum(res));
      stored.current = Number.isFinite(res) ? res : null;
    } else {
      stored.current = cur;
    }
    pendingOp.current = o;
    newEntry.current = true;
  };

  const eq = () => {
    if (stored.current == null || pendingOp.current == null) {
      return;
    }
    const cur = readDisplay();
    const res = applyOp(stored.current, cur, pendingOp.current);
    setDisplay(formatNum(res));
    stored.current = null;
    pendingOp.current = null;
    newEntry.current = true;
  };

  const clear = () => {
    setDisplay("0");
    stored.current = null;
    pendingOp.current = null;
    newEntry.current = true;
  };

  const bs = () => {
    if (newEntry.current) {
      return;
    }
    setDisplay((p) => (p.length <= 1 ? "0" : p.slice(0, -1)));
  };

  const key = (cls: string, label: string, onClick: () => void, wide = false) => (
    <button
      type="button"
      className={`${styles.calcKey} ${wide ? styles.calcKeyWide : ""} ${cls}`}
      onClick={onClick}
    >
      {label}
    </button>
  );

  return (
    <div className={styles.runner}>
      <div className={styles.runnerHead}>
        <button type="button" className={styles.backBtn} onClick={onBack}>
          ← Orqaga
        </button>
        <h2 className={styles.runnerTitle}>{title}</h2>
      </div>
      <div className={styles.runnerBody}>
        <div className={styles.calcDisplay}>{display}</div>
        <div className={styles.calcGrid}>
          {key("", "C", clear, true)}
          {key("", "⌫", bs)}
          {key("", "/", () => inputOp("/"))}
          {key("", "7", () => digit("7"))}
          {key("", "8", () => digit("8"))}
          {key("", "9", () => digit("9"))}
          {key("", "*", () => inputOp("*"))}
          {key("", "4", () => digit("4"))}
          {key("", "5", () => digit("5"))}
          {key("", "6", () => digit("6"))}
          {key("", "-", () => inputOp("-"))}
          {key("", "1", () => digit("1"))}
          {key("", "2", () => digit("2"))}
          {key("", "3", () => digit("3"))}
          {key("", "+", () => inputOp("+"))}
          {key("", "0", () => digit("0"), true)}
          {key("", ".", () => digit("."))}
          {key("", "=", eq)}
        </div>
      </div>
    </div>
  );
}

function Runner({ kind, def, onBack }: { kind: CoreAppKind; def: CoreAppDef; onBack: () => void }) {
  switch (kind) {
    case "notes":
      return <NotesRunner onBack={onBack} title={def.title} />;
    case "docs":
      return <DocsRunner onBack={onBack} title={def.title} />;
    case "media":
      return <MediaRunner onBack={onBack} title={def.title} />;
    case "gallery":
      return <GalleryRunner onBack={onBack} title={def.title} />;
    case "calc":
      return <CalcRunner onBack={onBack} title={def.title} />;
    default:
      return null;
  }
}

export function CoreHub() {
  const [category, setCategory] = useState<CoreAppCategory>("all");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<CoreAppDef | null>(null);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CORE_APPS.filter((a) => {
      const catOk = category === "all" || a.categoryId === category;
      const qOk =
        !q ||
        a.title.toLowerCase().includes(q) ||
        a.tagline.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [category, query]);

  if (open) {
    return (
      <div className={styles.wrap}>
        <Runner kind={open.kind} def={open} onBack={() => setOpen(null)} />
      </div>
    );
  }

  return (
    <div className={styles.wrap}>
      <div className={styles.noise} aria-hidden />
      <div className={styles.scanlines} aria-hidden />

      <aside className={styles.side}>
        <div className={styles.hero}>
          <div className={styles.heroLabel}>Markaz · doimiy</div>
          <h1 className={styles.heroTitle}>Asosiy dasturlar</h1>
          <p className={styles.heroSub}>
            Oddiy operatsion tizimlardagi kabi doimiy vositalar: yozuv, hujjat, signal va asboblar. O‘rnatish
            talab qilmaydi.
          </p>
        </div>
        {CORE_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            className={`${styles.catBtn} ${category === c.id ? styles.catActive : ""}`}
            onClick={() => setCategory(c.id)}
          >
            {c.label}
          </button>
        ))}
      </aside>

      <div className={styles.main}>
        <div className={styles.toolbar}>
          <div className={styles.searchWrap}>
            <span className={styles.searchIcon}>⌕</span>
            <input
              className={styles.search}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Dastur nomi bo‘yicha…"
              aria-label="Qidiruv"
            />
          </div>
          <span className={styles.count}>{String(visible.length).padStart(2, "0")} DASTUR</span>
        </div>

        <div className={styles.grid}>
          {visible.map((app) => (
            <button
              key={app.id}
              type="button"
              className={styles.card}
              onClick={() => setOpen(app)}
            >
              <div className={styles.cardTop}>
                <span className={styles.glyph} aria-hidden>
                  {app.glyph}
                </span>
                <span className={styles.chip}>{catLabel(app.categoryId)}</span>
              </div>
              <h2 className={styles.cardTitle}>{app.title}</h2>
              <p className={styles.cardTag}>{app.tagline}</p>
              <div className={styles.cardFoot}>ochish</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
