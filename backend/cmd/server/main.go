package main

import (
	"context"
	"encoding/json"
	"log"
	"net/http"
	"os"
	"strconv"
	"strings"

	dockersdk "github.com/fsouza/go-dockerclient"
	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/go-chi/cors"
	"github.com/gorilla/websocket"
)

func main() {
	host := getenv("HOST", "127.0.0.1")
	port := getenv("PORT", "8080")
	webRoot := getenv("WEB_ROOT", "./web")

	apiMode := "docker"
	var backend dockerBackend
	if useMockDocker() {
		log.Print("OS_SHELL_MOCK: namuna ma’lumot (Docker’siz interfeys)")
		apiMode = "mock"
		backend = newMockBackend()
	} else {
		cli, err := dockersdk.NewClientFromEnv()
		if err != nil {
			if os.Getenv("OS_SHELL_NO_AUTO_MOCK") == "1" {
				log.Fatalf("docker client: %v", err)
			}
			log.Printf("docker client: %v — avtomatik mock (OS_SHELL_NO_AUTO_MOCK=1 bilan majburiy docker)", err)
			apiMode = "mock"
			backend = newMockBackend()
		} else if err := cli.PingWithContext(context.Background()); err != nil {
			if os.Getenv("OS_SHELL_NO_AUTO_MOCK") == "1" {
				log.Fatalf("docker ping: %v", err)
			}
			log.Printf("docker ping: %v — avtomatik mock", err)
			apiMode = "mock"
			backend = newMockBackend()
		} else {
			backend = &realBackend{cli: cli}
		}
	}

	r := chi.NewRouter()
	r.Use(middleware.Logger)
	r.Use(middleware.Recoverer)
	r.Use(cors.Handler(cors.Options{
		AllowedOrigins:   []string{"http://127.0.0.1:5173", "http://localhost:5173"},
		AllowedMethods:   []string{"GET", "POST", "DELETE", "OPTIONS"},
		AllowedHeaders:   []string{"Accept", "Authorization", "Content-Type", "X-API-Key"},
		ExposedHeaders:   []string{"Link"},
		AllowCredentials: false,
		MaxAge:           300,
	}))

	apiKey := os.Getenv("OS_SHELL_API_KEY")

	r.Route("/api", func(r chi.Router) {
		if apiKey != "" {
			r.Use(apiKeyAuth(apiKey))
		}
		h := &handler{b: backend, apiMode: apiMode}

		r.Get("/containers", h.listContainers)
		r.Post("/containers/run", h.runContainer)
		r.Post("/containers/{id}/start", h.startContainer)
		r.Post("/containers/{id}/stop", h.stopContainer)
		r.Delete("/containers/{id}", h.removeContainer)
		r.Get("/images", h.listImages)
		r.Get("/meta", h.meta)
		r.Get("/containers/{id}/logs/stream", h.streamLogs)
	})

	fileServer := http.FileServer(http.Dir(webRoot))
	r.NotFound(func(w http.ResponseWriter, req *http.Request) {
		if strings.HasPrefix(req.URL.Path, "/api") {
			http.NotFound(w, req)
			return
		}
		fileServer.ServeHTTP(w, req)
	})

	addr := host + ":" + port
	log.Printf("listening on http://%s (web root %q)", addr, webRoot)
	if err := http.ListenAndServe(addr, r); err != nil {
		log.Fatal(err)
	}
}

func useMockDocker() bool {
	v := strings.ToLower(strings.TrimSpace(os.Getenv("OS_SHELL_MOCK")))
	return v == "1" || v == "true" || v == "yes"
}

func getenv(k, def string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return def
}

func apiKeyAuth(expected string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			got := r.Header.Get("X-API-Key")
			if got == "" {
				got = r.URL.Query().Get("apiKey")
			}
			if got != expected {
				http.Error(w, "unauthorized", http.StatusUnauthorized)
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}

type handler struct {
	b       dockerBackend
	apiMode string
}

func (h *handler) meta(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, map[string]string{"mode": h.apiMode})
}

func (h *handler) listContainers(w http.ResponseWriter, r *http.Request) {
	list, err := h.b.listContainers(r.Context())
	if err != nil {
		httpError(w, err.Error(), http.StatusBadGateway)
		return
	}
	writeJSON(w, list)
}

type runBody struct {
	Image       string            `json:"image"`
	Name        string            `json:"name"`
	Cmd         []string          `json:"cmd"`
	Env         []string          `json:"env"`
	PortPublish string            `json:"portPublish"`
	Labels      map[string]string `json:"labels"`
}

func (h *handler) runContainer(w http.ResponseWriter, r *http.Request) {
	var body runBody
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil || strings.TrimSpace(body.Image) == "" {
		httpError(w, "invalid body: need image", http.StatusBadRequest)
		return
	}
	id, err := h.b.runContainer(r.Context(), body)
	if err != nil {
		httpError(w, err.Error(), http.StatusBadRequest)
		return
	}
	writeJSON(w, map[string]string{"id": id})
}

func portMap(spec string) map[dockersdk.Port][]dockersdk.PortBinding {
	out := make(map[dockersdk.Port][]dockersdk.PortBinding)
	parts := strings.SplitN(spec, ":", 2)
	if len(parts) != 2 {
		return out
	}
	hostPart := strings.TrimSpace(parts[0])
	contPart := strings.TrimSpace(parts[1])
	proto := "tcp"
	if strings.Contains(contPart, "/") {
		cp := strings.SplitN(contPart, "/", 2)
		contPart = strings.TrimSpace(cp[0])
		proto = strings.TrimSpace(cp[1])
	}
	if contPart == "" || hostPart == "" {
		return out
	}
	p := dockersdk.Port(contPart + "/" + proto)
	out[p] = []dockersdk.PortBinding{{HostIP: "0.0.0.0", HostPort: hostPart}}
	return out
}

func (h *handler) startContainer(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if err := h.b.startContainer(r.Context(), id); err != nil {
		httpError(w, err.Error(), http.StatusBadRequest)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *handler) stopContainer(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if err := h.b.stopContainer(r.Context(), id); err != nil {
		httpError(w, err.Error(), http.StatusBadRequest)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *handler) removeContainer(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	force := false
	if v := r.URL.Query().Get("force"); v != "" {
		force, _ = strconv.ParseBool(v)
	}
	if err := h.b.removeContainer(r.Context(), id, force); err != nil {
		httpError(w, err.Error(), http.StatusBadRequest)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *handler) listImages(w http.ResponseWriter, r *http.Request) {
	images, err := h.b.listImages(r.Context())
	if err != nil {
		httpError(w, err.Error(), http.StatusBadGateway)
		return
	}
	if len(images) > 100 {
		images = images[:100]
	}
	writeJSON(w, images)
}

var upgrader = websocket.Upgrader{
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,
	CheckOrigin: func(r *http.Request) bool {
		o := r.Header.Get("Origin")
		if o == "" {
			return true
		}
		return strings.HasPrefix(o, "http://127.0.0.1:") || strings.HasPrefix(o, "http://localhost:")
	},
}

func (h *handler) streamLogs(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		return
	}
	defer conn.Close()
	ws := &wsWriter{conn: conn}
	_ = h.b.streamLogs(r.Context(), id, ws)
}

type wsWriter struct {
	conn *websocket.Conn
}

func (w *wsWriter) Write(p []byte) (int, error) {
	err := w.conn.WriteMessage(websocket.TextMessage, p)
	if err != nil {
		return 0, err
	}
	return len(p), nil
}

func writeJSON(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json")
	enc := json.NewEncoder(w)
	enc.SetEscapeHTML(true)
	_ = enc.Encode(v)
}

func httpError(w http.ResponseWriter, msg string, code int) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(map[string]string{"error": msg})
}
