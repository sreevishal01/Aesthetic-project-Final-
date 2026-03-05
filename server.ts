import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import Database from "better-sqlite3";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("aesthetiq.db");

// Initialize database
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS analysis_results (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    image_data TEXT,
    analysis_json TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS favorites (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    style_name TEXT,
    style_type TEXT,
    image_url TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );
`);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "50mb" }));

  // API Routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Simple User Management (Demo purposes)
  app.post("/api/user", (req, res) => {
    const { username } = req.body;
    try {
      const stmt = db.prepare("INSERT OR IGNORE INTO users (username) VALUES (?)");
      stmt.run(username);
      const user = db.prepare("SELECT * FROM users WHERE username = ?").get(username);
      res.json(user);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.post("/api/save-analysis", (req, res) => {
    const { userId, imageData, analysisJson } = req.body;
    try {
      const stmt = db.prepare("INSERT INTO analysis_results (user_id, image_data, analysis_json) VALUES (?, ?, ?)");
      stmt.run(userId, imageData, JSON.stringify(analysisJson));
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.get("/api/history/:userId", (req, res) => {
    const { userId } = req.params;
    try {
      const results = db.prepare("SELECT * FROM analysis_results WHERE user_id = ? ORDER BY created_at DESC").all(userId);
      res.json(results);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.post("/api/favorites", (req, res) => {
    const { userId, styleName, styleType, imageUrl } = req.body;
    try {
      const stmt = db.prepare("INSERT INTO favorites (user_id, style_name, style_type, image_url) VALUES (?, ?, ?, ?)");
      stmt.run(userId, styleName, styleType, imageUrl);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.get("/api/favorites/:userId", (req, res) => {
    const { userId } = req.params;
    try {
      const results = db.prepare("SELECT * FROM favorites WHERE user_id = ? ORDER BY created_at DESC").all(userId);
      res.json(results);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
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
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
