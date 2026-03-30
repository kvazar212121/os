import { useMemo, useState } from "react";
import { GRID_APPS, GRID_CATEGORIES } from "../data/gridCatalog";
import type { GridApp } from "../data/gridCatalog";
import { addInstalledId, getInstalledIds, removeInstalledId } from "./installed";
import styles from "./NexusStore.module.css";

type Props = {
  onProvision: (app: GridApp) => Promise<void>;
  onToast: (message: string) => void;
};

export function NexusStore({ onProvision, onToast }: Props) {
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [installed, setInstalled] = useState<string[]>(() => getInstalledIds());

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GRID_APPS.filter((a) => {
      const catOk = category === "all" || a.categoryId === category;
      const qOk =
        !q ||
        a.title.toLowerCase().includes(q) ||
        a.tagline.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [category, query]);

  const catLabel = (id: string) =>
    GRID_CATEGORIES.find((c) => c.id === id)?.label ?? id;

  const syncInstalled = () => setInstalled(getInstalledIds());

  const handleInstall = async (app: GridApp) => {
    addInstalledId(app.id);
    syncInstalled();
    onToast(`${app.title} — qatlamlarga qo‘shildi`);
    try {
      await onProvision(app);
    } catch {
      onToast(`${app.title} — mahalliy tayyor; tarmoq aktiv bo‘lsa to‘liq sinxron`);
    }
  };

  const handleOpen = (app: GridApp) => {
    if (app.webEntry) {
      window.open(app.webEntry, "_blank", "noopener,noreferrer");
      return;
    }
    if (!installed.includes(app.id)) {
      onToast("Avval Nexus orqali qo‘shing");
      return;
    }
    if (app.defaultPortMap) {
      const hostPort = app.defaultPortMap.split(":")[0];
      if (hostPort) {
        window.open(`http://127.0.0.1:${hostPort}`, "_blank", "noopener,noreferrer");
        return;
      }
    }
    onToast(`${app.title} — spektrda faol`);
  };

  const handleRemove = (app: GridApp) => {
    removeInstalledId(app.id);
    syncInstalled();
    onToast(`${app.title} — olib tashlandi`);
  };

  return (
    <div className={styles.wrap}>
      <div className={styles.noise} aria-hidden />
      <div className={styles.scanlines} aria-hidden />

      <aside className={styles.side}>
        <div className={styles.hero}>
          <div className={styles.heroLabel}>Nexus · 2100</div>
          <h1 className={styles.heroTitle}>Ilova portali</h1>
          <p className={styles.heroSub}>
            Mahalliy veb-modullar. Kategoriyalar bo‘yicha tanlang, Nexus orqali qo‘shing va oching — bitta
            qobiq ichida.
          </p>
        </div>
        {GRID_CATEGORIES.map((c) => (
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
              placeholder="Modul yoki vazifa bo‘yicha qidiruv…"
              aria-label="Qidiruv"
            />
          </div>
          <span className={styles.count}>{String(visible.length).padStart(2, "0")} MODUL</span>
        </div>

        <div className={styles.grid}>
          {visible.map((app) => {
            const isIn = installed.includes(app.id);
            return (
              <article key={app.id} className={styles.card}>
                <div className={styles.cardTop}>
                  <span className={styles.glyph} aria-hidden>
                    {app.glyph}
                  </span>
                  <span className={styles.catChip}>{catLabel(app.categoryId)}</span>
                </div>
                <h2 className={styles.cardTitle}>{app.title}</h2>
                <p className={styles.cardTag}>{app.tagline}</p>
                <div className={styles.cardActions}>
                  {isIn ? (
                    <>
                      <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => handleOpen(app)}>
                        Ochish
                      </button>
                      <button type="button" className={styles.btn} onClick={() => handleRemove(app)}>
                        Olib tashlash
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className={`${styles.btn} ${styles.btnPrimary}`}
                      onClick={() => void handleInstall(app)}
                    >
                      Nexusga qo‘shish
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
