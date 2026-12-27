DROP TABLE IF EXISTS nulls_last_demo;
CREATE TABLE nulls_last_demo (id BIGINT PRIMARY KEY, note TEXT);
INSERT INTO nulls_last_demo (id, note)
  SELECT g, CASE WHEN g % 10 = 0 THEN NULL ELSE 'row ' || g END
  FROM generate_series(1, 300000) AS g;
ANALYZE nulls_last_demo;

-- Compare: plain DESC uses the primary-key index.
EXPLAIN (ANALYZE, FORMAT TEXT)
SELECT id FROM nulls_last_demo ORDER BY id DESC LIMIT 10;

-- Explicit NULLS LAST does not match the ascending index, so PostgreSQL sorts.
EXPLAIN (ANALYZE, FORMAT TEXT)
SELECT id FROM nulls_last_demo ORDER BY id DESC NULLS LAST LIMIT 10;

-- Repeat both several times in psql and keep the Execution Time lines.
