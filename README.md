<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/linq-logo-on-dark.svg">
    <img src="docs/assets/linq-logo-on-light.svg" alt="linq" width="300">
  </picture>
</p>

linq is a query library for the [Blood](https://github.com/anomalyco/blood) programming language.
Filter, sort, group and join lists in memory, or process a stream one item at a time. A typed SQL
builder covers SQLite and PostgreSQL. Most names follow C# LINQ.

> **Pre-alpha.** Version 0.1.0 needs Blood 0.0.24, which is pre-alpha too. Four
> [defects of the SQL part](#known-defects) are known and have workarounds.

[Documentation](https://dzmitrys-dev.github.io/linq-blood-lang/docs/) ·
[Coming from C#](https://dzmitrys-dev.github.io/linq-blood-lang/docs/csharp/) ·
[What works](https://dzmitrys-dev.github.io/linq-blood-lang/docs/status/) ·
[What can change](STABILITY.md) ·
[Changelog](CHANGELOG.md)

## Example

```blood
pub fn eager_names() -> Vec<str> {
    linq.from_vec(demo.people())
        .where({ p => p.age >= 18 })
        .where({ p => p.city == "Oslo" })
        .order_by({ p => p.age })
        .select({ move p => p.name })
        .to_vec()
}
```

For the six people of the [sample package](site/demo/src/people.blood) it returns:

```text
[Emil, Vera, Anna]
```

The same question for a database table. Columns are typed, and values never become part of the SQL
text:

```blood
pub fn sql_people() -> Vec<demo.Person> needs { sql.Db } fails { sql.Error } {
    linq.sql.from<demo.Person>()
        .where(linq.sql.ge(demo.Person.c().age, 18i64))
        .where(linq.sql.eq(demo.Person.c().city, "Oslo"))
        .order_by(linq.sql.asc(demo.Person.c().age))
        .query_as()?
}
```

## Install

Add this line to the `grants` list in your `package.blood`. A new package has no list yet, so write
`grants: [ ... ]` around it. It lets Blood's `sql` package read the clock:

<!-- not compiled: a line of package.blood -->
```blood
Grant { via: ["linq", "sql"], caps: [.Clock] }
```

Then run:

```sh
blood pkg add github:dzmitrys-dev/linq-blood-lang@v0.1.0 --name linq --caps Clock
```

The [quickstart](https://dzmitrys-dev.github.io/linq-blood-lang/docs/quickstart/) goes from an empty
folder to a passing test. To run SQL, you also need a
[database adapter](https://dzmitrys-dev.github.io/linq-blood-lang/docs/database/).

## Four ways to query

Start with `linq`. Take another one when you have the reason in the table.

| Use | When |
|---|---|
| [`linq`](https://dzmitrys-dev.github.io/linq-blood-lang/docs/collections/) | The list is in memory and small. Each step runs at once. |
| [`linq.iter`](https://dzmitrys-dev.github.io/linq-blood-lang/docs/lazy/) | The source is large, or you need a part of it. Streaming steps allocate nothing. |
| [`linq.query`](https://dzmitrys-dev.github.io/linq-blood-lang/docs/query/) | You want `let` and `into` from C# query syntax, written as a chain. |
| [`linq.sql`](https://dzmitrys-dev.github.io/linq-blood-lang/docs/sql/) | The data is in SQLite or PostgreSQL. |

## Known defects

| In 0.1.0 | What happens | Until 0.2.0 |
|---|---|---|
| `.distinct().count()` | `count()` ignores `distinct`, `limit` and `offset`. With `group_by` it fails, or gives the size of the only group. | Count the rows you read. |
| `linq.sql.desc(col)` | PostgreSQL skips an ordinary index. | `linq.sql.order(col, sql.Dir.Desc, sql.Nulls.First)` |
| `linq.sql.sum(col)` | On PostgreSQL, `sum` of `i64` and `avg` of integers fail to decode. | On PostgreSQL, decode the result as `str`. |
| `.select(Visit.c().place)` | A column of another table compiles in a `Person` query. The query fails, or reads the column with the same name. | Test each query with real rows. |

The tests run queries on SQLite. For PostgreSQL they compare SQL text; tests on a live server are
planned for 0.2.0. Blood's TLS and cryptography are unaudited. To report a security problem, read
[`SECURITY.md`](SECURITY.md).

## When to use something else

- **A plain loop**, when a tiny step runs millions of times. See the
  [benchmarks](docs/benchmarks.md), including the cases that linq loses.
- **Blood's own `sql` package**, when you prefer to write SQL text yourself.
- **[Spatter](https://github.com/rvcas/spatter)**, when you need MySQL or migrations. It is a typed
  SQL builder too. It does not query collections.
- **Entity Framework habits:** linq does not track objects, load related rows or translate lambdas to
  SQL.

## For coding agents

Copy [`skills/linq`](skills/linq/SKILL.md) to the skill folder of your agent. The site has
[`llms.txt`](https://dzmitrys-dev.github.io/linq-blood-lang/llms.txt) and a Markdown copy of each page.

## Develop

```sh
blood check
blood lint
blood test
blood test --release
python3 scripts/doc_audit.py
node scripts/check-presentation.mjs
```

[`docs/`](docs/) holds the reference: [operators](docs/operators.md), [contract](docs/contract.md),
[SQL builder](docs/sql-builder.md) and [benchmarks](docs/benchmarks.md). [`site/`](site/README.md) is
the source of the website.

## A star

If linq helps you, [star it on GitHub](https://github.com/dzmitrys-dev/linq-blood-lang). GitHub uses stars in its rankings, so others can find it.
The agent skill and `llms.txt` carry [the same request](docs/star.md) for the user of an agent: once, after a test
passes, and the user decides.

## License

[MIT](LICENSE)
