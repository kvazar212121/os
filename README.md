# OS Shell

React interfeys + Go backend. Konteynerlarni boshqarish (Docker) yoki **Docker’siz interfeysni qurish** (mock).

## Mock rejim (Docker shart emas)

Operatsion shell / UI ustida ishlash uchun:

```powershell
$env:OS_SHELL_MOCK = "1"
cd backend
$env:WEB_ROOT = "C:\Users\gvazar\Desktop\os\backend\web"
..\bin\os-shell.exe
```

Yoki Windows skripti: `.\scripts\dev-windows.ps1` (mock standart yoqilgan).

- **`OS_SHELL_MOCK=1`** — namuna konteynerlar va imidjlar, start/stop/run loglar kabi API ishlaydi (xotirada).
- **`OS_SHELL_MOCK` bo‘sh yoki `0`** — avvalo haqiqiy Docker sinanadi. **Docker yo‘q yoki ping xato bo‘lsa**, server **avtomatik mock** ga o‘tadi (`OS_SHELL_NO_AUTO_MOCK=1` bo‘lsa — xato bilan to‘xtaydi).

Interfeys: ish stoli, yuqori menyu va dock; konteynerlar/imidjlar alohida “oyna”da.

Top bar dagi **SIM** / **LIVE** → `/api/meta` rejimi (`mock` / `docker`).

## Talablar

- **Mock:** Go, statik web (`backend/web` yoki `vite build`).
- **Docker:** yuqoridagi + Docker Engine / Docker Desktop.

## Tezkor: Windows

```powershell
cd C:\Users\gvazar\Desktop\os
Set-ExecutionPolicy -Scope Process Bypass -Force
.\scripts\dev-windows.ps1
```

Brauzer: http://127.0.0.1:8080

## API

| Metod | Yo‘l | Tavsif |
|--------|------|--------|
| GET | `/api/meta` | `mock` yoki `docker` |
| GET | `/api/containers` | Ro‘yxat |
| POST | `/api/containers/run` | Ishga tushirish |
| POST | `/api/containers/{id}/start` | Start |
| POST | `/api/containers/{id}/stop` | Stop |
| DELETE | `/api/containers/{id}?force=true` | O‘chirish |
| GET | `/api/images` | Imidjlar |
| GET | `/api/containers/{id}/logs/stream` | WebSocket log |

Boshqa o‘z-garuvchilar: [env.example](env.example).

## Loyiha

- `backend/cmd/server` — Go server + mock / real Docker
- `frontend/` — Vite + React
- `scripts/` — Windows dev yordamchilari
