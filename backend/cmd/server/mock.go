package main

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"strings"
	"sync"
	"time"

	dockersdk "github.com/fsouza/go-dockerclient"
)

type mockBackend struct {
	mu           sync.Mutex
	containers   []dockersdk.APIContainers
	images       []dockersdk.APIImages
	logTemplates map[string]string
}

func newMockBackend() *mockBackend {
	return &mockBackend{
		containers: []dockersdk.APIContainers{
			{
				ID:     "mock000111222",
				Image:  "os-shell/welcome:latest",
				Status: "Up 1 second (mock)",
				State:  "running",
				Names:  []string{"/os-shell-demo-satchel"},
			},
			{
				ID:     "mock999888777",
				Image:  "alpine:3",
				Status: "Exited (0) 2 minutes ago (mock)",
				State:  "exited",
				Names:  []string{"/demo-stopped"},
			},
		},
		images: []dockersdk.APIImages{
			{ID: "sha256:mock111", RepoTags: []string{"os-shell/welcome:latest"}, Size: 12_000_000},
			{ID: "sha256:mock222", RepoTags: []string{"alpine:3"}, Size: 8_000_000},
			{ID: "sha256:mock333", RepoTags: []string{"hello-world:latest"}, Size: 20_000},
		},
		logTemplates: map[string]string{
			"mock000111222": "OS Shell mock rejim — Docker yo‘q.\nInterfeysni bemalol rivojlantiring.\n",
			"mock999888777": "To‘xtatilgan konteyner (mock).\n",
		},
	}
}

func (m *mockBackend) idxByID(id string) int {
	prefix := id
	if len(id) > 12 {
		prefix = id[:12]
	}
	for i, c := range m.containers {
		if strings.HasPrefix(c.ID, prefix) || c.ID == id {
			return i
		}
	}
	return -1
}

func (m *mockBackend) listContainers(_ context.Context) ([]dockersdk.APIContainers, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	out := make([]dockersdk.APIContainers, len(m.containers))
	copy(out, m.containers)
	return out, nil
}

func (m *mockBackend) listImages(_ context.Context) ([]dockersdk.APIImages, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	out := make([]dockersdk.APIImages, len(m.images))
	copy(out, m.images)
	return out, nil
}

func randID() string {
	var b [6]byte
	_, _ = rand.Read(b[:])
	return "mock" + hex.EncodeToString(b[:])
}

func (m *mockBackend) runContainer(_ context.Context, body runBody) (string, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	id := randID()
	name := strings.TrimSpace(body.Name)
	if name == "" {
		name = strings.ReplaceAll(strings.TrimSpace(body.Image), "/", "-")
		if name == "" {
			name = "app"
		}
	}
	m.containers = append(m.containers, dockersdk.APIContainers{
		ID:     id,
		Image:  strings.TrimSpace(body.Image),
		Status: "Up 1 second (mock — Docker yo‘q)",
		State:  "running",
		Names:  []string{"/" + name},
	})
	m.logTemplates[id] = fmt.Sprintf("[mock] %s ishga tushdi (image: %s)\n", name, body.Image)
	return id, nil
}

func (m *mockBackend) startContainer(_ context.Context, id string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	i := m.idxByID(id)
	if i < 0 {
		return fmt.Errorf("no such container")
	}
	m.containers[i].State = "running"
	m.containers[i].Status = "Up 1 second (mock)"
	return nil
}

func (m *mockBackend) stopContainer(_ context.Context, id string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	i := m.idxByID(id)
	if i < 0 {
		return fmt.Errorf("no such container")
	}
	m.containers[i].State = "exited"
	m.containers[i].Status = "Exited (0) (mock)"
	return nil
}

func (m *mockBackend) removeContainer(_ context.Context, id string, _ bool) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	i := m.idxByID(id)
	if i < 0 {
		return fmt.Errorf("no such container")
	}
	removed := m.containers[i].ID
	m.containers = append(m.containers[:i], m.containers[i+1:]...)
	delete(m.logTemplates, removed)
	return nil
}

func (m *mockBackend) streamLogs(ctx context.Context, id string, ws *wsWriter) error {
	m.mu.Lock()
	msg := m.logTemplates[id]
	if msg == "" {
		if m.idxByID(id) >= 0 {
			short := id
			if len(short) > 12 {
				short = short[:12]
			}
			msg = fmt.Sprintf("(mock) %s uchun maxsus log yo‘q.\n", short)
		} else {
			msg = "error: no such container (mock)\n"
		}
	}
	m.mu.Unlock()

	if _, err := ws.Write([]byte(msg)); err != nil {
		return err
	}
	t := time.NewTicker(8 * time.Second)
	defer t.Stop()
	for {
		select {
		case <-ctx.Done():
			return nil
		case <-t.C:
			line := fmt.Sprintf("[%s] mock heartbeat (Docker o‘chirilgan)\n", time.Now().Format("15:04:05"))
			if _, err := ws.Write([]byte(line)); err != nil {
				return nil
			}
		}
	}
}
