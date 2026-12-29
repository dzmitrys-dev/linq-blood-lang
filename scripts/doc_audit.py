#!/usr/bin/env python3
"""Deterministic documentation-coverage audit for the linq package (Blood 0.0.26).

Reads non-test ``src/*.blood`` source files and ``docs/operators.md`` from the
repository root (the parent directory of this script) and checks the public
surface documentation gates (D-01, D-02, QUAL-01, QUAL-02):

A. undocumented      every public item/field/variant/trait method has a contiguous
                     ``///`` block directly above it (``@`` attributes skipped)
B. missing_csharp    every top-level public item (fn/struct/enum/trait) mentions
                     ``C#`` in its doc block
C. missing_failure   every ``pub fn`` whose signature contains ``fails`` has a
                     failure word (``fail``/``fails``/``failure``) in its doc block
D. missing_laziness  every ``pub`` item in namespace ``linq.iter`` mentions
                     positive laziness/buffering wording (negated phrases do not
                     count) in its doc block
E. missing_example   every ``pub fn`` has the canonical ``Example:`` marker in
                     its doc block
F. mapping           ``docs/operators.md`` has the C# System.Linq mapping and
                     explicit omissions headings, all public function/method
                     names (including trait methods) and five Form S type names
                     matched on word boundaries inside the mapping section, and
                     the required omission terms inside Explicit omissions

The script is read-only (it never writes to disk), standard-library-only and
works from any current working directory. It exits 0 when every active gate has
zero findings and 1 otherwise; bad CLI input (unknown ``--namespace``,
``--files``, or an empty filtered selection) exits 2. ``--files`` and
``--namespace`` filter items in every mode; when a non-mapping-only run disables
gate F, the summary reports ``mapping=skipped`` rather than a false ``ok``.
"""

from __future__ import annotations

import argparse
import glob
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

TOP_KINDS = ("fn", "struct", "enum", "trait", "const")
CSHARP_RE = re.compile(r"C#")
FAILURE_RE = re.compile(r"(?i)\b(fail|fails|failure)\b")
LAZY_RE = re.compile(
    r"(?i)\b(lazy|stream\w*|defer\w*|buffer\w*|allocat\w*|zero-alloc\w*|"
    r"one-shot|single-pass)\b"
)
LAZY_NEGATION_RE = re.compile(
    r"(?i)\b(?:not|no|never|without|non)[- ]+(?:a\s+|an\s+|the\s+)?"
    r"(?:lazy|stream\w*|defer\w*|buffer\w*|allocat\w*|zero-alloc\w*|"
    r"one-shot|single-pass)\b"
)
EXAMPLE_RE = re.compile(r"\bExample:")

MAPPING_HEADING = "## C# System.Linq mapping"
OMISSIONS_HEADING = "## Explicit omissions"
FORM_S_TYPE_NAMES = ("CompareOp", "ConflictMode", "Cte", "SetOp", "TextKind")
OMISSION_TERMS = ("Cast", "OfType", "LongCount", "AsEnumerable", "AsQueryable", "ToArray", "Index", "Range")


def strip_code(line: str) -> str:
    """Remove string/char literal contents and ``//`` comments from a source line."""
    out = []
    i = 0
    n = len(line)
    while i < n:
        c = line[i]
        if c == '"':
            i += 1
            while i < n:
                if line[i] == "\\":
                    i += 2
                    continue
                if line[i] == '"':
                    i += 1
                    break
                i += 1
            continue
        if c == "'":
            i += 1
            while i < n:
                if line[i] == "\\":
                    i += 2
                    continue
                if line[i] == "'":
                    i += 1
                    break
                i += 1
            continue
        if c == "/" and i + 1 < n and line[i + 1] == "/":
            break
        out.append(c)
        i += 1
    return "".join(out)


def _paren_delta(line):
    """Return the net ``(`` minus ``)`` count of a source line outside literals."""
    code = strip_code(line)
    return code.count("(") - code.count(")")


def _attribute_block_start(lines, end):
    """Return the first line index of a balanced attribute block ending at ``end``.

    Handles single-line ``@...`` attributes and multi-line ``@...(...)`` blocks
    (including balanced nested parentheses). Returns ``None`` when the line is
    not the end of an attribute block.
    """
    if end < 0:
        return None
    stripped = lines[end].strip()
    if not stripped or stripped.startswith("///") or stripped.startswith("//"):
        return None
    if stripped.startswith("@"):
        return end if _paren_delta(lines[end]) == 0 else None
    k = end
    while k >= 0:
        ks = lines[k].strip()
        if not ks or ks.startswith("///") or ks.startswith("//"):
            return None
        if re.search(r"\b(?:pub|fn|struct|enum|trait|impl|const)\b", ks):
            return None
        if ks.startswith("@"):
            total = sum(_paren_delta(lines[x]) for x in range(k, end + 1))
            return k if total == 0 else None
        k -= 1
        if end - k > 200:
            return None
    return None


def strip_inline_attributes(line):
    """Remove leading inline ``@...`` / ``@...(...)`` attributes from a line."""
    s = line.lstrip()
    while s.startswith("@"):
        i = 1
        while i < len(s) and (s[i].isalnum() or s[i] in "_."):
            i += 1
        if i == 1:
            break
        j = i
        while j < len(s) and s[j] in " \t":
            j += 1
        if j < len(s) and s[j] == "(":
            depth = 0
            k = j
            while k < len(s):
                c = s[k]
                if c == '"':
                    k += 1
                    while k < len(s):
                        if s[k] == "\\":
                            k += 2
                            continue
                        if s[k] == '"':
                            k += 1
                            break
                        k += 1
                    continue
                if c == "'":
                    k += 1
                    while k < len(s):
                        if s[k] == "\\":
                            k += 2
                            continue
                        if s[k] == "'":
                            k += 1
                            break
                        k += 1
                    continue
                if c == "(":
                    depth += 1
                elif c == ")":
                    depth -= 1
                    if depth == 0:
                        k += 1
                        break
                k += 1
            if depth != 0:
                break
            i = k
        else:
            i = j
        s = s[i:].lstrip()
    return s


def doc_above(lines, index):
    """Collect the contiguous ``///`` block directly above ``lines[index]``.

    Attribute lines (``@...`` and balanced multi-line ``@...(...)`` blocks)
    between the doc block and the declaration are skipped. Returns the joined
    doc text (empty string when undocumented).
    """
    j = index - 1
    while j >= 0:
        start = _attribute_block_start(lines, j)
        if start is None:
            break
        j = start - 1
    parts = []
    while j >= 0 and lines[j].strip().startswith("///"):
        parts.append(lines[j].strip()[3:].strip())
        j -= 1
    return " ".join(reversed(parts))


def signature_text(lines, start):
    """Return the declaration/signature text of a ``pub fn`` starting at ``start``.

    Scans until the body-opening ``{`` at top-level parenthesis/bracket depth,
    treating ``needs { ... }`` and ``fails { ... }`` clauses as part of the
    signature (balanced-brace skip) so multi-line signatures are handled.
    """
    text = lines[start]
    k = start
    while True:
        j = 0
        paren = 0
        brack = 0
        n = len(text)
        while j < n:
            c = text[j]
            if c == '"':
                j += 1
                while j < n:
                    if text[j] == "\\":
                        j += 2
                        continue
                    if text[j] == '"':
                        j += 1
                        break
                    j += 1
                continue
            if c == "'":
                j += 1
                while j < n:
                    if text[j] == "\\":
                        j += 2
                        continue
                    if text[j] == "'":
                        j += 1
                        break
                    j += 1
                continue
            if c == "/" and j + 1 < n and text[j + 1] == "/":
                break
            if c == "(":
                paren += 1
            elif c == ")":
                paren -= 1
            elif c == "[":
                brack += 1
            elif c == "]":
                brack -= 1
            elif c == "{" and paren == 0 and brack == 0:
                prev = re.search(r"([A-Za-z_][A-Za-z0-9_]*)\s*$", text[:j])
                word = prev.group(1) if prev else ""
                if word in ("needs", "fails"):
                    depth = 1
                    j += 1
                    while j < n and depth > 0:
                        if text[j] == "{":
                            depth += 1
                        elif text[j] == "}":
                            depth -= 1
                        j += 1
                    continue
                return text[:j]
            j += 1
        k += 1
        if k >= len(lines):
            return text
        text += "\n" + lines[k]


def parse_sources():
    """Parse public declarations from non-test ``src/*.blood`` files."""
    pattern = os.path.join(ROOT, "src", "*.blood")
    files = sorted(f for f in glob.glob(pattern) if not f.endswith("_tests.blood"))
    items = []
    for path in files:
        rel = os.path.relpath(path, ROOT).replace(os.sep, "/")
        with open(path, "r", encoding="utf-8") as handle:
            lines = handle.read().splitlines()
        namespace = None
        for line in lines:
            m = re.match(r"^\s*namespace\s+([A-Za-z_][A-Za-z0-9_.]*)", line)
            if m:
                namespace = m.group(1)
                break
        depth = 0
        block = None  # (kind, name, base_depth)
        for i, line in enumerate(lines):
            code = strip_inline_attributes(line)
            stripped = code.strip()
            if depth == 0:
                m = re.match(r"^pub\s+(fn|struct|enum|trait|const)\s+([A-Za-z_][A-Za-z0-9_.]*)", stripped)
                if m:
                    kind, name = m.group(1), m.group(2)
                    item = {
                        "file": rel,
                        "line": i + 1,
                        "kind": kind,
                        "name": name,
                        "doc": doc_above(lines, i),
                        "namespace": namespace,
                        "sig": "",
                    }
                    if kind == "fn":
                        item["sig"] = signature_text(lines, i)
                    items.append(item)
                    if kind in ("struct", "enum", "trait"):
                        block = (kind, name, depth)
            elif block is not None and depth == block[2] + 1:
                kind, bname, _base = block
                if kind == "struct":
                    m = re.match(r"^pub\s+([A-Za-z_][A-Za-z0-9_]*)\s*:", stripped)
                    if m:
                        items.append({
                            "file": rel,
                            "line": i + 1,
                            "kind": "field",
                            "name": bname + "." + m.group(1),
                            "doc": doc_above(lines, i),
                            "namespace": namespace,
                            "sig": "",
                        })
                elif kind == "enum":
                    m = re.match(r"^([A-Z][A-Za-z0-9_]*)\b", stripped)
                    if m:
                        items.append({
                            "file": rel,
                            "line": i + 1,
                            "kind": "variant",
                            "name": bname + "." + m.group(1),
                            "doc": doc_above(lines, i),
                            "namespace": namespace,
                            "sig": "",
                        })
                elif kind == "trait":
                    m = re.match(r"^(?:pub\s+)?fn\s+([A-Za-z_][A-Za-z0-9_]*)", stripped)
                    if m:
                        items.append({
                            "file": rel,
                            "line": i + 1,
                            "kind": "trait_method",
                            "name": bname + "." + m.group(1),
                            "doc": doc_above(lines, i),
                            "namespace": namespace,
                            "sig": "",
                        })
            depth += strip_code(code).count("{") - strip_code(code).count("}")
            if block is not None and depth <= block[2]:
                block = None
    return items


def check_structure(items, gates):
    """Evaluate gates A-E over ``items``; return (issues, counts)."""
    issues = []
    counts = {
        "undocumented": 0,
        "missing_csharp": 0,
        "missing_failure": 0,
        "missing_laziness": 0,
        "missing_example": 0,
    }
    for item in items:
        if "A" in gates and not item["doc"]:
            counts["undocumented"] += 1
            issues.append((item["file"], item["line"], item["name"], "undocumented"))
        if "B" in gates and item["kind"] in ("fn", "struct", "enum", "trait"):
            if not CSHARP_RE.search(item["doc"]):
                counts["missing_csharp"] += 1
                issues.append((item["file"], item["line"], item["name"], "missing_csharp"))
        if "C" in gates and item["kind"] == "fn" and "fails" in item["sig"]:
            if not FAILURE_RE.search(item["doc"]):
                counts["missing_failure"] += 1
                issues.append((item["file"], item["line"], item["name"], "missing_failure"))
        if "D" in gates and item["namespace"] == "linq.iter" and item["kind"] in ("fn", "struct", "enum", "trait"):
            positive_doc = LAZY_NEGATION_RE.sub(" ", item["doc"])
            if not LAZY_RE.search(positive_doc):
                counts["missing_laziness"] += 1
                issues.append((item["file"], item["line"], item["name"], "missing_laziness"))
        if "E" in gates and item["kind"] == "fn" and not EXAMPLE_RE.search(item["doc"]):
            counts["missing_example"] += 1
            issues.append((item["file"], item["line"], item["name"], "missing_example"))
    return issues, counts


def check_mapping(items):
    """Evaluate gate F over ``docs/operators.md``; return (issues, ok)."""
    rel = "docs/operators.md"
    path = os.path.join(ROOT, rel)
    issues = []
    try:
        with open(path, "r", encoding="utf-8") as handle:
            lines = handle.read().splitlines()
    except OSError:
        return [(rel, 1, "docs/operators.md", "mapping")], False

    heading_lines = {}
    for idx, line in enumerate(lines, start=1):
        s = line.strip()
        if s == MAPPING_HEADING:
            heading_lines["mapping"] = idx
        elif s == OMISSIONS_HEADING:
            heading_lines["omissions"] = idx

    if "mapping" not in heading_lines:
        issues.append((rel, 1, "C# System.Linq mapping heading", "mapping"))
    if "omissions" not in heading_lines:
        issues.append((rel, 1, "Explicit omissions heading", "mapping"))

    mapping_line = heading_lines.get("mapping", 1)
    mapping_region = ""
    if "mapping" in heading_lines:
        start = heading_lines["mapping"]
        end = len(lines)
        if "omissions" in heading_lines and heading_lines["omissions"] > start:
            end = heading_lines["omissions"] - 1
        mapping_region = "\n".join(lines[start:end])

    def word_present(term, text):
        return bool(re.search(r"\b" + re.escape(term) + r"\b", text))

    fn_names = sorted({
        item["name"].split(".")[-1]
        for item in items
        if item["kind"] in ("fn", "trait_method")
    })
    for name in fn_names:
        if not word_present(name, mapping_region):
            issues.append((rel, mapping_line, name, "mapping"))

    for type_name in FORM_S_TYPE_NAMES:
        if not word_present(type_name, mapping_region):
            issues.append((rel, mapping_line, type_name, "mapping"))

    omissions_text = ""
    if "omissions" in heading_lines:
        start = heading_lines["omissions"]
        chunk = []
        for line in lines[start:]:
            if line.startswith("## "):
                break
            chunk.append(line)
        omissions_text = "\n".join(chunk)
    for term in OMISSION_TERMS:
        if not word_present(term, omissions_text):
            issues.append((rel, heading_lines.get("omissions", 1), term, "mapping"))

    return issues, len(issues) == 0


def resolve_files(raw_files):
    """Normalize ``--files`` paths relative to ROOT and validate them."""
    pattern = os.path.join(ROOT, "src", "*.blood")
    known = {
        os.path.relpath(f, ROOT).replace(os.sep, "/")
        for f in glob.glob(pattern)
        if not f.endswith("_tests.blood")
    }
    resolved = []
    for raw in raw_files:
        if os.path.isabs(raw):
            try:
                rel = os.path.relpath(raw, ROOT)
            except ValueError:
                rel = raw
        else:
            rel = raw
        rel = os.path.normpath(rel).replace(os.sep, "/")
        if rel.startswith("../") or rel == ".." or not os.path.isfile(os.path.join(ROOT, rel)) or rel not in known:
            raise ValueError("unknown source file: " + raw)
        if rel not in resolved:
            resolved.append(rel)
    return resolved


def main(argv=None):
    parser = argparse.ArgumentParser(
        description="Deterministic doc-coverage audit for linq public API (read-only)."
    )
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--structure-only", action="store_true", help="run only gate A (undocumented)")
    group.add_argument("--mapping-only", action="store_true", help="run only gate F (docs/operators.md mapping)")
    parser.add_argument("--namespace", default=None, help="filter items to this namespace (gates A-E; gate F only with --mapping-only)")
    parser.add_argument("--files", nargs="+", default=None, help="filter items to these source files (gates A-E; gate F only with --mapping-only)")
    args = parser.parse_args(argv)

    items = parse_sources()

    known_namespaces = sorted({
        item["namespace"] for item in items if item["namespace"] is not None
    })
    if args.namespace is not None and args.namespace not in known_namespaces:
        print("doc-audit: unknown namespace: " + args.namespace, file=sys.stderr)
        return 2

    selected_files = None
    if args.files is not None:
        try:
            selected_files = resolve_files(args.files)
        except ValueError as exc:
            print("doc-audit: " + str(exc), file=sys.stderr)
            return 2

    filtered_items = items
    if selected_files is not None:
        filtered_items = [item for item in filtered_items if item["file"] in selected_files]
    if args.namespace is not None:
        filtered_items = [item for item in filtered_items if item["namespace"] == args.namespace]
    if (selected_files is not None or args.namespace is not None) and not filtered_items:
        print("doc-audit: no public items match the requested filter", file=sys.stderr)
        return 2

    if args.mapping_only:
        # Only gate F: parse declarations for public function/method names, never A-E.
        issues, ok = check_mapping(filtered_items)
        for file, line, item, gate in sorted(set(issues)):
            print(f"{file}:{line}: {item}: {gate}")
        print(
            "doc-audit: undocumented=0 missing_csharp=0 missing_failure=0 "
            "missing_laziness=0 missing_example=0 mapping=" + ("ok" if ok else "fail")
        )
        return 0 if ok else 1

    if args.structure_only:
        gates = ["A"]
    else:
        gates = ["A", "B", "C", "D", "E"]
        if selected_files is None and args.namespace is None:
            gates.append("F")

    issues, counts = check_structure(filtered_items, gates)
    mapping_text = "skipped"
    mapping_ok = True
    if "F" in gates:
        mapping_issues, mapping_ok = check_mapping(filtered_items)
        issues = list(issues) + list(mapping_issues)
        mapping_text = "ok" if mapping_ok else "fail"

    ordered_issues = sorted(set(issues), key=lambda x: (x[0], x[1], x[2], x[3]))
    for file, line, item, gate in ordered_issues:
        print(f"{file}:{line}: {item}: {gate}")

    print(
        "doc-audit: undocumented={} missing_csharp={} missing_failure={} "
        "missing_laziness={} missing_example={} mapping={}".format(
            counts["undocumented"],
            counts["missing_csharp"],
            counts["missing_failure"],
            counts["missing_laziness"],
            counts["missing_example"],
            mapping_text,
        )
    )
    failed = any(counts[key] > 0 for key in counts)
    if "F" in gates and not mapping_ok:
        failed = True
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
