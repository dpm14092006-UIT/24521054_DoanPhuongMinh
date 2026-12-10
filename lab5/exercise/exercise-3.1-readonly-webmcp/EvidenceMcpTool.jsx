import { useWebMCP } from "use-webmcp-tool";

const inputSchema = {
  type: "object",
  properties: {
    player: {
      type: "string",
      description: "Player name to match: Himass or TanVuu",
    },
  },
  required: ["player"],
  additionalProperties: false,
};

async function searchEvidenceClips({ player }) {
  if (typeof player !== "string" || !player.trim() || player.trim().length > 80) {
    return { error: "Enter a player name up to 80 characters long." };
  }

  const response = await fetch(`${import.meta.env.VITE_API_URL || ""}/api/v2/reels`);
  if (!response.ok) return { error: "The evidence index is unavailable." };

  const clips = await response.json();
  if (!Array.isArray(clips)) return { error: "The evidence API returned an invalid list." };
  const needle = player.trim().toLocaleLowerCase();

  return clips
    .filter((clip) => typeof clip.tag === "string" && clip.tag.toLocaleLowerCase() === needle)
    .slice(0, 10)
    .map((clip) => ({
      id: String(clip._id),
      title: clip.title,
      player: clip.tag,
      fps: clip.fps,
      verticalRecoilDeg: clip.verticalRecoilDeg,
      endorsements: clip.endorsements,
      sampleOnly: Boolean(clip.isDemo || clip.demoMode),
    }));
}

export default function EvidenceMcpTool() {
  const { supported, registered, error } = useWebMCP({
    name: "searchEvidenceClips",
    description: "Search the evidence clip index by player name. This tool is read-only.",
    inputSchema,
    annotations: {
      readOnlyHint: true,
      untrustedContentHint: true,
    },
    execute: searchEvidenceClips,
  });

  if (!supported) {
    return <span className="webmcp-status" role="status">Browser tools unavailable</span>;
  }
  if (error) {
    return <span className="webmcp-status webmcp-status--error" role="status">Tool registration failed</span>;
  }
  return <span className="webmcp-status" role="status">{registered ? "Evidence tool ready" : "Registering evidence tool…"}</span>;
}
