-- 選手カードに「出場する節」を持たせる。
-- ホームの「次回の出場選手」は、次回の節に紐づくカードだけを出す（過去の節のカードは自動で出なくなる）。
-- 節を消してもカードは残したいので、外部キーは張らない（rosters.round_id と同じ扱い）。
ALTER TABLE featured_players ADD COLUMN IF NOT EXISTS round_id text;
