#!/usr/bin/env python3
"""Unit tests for ``scripts/doc_audit.py`` (stdlib unittest only)."""

from __future__ import annotations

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
        base_docs = """
            ## C# System.Linq mapping

            | C# System.Linq | linq |
            |---|---|
            | `Where` | {names} |

            Form S type names: CompareOp, ConflictMode, Cte, SetOp, TextKind.

            ## Explicit omissions

            Cast, OfType, LongCount, AsEnumerable, AsQueryable, ToArray, Index, Range
            """
        self.write("docs/operators.md", base_docs.format(names="`eq`"))
        issues, ok = doc_audit.check_mapping(doc_audit.parse_sources())
        self.assertFalse(ok)
        self.assertIn("write_column", [item for _f, _l, item, _g in issues])

        self.write("docs/operators.md", base_docs.format(names="`write_column`"))
        issues, ok = doc_audit.check_mapping(doc_audit.parse_sources())
        self.assertTrue(ok, issues)


if __name__ == "__main__":
    unittest.main()
