-- 002_update_youtube_video_ids.sql
-- Update heygen_videos.youtube_video_id with re-uploaded playlist IDs (2026-05-28).
-- Source: /tmp/youtube_complete.json (yt-dlp extract from new EN + ES playlists).
--
-- Notes:
--   * Table was already populated with 54 rows (27 EN + 27 ES, weeks 0-26).
--     This migration UPDATES youtube_video_id; it does NOT insert/delete rows.
--   * Source data has no ES W14 entry — that row keeps its prior youtube_video_id.
--   * Source data lists ES W17 twice; we keep the second one (ifw3_s2YkcU).
--   * heygen_video_id (PK column, NOT NULL) is preserved untouched on every row.
--
-- Deployed via PostgREST PATCH on 2026-05-28 (53/53 rows updated, verified).

UPDATE public.heygen_videos hv
SET youtube_video_id = v.yt_id,
    updated_at = now()
FROM (VALUES
  ('en', 0,  'mTzWHycvkKY'),
  ('en', 1,  'qU6O_HS4dcs'),
  ('en', 2,  '1ePK4ZVa0-k'),
  ('en', 3,  '7Acg7nJk--4'),
  ('en', 4,  'y79M4F3GCBs'),
  ('en', 5,  '-Sy1Qqmgz0I'),
  ('en', 6,  '7V-XKTM4IqA'),
  ('en', 7,  '2hlXfDjKX8s'),
  ('en', 8,  'foSo-VqI5YQ'),
  ('en', 9,  'ymBltXn6D0g'),
  ('en', 10, 'QyqORk5LNP4'),
  ('en', 11, 'OAjmni0DwKY'),
  ('en', 12, 'LdGJQYM2wI0'),
  ('en', 13, 'XatxCZGmT-Q'),
  ('en', 14, '647Vw6OAybA'),
  ('en', 15, 'HBvJbBH4G7Q'),
  ('en', 16, 'GkttUNaBmT4'),
  ('en', 17, '4g7NPD4Kk-c'),
  ('en', 18, 'DKzofJH5MEo'),
  ('en', 19, 'Fc73wKkLIbw'),
  ('en', 20, '-867A9kJa9M'),
  ('en', 21, 'pBX2x0mdV4k'),
  ('en', 22, '8CAMHje46BA'),
  ('en', 23, '0xsPN8S3N7o'),
  ('en', 24, 'rTbSK10azx8'),
  ('en', 25, 'qX3Pa6-W-5Y'),
  ('en', 26, 'mSNSGDHIqMM'),
  ('es', 0,  '94PkG3I2btc'),
  ('es', 1,  '46bLMVHget8'),
  ('es', 2,  '7-V6KQDHB-A'),
  ('es', 3,  '-L_jSil2bJc'),
  ('es', 4,  'rxjcJxFWuOI'),
  ('es', 5,  'Hp8EC00iWBk'),
  ('es', 6,  '8wDUtDFMQ18'),
  ('es', 7,  'H_PB2h2_wp4'),
  ('es', 8,  'JbPx3G93mxI'),
  ('es', 9,  'tX4xGTmFbgs'),
  ('es', 10, '2VdpebXjoOk'),
  ('es', 11, 'MObapMs_ouA'),
  ('es', 12, 'A6LcYNAci7M'),
  ('es', 13, 'p2crWDQnGao'),
  ('es', 15, '-zIseYCG2L4'),
  ('es', 16, 'Ckpb-J-GrXk'),
  ('es', 17, 'ifw3_s2YkcU'),
  ('es', 18, 'lNWhaW3DrwA'),
  ('es', 19, 'tScIMlxihDg'),
  ('es', 20, '4nHnB2vv2jE'),
  ('es', 21, 'MGBO4MB3C6g'),
  ('es', 22, 'OHTzBa8br7g'),
  ('es', 23, 'O5OIQtsiBJQ'),
  ('es', 24, 'YMtvEmmDvYI'),
  ('es', 25, 'RF2Y4G1yXnY'),
  ('es', 26, 'iEZSq22lNdc')
) AS v(lang, wk, yt_id)
WHERE hv.language = v.lang
  AND hv.week_number = v.wk;

-- Verification:
-- SELECT language, week_number, youtube_video_id
-- FROM public.heygen_videos
-- ORDER BY language, week_number;
