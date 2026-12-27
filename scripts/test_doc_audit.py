#!/usr/bin/env python3
"""Unit tests for ``scripts/doc_audit.py`` (stdlib unittest only)."""

from __future__ import annotations

import contextlib
import io
import os
import sys
import tempfile
import textwrap
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import doc_audit  # noqa: E402


class AuditTestBase(unittest.TestCase):
    def setUp(self):
        self._old_root = doc_audit.ROOT
        self._tmp = tempfile.TemporaryDirectory()
        doc_audit.ROOT = self._tmp.name
        os.makedirs(os.path.join(doc_audit.ROOT, "src"), exist_ok=True)
        os.makedirs(os.path.join(doc_audit.ROOT, "docs"), exist_ok=True)

    def tearDown(self):
        doc_audit.ROOT = self._old_root
        self._tmp.cleanup()

    def write(self, rel, content):
        path = os.path.join(doc_audit.ROOT, rel)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8") as handle:
            handle.write(textwrap.dedent(content).lstrip("\n"))

    def write_mapping_docs(self, names):
        names_text = " / ".join(f"`{name}`" for name in names)
        self.write(
            "docs/operators.md",
            f"""
            ## C# System.Linq mapping

            | C# System.Linq | linq |
            |---|---|
            | `Where` | {names_text} |

            Form S type names: CompareOp, ConflictMode, Cte, SetOp, TextKind.

            ## Explicit omissions

            Cast, OfType, LongCount, AsEnumerable, AsQueryable, ToArray, Index, Range
            """,
        )

    def write_minimal_source(self, namespace="linq", fn_name="foo", path=None):
        path = path or f"src/{fn_name}.blood"
        self.write(
            path,
            f"""
            namespace {namespace}

            /// C# analogue for `{fn_name}`.
            /// Example: `{fn_name}()`.
            pub fn {fn_name}() -> u64 {{ 1 }}
            """,
        )

    def run_main(self, args):
        out = io.StringIO()
        err = io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
            code = doc_audit.main(args)
        return code, out.getvalue(), err.getvalue()


class MappingGateTraitMethodTests(AuditTestBase):
    def test_gate_f_checks_public_trait_methods(self):
        self.write(
            "src/expr.blood",
            """
            namespace linq.sql

            /// C# column handle analogue.
            pub trait ColumnRef<T> {
                /// Write this reference into a query builder.
                fn write_column(x: Self, mut b: sql.QueryBuilder) from {}
            }
            """,
        )
        self.write_mapping_docs(["eq"])
        issues, ok = doc_audit.check_mapping(doc_audit.parse_sources())
        self.assertFalse(ok)
        self.assertIn("write_column", [item for _f, _l, item, _g in issues])

        self.write_mapping_docs(["write_column"])
        issues, ok = doc_audit.check_mapping(doc_audit.parse_sources())
        self.assertTrue(ok, issues)


class HardenedGatesTests(AuditTestBase):
    def test_gate_f_checks_word_boundaries_and_mapping_region(self):
        self.write_minimal_source(namespace="linq", fn_name="eq")
        docs = """
            Vocabulary mentions eq outside the mapping section.

            ## C# System.Linq mapping

            | C# System.Linq | linq |
            |---|---|
            | `Where` | `equal` |

            Form S type names: CompareOp, ConflictMode, Cte, SetOp, TextKind.

            ## Explicit omissions

            Cast, OfType, LongCount, AsEnumerable, AsQueryable, ToArray, Index, Range
            """
        self.write("docs/operators.md", docs)
        issues, ok = doc_audit.check_mapping(doc_audit.parse_sources())
        self.assertFalse(ok)
        self.assertIn("eq", [item for _f, _l, item, _g in issues])

        self.write_mapping_docs(["eq"])
        issues, ok = doc_audit.check_mapping(doc_audit.parse_sources())
        self.assertTrue(ok, issues)

    def test_gate_f_omission_terms_use_word_boundaries(self):
        self.write_minimal_source(namespace="linq", fn_name="foo")
        docs = """
            ## C# System.Linq mapping

            | C# System.Linq | linq |
            |---|---|
            | `Where` | `foo` |

            Form S type names: CompareOp, ConflictMode, Cte, SetOp, TextKind.

            ## Explicit omissions

            Broadcast, OfType, LongCount, AsEnumerable, AsQueryable, ToArray, Index, Range
            """
        self.write("docs/operators.md", docs)
        issues, ok = doc_audit.check_mapping(doc_audit.parse_sources())
        self.assertFalse(ok)
        self.assertIn("Cast", [item for _f, _l, item, _g in issues])

    def test_gate_c_requires_failure_wording_not_just_error_type(self):
        self.write(
            "src/foo.blood",
            """
            namespace linq

            /// C# analogue returning `sql.Error.Usage` on bad input.
            /// Example: `foo()`.
            pub fn foo() -> u64 fails { sql.Error } { 1 }
            """,
        )
        issues, counts = doc_audit.check_structure(doc_audit.parse_sources(), ["C"])
        self.assertEqual(counts["missing_failure"], 1, issues)

        self.write(
            "src/foo.blood",
            """
            namespace linq

            /// C# analogue that fails `sql.Error.Usage` on bad input.
            /// Example: `foo()`.
            pub fn foo() -> u64 fails { sql.Error } { 1 }
            """,
        )
        issues, counts = doc_audit.check_structure(doc_audit.parse_sources(), ["C"])
        self.assertEqual(counts["missing_failure"], 0, issues)

    def test_gate_e_requires_canonical_example_marker(self):
        self.write(
            "src/foo.blood",
            """
            namespace linq

            /// C# analogue, for example returning 1.
            pub fn foo() -> u64 { 1 }
            """,
        )
        issues, counts = doc_audit.check_structure(doc_audit.parse_sources(), ["E"])
        self.assertEqual(counts["missing_example"], 1, issues)

        self.write(
            "src/foo.blood",
            """
            namespace linq

            /// C# analogue.
            /// Example: `foo()` returns 1.
            pub fn foo() -> u64 { 1 }
            """,
        )
        issues, counts = doc_audit.check_structure(doc_audit.parse_sources(), ["E"])
        self.assertEqual(counts["missing_example"], 0, issues)

    def test_gate_d_ignores_negated_laziness_wording(self):
        self.write(
            "src/foo.blood",
            """
            namespace linq.iter

            /// C# analogue; not lazy and no buffering.
            /// Example: `foo()`.
            pub fn foo() -> u64 { 1 }
            """,
        )
        issues, counts = doc_audit.check_structure(doc_audit.parse_sources(), ["D"])
        self.assertEqual(counts["missing_laziness"], 1, issues)

        self.write(
            "src/foo.blood",
            """
            namespace linq.iter

            /// C# analogue; streaming zero-allocation adapter.
            /// Example: `foo()`.
            pub fn foo() -> u64 { 1 }
            """,
        )
        issues, counts = doc_audit.check_structure(doc_audit.parse_sources(), ["D"])
        self.assertEqual(counts["missing_laziness"], 0, issues)


class ParserRobustnessTests(AuditTestBase):
    def test_doc_above_skips_multiline_attribute_blocks(self):
        self.write(
            "src/foo.blood",
            """
            namespace linq

            /// C# item with a multi-line attribute.
            /// Example: `foo()`.
            @derive(
                Copy,
                Show
            )
            pub struct Foo {
                /// C# field with a multi-line attribute.
                @sql.Table(
                    unique: true
                )
                pub email: str
            }

            @derive(
                Copy
            )
            pub struct Undocumented {
                /// C# field doc.
                pub value: u64
            }
            """,
        )
        items = {item["name"]: item for item in doc_audit.parse_sources()}
        self.assertEqual(items["Foo"]["doc"], "C# item with a multi-line attribute. Example: `foo()`.")
        self.assertEqual(items["Foo.email"]["doc"], "C# field with a multi-line attribute.")
        self.assertEqual(items["Undocumented"]["doc"], "")
        issues, counts = doc_audit.check_structure(doc_audit.parse_sources(), ["A"])
        self.assertEqual(counts["undocumented"], 1, issues)
        self.assertIn("Undocumented", [item for _f, _l, item, _g in issues])

    def test_parse_sources_handles_inline_attributes_and_indentation(self):
        self.write(
            "src/foo.blood",
            """
            namespace linq

              /// C# indented top-level function.
              /// Example: `foo()`.
              pub fn foo() -> u64 { 1 }

            /// C# row struct with inline attribute.
            @derive(Copy) pub struct Row {
                /// C# inline-attributed field.
                @sql.Table(unique: true) pub email: str
                /// C# plain field.
                pub id: u64
            }
            """,
        )
        items = {item["name"]: item for item in doc_audit.parse_sources()}
        self.assertIn("foo", items)
        self.assertEqual(items["foo"]["kind"], "fn")
        self.assertEqual(items["Row"]["kind"], "struct")
        self.assertEqual(items["Row.email"]["kind"], "field")
        self.assertEqual(items["Row.email"]["doc"], "C# inline-attributed field.")
        self.assertEqual(items["Row.id"]["doc"], "C# plain field.")


class CliFailClosedTests(AuditTestBase):
    def setUp(self):
        super().setUp()
        self.write_minimal_source(namespace="linq", fn_name="foo")
        self.write_mapping_docs(["foo"])

    def test_unknown_namespace_is_rejected(self):
        code, out, err = self.run_main(["--namespace", "linq.typo"])
        self.assertEqual(code, 2)
        self.assertIn("unknown namespace: linq.typo", err)
        self.assertNotIn("mapping=ok", out)

        code, _out, err = self.run_main(["--mapping-only", "--namespace", "linq.typo"])
        self.assertEqual(code, 2)
        self.assertIn("unknown namespace: linq.typo", err)

    def test_unknown_files_are_rejected_in_mapping_only(self):
        code, out, err = self.run_main(["--mapping-only", "--files", "nope.blood"])
        self.assertEqual(code, 2)
        self.assertIn("unknown source file: nope.blood", err)
        self.assertNotIn("mapping=ok", out)

    def test_mapping_only_applies_files_filter(self):
        self.write_minimal_source(namespace="linq", fn_name="bar")
        code, out, _err = self.run_main(["--mapping-only", "--files", "src/foo.blood"])
        self.assertEqual(code, 0, out)
        self.assertIn("mapping=ok", out)

        code, out, _err = self.run_main(["--mapping-only"])
        self.assertEqual(code, 1, out)
        self.assertIn("bar: mapping", out)

    def test_mapping_only_applies_namespace_filter(self):
        self.write_minimal_source(namespace="linq.iter", fn_name="bar")
        code, out, _err = self.run_main(["--mapping-only", "--namespace", "linq"])
        self.assertEqual(code, 0, out)
        self.assertIn("mapping=ok", out)

        code, out, _err = self.run_main(["--mapping-only"])
        self.assertEqual(code, 1, out)
        self.assertIn("bar: mapping", out)

    def test_mapping_status_is_skipped_when_gate_f_does_not_run(self):
        cases = [
            ["--structure-only"],
            ["--namespace", "linq"],
            ["--files", "src/foo.blood"],
        ]
        for args in cases:
            with self.subTest(args=args):
                code, out, _err = self.run_main(args)
                self.assertEqual(code, 0, out)
                self.assertIn("mapping=skipped", out)
                self.assertNotIn("mapping=ok", out)

    def test_mapping_status_is_ok_when_gate_f_runs(self):
        for args in ([], ["--mapping-only"]):
            with self.subTest(args=args):
                code, out, _err = self.run_main(args)
                self.assertEqual(code, 0, out)
                self.assertIn("mapping=ok", out)


if __name__ == "__main__":
    unittest.main()
