export const mockClips = Array.from({ length: 18 }, (_, index) => ({
  _id: `demo-${String(index + 1).padStart(2, "0")}`,
  title: `Handcam review ${String(index + 1).padStart(2, "0")}`,
  tag: index % 2 === 0 ? "Himass" : "TanVuu",
  fps: 60,
  verticalRecoilDeg: Number((9.4 + ((index * 7) % 11) * 0.42).toFixed(1)),
  endorsements: 0,
  videoUrl: "",
  isDemo: true,
}));
