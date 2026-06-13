# CAT Tool — Computer-Assisted Translation Platform

A full-stack web application for professional computer-assisted translation, featuring translation memory, contextual glossary, and spellchecking.

## Features

- **Translation Editor** — side-by-side segment editor with keyboard shortcuts
- **Translation Memory (TM)** — fuzzy-match search (Levenshtein similarity), auto-save on segment confirmation, manage/edit/delete entries
- **Contextual Glossary** — term lookup highlighted during translation, TSV import, domain tagging
- **Spellcheck** — server-side spellchecking on target text (Polish, German, French, Spanish), inline underline + suggestions
- **XLIFF Export** — export projects as standard XLIFF 1.2 files
- **Project Progress** — per-project progress bar, segment statuses (untranslated / translated / reviewed)

## Tech Stack

| Layer    | Technology |
|----------|------------|
| Frontend | React 18, React Router 6 |
| Backend  | Node.js, Express 4 |
| Database | SQLite via better-sqlite3 |
| Spellcheck | nspell + Hunspell dictionaries |

## Getting Started

### Prerequisites
- Node.js 18+
- npm 8+

### Installation

```bash
# Clone the repo
git clone <your-repo-url> cat-tool
cd cat-tool

# Install all dependencies
npm run install:all

# Configure backend
cp backend/.env.example backend/.env
```

### Running in Development

Open two terminals:

```bash
# Terminal 1 — Backend (port 3001)
npm run dev:backend

# Terminal 2 — Frontend (port 3000)
npm run dev:frontend
```

Open http://localhost:3000

### Production Build

```bash
# Build frontend
npm run build:frontend

# Serve the built frontend statically or via a web server
# The backend can serve it too — see backend/src/index.js
npm run start:backend
```

## Project Structure

```
cat-tool/
├── backend/
│   ├── src/
│   │   ├── index.js              # Express app entry
│   │   ├── config/
│   │   │   └── database.js       # SQLite init & schema
│   │   └── routes/
│   │       ├── projects.js       # Projects + segments API
│   │       ├── translationMemory.js  # TM CRUD + fuzzy search
│   │       ├── glossary.js       # Glossary CRUD + lookup
│   │       └── spellcheck.js     # Spellcheck endpoint
│   ├── data/                     # SQLite DB (auto-created)
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── public/
│   │   └── index.html
│   ├── src/
│   │   ├── App.js
│   │   ├── index.js
│   │   ├── styles/global.css
│   │   ├── utils/api.js          # Axios API client
│   │   ├── components/
│   │   │   ├── Layout.js         # App shell + sidebar nav
│   │   │   └── Layout.css
│   │   └── pages/
│   │       ├── Dashboard.js      # Projects list
│   │       ├── NewProject.js     # Create project + segment source text
│   │       ├── ProjectEditor.js  # Main translation editor
│   │       ├── TranslationMemory.js  # TM management
│   │       └── Glossary.js       # Glossary management
│   └── package.json
└── package.json                  # Root scripts
```

## API Reference

### Projects
| Method | Path | Description |
|--------|------|-------------|
| GET | /api/projects | List all projects |
| POST | /api/projects | Create project (with source text segmentation) |
| GET | /api/projects/:id/segments | Get project segments |
| PUT | /api/projects/:id/segments/:segId | Update segment translation |
| GET | /api/projects/:id/export | Export as XLIFF |
| DELETE | /api/projects/:id | Delete project |

### Translation Memory
| Method | Path | Description |
|--------|------|-------------|
| GET | /api/tm/search | Fuzzy search (`?q=&sourceLang=&targetLang=&threshold=`) |
| GET | /api/tm | List entries (paginated) |
| POST | /api/tm | Add entry |
| PUT | /api/tm/:id | Update entry |
| DELETE | /api/tm/:id | Delete entry |

### Glossary
| Method | Path | Description |
|--------|------|-------------|
| GET | /api/glossary/lookup | Find terms in text |
| GET | /api/glossary | List terms (paginated, filterable) |
| POST | /api/glossary | Add term |
| PUT | /api/glossary/:id | Update term |
| DELETE | /api/glossary/:id | Delete term |
| POST | /api/glossary/import | Bulk import (TSV) |

### Spellcheck
| Method | Path | Description |
|--------|------|-------------|
| POST | /api/spellcheck | Check text (`{text, lang}`) |
| GET | /api/spellcheck/languages | List supported languages |

## Keyboard Shortcuts (Editor)

| Shortcut | Action |
|----------|--------|
| Ctrl + Enter | Save & go to next segment |
| Ctrl + ↑ | Go to previous segment |
| Ctrl + Shift + Enter | Mark segment as Reviewed |

## Supported Spellcheck Languages

- Polish (`pl`)
- German (`de`)
- French (`fr`)
- Spanish (`es`)

## License

MIT
