import { loadHomeNews, type HomeNewsState } from "./service";
import { isWeekStoryDay, lastWeek, loadWeekData, WEEK_STORY_HIDE_COOKIE, WEEK_STORY_SEEN_COOKIE } from "./weekly-data";
import { hasWeekActivity } from "./weekly-slides";

/**
 * Was die Übersicht zu OMA Rewind und Dein Replay zeigt — ersetzt den früheren Wochenrückblick (lib/weekly-recap.ts):
 *  - Monatsausgabe: 14 Tage nach Erscheinen, mit "Neu"-Ring bis zum Öffnen (auch für Gäste)
 *  - "Deine Woche": montags bis mittwochs, nur wer in der Vorwoche aktiv war, wegklickbar
 */
export interface HomeWeekState {
  weekKey: string;
  /** Kalenderwoche ("Dein Replay · KW 50") */
  week: number;
  label: string;
  seen: boolean;
  events: number;
  coins: number;
  rankPoints: number;
}

export interface HomeNewsTiles {
  monthly: HomeNewsState | null;
  week: HomeWeekState | null;
}

export async function loadHomeNewsTiles(userId: string | null, now: Date, cookie: (name: string) => string | undefined): Promise<HomeNewsTiles> {
  const weekKey = lastWeek(now).weekKey;
  const wantWeek = !!userId && isWeekStoryDay(now) && cookie(WEEK_STORY_HIDE_COOKIE) !== weekKey;
  const [monthly, week] = await Promise.all([
    loadHomeNews(userId, now).catch(err => { console.error("[news] Übersicht", err); return null; }),
    wantWeek ? loadWeekData(userId!, now).catch(() => null) : null,
  ]);
  return {
    monthly,
    week: week && hasWeekActivity(week)
      ? { weekKey: week.weekKey, week: week.week, label: week.label, seen: cookie(WEEK_STORY_SEEN_COOKIE) === week.weekKey, events: week.events, coins: week.coins, rankPoints: week.rankPoints }
      : null,
  };
}
