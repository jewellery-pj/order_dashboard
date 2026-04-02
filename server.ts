import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import Papa from 'papaparse';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SETTINGS_FILE = path.join(__dirname, 'settings.json');
const DEFAULT_CSV_URL = 'https://docs.google.com/spreadsheets/d/1RLRYTrZlqfV6taltSoNtOyyahIBF4BBgaHBzAWdvUow/export?format=csv&gid=0';

function getSettings() {
  try {
    if (fs.existsSync(SETTINGS_FILE)) {
      return JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf-8'));
    }
  } catch (e) {
    console.error('Error reading settings:', e);
  }
  return { csvUrl: DEFAULT_CSV_URL };
}

function saveSettings(settings: any) {
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2));
}

async function startServer() {
  const app = express();
  app.use(express.json());
  const PORT = 3000;

  // API routes FIRST
  app.get("/api/settings", (req, res) => {
    res.json(getSettings());
  });

  app.post("/api/settings", (req, res) => {
    const { csvUrl } = req.body;
    if (!csvUrl) return res.status(400).json({ error: 'csvUrl is required' });
    saveSettings({ csvUrl });
    res.json({ success: true });
  });

  app.post("/api/settings/reset", (req, res) => {
    saveSettings({ csvUrl: DEFAULT_CSV_URL });
    res.json({ success: true, csvUrl: DEFAULT_CSV_URL });
  });

  app.get("/api/sales", async (req, res) => {
    try {
      const { csvUrl } = getSettings();
      const response = await fetch(`${csvUrl}${csvUrl.includes('?') ? '&' : '?'}cachebust=${Date.now()}`);
      if (!response.ok) throw new Error('Failed to fetch data from Google Sheets');
      const csvText = await response.text();
      
      Papa.parse(csvText, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          res.json(results.data);
        },
        error: (error: any) => {
          res.status(500).json({ error: error.message });
        }
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
