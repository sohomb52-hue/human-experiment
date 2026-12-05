import "dotenv/config";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import healthHandler from "./api/health.js";
import generateHandler from "./api/experiment/generate.js";
import stage2Handler from "./api/experiment/stage2.js";
import consequenceHandler from "./api/experiment/consequence.js";
import interrogateHandler from "./api/experiment/interrogate.js";
import analyzeHandler from "./api/experiment/analyze.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const parsedPort = Number(process.env.PORT);
const PORT = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 3000;

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);

// Apply iframe-safe baseline security headers globally
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), geolocation=(), microphone=()");
  next();
});

app.use(express.json({ limit: "64kb" }));

app.use((err, req, res, next) => {
  if (req.path.startsWith("/api/") && err && typeof err === "object") {
    res.setHeader("Cache-Control", "no-store");
    if ("type" in err && err.type === "entity.parse.failed") {
      res.status(400).json({
        error: "Invalid JSON request body.",
        code: "VALIDATION_ERROR"
      });
      return;
    }
    if ("type" in err && err.type === "entity.too.large") {
      res.status(413).json({
        error: "Request payload exceeds 64KB limit.",
        code: "PAYLOAD_TOO_LARGE"
      });
      return;
    }
  }
  next(err);
});

app.all("/api/health", (req, res) => {
  void healthHandler(req, res);
});

app.all("/api/experiment/generate", (req, res) => {
  void generateHandler(req, res);
});

app.all("/api/experiment/stage2", (req, res) => {
  void stage2Handler(req, res);
});

app.all("/api/experiment/consequence", (req, res) => {
  void consequenceHandler(req, res);
});

app.all("/api/experiment/interrogate", (req, res) => {
  void interrogateHandler(req, res);
});

app.all("/api/experiment/analyze", (req, res) => {
  void analyzeHandler(req, res);
});

app.all("/api/*", (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.status(404).json({
    error: "API endpoint not found.",
    code: "NOT_FOUND"
  });
});

function mountProductionStatic(distPath) {
  const distIndex = path.join(distPath, "index.html");
  app.use(express.static(distPath, { maxAge: "1h", index: false }));
  app.get("*", (_req, res) => {
    if (!fs.existsSync(distIndex)) {
      res.status(503).send("Application build artifacts not found. Run npm run build first.");
      return;
    }
    res.sendFile(distIndex, (err) => {
      if (err && !res.headersSent && !res.writableEnded) {
        res.status(err.statusCode || 500).end();
      }
    });
  });
}

async function startServer() {
  const isProd = process.env.NODE_ENV === "production";
  const distPath = path.resolve(__dirname, "dist");

  if (!isProd) {
    try {
      const { createServer: createViteServer } = await import("vite");
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: "spa"
      });
      app.use(vite.middlewares);
    } catch (viteErr) {
      if (fs.existsSync(path.join(distPath, "index.html"))) {
        console.warn("Vite dev middleware unavailable, falling back to built dist/:", viteErr?.message || viteErr);
        mountProductionStatic(distPath);
      } else {
        throw viteErr;
      }
    }
  } else {
    mountProductionStatic(distPath);
  }

  // Global error safety net so unhandled middleware throws return structured JSON on /api/*
  app.use((err, req, res, _next) => {
    console.error("[express/unhandled]", err instanceof Error ? err.message : "Unexpected error");
    if (res.headersSent || res.writableEnded) {
      return;
    }
    if (req.path.startsWith("/api/")) {
      res.setHeader("Cache-Control", "no-store");
      res.status(500).json({
        error: "Unexpected server error.",
        code: "INTERNAL_ERROR"
      });
      return;
    }
    res.status(500).send("Internal server error.");
  });

  const server = app.listen(PORT, "0.0.0.0", () => {
    console.log(`The Human Experiment server listening on http://0.0.0.0:${PORT}`);
  });

  // Align timeouts above cloud load balancer (60s) and AI execution budget (21.5s) to prevent 502 resets
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;
  server.requestTimeout = 35_000;

  server.on("error", (err) => {
    console.error("[server/error]", err instanceof Error ? err.message : err);
    if (err?.code === "EADDRINUSE" || err?.code === "EACCES") {
      process.exit(1);
    }
  });

  const shutdown = (signal) => {
    console.log(`[server] Received ${signal}, shutting down gracefully...`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000).unref();
  };
  process.once("SIGTERM", () => shutdown("SIGTERM"));
  process.once("SIGINT", () => shutdown("SIGINT"));
}

process.on("unhandledRejection", (reason) => {
  console.error("[process/unhandledRejection]", reason instanceof Error ? reason.message : reason);
});

process.on("uncaughtException", (err) => {
  console.error("[process/uncaughtException]", err instanceof Error ? err.message : err);
});

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
