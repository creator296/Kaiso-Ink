// Starter list of celebration words. Christine's own list (from the paper plan) will replace this.
// One is picked for each day, so a week never shows the same word two days in a row.
export type Fx = "confetti" | "rain";
export type Celebration = { word: string; icon: string; fx: Fx; emojis: string[] };

export const CELEBRATIONS: Celebration[] = [
  { word: "Well done", icon: "👏", fx: "rain", emojis: ["👏", "🙌", "✨"] },
  { word: "Fist bump", icon: "👊", fx: "rain", emojis: ["👊", "💥", "⭐"] },
  { word: "You did it", icon: "🎉", fx: "confetti", emojis: [] },
  { word: "High five", icon: "🙌", fx: "rain", emojis: ["🙌", "👏", "🎉"] },
  { word: "Steady and strong", icon: "🌱", fx: "rain", emojis: ["🌱", "🌿", "🌼"] },
  { word: "Great focus", icon: "🎯", fx: "confetti", emojis: [] },
  { word: "Proud of you", icon: "🌟", fx: "rain", emojis: ["🌟", "💛", "✨"] },
  { word: "Brave work", icon: "🦁", fx: "rain", emojis: ["😄", "😁", "🥳", "😊"] },
  { word: "Calm and strong", icon: "🌊", fx: "rain", emojis: ["🌊", "💙", "✨"] },
  { word: "One more done", icon: "✅", fx: "confetti", emojis: [] },
  { word: "Nice and steady", icon: "🐢", fx: "rain", emojis: ["🐢", "🌿", "💚"] },
  { word: "You stayed", icon: "🪑", fx: "rain", emojis: ["😊", "🤗", "😃", "🥰"] },
  { word: "Hand power", icon: "✍️", fx: "rain", emojis: ["✍️", "⭐", "💫"] },
  { word: "Bright work", icon: "✨", fx: "confetti", emojis: [] },
];

export function celebrationFor(week: number, session: number): Celebration {
  const i = ((week - 1) * 7 + (session - 1)) % CELEBRATIONS.length;
  return CELEBRATIONS[i];
}
