import { mockClips } from "../exercise/exercise-0.2-derived-pagination/mockClips.js";

export const demoReels = mockClips.map((clip) => ({
  ...clip,
  demoMode: true,
}));
