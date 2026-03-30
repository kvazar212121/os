import { useCallback, useEffect, useRef, useState } from "react";
import {
  fetchBackendMeta,
  fetchContainers,
  fetchImages,
  logsWebSocketUrl,
  removeContainer,
  runContainer,
  startContainer,
  stopContainer,
  type APIContainer,
  type APIImage,
} from "./api";
import type { GridApp } from "./data/gridCatalog";
import { CoreHub } from "./grid/CoreHub";
import { NexusStore } from "./grid/NexusStore";
import styles from "./App.module.css";

type Surface = "markaz" | "nexus" | "zen";
type ActiveModal = "stack" | "images" | "about" | null;

function formatTime(d: Date) {
  return d.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

export function App() {
  const [metaMode, setMetaMode] = useState<string | null>(null);
  const [clock, setClock] = useState(() => formatTime(new Date()));
  const [surface, setSurface] = useState<Surface>("markaz");
  const [active, setActive] = useState<ActiveModal>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [containers, setContainers] = useState<APIContainer[]>([]);
  const [images, setImages] = useState<APIImage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [runImage, setRunImage] = useState("nginx:alpine");
  const [runName, setRunName] = useState("");
  const [runPorts, setRunPorts] = useState("");

  const [logForId, setLogForId] = useState<string | null>(null);
  const [logText, setLogText] = useState("");
  const logRef = useRef<HTMLPreElement>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) {
      return;
    }
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [c, i] = await Promise.all([fetchContainers(), fetchImages()]);
      setContainers(c);
      setImages(i);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchBackendMeta().then((m) => setMetaMode(m.mode));
  }, []);

  useEffect(() => {
    const t = setInterval(() => setClock(formatTime(new Date())), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (active === "stack" || active === "images") {
      void refresh();
    }
  }, [active, refresh]);

  useEffect(() => {
    if (!logForId) {
      return;
    }
    setLogText("");
    const url = logsWebSocketUrl(logForId);
    const ws = new WebSocket(url);
    ws.onmessage = (ev) => {
      setLogText((t) => t + (typeof ev.data === "string" ? ev.data : ""));
    };
    ws.onerror = () => {
      setLogText((t) => t + "\n[websocket error]");
    };
    return () => {
      ws.close();
    };
  }, [logForId]);

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [logText]);

  const closeWindow = () => {
    setActive(null);
    setLogForId(null);
  };

  const openModal = (id: Exclude<ActiveModal, null>) => {
    setActive(id);
    setError(null);
    if (id !== "stack") {
      setLogForId(null);
    }
  };

  const onProvision = useCallback(async (app: GridApp) => {
    if (!app.runtimeImage) {
      return;
    }
    await runContainer({
      image: app.runtimeImage,
      name: `x-${app.id}`.replace(/[^a-zA-Z0-9-]/g, "-").slice(0, 48),
      portPublish: app.defaultPortMap ?? "",
    });
  }, []);

  return (
    <div className={styles.shell}>
      <header className={styles.topBar}>
        <div className={styles.brand}>
          <div className={styles.logoOrb} aria-hidden />
          <span className={styles.brandTitle}>OS Shell</span>
        </div>
        <nav className={styles.menus} aria-label="Asosiy">
          <button
            type="button"
            className={`${styles.menuBtn} ${surface === "markaz" ? styles.menuBtnActive : ""}`}
            onClick={() => setSurface("markaz")}
          >
            Markaz
          </button>
          <button
            type="button"
            className={`${styles.menuBtn} ${surface === "nexus" ? styles.menuBtnActive : ""}`}
            onClick={() => setSurface("nexus")}
          >
            Nexus
          </button>
          <button
            type="button"
            className={`${styles.menuBtn} ${surface === "zen" ? styles.menuBtnActive : ""}`}
            onClick={() => setSurface("zen")}
          >
            Zen
          </button>
          <button type="button" className={styles.menuBtn} onClick={() => openModal("about")}>
            Ma’lumot
          </button>
        </nav>
        <div className={styles.topRight}>
          {metaMode && (
            <div
              className={styles.fabric}
              title={metaMode === "docker" ? "Tarmoq sinxron" : "Mahalliy sinxron"}
            >
              <span
                className={`${styles.fabricDot} ${metaMode === "docker" ? styles.fabricLive : styles.fabricLocal}`}
              />
              {metaMode === "docker" ? "tarmoq" : "mahalliy"}
            </div>
          )}
          <time className={styles.clock}>{clock}</time>
        </div>
      </header>

      <div className={styles.workArea}>
        {surface === "markaz" ? (
          <CoreHub />
        ) : surface === "nexus" ? (
          <NexusStore onProvision={onProvision} onToast={showToast} />
        ) : (
          <div className={styles.zen}>
            <div className={styles.zenBg} aria-hidden />
            <div className={styles.zenCard}>
              <div className={styles.zenGlyph} aria-hidden>
                ◎
              </div>
              <h2 className={styles.zenTitle}>Zen</h2>
              <p className={styles.zenText}>
                Sessiya dam olish maydoni. Nexus orqali modullarni boshqaring — bu yerda faqat siz va vaqt
                izchilligi.
              </p>
            </div>
          </div>
        )}
      </div>

      <div className={styles.dockGlobal}>
        <div className={styles.dock} role="toolbar" aria-label="Tezkor panel">
          <button
            type="button"
            className={`${styles.dockBtn} ${surface === "markaz" ? styles.dockBtnActive : ""}`}
            title="Markaz — asosiy dasturlar"
            onClick={() => setSurface("markaz")}
          >
            ⌂
          </button>
          <button
            type="button"
            className={`${styles.dockBtn} ${surface === "nexus" ? styles.dockBtnActive : ""}`}
            title="Nexus — ilova portali"
            onClick={() => setSurface("nexus")}
          >
            ⧉
          </button>
          <button
            type="button"
            className={`${styles.dockBtn} ${surface === "zen" ? styles.dockBtnActive : ""}`}
            title="Zen"
            onClick={() => setSurface("zen")}
          >
            ◎
          </button>
          <button
            type="button"
            className={`${styles.dockBtn} ${active === "stack" ? styles.dockBtnActive : ""}`}
            title="Jarayonlar"
            onClick={() => openModal("stack")}
          >
            ◈
          </button>
          <button
            type="button"
            className={`${styles.dockBtn} ${active === "images" ? styles.dockBtnActive : ""}`}
            title="Spektr"
            onClick={() => openModal("images")}
          >
            ◉
          </button>
          <button
            type="button"
            className={`${styles.dockBtn} ${active === "about" ? styles.dockBtnActive : ""}`}
            title="Ma’lumot"
            onClick={() => openModal("about")}
          >
            ✦
          </button>
        </div>
      </div>

      {toast && <div className={styles.toast}>{toast}</div>}

      {active && (
        <>
          <button type="button" className={styles.backdrop} aria-label="Yopish" onClick={closeWindow} />
          <div
            className={styles.window}
            role="dialog"
            aria-modal="true"
            aria-labelledby="win-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.winHead}>
              <div className={styles.winTitle}>
                <span className={styles.winDots} aria-hidden>
                  <span className={`${styles.dot} ${styles.dotRed}`} />
                  <span className={`${styles.dot} ${styles.dotYellow}`} />
                  <span className={`${styles.dot} ${styles.dotGreen}`} />
                </span>
                <span id="win-title">
                  {active === "stack" && "Jarayonlar"}
                  {active === "images" && "Spektr"}
                  {active === "about" && "OS Shell"}
                </span>
              </div>
              <button type="button" className={styles.winClose} onClick={closeWindow}>
                ✕
              </button>
            </div>
            <div className={styles.winBody}>
              {error && <div className={styles.errorBanner}>{error}</div>}

              {active === "stack" && (
                <>
                  <section className={styles.panel}>
                    <h3>Qo&apos;shimcha modul</h3>
                    <label className={styles.field}>
                      Manba identifikatori
                      <input
                        value={runImage}
                        onChange={(e) => setRunImage(e.target.value)}
                        placeholder="modul/manba"
                      />
                    </label>
                    <label className={styles.field}>
                      Sessiya nomi
                      <input
                        value={runName}
                        onChange={(e) => setRunName(e.target.value)}
                        placeholder="ixtiyoriy"
                      />
                    </label>
                    <label className={styles.field}>
                      Port uzatish
                      <input
                        value={runPorts}
                        onChange={(e) => setRunPorts(e.target.value)}
                        placeholder="masalan: 8080:80"
                      />
                    </label>
                    <button
                      type="button"
                      className={styles.primary}
                      disabled={loading}
                      onClick={async () => {
                        setError(null);
                        try {
                          await runContainer({
                            image: runImage.trim(),
                            name: runName.trim(),
                            portPublish: runPorts.trim(),
                          });
                          await refresh();
                          showToast("Modul sinxronlandi");
                        } catch (e) {
                          setError(e instanceof Error ? e.message : String(e));
                        }
                      }}
                    >
                      Ishga tushirish
                    </button>
                  </section>
                  <section className={styles.tableWrap}>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          <th>ID</th>
                          <th>Manba</th>
                          <th>Holat</th>
                          <th>Amallar</th>
                        </tr>
                      </thead>
                      <tbody>
                        {containers.map((c) => (
                          <tr key={c.Id}>
                            <td className={styles.mono}>{c.Id.slice(0, 12)}</td>
                            <td>{c.Image}</td>
                            <td>{c.Status ?? c.State ?? "—"}</td>
                            <td className={styles.actions}>
                              <button
                                type="button"
                                className={styles.small}
                                onClick={async () => {
                                  setError(null);
                                  try {
                                    await startContainer(c.Id);
                                    await refresh();
                                  } catch (e) {
                                    setError(e instanceof Error ? e.message : String(e));
                                  }
                                }}
                              >
                                Start
                              </button>
                              <button
                                type="button"
                                className={styles.small}
                                onClick={async () => {
                                  setError(null);
                                  try {
                                    await stopContainer(c.Id);
                                    await refresh();
                                  } catch (e) {
                                    setError(e instanceof Error ? e.message : String(e));
                                  }
                                }}
                              >
                                Stop
                              </button>
                              <button
                                type="button"
                                className={styles.small}
                                onClick={() => setLogForId(c.Id)}
                              >
                                Jurnal
                              </button>
                              <button
                                type="button"
                                className={styles.smallDanger}
                                onClick={async () => {
                                  if (!confirm("O‘chirilsinmi?")) {
                                    return;
                                  }
                                  setError(null);
                                  try {
                                    await removeContainer(c.Id, true);
                                    if (logForId === c.Id) {
                                      setLogForId(null);
                                    }
                                    await refresh();
                                  } catch (e) {
                                    setError(e instanceof Error ? e.message : String(e));
                                  }
                                }}
                              >
                                O‘chirish
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </section>
                  {logForId && (
                    <section className={styles.logPanel}>
                      <div className={styles.logHead}>
                        <span>Jurnal: {logForId.slice(0, 12)}…</span>
                        <button type="button" onClick={() => setLogForId(null)}>
                          Yopish
                        </button>
                      </div>
                      <pre ref={logRef} className={styles.logPre}>
                        {logText || "(kutilmoqda…)"}
                      </pre>
                    </section>
                  )}
                </>
              )}

              {active === "images" && (
                <section className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Belgi</th>
                        <th>Hajm</th>
                      </tr>
                    </thead>
                    <tbody>
                      {images.map((im) => (
                        <tr key={im.Id}>
                          <td className={styles.mono}>
                            {im.Id.replace(/^sha256:/, "").slice(0, 12)}
                          </td>
                          <td>{im.RepoTags?.join(", ") || "—"}</td>
                          <td>
                            {im.Size != null ? `${(im.Size / 1e6).toFixed(1)} MB` : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              )}

              {active === "about" && (
                <div className={styles.aboutText}>
                  <p>
                    <strong>OS Shell</strong> — Markazda doimiy dasturlar, Nexusda ilova portali: kategoriyalar,
                    modullar va mahalliy ochish. Jarayonlar va Spektr — tizim qatlamlari; ular asosiy tajribadan
                    tashqirida.
                  </p>
                  <p>
                    Kelajakdagi bosqich: har bir Nexus moduli avtomatik ravishda o‘z xavfsiz maydonida
                    ishga tushadi (siz faqat portaldan boshqarasiz).
                  </p>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
