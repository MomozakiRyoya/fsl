// ホームの「次回の出場選手」に過去の節の選手カードまで並び、枚数が増え続ける（2026-12-08）。
// 原因: カードに「どの節の出場か」が無く、「表示する」のカードを全部出していた。
//  1. カードに節（round_id）を持たせ、次回の節のカードだけを残す（純粋関数）
//  2. 「次回の節」はディビジョンごとに、今日（日本時間）以降でまだ終わっていない最初の節
//  3. ホームはその関数で絞り、管理画面と API は節を保存できる
// 実行: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const url = (path) => new URL(`../${path}`, import.meta.url);
const read = (path) => (existsSync(url(path)) ? readFileSync(url(path), "utf8") : "");

const LIB = "src/lib/featured-players.ts";
const lib = existsSync(url(LIB)) ? await import(`../${LIB}`) : {};

const rounds = [
  { id: "p1", leagueId: "premier", date: "2026-11-20", status: "finished" },
  { id: "p2", leagueId: "premier", date: "2026-12-12", status: "scheduled" },
  { id: "p3", leagueId: "premier", date: "2026-12-26", status: "scheduled" },
  { id: "s1", leagueId: "spade", date: "2026-12-05", status: "scheduled" },
  { id: "s2", leagueId: "spade", date: "2027-01-10", status: "scheduled" },
  { id: "x1", leagueId: "heart", date: "", status: "scheduled" },
];

test("日本時間の今日を YYYY-MM-DD で返す", () => {
  assert.equal(typeof lib.todayInJapan, "function", `${LIB} に todayInJapan が無い`);
  // UTC 12/7 15:00 は日本時間 12/8 0:00
  assert.equal(lib.todayInJapan(new Date("2026-12-07T15:00:00Z")), "2026-12-08");
  assert.equal(lib.todayInJapan(new Date("2026-12-07T14:59:59Z")), "2026-12-07");
});

test("ディビジョンごとに今日以降の最初の節を次回とする", () => {
  assert.equal(typeof lib.findNextRoundIds, "function", `${LIB} に findNextRoundIds が無い`);
  assert.deepEqual(lib.findNextRoundIds(rounds, "2026-12-08").sort(), ["p2", "s2"]);
});

test("試合当日はその節が次回のまま（当日の夜に消えない）", () => {
  assert.deepEqual(lib.findNextRoundIds(rounds, "2026-12-12").sort(), ["p2", "s2"]);
});

test("当日でも結果が確定した節は次回から外れる", () => {
  const done = rounds.map((r) => (r.id === "p2" ? { ...r, status: "finished" } : r));
  assert.deepEqual(lib.findNextRoundIds(done, "2026-12-12").sort(), ["p3", "s2"]);
});

test("全日程が終わったら次回の節は無い", () => {
  assert.deepEqual(lib.findNextRoundIds(rounds, "2027-02-01"), []);
});

const cards = [
  { id: "a", roundId: "p1" },
  { id: "b", roundId: "p2" },
  { id: "c", roundId: null },
  { id: "d", roundId: "s2" },
  { id: "e", roundId: "p3" },
];

test("次回の節のカードだけを残す（過去の節・先の節・節なしは出さない）", () => {
  assert.equal(typeof lib.filterNextRoundCards, "function", `${LIB} に filterNextRoundCards が無い`);
  const shown = lib.filterNextRoundCards(cards, ["p2", "s2"]);
  assert.deepEqual(shown.map((c) => c.id), ["b", "d"]);
});

test("次回の節が無いときは 1 枚も出さない", () => {
  assert.deepEqual(lib.filterNextRoundCards(cards, []), []);
});

test("元の配列を書き換えない", () => {
  const before = JSON.stringify([rounds, cards]);
  lib.findNextRoundIds(rounds, "2026-12-08");
  lib.filterNextRoundCards(cards, ["p2"]);
  assert.equal(JSON.stringify([rounds, cards]), before);
});

test("ホームは次回の節のカードだけに絞っている", () => {
  const page = read("src/app/page.tsx");
  assert.match(page, /findNextRoundIds\(/);
  assert.match(page, /filterNextRoundCards\(/);
});

test("API は節（round_id）を保存して返す", () => {
  for (const path of [
    "src/app/api/admin/featured-players/route.ts",
    "src/app/api/admin/featured-players/[id]/route.ts",
  ]) {
    const src = read(path);
    assert.match(src, /round_id/, `${path} が round_id を扱っていない`);
    assert.match(src, /roundId/, `${path} が roundId を返していない`);
  }
});

test("管理画面で出場する節を選べる", () => {
  const client = read("src/app/admin/featured-players/FeaturedPlayersAdminClient.tsx");
  assert.match(client, /出場する節/);
  assert.match(client, /roundId/);
});

test("featured_players に round_id を足す SQL がある", () => {
  const sql = read("supabase/migrations/20261208_featured_players_round_id.sql");
  assert.match(sql, /alter table\s+(public\.)?featured_players\s+add column if not exists round_id text/i);
});
