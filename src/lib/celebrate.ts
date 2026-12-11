// Starter list of celebration words. Christine's own list (from the paper plan) will replace this.
// One is picked for each day, so a week never shows the same word two days in a row.
export const CELEBRATIONS: { word: string; icon: string }[] = [
  { word: "Well done", icon: "👏" },
  { word: "Fist bump", icon: "👊" },
  { word: "You did it", icon: "🎉" },
  { word: "High five", icon: "🙌" },
  { word: "Steady and strong", icon: "🌱" },
  { word: "Great focus", icon: "🎯" },
  { word: "Proud of you", icon: "🌟" },
  { word: "Brave work", icon: "🦁" },
  { word: "Calm and strong", icon: "🌊" },
  { word: "One more done", icon: "✅" },
  { word: "Nice and steady", icon: "🐢" },
  { word: "You stayed", icon: "🪑" },
  { word: "Hand power", icon: "✍️" },
  { word: "Bright work", icon: "✨" },
];

export function celebrationFor(week: number, session: number) {
  const i = ((week - 1) * 7 + (session - 1)) % CELEBRATIONS.length;
  return CELEBRATIONS[i];
}
