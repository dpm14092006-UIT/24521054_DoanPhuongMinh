import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import mongoose from "mongoose";
import { rateLimit } from "express-rate-limit";
import { EvidenceReel } from "../exercise/exercise-1.2-atomic-endorse/server/models/EvidenceReel.js";
import reelsRouter from "../exercise/exercise-1.2-atomic-endorse/server/routes/reels.js";
import { mockClips } from "../exercise/exercise-0.2-derived-pagination/mockClips.js";

dotenv.config();

const app = express();
const port = Number(process.env.PORT) || 5000;
const allowedOrigin = process.env.CLIENT_ORIGIN || "http://localhost:5173";

app.use(cors({ origin: allowedOrigin }));
app.use(express.json({ limit: "64kb" }));
app.use("/api/v2", rateLimit({
  windowMs: 60_000,
  limit: 100,
  standardHeaders: "draft-8",
  legacyHeaders: false,
}));
app.use("/api/v2/reels", reelsRouter);

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    database: mongoose.connection.readyState === 1 ? "connected" : "demo-mode",
  });
});

app.use((error, _req, res, _next) => {
  console.error("API request failed:", error.message);
  res.status(500).json({ error: "Internal server error" });
});

async function connectDatabase() {
  if (!process.env.MONGODB_URI) {
    console.info("MONGODB_URI is empty; using the in-memory synthetic demo feed.");
    return;
  }

  try {
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    const count = await EvidenceReel.countDocuments();
    if (count === 0) {
      const seedRows = mockClips.map(({ _id, isDemo, ...clip }) => ({ ...clip, isDemo: true }));
      await EvidenceReel.insertMany(seedRows);
      console.info(`Inserted ${seedRows.length} synthetic demo reels. Replace or remove them before production.`);
    }
    console.info("MongoDB connected.");
  } catch (error) {
    console.error("MongoDB connection failed; continuing in demo mode:", error.message);
    await mongoose.disconnect().catch(() => {});
  }
}

await connectDatabase();
const server = app.listen(port, () => console.info(`Lab 5 API listening on http://localhost:${port}`));

async function stop() {
  server.close();
  await mongoose.disconnect().catch(() => {});
}

process.on("SIGINT", stop);
process.on("SIGTERM", stop);
