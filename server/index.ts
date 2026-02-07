import "dotenv/config";
import express from "express";
import cors from "cors";
import { handleDemo } from "./routes/demo";
import { handleSignup, handleLogin, handleValidateToken, handleLogout } from "./routes/auth";
import { handleSubmitQuestion, handleGetStreak, handleGetSubmissions } from "./routes/submissions";
import { handleGetDueRevisions, handleMarkRevision, handleGetRevisionHistory } from "./routes/revisions";
import { handleGetProfile, handleUpdateProfile } from "./routes/profile";
import { initDatabase } from "./db/database";

export function createServer() {
  const app = express();

  // Initialize database
  initDatabase();

  // Middleware
  app.use(cors());
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Auth routes
  app.post("/api/auth/signup", handleSignup);
  app.post("/api/auth/login", handleLogin);
  app.get("/api/auth/validate", handleValidateToken);
  app.post("/api/auth/logout", handleLogout);

  // Submission routes
  app.post("/api/submissions/submit", handleSubmitQuestion);
  app.get("/api/submissions/list", handleGetSubmissions);
  app.get("/api/streak", handleGetStreak);

  // Revision routes
  app.get("/api/revisions/due", handleGetDueRevisions);
  app.post("/api/revisions/mark", handleMarkRevision);
  app.get("/api/revisions/history", handleGetRevisionHistory);

  // Profile routes
  app.get("/api/profile", handleGetProfile);
  app.put("/api/profile", handleUpdateProfile);

  // Example API routes
  app.get("/api/ping", (_req, res) => {
    const ping = process.env.PING_MESSAGE ?? "ping";
    res.json({ message: ping });
  });

  app.get("/api/demo", handleDemo);

  return app;
}
