// Character presets + tint palette, shared by client (rendering) and server (validation).
// Relative imports only (shared with the PartyKit bundler).

export interface CharacterPreset {
  id: string;
  /** Playful display name shown in the avatar picker. */
  label: string;
  skin: string; // skin tone hex
  hair: string; // hair color hex
  /** Hair silhouette style the procedural sprite renderer understands. */
  hairStyle: "short" | "bun" | "spiky" | "long" | "cap" | "bald" | "curly" | "mohawk";
  /** Small flavor accessory drawn on the sprite. */
  accessory: "none" | "glasses" | "headphones" | "blush" | "beanie";
}

// 8 distinct characters. Labels are intentionally receh (meme-y) Indonesian.
export const CHARACTER_PRESETS: CharacterPreset[] = [
  { id: "char_01", label: "Si Paling Rapi", skin: "#F1C9A5", hair: "#3A2E28", hairStyle: "short", accessory: "glasses" },
  { id: "char_02", label: "Bos Boba", skin: "#E8B088", hair: "#6B3A2A", hairStyle: "bun", accessory: "none" },
  { id: "char_03", label: "Anak Senja", skin: "#C98A5E", hair: "#1F1B18", hairStyle: "long", accessory: "blush" },
  { id: "char_04", label: "DJ Mendoan", skin: "#F1C9A5", hair: "#2A2A2A", hairStyle: "spiky", accessory: "headphones" },
  { id: "char_05", label: "Sultan Micin", skin: "#8D5A3B", hair: "#0E0E0E", hairStyle: "curly", accessory: "none" },
  { id: "char_06", label: "Mas Mas Kopi", skin: "#E8B088", hair: "#4A3526", hairStyle: "cap", accessory: "beanie" },
  { id: "char_07", label: "Ratu Drama", skin: "#F4D2B4", hair: "#7A4B8C", hairStyle: "long", accessory: "none" },
  { id: "char_08", label: "Pak RT Gacor", skin: "#C98A5E", hair: "#222222", hairStyle: "mohawk", accessory: "glasses" },
];

// Tint = shirt color. Warm/cohesive palette, friendly and distinguishable.
export const TINT_COLORS: string[] = [
  "#D9603B", // warm red
  "#E0A030", // amber
  "#4E8050", // green
  "#5B7CB8", // blue
  "#C77DC0", // purple
  "#3FA9A0", // teal
  "#E07B9A", // pink
  "#7A6B5A", // brown
];

export const DEFAULT_SPRITE = CHARACTER_PRESETS[0].id;
export const DEFAULT_TINT = TINT_COLORS[0];

export function getPreset(id: string): CharacterPreset {
  return CHARACTER_PRESETS.find((p) => p.id === id) ?? CHARACTER_PRESETS[0];
}

export function isValidSprite(id: string): boolean {
  return CHARACTER_PRESETS.some((p) => p.id === id);
}

export function isValidTint(color: string): boolean {
  return TINT_COLORS.includes(color);
}
