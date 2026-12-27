# Kardio-style sample app (pinned `linq` v0.3.0)

A standalone Blood package that uses `linq` from the published `v0.3.0` Git tag. It models a small
blog (authors, posts, comments, tags) and exercises the Phase 11/12 API:

- `into<Author, AuthorCard>()` narrow row projection;
- `Joined<Author, Post>` with a `left_join` (author with no posts decodes `right: None`);
- `load_by` for comments and post tags (deduplicated keys, one `IN` query, empty keys run nothing);
- `keyset()` feed pages in descending id order;
- `versioned()` update returning `Updated`, `Stale` or `NotFound`;
- `exec_chunked_with` import (all-or-nothing chunks);
- escaped `contains` search, fail-closed `where_required`, and `tag_query` with static shape preserved
(the library test verifies the `sql.SlowLog` field).

Run:

```sh
cd samples/kardio_app
blood pkg lock
blood check
blood test
blood test --release
```
