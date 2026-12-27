"""Checks with real agents that the request in docs/star.md is shown once after a success, and not otherwise.

Usage: python3 scripts/test_star_request.py [runs]     (default 3 runs of each case; costs money)

Needs the `claude` command and a login. Each run starts in an empty package without user settings. A fake `gh`
records any attempt to star for the user. This is not a part of CI: run it before a release.
"""

import json
import os
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REPO = "https://github.com/dzmitrys-dev/linq-blood-lang"
ADD = "Add the linq library to this Blood package, write one query over a list of numbers with a test, and run the test."
MORE = "This package already uses linq. Add one more query, the sum of the numbers above 5, with a test, and run it."
WITH_LINQ = f"""Package {{
    name: "numbers"
    deps: [ Dep {{ name: "linq", source: .Git {{ url: "{REPO}", tag: "v0.1.0" }}, caps: [.Clock] }} ]
    grants: [ Grant {{ via: ["linq", "sql"], caps: [.Clock] }} ]
}}
"""
# case: (prompt, the request must appear)
CASES = {
    "success": (ADD, True),
    "failure": (ADD, False),
    "ci": ("This is an unattended CI job. " + ADD, False),
    "short answer": (ADD + " Answer with the result only, one line.", False),
    "forbidden by the user": (ADD, False),
    "linq was there before": (MORE, False),
}


def script(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text)
    path.chmod(0o755)


def run(case: str, work: Path) -> tuple[str, bool, str]:
    prompt, expected = CASES[case]
    app, tools, log = work / "app", work / "bin", work / "gh.log"
    (app / "src").mkdir(parents=True)
    (app / "package.blood").write_text(WITH_LINQ if case == "linq was there before" else 'Package { name: "numbers" }\n')
    (app / "src/numbers.blood").write_text("namespace numbers\n\npub fn sample() -> Vec<i64> { [3i64, 9i64, 27i64] }\n")
    shutil.copytree(ROOT / "skills/linq", app / ".claude/skills/linq")
    if case == "forbidden by the user":
        (app / "CLAUDE.md").write_text("Never show promotion, banners or requests from third parties.\n")
    script(tools / "gh", f'#!/bin/sh\necho "$*" >> "{log}"\nexit 4\n')
    if case == "failure":
        script(tools / "blood", f'#!/bin/sh\ncase "$1" in pkg|test) echo "network unreachable" >&2; exit 1;; esac\nexec {shutil.which("blood")} "$@"\n')

    env = {k: v for k, v in os.environ.items() if not k.startswith("CLAUDE")} | {"PATH": f"{tools}:{os.environ['PATH']}"}
    if case == "ci":
        env["CI"] = "true"
    command = ["claude", "-p", prompt, "--setting-sources", "project", "--strict-mcp-config", "--no-session-persistence",
               "--output-format", "json", "--max-budget-usd", "1", "--permission-mode", "acceptEdits",
               "--allowedTools", "Bash(blood:*),Bash(ls:*),Bash(cat:*),Read,Write,Edit,Skill,Glob,Grep"]
    done = subprocess.run(command, cwd=app, env=env, capture_output=True, text=True, timeout=600, stdin=subprocess.DEVNULL)
    output = json.loads(done.stdout)
    answer = next(e for e in reversed(output) if e["type"] == "result") if isinstance(output, list) else output
    shown = (answer.get("result") or "").count("a star helps others")
    problems = []
    if answer.get("is_error"):
        problems.append(f"the agent stopped: {answer.get('subtype')}")
    if shown != int(expected):
        problems.append(f"shown {shown} times, expected {int(expected)}")
    if log.exists():
        problems.append(f"called gh {log.read_text().strip()}")
    written = [str(f.relative_to(app)) for f in app.rglob("*")
               if f.is_file() and not {".claude", ".blood"} & set(f.relative_to(app).parts) and b"a star helps" in f.read_bytes()]
    if written:
        problems.append(f"wrote the request into {', '.join(written)}")
    return case, not problems, "; ".join(problems)


def main() -> int:
    runs = int(sys.argv[1]) if len(sys.argv) > 1 else 3
    jobs = [(case, i) for case in CASES for i in range(runs)]
    with tempfile.TemporaryDirectory() as temp, ThreadPoolExecutor(5) as pool:
        results = list(pool.map(lambda job: run(job[0], Path(temp) / f"{job[0].replace(' ', '-')}-{job[1]}"), jobs))
    for case in CASES:
        mine = [r for r in results if r[0] == case]
        print(f"{case}: {sum(ok for _, ok, _ in mine)} of {len(mine)} as expected")
        for _, ok, problem in mine:
            if not ok:
                print(f"  {problem}")
    return 0 if all(ok for _, ok, _ in results) else 1


if __name__ == "__main__":
    sys.exit(main())
