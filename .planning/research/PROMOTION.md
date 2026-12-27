# Promotion plan for `linq`

All pages were read on 2026-12-27. A page's own date is given where it has one. **[I]** marks inference; the rest is sourced or comes from the project's review.

**Summary:** fix the public page now, promote after v0.2.0, and lead with one strong PostgreSQL article. Blood was [announced on 22 December 2026](https://flaviocopes.com/blood/), so expect a small audience. **[I]**

## 1. Before v0.2.0

Safe now, because it corrects the record:

1. Add "Known issues in v0.1.0" to the README: wrong `count()`, slow `desc()` and failing integer `sum`/`avg` on PostgreSQL.
2. Remove "feature-complete" and "complete" until Phase 8 is done.
3. Check the `platforms` field. It lists macOS and Windows, but the review records no tests there.
4. Set the GitHub description: "LINQ-style queries and a typed SQL builder for Blood. Experimental; Blood is pre-alpha."

Wait with topics, list submissions and posts. One index calls the `blood-lang` topic [the surest way to be found](https://github.com/neiii/awesome-blood).

**Missing on GitHub today:** description, topics, homepage, [releases](https://api.github.com/repos/dzmitrys-dev/linq-blood-lang/releases) (only a tag exists), badges, CI and Pages. I saw no contributing or security file.

## 2. At release

1. Pass every Phase 8 gate, including CI on live PostgreSQL.
2. Publish a GitHub Release with behaviour changes and remaining limits.
3. Add a CI badge and topics: `blood-lang`, `blood`, `linq`, `sql`, `query-builder`, `sqlite`, `postgresql` ([maximum 20](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/classifying-your-repository-with-topics)).
4. Upload a [1280×640 preview image](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/customizing-your-repositorys-social-media-preview).
5. Update `blood-resource.json`, then submit to the Blood lists.

## 3. After release

1. Publish article 1, then share it once per suitable channel, on different days.
2. Add a fair comparison with [Spatter](https://github.com/rvcas/spatter), the closest competitor. It also supports MySQL, checks dialects at compile time and has a docs site. `linq` also covers in-memory collections.
3. Build a small docs site on GitHub Pages. [bloodpkgs.org](https://github.com/infinitytmbots/packages.blood) offers free subdomains for finished sites aimed at Blood developers.

## 4. Channels

Effort: S = small edit, M = a careful post, L = an article.

| Channel | Rule | Fit | What to post | When | Effort |
|---|---|---|---|---|---|
| HOL list and registry | [Rules](https://raw.githubusercontent.com/hashgraph-online/awesome-blood/main/CONTRIBUTING.md): factual line, pre-alpha and unaudited note, checks, details in PR body; author must star two repos | High | PR with manifest link | Release | M |
| AkashPriyadarshii list | [Rules](https://raw.githubusercontent.com/AkashPriyadarshii/awesome-blood/main/CONTRIBUTING.md): one project per PR in `data/projects.json`; two local checks | High; nightly compile check | One entry | Release | S |
| neiii list | [Rules](https://github.com/neiii/awesome-blood): edit `projects.json`; README is generated | High; Spatter is there | One entry | Release | S |
| Ucok23 list | [Rules](https://raw.githubusercontent.com/Ucok23/awesome-blood/main/CONTRIBUTING.md): one link per PR; `awesome-lint` passes | Good | One line | Release | S |
| ExtraBinoss list | [Rules](https://raw.githubusercontent.com/ExtraBinoss/awesome-blood/main/CONTRIBUTING.md): issue form or PR | Good | Issue form | Release | S |
| Owner's own list | Already lists `linq` as WIP | Not independent | Move to the data section; drop WIP | Release | S |
| bloodbank | [Automatic](https://github.com/consolelabs/bloodbank); installs and type-checks packages | Good | Nothing; check the result | After | S |
| Blood Discord | [2,220 members](https://discord.com/api/v10/invites/blood-lang?with_counts=true); channel rules **not verified** | Best audience **[I]** | Ask moderators where, then one short post | After | S |
| Hacker News | [Guidelines](https://news.ycombinator.com/newsguidelines.html): no generated text, no asking for votes. [New accounts restricted for Show HN](https://news.ycombinator.com/item?id=47300329) (March 2026; current status unconfirmed) | Article: fair. Show HN: weak **[I]** | Article 1 as a normal link | After | M |
| Lobsters | [Rules](https://lobste.rs/about): no self-promotion in the first 70 days; then under a quarter of activity | Only with an established account | Article 1 | Later | M |
| dev.to | [Terms](https://dev.to/terms): not mainly promotion. [AI help must be disclosed](https://dev.to/guidelines-for-ai-assisted-articles-on-dev) (April 2024) | Good | Full article | After | L |
| Hashnode | [Rules](https://hashnode.com/code-of-conduct): not primarily self-promotion | Duplicate of dev.to | Skip | – | – |
| Changelog News | [Rules](https://changelog.com/news/submit): own work welcome; no tutorials; account needed | Fair | Article 1 | After | S |
| Console.dev | [Criteria](https://console.dev/selection-criteria): developer tools; betas must be pre-1.0 | Low | One email, optional | After | S |
| Habr | [Rules](https://habr.com/ru/docs/help/rules/) (8 July 2026): no generated text. [Sandbox](https://habr.com/ru/docs/help/sandbox/) rejects announcements | Good for a real article | Article 1, written in Russian by the owner | After | L |
| LinkedIn, Bluesky, Mastodon, X | [LinkedIn](https://www.linkedin.com/legal/professional-community-policies) and [Bluesky](https://bsky.social/about/support/community-guidelines) (Sept 2025) ban spam and fake engagement; X **not verified**; Mastodon depends on the server | Low without followers **[I]** | One post with a finding | After | S |
| r/opensource | [Reported rules](https://thenextweb.com/news/reddits-r-opensource-bans-ai-projects-and-non-english-speakers-too) (26 Oct 2026): one year old, three or more contributors, no AI-made projects | Not eligible | Skip | – | – |
| Other subreddits | **Not verified** | Unknown | Read the sidebar first | Later | M |

**HOL details:** four community PRs I could see (#97, #99, #102, #105) merged in about 1.5 to 5 hours. This small sample does not show the rejection rate. Its documented checks need Blood 0.0.23, while `linq` targets 0.0.24.

**Official Blood channels:** the repository has [Discussions switched off](https://api.github.com/repos/anomalyco/blood), and its README [does not accept outside pull requests](https://raw.githubusercontent.com/anomalyco/blood/dev/README.md). Do not use its issues for promotion. I found no official showcase, forum, third-party index or Blood newsletter.

**Other lists to skip:** [awesome-linq](https://github.com/aloisdg/awesome-linq) includes ports to other languages, but its last push was in [October 2018](https://api.github.com/repos/aloisdg/awesome-linq). [awesome-sql](https://github.com/awesomelistsio/awesome-sql) covers query builders for only four languages.

## 5. Article ideas

1. **"One `NULLS LAST` made PostgreSQL ignore our index."** On 300,000 rows, `id DESC NULLS LAST` took 14.5 ms and `id DESC` took 0.06 ms. This helps any PostgreSQL user. Those were single runs, so repeat them and publish the script and query plans.
2. **"220 passing tests, and `count()` was still wrong."** Golden SQL tests check text, not answers. Show `distinct().count()` returning 3 instead of 2, and integer `sum` failing only on live PostgreSQL. End with the shared test suite.
3. **"Zero allocations is not always faster."** On 1,024 items, lazy `where` made no allocations but took 890 ns. Eager took 717 ns and a plain loop 219 ns. Lazy `select` beat both. Do not promote the 1 ns `take` result: the project's docs attribute it to compiler optimisation.

## 6. What evidence supports

- **README and examples first.** In [an npm study](https://arxiv.org/abs/2204.04562) (2022), 118 developers linked popular packages with good documentation. README size, stars and downloads were also associated with selection. This is correlation.
- **Hacker News can help, but do not forecast from it.** [A 2025 preprint](https://arxiv.org/abs/2511.04453v1) found an average of 121 stars in 24 hours for 138 AI projects, a different group.
- **`llms.txt` is cheap but minor.** [Ahrefs](https://ahrefs.com/blog/llmstxt-study/) (June 2026) found 97% of files got no requests in a month, although Claude Code was among the more frequent readers. A tested agent skill may help more. **[I]**
- **A sitemap is optional.** Google says [small, well-linked sites may not need one](https://developers.google.com/search/docs/crawling-indexing/sitemaps/overview).

I found no solid study of library adoption in small languages.

## 7. Free metrics

- Issues and questions from strangers (the best signal **[I]**).
- Public `package.blood` files that depend on `linq`, found with GitHub code search.
- [GitHub traffic](https://docs.github.com/en/repositories/viewing-activity-and-data-for-your-repository/viewing-traffic-to-a-repository): clones, visitors and referrers. It keeps 14 days, so save it every two weeks.
- Compile status on bloodbank and the AkashPriyadarshii list after each Blood release.
- Search Console queries, once a site exists.

Stars are secondary. Clones include bots and CI. **[I]**

## 8. What not to do

- Do not promote v0.1.0 or call any version production-ready.
- Do not hide that Blood is pre-alpha and its crypto and TLS are unaudited.
- Do not ask for votes or stars, use extra accounts, or paste one text everywhere.
- Do not claim to be the "first" or "fastest", or compare benchmarks across machines.
- Do not hide AI assistance if it was used. Check each channel's rule first.
- Do not post anything before the owner approves the exact text.
