import { createClient } from "@supabase/supabase-js";

// The publishable key is meant to be public. Security comes from row-level security.
const url =
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://mumwkrdgcgvjlbymaboj.supabase.co";
const key =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  "sb_publishable_c8d7r-GworL1P_-rJkx0Vg_J0IrOEFE";

export const supabase = createClient(url, key);

export type Learner = {
  id: string;
  learner_code: string | null;
  bravery_name: string;
  age: number;
  track: "younger" | "older";
  current_week: number;
  current_session: number;
  completed_sessions_count: number;
};

export type Content = {
  week_number: number;
  session_number: number;
  story_title: string;
  story_text: string;
  theme: string | null;
  sensory_words: string[] | null;
  noticing_prompt: string | null;
  contribution_task: string | null;
  contribution_minutes: number | null;
  parent_intention: string | null;
  say_aloud: string | null;
  spoken_question: string | null;
  for_you_card: string | null;
  hunt_line: string | null;
  epigraph_text: string | null;
  epigraph_source: string | null;
  pattern_path: string | null;
  pattern_alt: string | null;
};

export type WeekConfig = {
  week_number: number;
  week_mode: string;
  rounds_per_session: number;
  ceiling_seconds: number;
  round_step_value: number;
  round_step_unit: string;
  booster_session_numbers: number[];
  booster_round_step_value: number;
  weekly_coach_idea: string | null;
  medal_title: string | null;
};
