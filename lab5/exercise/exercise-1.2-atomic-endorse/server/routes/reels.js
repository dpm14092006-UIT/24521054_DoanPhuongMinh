import { Router } from "express";
import mongoose from "mongoose";
import { EvidenceReel } from "../models/EvidenceReel.js";
import { demoReels } from "../../../_shared/server/demoData.js";

const router = Router();

router.get("/", async (_req, res) => {
  if (mongoose.connection.readyState !== 1) {
    res.set("X-Lab5-Data-Mode", "memory-demo");
    return res.json(demoReels.map((clip) => ({ ...clip })));
  }

  const clips = await EvidenceReel.find().sort({ createdAt: -1, _id: 1 }).lean();
  res.json(clips);
});

router.patch("/:id/endorse", async (req, res, next) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      const clip = demoReels.find((item) => item._id === req.params.id);
      if (!clip) return res.status(404).json({ error: "Demo reel not found" });
      clip.endorsements += 1;
      return res.json({ ...clip, demoMode: true });
    }

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: "Invalid reel ID" });
    }

    const updated = await EvidenceReel.findByIdAndUpdate(
      req.params.id,
      { $inc: { endorsements: 1 } },
      { new: true, runValidators: true },
    ).lean();

    if (!updated) return res.status(404).json({ error: "Reel not found" });
    res.json(updated);
  } catch (error) {
    next(error);
  }
});

export default router;
