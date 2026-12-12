// Starter celebration words. They praise staying and following through, never being "smart" or "perfect".
// Christine's own list (from the paper plan) will replace this later.
// One is picked for each day, so a week never shows the same word two days in a row.
export type FxKind = "confetti" | "rain" | "balloons" | "mix";
export type Move = "jiggle" | "dance" | "pop";
export type Celebration = { word: string; icon: string; fx: FxKind; emojis: string[]; move: Move };

export const CELEBRATIONS: Celebration[] = [
  { word: "Well done", icon: "👏", fx: "rain", emojis: ["👏", "🙌", "✨"], move: "dance" },
  { word: "Boom! You stayed", icon: "💥", fx: "mix", emojis: ["👊", "💥", "⭐"], move: "pop" },
  { word: "You did it", icon: "🎉", fx: "confetti", emojis: [], move: "dance" },
  { word: "High five", icon: "🙌", fx: "rain", emojis: ["🙌", "👏", "🎉"], move: "dance" },
  { word: "Steady and strong", icon: "🌱", fx: "rain", emojis: ["🌱", "🌿", "🍀"], move: "pop" },
  { word: "Great focus", icon: "🎯", fx: "rain", emojis: ["🎯", "⭐", "✨"], move: "pop" },
  { word: "Proud of you", icon: "🌟", fx: "mix", emojis: ["🌟", "⭐", "✨"], move: "dance" },
  { word: "Brave work", icon: "🦁", fx: "rain", emojis: ["😄", "😁", "🥳", "😊"], move: "jiggle" },
  { word: "Calm and strong", icon: "🌊", fx: "rain", emojis: ["🌊", "💧", "✨"], move: "jiggle" },
  { word: "One more done", icon: "✅", fx: "confetti", emojis: [], move: "pop" },
  { word: "You followed through", icon: "🤝", fx: "mix", emojis: ["😊", "😄", "👍"], move: "dance" },
  { word: "You showed up", icon: "🐘", fx: "rain", emojis: ["🐘", "🦅", "🐯", "⭐"], move: "jiggle" },
  { word: "Hand power", icon: "✍️", fx: "rain", emojis: ["✍️", "⭐", "💫"], move: "dance" },
  { word: "Bright work", icon: "✨", fx: "confetti", emojis: [], move: "pop" },
  { word: "Hooray", icon: "🥳", fx: "rain", emojis: ["🥳", "🎉", "🎊"], move: "dance" },
  { word: "You kept your word", icon: "🌈", fx: "rain", emojis: ["🌈", "⭐", "💫"], move: "pop" },
  { word: "Nice and steady", icon: "🐢", fx: "rain", emojis: ["🐢", "🌿", "🍀"], move: "jiggle" },
  { word: "Giggle time", icon: "😄", fx: "rain", emojis: ["😂", "😄", "😆", "🤩"], move: "jiggle" },
];

export function celebrationFor(week: number, session: number): Celebration {
  const i = ((week - 1) * 7 + (session - 1)) % CELEBRATIONS.length;
  return CELEBRATIONS[i];
}

// The Day 7 finale is different each week, so the child feels they climbed one more step.
// Each badge shows a stage of growth, from a seed (Week 1) to a trophy (Week 13).
export type Finale = { badge: string; fx: FxKind; emojis: string[] };
export const WEEK_FINALES: Finale[] = [
  { badge: "🌰", fx: "confetti", emojis: [] },
  { badge: "🌱", fx: "rain", emojis: ["🌱", "🌿", "✨"] },
  { badge: "🌿", fx: "balloons", emojis: [] },
  { badge: "🍀", fx: "rain", emojis: ["😄", "🥳", "😁", "🤩"] },
  { badge: "⭐", fx: "mix", emojis: ["⭐", "🌟", "✨"] },
  { badge: "☀️", fx: "rain", emojis: ["☀️", "🌟", "⭐"] },
  { badge: "⚡", fx: "mix", emojis: ["⚡", "✨", "🌟"] },
  { badge: "🌳", fx: "balloons", emojis: [] },
  { badge: "🍎", fx: "rain", emojis: ["🍎", "🍏", "🎉"] },
  { badge: "🌈", fx: "mix", emojis: ["🌈", "⭐", "💫"] },
  { badge: "🚀", fx: "rain", emojis: ["🚀", "⭐", "🌟", "✨"] },
  { badge: "⛰️", fx: "mix", emojis: ["🎆", "🎇", "✨"] },
  { badge: "🏆", fx: "mix", emojis: ["🎆", "🎇", "🏆", "⭐", "🎉", "🥳"] },
];

export function finaleFor(week: number): Finale {
  return WEEK_FINALES[Math.min(Math.max(week, 1), 13) - 1];
}
