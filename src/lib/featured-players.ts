// ホームの「次回の出場選手」に出す選手カードの絞り込み。
// ホーム（src/app/page.tsx）と管理画面（/admin/featured-players）の両方から使う。

type RoundLike = {
  id: string;
  leagueId: string;
  date: string;
  status?: string;
};

/** 日本時間の今日を "YYYY-MM-DD" で返す（サーバーは UTC で動くため）。 */
export function todayInJapan(now: Date): string {
  return new Date(now.getTime() + 9 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
}

/**
 * 次回の節の id を返す。ディビジョンごとに、今日以降でまだ終わっていない最初の節。
 * 試合当日は夜までカードを残したいので、開始時刻ではなく日付で比べる。
 * 同じ日に同じディビジョンの節が複数あれば、すべて次回として扱う。
 */
export function findNextRoundIds(
  rounds: readonly RoundLike[],
  today: string,
): string[] {
  const upcoming = rounds.filter(
    (r) => r.date !== "" && r.date >= today && r.status !== "finished",
  );
  const nextDateByLeague = new Map<string, string>();
  for (const r of upcoming) {
    const current = nextDateByLeague.get(r.leagueId);
    if (current === undefined || r.date < current) {
      nextDateByLeague.set(r.leagueId, r.date);
    }
  }
  return upcoming
    .filter((r) => nextDateByLeague.get(r.leagueId) === r.date)
    .map((r) => r.id);
}

/** 次回の節に紐づくカードだけを残す。節が未設定のカードは出さない。 */
export function filterNextRoundCards<T extends { roundId: string | null }>(
  cards: readonly T[],
  nextRoundIds: readonly string[],
): T[] {
  const next = new Set(nextRoundIds);
  return cards.filter((c) => c.roundId !== null && next.has(c.roundId));
}
