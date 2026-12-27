---
name: release-and-break
description: Decides whether a change breaks users, then guides deprecation, the upgrade guide, the changelog and the release. Use when a public function, signature, default, behavior, output, flag, error code, config key, schema or generated file changes or is removed, and when a version is prepared, tagged, published or withdrawn.
metadata:
  version: "2"
---

# Release and break

Users must learn about a break from us, not from a failed build or a wrong result. `STABILITY.md` says what
is allowed now and how long a warning lasts. `present-feature` says how to write. This file is the same in
every repository: change it everywhere, and raise `version`. `AGENTS.md` names the commands of this
repository, and says which of the baselines and rules files exist here.

- [ ] 1 Is it a break?
- [ ] 2 Avoid or deprecate
- [ ] 3 Upgrade guide
- [ ] 4 Changelog
- [ ] 5 Release
- [ ] 6 After the release

## 1. Is it a break?

Compare with the last release, not with the last commit. It is a break if a user must act, or if the same
code gives another result.

| Part | Break | Safe |
|---|---|---|
| Function | remove, rename, other types, add to `needs`, any change of `fails` | remove from `needs`, rename a parameter |
| Parameter | new one without a default | new last one with a default; the function used as a value still breaks |
| Struct, enum | field without a default, new variant | field with a default |
| Trait, service | new operation without a body | new operation with a default body |
| Behavior | default, order, `NULL`, rounding, returned rows, which error | |
| Commands, files | flag, exit code, JSON field, code, config key, generated layout | new optional flag |
| Data | format of jobs, sessions or tables | |
| Package | new capability, newer Blood | |

No tool sees the row "Behavior": read the diff for it. A bug fix that changes results belongs there too, and
waits for a minor release. In doubt, it is a break.

## 2. Avoid or deprecate

1. Look for a way without a break: a new name, a default value, a default body.
2. Otherwise ship the new form first, and keep the old one as long as `STABILITY.md` says. Level 0 asks for no
   overlap: keep the old name if it costs one line, else remove it at once.
3. Write "Deprecated since X, removed in Y, use Z" in the `///` comment, because Blood has no `@deprecated`.
   Add a `.Note` rule or a warning, so that a tool can print it.
4. Answer the four questions in `STABILITY.md`, "Is a break worth it?", in the guide or a decision record.

## 3. Upgrade guide

Add an entry to `docs/upgrade/` in the same push as the code. The form is in `docs/upgrade/README.md`. People
and agents read the same visible text.

- An id never changes and is never used again.
- **Silent** means: it compiles and then behaves differently. Say it in the table, and give a check.
- Compile the "after" sample. Run the search pattern on an example app.
- A renamed function gets a `.Rename` rule, everything else a `.Note`. `blood rewrite` does not change method
  calls, so describe those as manual work.

## 4. Changelog

Under `Unreleased`, breaks first: `**Breaking:**`, the effect on the user, a link to the id. List each silent
change, also when it fixes a bug.

## 5. Release

A patch starts from the last tag, on a branch, if main already has breaks. Work in this order:

- [ ] On a branch: the new version in the manifest, the changelog heading with its date, the skill, the install
      commands and the other places in `AGENTS.md`. Save the baseline of the public API in the same commit.
- [ ] The level in `STABILITY.md` is still right.
- [ ] The commands under `verify` in `presentation.json` pass, and CI is green on this commit.
- [ ] A fresh agent upgraded an example app of the last release to this commit, with the guide only. Fix what it
      missed. The way back was tried, or the guide says what cannot be undone.
- [ ] The owner approved the version number, the release notes and the tag.
- [ ] The tag is annotated and signed: `git tag -a v<version>` signs it if `git config tag.gpgSign` is `true`, and
      `git cat-file tag v<version>` shows the signature. Without the owner's key, stop and ask.
- [ ] Main and the tag go up together, because the site names the new tag at once:
      `git push --atomic origin main v<version>`.
- [ ] The release starts as a draft with the notes, the guide and the rules file: `gh release create --draft
      --verify-tag`. The owner publishes it. After that GitHub locks the tag and the files; only the title and the
      notes can change.

## 6. After the release

- [ ] GitHub shows the tag as "Verified" and the release as "Immutable", and `gh release verify v<version>` passes.
- [ ] Install the published version in an empty project with the public command.
- [ ] Open the guide, the changelog and `llms.txt` on the site.
- [ ] Keep an example app of this version for the next upgrade test.
- [ ] Name the repositories that must follow.

A bad release stays: never move or delete a tag. Publish a fix with a new number, write `[YANKED]` and the
reason in the old heading, and put a warning on top of the old notes.

Report the breaks with their ids, the commands with their results, and what you did not check.
