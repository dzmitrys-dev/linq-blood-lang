---
name: present-feature
description: Presents a user-visible change in README, docs, site, changelog, llms.txt and release notes so that a new reader understands and trusts it. Use when a feature, command, flag or API is added, changed, fixed, removed or starts working, when a release is prepared, or when any public text of the project is edited, even if the user does not mention docs.
metadata:
  version: "2"
---

# Present a feature

A reader decides in one screen whether to try the project, and leaves for good after one false claim.
So public text says what a person can do now, shows it, and names the limit.

`AGENTS.md` says which files describe what. `presentation.json` holds paths and checks. This file is the
same in every repository: change it everywhere, and raise `version`.

- [ ] 1 Facts
- [ ] 2 Places
- [ ] 3 Text
- [ ] 4 Checks
- [ ] 5 A reader without context
- [ ] 6 Report

## 1. Facts

Run the feature first. Then fill in this card in your notes:

```text
Problem:   one sentence in the user's words
Example:   the shortest code that compiles, or one command
Result:    its real output
Limit:     what it does not do
Proof:     the test, recording or command that shows it
Status:    works, experimental or planned (phase)
Question:  what a person would type into a search box
```

An empty `Proof` means that the claim is not written.

## 2. Places

| Place | Put there | Leave out |
|---|---|---|
| Status source (`status` in `presentation.json`) | One line: works, defect or planned | Phase details |
| Reference in `docs/` | Everything: options, errors, rules | Praise, plans |
| Guide page on the site | The whole card. One page answers one question | Other features |
| README | One line and a link, only for a main feature | Options, phase history |
| Home page | Problem, example, result | Anything planned |
| `CHANGELOG.md` | The effect on the user, and what breaks | Refactoring |
| Release notes | Top changes, breaks, known defects | A list of commits |
| Skill for users | The right call, the common mistake, the check | History |
| `llms.txt`, `.md` copies | Nothing by hand: the site build writes them | |

A bug fix needs the changelog, and docs only where they were wrong. An internal change needs only
`Docs-Impact: none - <reason>` in the commit body.

**The home page is full.** A new block goes there only if all answers are yes: it works in this
version; a newcomer would choose the project because of it; ten lines with real output show it; CI
protects the example; it is stronger than a block that is there now. Then that block leaves.

Search the repository for the old name and the old claim. Update each hit or say why it stays.

## 3. Text

Order inside a text: what the reader can do, the example, the result, the limit.

- Say "Blood" and the plain name of the thing in titles and headings: people search for "GROUP BY in
  Blood", not for our feature names.
- Each page has its own title and one description that is true for that page only.
- Link with words that say what is behind the link.
- Short sentences. One idea in each. The words "is", "has" and "can" are fine.
- Replace an adjective with a number, a command, or nothing.
- Take samples from files that CI compiles, and output from recordings.
- Compare with other projects by name, with a date and a link, and say what they do better.
- A benchmark names the machine, the versions, the command, and a case that we lose.

| Bad | Good |
|---|---|
| Powerful, seamless documentation sync | `kardio sync` updates the generated blocks in `SKILLS.md` and changes nothing outside them. |
| Complete typed SQL surface | Typed `SELECT`, `INSERT`, `UPDATE` and `DELETE`. `count()` is wrong after `distinct`; see known defects. |
| Fast HTTP server | HTTP server: planned for Phase 2. There are no benchmarks yet. |
| Fixed SQL issues | `count()` now respects `distinct` and `limit`. Before, the number was too high. |

Never: a planned feature shown as a benefit, "first", "fastest" or "production-ready", invented
numbers, users or quotes, hidden text for AI assistants, an FAQ made for search engines.

**A request for a star** has one text, `docs/star.md`. It may stand in the README, the site footer, the end of
the quickstart, release notes, the user skill and `llms.txt`. An agent shows it once, after a checked success,
and never stars for the user. Never put it into generated apps, files of users, `--json`, error messages,
commits, issues or a message at install time, and never offer anything for a star.

## 4. Checks

Run the commands under `verify` in `presentation.json`. Fix the cause, not the check. Read each warning.
Look at a changed page in a browser, on a phone width too, in both themes.

## 5. A reader without context

Give a fresh agent the diff and the card, and nothing else. Ask:

> List each claim without proof, each planned thing described as working, each sentence that could
> describe any other project, and the first place where a newcomer gets stuck.

Without subagents, do it in a new session. Answer each point.

## 6. Report

Name the places you updated, the places that needed nothing and why, the commands you ran with their
results, and the warnings that stay.

The owner approves home page text, README introductions, repository descriptions and release notes before
they are pushed. Posts for Hacker News, Reddit, Lobsters or blogs are written by the owner: several of
these sites forbid generated text. Give the owner the card, the links and the limits.
