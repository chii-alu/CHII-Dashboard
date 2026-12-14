import { getSupabaseServer } from "@/lib/supabaseServer";
import StoriesView, { type StoryRow, type StorySummary } from "./stories-view";

// The dashboards are public (no sign-in), so the stories are read on the server.
export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function ImpactStoriesPage() {
  const supabase = getSupabaseServer();

  const [storiesResult, summaryResult] = await Promise.all([
    supabase
      .from("impact_stories")
      .select("story_id, story_name, story_type, story_url, date_captured, featured, academic_program, countries(name), pillars(code), academic_programs(code, name)")
      .order("featured", { ascending: false })
      .order("story_id"),
    supabase.from("v_story_summary").select("*").maybeSingle(),
  ]);

  const stories: StoryRow[] = storiesResult.error ? [] : ((storiesResult.data ?? []) as unknown as StoryRow[]);
  const summary: StorySummary | null = summaryResult.error ? null : ((summaryResult.data ?? null) as StorySummary | null);

  return <StoriesView stories={stories} summary={summary} />;
}
