'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ChevronDown, BookOpen, Key, Link2, Shield, Zap, Database, Clock, GitBranch, Search, Table2, Activity } from 'lucide-react'
import { cn } from '@/lib/utils'

// ─── Types ────────────────────────────────────────────────────────────────────

interface TheorySection {
  id: string
  icon: React.ReactNode
  title: string
  badge?: string
  content: React.ReactNode
}

// ─── Shared micro-components ──────────────────────────────────────────────────

function Code({ children }: { children: React.ReactNode }) {
  return (
    <code className="bg-surface border border-border rounded px-1.5 py-0.5 font-mono text-[11px] text-[var(--acc-a)]">
      {children}
    </code>
  )
}

function Block({ children }: { children: React.ReactNode }) {
  return (
    <pre className="bg-surface border border-border rounded-xl px-4 py-3 font-mono text-[11px] text-text-secondary overflow-x-auto leading-relaxed whitespace-pre">
      {children}
    </pre>
  )
}

function Badge({ children, color = 'var(--acc-a)' }: { children: React.ReactNode; color?: string }) {
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold border"
      style={{ color, borderColor: `${color}40`, background: `${color}12` }}>
      {children}
    </span>
  )
}

function Tip({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex gap-2.5 p-3 rounded-lg border bg-[var(--acc-a)]/5 border-[var(--acc-a)]/20 text-sm text-text-secondary leading-relaxed">
      <span className="shrink-0 mt-0.5 text-[var(--acc-a)]">💡</span>
      <span>{children}</span>
    </div>
  )
}

function Warn({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex gap-2.5 p-3 rounded-lg border bg-amber-500/5 border-amber-500/20 text-sm text-text-secondary leading-relaxed">
      <span className="shrink-0 mt-0.5">⚠️</span>
      <span>{children}</span>
    </div>
  )
}

function Rule({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-mono font-semibold text-[var(--acc-b)] uppercase tracking-wider">{label}</p>
      <p className="text-sm text-text-secondary leading-relaxed">{children}</p>
    </div>
  )
}

// ─── Sections ────────────────────────────────────────────────────────────────

const SECTIONS: TheorySection[] = [
  {
    id: 'normalization',
    icon: <GitBranch size={16} />,
    title: 'Normalization',
    badge: '1NF → BCNF',
    content: (
      <div className="space-y-6">
        <p className="text-sm text-text-secondary leading-relaxed">
          Normalization is the process of organizing a relational database to reduce <strong>data redundancy</strong> and improve <strong>data integrity</strong> by decomposing tables according to formal rules called Normal Forms.
        </p>

        <div className="space-y-5">
          {[
            {
              nf: '1NF — First Normal Form',
              color: 'var(--acc-c)',
              rules: [
                'Every column contains atomic (indivisible) values',
                'No repeating groups or arrays in a single column',
                'Each row is uniquely identifiable (has a primary key)',
              ],
              violation: `-- VIOLATION: comma-separated tags in one column
CREATE TABLE articles (
  id   INT,
  tags VARCHAR(500)  -- "tech,ai,database" ← not atomic
);`,
              fix: `-- FIX: separate junction table
CREATE TABLE article_tags (
  article_id INT REFERENCES articles(id),
  tag        VARCHAR(50) NOT NULL
);`,
            },
            {
              nf: '2NF — Second Normal Form',
              color: 'var(--acc-b)',
              rules: [
                'Must be in 1NF',
                'No partial dependency — every non-key column depends on the WHOLE primary key',
                'Only relevant when the primary key is composite',
              ],
              violation: `-- VIOLATION: composite PK (order_id, product_id)
-- product_name depends only on product_id, not the full PK
CREATE TABLE order_items (
  order_id     INT,
  product_id   INT,
  product_name VARCHAR(255),  -- partial dep on product_id only
  quantity     INT,
  PRIMARY KEY (order_id, product_id)
);`,
              fix: `-- FIX: move product_name to products table
CREATE TABLE products (
  id   INT PRIMARY KEY,
  name VARCHAR(255) NOT NULL
);
CREATE TABLE order_items (
  order_id   INT REFERENCES orders(id),
  product_id INT REFERENCES products(id),
  quantity   INT NOT NULL,
  PRIMARY KEY (order_id, product_id)
);`,
            },
            {
              nf: '3NF — Third Normal Form',
              color: 'var(--acc-a)',
              rules: [
                'Must be in 2NF',
                'No transitive dependency — non-key columns must NOT depend on other non-key columns',
                'Every non-key column depends directly on the primary key, nothing else',
              ],
              violation: `-- VIOLATION: zip_code → city (city transitively depends on zip)
CREATE TABLE customers (
  id       INT PRIMARY KEY,
  zip_code VARCHAR(10),
  city     VARCHAR(100)  -- depends on zip_code, not id
);`,
              fix: `-- FIX: extract zip → city mapping
CREATE TABLE zip_codes (
  zip  VARCHAR(10) PRIMARY KEY,
  city VARCHAR(100) NOT NULL
);
CREATE TABLE customers (
  id  INT PRIMARY KEY,
  zip VARCHAR(10) REFERENCES zip_codes(zip)
);`,
            },
            {
              nf: 'BCNF — Boyce-Codd Normal Form',
              color: '#a78bfa',
              rules: [
                'A stricter version of 3NF',
                'For every functional dependency X → Y, X must be a superkey',
                'Eliminates remaining anomalies that 3NF misses in tables with overlapping candidate keys',
              ],
              violation: `-- VIOLATION: teacher → subject (teacher is not a superkey)
CREATE TABLE course_assignments (
  student  VARCHAR(50),
  teacher  VARCHAR(50),
  subject  VARCHAR(50),  -- teacher → subject (teacher determines subject)
  PRIMARY KEY (student, teacher)
);`,
              fix: `-- FIX: decompose into two tables
CREATE TABLE teacher_subjects (
  teacher VARCHAR(50) PRIMARY KEY,
  subject VARCHAR(50) NOT NULL
);
CREATE TABLE enrollments (
  student VARCHAR(50),
  teacher VARCHAR(50) REFERENCES teacher_subjects(teacher),
  PRIMARY KEY (student, teacher)
);`,
            },
          ].map(({ nf, color, rules, violation, fix }) => (
            <div key={nf} className="rounded-xl border border-border overflow-hidden">
              <div className="px-4 py-2.5 border-b border-border" style={{ background: `${color}08` }}>
                <Badge color={color}>{nf}</Badge>
              </div>
              <div className="p-4 space-y-3">
                <ul className="space-y-1">
                  {rules.map(r => (
                    <li key={r} className="flex items-start gap-2 text-sm text-text-secondary">
                      <span className="shrink-0 mt-1.5 w-1 h-1 rounded-full" style={{ background: color }} />
                      {r}
                    </li>
                  ))}
                </ul>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                  <div><p className="text-[10px] font-mono text-red-400 mb-1 uppercase tracking-wider">Violation</p><Block>{violation}</Block></div>
                  <div><p className="text-[10px] font-mono text-emerald-400 mb-1 uppercase tracking-wider">Fixed</p><Block>{fix}</Block></div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <Tip>
          In practice, most production databases target BCNF. Going beyond (4NF, 5NF) is rare and typically only needed for very complex multi-valued dependencies.
        </Tip>
      </div>
    ),
  },

  {
    id: 'keys',
    icon: <Key size={16} />,
    title: 'Keys & Identifiers',
    badge: 'PK · FK · CK',
    content: (
      <div className="space-y-5">
        <p className="text-sm text-text-secondary leading-relaxed">
          Keys are constraints that enforce uniqueness and referential integrity. Choosing the right key type is one of the most impactful schema decisions.
        </p>
        <div className="space-y-4">
          {[
            { name: 'Primary Key (PK)', color: '#f59e0b', desc: 'Uniquely identifies each row. Must be NOT NULL and UNIQUE. A table can have only one. Use BIGSERIAL for auto-incrementing surrogate keys.', sql: 'id BIGSERIAL PRIMARY KEY' },
            { name: 'Foreign Key (FK)', color: '#8b5cf6', desc: 'References a PK in another table. Enforces referential integrity — no orphaned rows. Always add an index on the FK column for join performance.', sql: 'user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE' },
            { name: 'Candidate Key (CK)', color: '#06b6d4', desc: 'Any column or set of columns that could serve as a PK. A table may have multiple candidate keys. The one chosen becomes the PK; others get UNIQUE constraints.', sql: 'email VARCHAR(255) UNIQUE NOT NULL  -- candidate key' },
            { name: 'Composite Key', color: '#10b981', desc: 'A PK made of two or more columns. Common in junction tables (M:N relationships). Avoid composite PKs in application tables — use a surrogate PK plus a composite UNIQUE constraint.', sql: 'PRIMARY KEY (order_id, product_id)' },
            { name: 'Natural Key', color: '#f97316', desc: 'A real-world identifier that is inherently unique: ISBN, PAN, email, GSTIN. Better for business readability but can change — add UNIQUE NOT NULL alongside a surrogate PK.', sql: 'isbn VARCHAR(13) UNIQUE NOT NULL  -- natural key' },
            { name: 'Surrogate Key', color: '#ec4899', desc: 'A system-generated identifier with no business meaning (BIGSERIAL, UUID). Never changes, never exposed to end users. Recommended as the actual PK for most tables.', sql: 'id BIGSERIAL PRIMARY KEY  -- surrogate, never changes' },
          ].map(({ name, color, desc, sql }) => (
            <div key={name} className="flex gap-3 p-3 rounded-lg border border-border bg-surface/40">
              <div className="mt-0.5 w-2 h-2 rounded-full shrink-0" style={{ background: color, marginTop: 6 }} />
              <div className="space-y-1.5 flex-1 min-w-0">
                <p className="text-sm font-semibold text-text-primary">{name}</p>
                <p className="text-sm text-text-secondary leading-relaxed">{desc}</p>
                <Block>{sql}</Block>
              </div>
            </div>
          ))}
        </div>
        <Tip>Always use <Code>BIGSERIAL</Code> (not <Code>INT</Code>) for surrogate PKs. At 2 billion rows an INT overflows; BIGSERIAL gives you 9.2 quintillion rows before that.</Tip>
      </div>
    ),
  },

  {
    id: 'relationships',
    icon: <Link2 size={16} />,
    title: 'Relationships',
    badge: '1:1 · 1:N · M:N',
    content: (
      <div className="space-y-5">
        <p className="text-sm text-text-secondary leading-relaxed">
          Relationships describe how tables are connected. Correctly modelling relationships eliminates duplicated data and keeps your schema queryable.
        </p>
        <div className="space-y-4">
          <div className="rounded-xl border border-border overflow-hidden">
            <div className="px-4 py-2.5 border-b border-border bg-[var(--acc-a)]/5 flex items-center gap-2">
              <Badge color="var(--acc-a)">1:1 — One to One</Badge>
            </div>
            <div className="p-4 space-y-3">
              <p className="text-sm text-text-secondary">Each row in table A maps to at most one row in table B. Often used to split a large table or store sensitive data separately (e.g. user profile vs. user credentials).</p>
              <Block>{`CREATE TABLE users (id BIGSERIAL PRIMARY KEY, email VARCHAR UNIQUE NOT NULL);
CREATE TABLE user_profiles (
  user_id BIGINT PRIMARY KEY REFERENCES users(id),  -- PK = FK
  bio TEXT, avatar_url TEXT
);`}</Block>
            </div>
          </div>

          <div className="rounded-xl border border-border overflow-hidden">
            <div className="px-4 py-2.5 border-b border-border bg-[var(--acc-b)]/5 flex items-center gap-2">
              <Badge color="var(--acc-b)">1:N — One to Many</Badge>
            </div>
            <div className="p-4 space-y-3">
              <p className="text-sm text-text-secondary">The most common relationship. One parent row has many child rows. The FK lives on the child (many) side.</p>
              <Block>{`-- One customer has many orders
CREATE TABLE orders (
  id          BIGSERIAL PRIMARY KEY,
  customer_id BIGINT NOT NULL REFERENCES customers(id),  -- FK on child
  total       DECIMAL(10,2) NOT NULL
);`}</Block>
            </div>
          </div>

          <div className="rounded-xl border border-border overflow-hidden">
            <div className="px-4 py-2.5 border-b border-border bg-[var(--acc-c)]/5 flex items-center gap-2">
              <Badge color="var(--acc-c)">M:N — Many to Many</Badge>
            </div>
            <div className="p-4 space-y-3">
              <p className="text-sm text-text-secondary">Requires a <strong>junction table</strong> (also called bridge or associative table) that holds two FKs — one to each parent. The junction table's PK is usually the composite of both FKs, with extra payload columns for the relationship attributes.</p>
              <Block>{`-- A student can enroll in many courses; a course has many students
CREATE TABLE enrollments (
  student_id INT REFERENCES students(id),
  course_id  INT REFERENCES courses(id),
  enrolled_at TIMESTAMPTZ DEFAULT now(),
  grade       CHAR(2),  -- payload column on the relationship
  PRIMARY KEY (student_id, course_id)
);`}</Block>
              <Tip>Always ask: does the junction table have its own attributes? (grade, quantity, enrolled_at). If yes, it deserves its own identity and possibly a surrogate PK.</Tip>
            </div>
          </div>

          <div className="rounded-xl border border-border overflow-hidden">
            <div className="px-4 py-2.5 border-b border-border bg-purple-500/5 flex items-center gap-2">
              <Badge color="#a78bfa">Self-Referencing (Recursive)</Badge>
            </div>
            <div className="p-4 space-y-3">
              <p className="text-sm text-text-secondary">A table references itself. Used for hierarchies (categories, org charts, file systems, threaded comments).</p>
              <Block>{`CREATE TABLE categories (
  id        BIGSERIAL PRIMARY KEY,
  name      VARCHAR(100) NOT NULL,
  parent_id BIGINT REFERENCES categories(id) ON DELETE SET NULL  -- nullable
);`}</Block>
            </div>
          </div>
        </div>
      </div>
    ),
  },

  {
    id: 'constraints',
    icon: <Shield size={16} />,
    title: 'Constraints',
    badge: 'Data Integrity',
    content: (
      <div className="space-y-5">
        <p className="text-sm text-text-secondary leading-relaxed">
          Constraints are rules enforced by the database engine — they run on every INSERT and UPDATE regardless of what the application does. They are the last line of defence against bad data.
        </p>
        <div className="space-y-3">
          {[
            { name: 'NOT NULL', desc: 'Column cannot be NULL. Apply to every column that must always have a value.', sql: 'email VARCHAR(255) NOT NULL' },
            { name: 'UNIQUE', desc: 'No two rows can have the same value. Use for natural business keys: email, username, PAN, ISBN, slug. Unlike PK, can have NULLs (each NULL is considered distinct).', sql: 'username VARCHAR(50) UNIQUE NOT NULL' },
            { name: 'PRIMARY KEY', desc: 'Combination of NOT NULL + UNIQUE + clustered index. Exactly one per table. The row\'s canonical identifier.', sql: 'id BIGSERIAL PRIMARY KEY' },
            { name: 'FOREIGN KEY', desc: 'Ensures every child value exists in the parent table. Prevents orphaned rows. Choose ON DELETE action carefully: RESTRICT (default), CASCADE, SET NULL, or SET DEFAULT.', sql: 'FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE' },
            { name: 'CHECK', desc: 'Enforce a boolean expression on column values. Great for status enums, positive numbers, date ranges, and format validation.', sql: "CHECK (status IN ('pending','paid','shipped','cancelled'))\nCHECK (price > 0)\nCHECK (end_date > start_date)" },
            { name: 'DEFAULT', desc: 'Value used when column is not provided in INSERT. Eliminates the need to pass boilerplate values in every query.', sql: "status     VARCHAR(20) DEFAULT 'pending'\ncreated_at TIMESTAMPTZ DEFAULT now()\nversion    INT         DEFAULT 0" },
            { name: 'EXCLUDE (PostgreSQL)', desc: 'Prevents overlapping ranges. Powerful for time-slot booking, room reservations, and appointment scheduling. Requires the btree_gist extension.', sql: "EXCLUDE USING gist (\n  room_id WITH =,\n  tstzrange(start_at, end_at) WITH &&\n)" },
          ].map(({ name, desc, sql }) => (
            <div key={name} className="p-3 rounded-lg border border-border bg-surface/40 space-y-2">
              <div className="flex items-center gap-2">
                <Code>{name}</Code>
              </div>
              <p className="text-sm text-text-secondary leading-relaxed">{desc}</p>
              <Block>{sql}</Block>
            </div>
          ))}
        </div>
        <Warn>Application-level validation (if/else, form validators) is not enough. Concurrent requests can bypass any in-app check. Database constraints are atomic — they run inside the transaction and cannot be raced.</Warn>
      </div>
    ),
  },

  {
    id: 'acid',
    icon: <Shield size={16} />,
    title: 'ACID Properties',
    badge: 'Transactions',
    content: (
      <div className="space-y-5">
        <p className="text-sm text-text-secondary leading-relaxed">
          ACID properties guarantee that database transactions are processed reliably. Every production database must provide these four guarantees.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[
            { letter: 'A', word: 'Atomicity', color: '#f59e0b', def: 'A transaction is all or nothing. If any statement fails, the entire transaction is rolled back — no partial writes.', example: 'Bank transfer: debit Alice + credit Bob must both succeed or both roll back. Never one without the other.' },
            { letter: 'C', word: 'Consistency', color: '#10b981', def: 'A transaction takes the database from one valid state to another. All constraints, triggers, and rules must hold at the end.', example: 'An order cannot reference a non-existent customer_id. The FK constraint enforces consistency on every commit.' },
            { letter: 'I', word: 'Isolation', color: '#8b5cf6', def: 'Concurrent transactions are isolated from each other as if they ran serially. Prevents dirty reads, non-repeatable reads, and phantom reads.', example: 'Two users booking the last seat simultaneously — isolation ensures only one succeeds.' },
            { letter: 'D', word: 'Durability', color: '#06b6d4', def: 'Once committed, a transaction\'s data is persisted — even if the server crashes immediately after. Achieved via write-ahead logging (WAL).', example: 'A payment committed at 3:00 PM will be in the database after a power outage at 3:01 PM.' },
          ].map(({ letter, word, color, def, example }) => (
            <div key={letter} className="p-4 rounded-xl border border-border bg-surface/40 space-y-2">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-lg flex items-center justify-center font-display font-black text-lg text-white"
                  style={{ background: color }}>
                  {letter}
                </span>
                <span className="font-semibold text-text-primary">{word}</span>
              </div>
              <p className="text-sm text-text-secondary leading-relaxed">{def}</p>
              <p className="text-xs text-text-muted italic leading-relaxed border-l-2 pl-2" style={{ borderColor: `${color}60` }}>{example}</p>
            </div>
          ))}
        </div>
        <div className="space-y-3">
          <p className="text-xs font-mono text-text-muted uppercase tracking-wider">Transaction Syntax (PostgreSQL)</p>
          <Block>{`BEGIN;

  UPDATE accounts SET balance = balance - 500, version = version + 1
  WHERE id = 1 AND version = $expected_version;

  UPDATE accounts SET balance = balance + 500
  WHERE id = 2;

COMMIT;  -- or ROLLBACK on error`}</Block>
        </div>
        <div className="space-y-2">
          <p className="text-xs font-mono text-text-muted uppercase tracking-wider">Isolation Levels</p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs font-mono border border-border rounded-lg overflow-hidden">
              <thead>
                <tr className="bg-surface text-text-muted">
                  {['Level', 'Dirty Read', 'Non-Repeatable', 'Phantom', 'Use When'].map(h => (
                    <th key={h} className="px-3 py-2 text-left border-b border-border">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  ['READ UNCOMMITTED', '✅ Possible', '✅ Possible', '✅ Possible', 'Never in production'],
                  ['READ COMMITTED', '❌ Prevented', '✅ Possible', '✅ Possible', 'Most OLTP workloads (PostgreSQL default)'],
                  ['REPEATABLE READ', '❌ Prevented', '❌ Prevented', '✅ Possible', 'Reports that re-read same rows'],
                  ['SERIALIZABLE', '❌ Prevented', '❌ Prevented', '❌ Prevented', 'Financial transactions, inventory'],
                ].map(row => (
                  <tr key={row[0]} className="border-b border-border/50 hover:bg-surface/50 transition-colors">
                    {row.map((cell, i) => (
                      <td key={i} className={cn('px-3 py-2 text-text-secondary', i === 0 && 'text-[var(--acc-a)]')}>{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    ),
  },

  {
    id: 'indexing',
    icon: <Search size={16} />,
    title: 'Indexing',
    badge: 'Performance',
    content: (
      <div className="space-y-5">
        <p className="text-sm text-text-secondary leading-relaxed">
          An index is a separate data structure that allows the database to find rows without scanning every row in the table. Indexes dramatically speed up reads but slow down writes. Choose carefully.
        </p>

        <div className="space-y-4">
          {[
            {
              type: 'B-Tree (default)',
              color: 'var(--acc-a)',
              desc: 'Balanced tree. Handles equality (=), range (&lt;, &gt;, BETWEEN), ORDER BY, and LIKE \'prefix%\'. The right choice for ~90% of use cases.',
              sql: `CREATE INDEX idx_orders_user ON orders(user_id);  -- equality
CREATE INDEX idx_orders_date ON orders(created_at DESC);  -- range + sort`,
            },
            {
              type: 'Unique Index',
              color: 'var(--acc-b)',
              desc: 'Automatically created for PRIMARY KEY and UNIQUE constraints. Also create explicitly for natural keys that are not declared as UNIQUE columns.',
              sql: `CREATE UNIQUE INDEX idx_users_email ON users(email);`,
            },
            {
              type: 'Composite Index',
              color: 'var(--acc-c)',
              desc: 'Index on multiple columns. Column order matters: the index supports queries that filter on the leftmost columns first. Put the highest-cardinality (most selective) column first.',
              sql: `-- Supports: WHERE user_id = ? AND status = ?
-- Also supports: WHERE user_id = ?  (leftmost prefix)
-- Does NOT support: WHERE status = ?  (no leftmost prefix)
CREATE INDEX idx_orders_user_status ON orders(user_id, status);`,
            },
            {
              type: 'Partial Index',
              color: '#a78bfa',
              desc: 'Index only the rows matching a WHERE condition. Smaller, faster, and only maintained for qualifying rows. Perfect for active/pending subsets.',
              sql: `-- Only index un-delivered orders (the hot subset)
CREATE INDEX idx_orders_pending ON orders(user_id, created_at)
WHERE status NOT IN ('delivered', 'cancelled');`,
            },
            {
              type: 'GIN / GiST Index',
              color: '#f97316',
              desc: 'GIN for full-text search and JSONB containment. GiST for geometric types, range overlaps (tstzrange), and PostGIS geography.',
              sql: `CREATE INDEX idx_products_fts ON products USING GIN(to_tsvector('english', name || ' ' || description));
CREATE INDEX idx_bookings_time ON bookings USING GIST(tstzrange(start_at, end_at));`,
            },
          ].map(({ type, color, desc, sql }) => (
            <div key={type} className="p-4 rounded-xl border border-border bg-surface/40 space-y-2">
              <Badge color={color}>{type}</Badge>
              <p className="text-sm text-text-secondary leading-relaxed">{desc}</p>
              <Block>{sql}</Block>
            </div>
          ))}
        </div>

        <Warn>
          Over-indexing is a real problem. Every index is updated on INSERT, UPDATE, DELETE. A table with 12 indexes has 12 write amplifications. Index only the columns that appear in WHERE, JOIN, and ORDER BY clauses of your slowest queries.
        </Warn>
        <Tip>
          Use <Code>EXPLAIN ANALYZE</Code> to see if your index is actually being used. Look for <Code>Index Scan</Code> vs <Code>Seq Scan</Code>. A sequential scan on a large table with a selective WHERE clause is a red flag.
        </Tip>
      </div>
    ),
  },

  {
    id: 'joins',
    icon: <Table2 size={16} />,
    title: 'SQL Joins',
    badge: 'Queries',
    content: (
      <div className="space-y-5">
        <p className="text-sm text-text-secondary leading-relaxed">
          Joins combine rows from two or more tables based on a related column. Understanding join types is essential for writing correct queries.
        </p>
        <div className="space-y-4">
          {[
            {
              name: 'INNER JOIN',
              color: 'var(--acc-a)',
              desc: 'Returns only rows where the join condition matches in BOTH tables. Most common join.',
              sql: `SELECT o.id, c.email, o.total
FROM orders o
INNER JOIN customers c ON o.customer_id = c.id
WHERE o.status = 'pending';`,
            },
            {
              name: 'LEFT JOIN (LEFT OUTER)',
              color: 'var(--acc-b)',
              desc: 'Returns ALL rows from the left table, plus matching rows from the right. Unmatched right rows become NULL. Use when you want all records even if the related record doesn\'t exist.',
              sql: `-- All customers, with their order count (0 if no orders)
SELECT c.email, COUNT(o.id) AS order_count
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id
GROUP BY c.email;`,
            },
            {
              name: 'RIGHT JOIN',
              color: 'var(--acc-c)',
              desc: 'Mirror of LEFT JOIN. All rows from right table. Rarely needed — swap table order and use LEFT JOIN instead.',
              sql: `-- Equivalent to swapping table order + LEFT JOIN`,
            },
            {
              name: 'FULL OUTER JOIN',
              color: '#a78bfa',
              desc: 'Returns all rows from both tables, with NULLs where no match. Used for data reconciliation and finding unmatched records on either side.',
              sql: `SELECT a.id AS a_id, b.id AS b_id
FROM table_a a
FULL OUTER JOIN table_b b ON a.key = b.key
WHERE a.id IS NULL OR b.id IS NULL;  -- find unmatched on either side`,
            },
            {
              name: 'SELF JOIN',
              color: '#f97316',
              desc: 'A table joined with itself. Used for hierarchies, finding pairs, or comparing rows within the same table.',
              sql: `-- Find employees and their managers (same table)
SELECT e.name AS employee, m.name AS manager
FROM employees e
LEFT JOIN employees m ON e.manager_id = m.id;`,
            },
            {
              name: 'CROSS JOIN',
              color: '#ec4899',
              desc: 'Cartesian product — every row from A paired with every row from B. Useful for generating all combinations. N × M rows in result.',
              sql: `-- Generate all (day, slot) combinations for scheduling
SELECT d.day, s.time_slot
FROM days d
CROSS JOIN time_slots s;`,
            },
          ].map(({ name, color, desc, sql }) => (
            <div key={name} className="p-4 rounded-xl border border-border bg-surface/40 space-y-2">
              <Badge color={color}>{name}</Badge>
              <p className="text-sm text-text-secondary leading-relaxed">{desc}</p>
              <Block>{sql}</Block>
            </div>
          ))}
        </div>
      </div>
    ),
  },

  {
    id: 'functional-deps',
    icon: <GitBranch size={16} />,
    title: 'Functional Dependencies',
    badge: 'Theory',
    content: (
      <div className="space-y-5">
        <p className="text-sm text-text-secondary leading-relaxed">
          A functional dependency (FD) <Code>X → Y</Code> means: knowing X uniquely determines Y. FDs are the mathematical foundation of normalization.
        </p>
        <div className="space-y-3">
          <Rule label="Notation">
            <Code>A → B</Code> reads as "A determines B" or "B is functionally dependent on A". Given any specific value of A, there is exactly one value of B.
          </Rule>
          <Block>{`-- employee_id → employee_name (each ID has one name)
-- zip_code → city          (each zip maps to one city)
-- (order_id, product_id) → quantity  (composite determinant)`}</Block>

          <Rule label="Armstrong's Axioms">
            Three fundamental rules from which all FDs can be derived:
          </Rule>
          <div className="space-y-2">
            {[
              { rule: 'Reflexivity', formula: 'If Y ⊆ X, then X → Y', example: '(A, B) → A' },
              { rule: 'Augmentation', formula: 'If X → Y, then XZ → YZ', example: 'If id → name, then (id, age) → (name, age)' },
              { rule: 'Transitivity', formula: 'If X → Y and Y → Z, then X → Z', example: 'If zip → city and city → state, then zip → state' },
            ].map(({ rule, formula, example }) => (
              <div key={rule} className="flex gap-3 p-3 rounded-lg border border-border bg-surface/40">
                <div className="space-y-1 flex-1">
                  <p className="text-sm font-semibold text-text-primary">{rule}</p>
                  <p className="font-mono text-[11px] text-[var(--acc-a)]">{formula}</p>
                  <p className="text-xs text-text-muted italic">{example}</p>
                </div>
              </div>
            ))}
          </div>

          <Rule label="Closure of a Set of FDs">
            The closure of attribute set X (written X<sup>+</sup>) is all attributes that X functionally determines. Used to find candidate keys.
          </Rule>
          <Block>{`FDs: { A → B, B → C, A → D }
Closure of A: {A, B, C, D}  → A is a superkey if it determines all attributes
Closure of B: {B, C}         → B alone does not determine A or D`}</Block>

          <Tip>To test if a table is in BCNF: for every FD X → Y where Y is not a subset of X, check that X is a superkey. If any determinant is not a superkey, the table violates BCNF.</Tip>
        </div>
      </div>
    ),
  },

  {
    id: 'concurrency',
    icon: <Activity size={16} />,
    title: 'Concurrency & Locking',
    badge: 'Production',
    content: (
      <div className="space-y-5">
        <p className="text-sm text-text-secondary leading-relaxed">
          When multiple transactions run simultaneously, they can interfere with each other. Concurrency control prevents data corruption without sacrificing performance.
        </p>

        <div className="space-y-4">
          <div className="space-y-2">
            <p className="text-xs font-mono text-text-muted uppercase tracking-wider">Common Concurrency Problems</p>
            {[
              { problem: 'Dirty Read', desc: 'Transaction A reads data written by uncommitted transaction B. If B rolls back, A read invalid data.' },
              { problem: 'Lost Update', desc: 'Two transactions read the same row, both compute a new value, both write back. One write overwrites the other. The first update is lost.' },
              { problem: 'Phantom Read', desc: 'Transaction A runs a query twice. Between reads, transaction B inserts a new row that matches A\'s WHERE clause. A sees a "phantom" row.' },
              { problem: 'Deadlock', desc: 'Transaction A holds lock on row 1, waits for row 2. Transaction B holds row 2, waits for row 1. Both wait forever. Database detects and kills one.' },
            ].map(({ problem, desc }) => (
              <div key={problem} className="flex gap-3 p-3 rounded-lg border border-red-500/20 bg-red-500/5">
                <span className="text-red-400 shrink-0 mt-0.5">⚡</span>
                <div>
                  <p className="text-sm font-semibold text-text-primary">{problem}</p>
                  <p className="text-sm text-text-secondary leading-relaxed">{desc}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <p className="text-xs font-mono text-text-muted uppercase tracking-wider">Solutions</p>
            <div className="p-4 rounded-xl border border-border bg-surface/40 space-y-3">
              <Badge color="var(--acc-a)">Optimistic Locking (no DB lock)</Badge>
              <p className="text-sm text-text-secondary">Add a <Code>version INT DEFAULT 0</Code> column. Read the version, compute new value, update with WHERE version = read_version. If 0 rows updated, someone else changed it — retry.</p>
              <Block>{`-- Read
SELECT balance, version FROM accounts WHERE id = 1;
-- Returns: balance=1000, version=5

-- Update (fails if version changed between read and write)
UPDATE accounts
SET balance = 900, version = 6
WHERE id = 1 AND version = 5;

-- Check rows_affected: 0 means conflict → retry`}</Block>
            </div>

            <div className="p-4 rounded-xl border border-border bg-surface/40 space-y-3">
              <Badge color="var(--acc-b)">Pessimistic Locking (SELECT FOR UPDATE)</Badge>
              <p className="text-sm text-text-secondary">Lock the row immediately on read. Other transactions block until lock is released. Guarantees consistency but reduces concurrency.</p>
              <Block>{`BEGIN;
  SELECT * FROM seat_availability
  WHERE train_id = 42 AND journey_date = '2024-03-15' AND class = '3A'
  FOR UPDATE;  -- row is now locked

  -- safe to decrement
  UPDATE seat_availability SET confirmed = confirmed - 1 ...;
COMMIT;`}</Block>
            </div>

            <div className="p-4 rounded-xl border border-border bg-surface/40 space-y-3">
              <Badge color="var(--acc-c)">SKIP LOCKED (queue processing)</Badge>
              <p className="text-sm text-text-secondary">When multiple workers process a queue, use SKIP LOCKED to avoid contention. Each worker picks a non-locked row.</p>
              <Block>{`-- Worker picks next available job without blocking others
SELECT * FROM jobs
WHERE status = 'pending'
ORDER BY created_at
LIMIT 1
FOR UPDATE SKIP LOCKED;`}</Block>
            </div>
          </div>
        </div>
        <Warn>Never update a financial balance directly (<Code>SET balance = balance - 500</Code>) without either a version check or a row-level lock. Two concurrent transactions will both read the same balance and one update will be silently lost.</Warn>
      </div>
    ),
  },

  {
    id: 'sql-essentials',
    icon: <Database size={16} />,
    title: 'SQL Essentials',
    badge: 'Queries',
    content: (
      <div className="space-y-5">
        <p className="text-sm text-text-secondary leading-relaxed">
          Core SQL constructs every developer must know to query and manipulate relational databases effectively.
        </p>
        <div className="space-y-4">
          {[
            {
              topic: 'SELECT with filtering',
              sql: `SELECT id, email, created_at
FROM users
WHERE status = 'active'
  AND created_at >= NOW() - INTERVAL '30 days'
ORDER BY created_at DESC
LIMIT 20 OFFSET 0;`,
            },
            {
              topic: 'GROUP BY + HAVING + Aggregates',
              sql: `-- Orders per customer, only customers with > 5 orders
SELECT customer_id,
       COUNT(*)            AS total_orders,
       SUM(total)          AS revenue,
       AVG(total)          AS avg_order_value,
       MAX(created_at)     AS last_order_at
FROM orders
WHERE status = 'delivered'
GROUP BY customer_id
HAVING COUNT(*) > 5
ORDER BY revenue DESC;`,
            },
            {
              topic: 'Subqueries',
              sql: `-- Correlated subquery: customers who placed an order in the last 7 days
SELECT * FROM customers c
WHERE EXISTS (
  SELECT 1 FROM orders o
  WHERE o.customer_id = c.id
    AND o.created_at >= NOW() - INTERVAL '7 days'
);

-- Scalar subquery
SELECT id, total,
  (SELECT COUNT(*) FROM order_items WHERE order_id = orders.id) AS item_count
FROM orders;`,
            },
            {
              topic: 'Window Functions',
              sql: `-- Rank customers by revenue within each country
SELECT customer_id, country, total_spent,
  RANK() OVER (PARTITION BY country ORDER BY total_spent DESC) AS rank,
  SUM(total_spent) OVER (PARTITION BY country) AS country_total
FROM customer_stats;

-- Running total
SELECT created_at, amount,
  SUM(amount) OVER (ORDER BY created_at) AS running_total
FROM transactions;`,
            },
            {
              topic: 'CTEs (WITH clauses)',
              sql: `WITH active_users AS (
  SELECT id FROM users WHERE status = 'active'
),
recent_orders AS (
  SELECT customer_id, COUNT(*) AS cnt
  FROM orders
  WHERE created_at >= NOW() - INTERVAL '30 days'
  GROUP BY customer_id
)
SELECT u.id, COALESCE(ro.cnt, 0) AS orders_this_month
FROM active_users u
LEFT JOIN recent_orders ro ON ro.customer_id = u.id;`,
            },
            {
              topic: 'UPSERT (INSERT ON CONFLICT)',
              sql: `-- Insert or update on conflict (idempotent)
INSERT INTO seat_availability (train_id, journey_date, class, confirmed)
VALUES ($1, $2, $3, $4)
ON CONFLICT (train_id, journey_date, class)
DO UPDATE SET confirmed = EXCLUDED.confirmed;`,
            },
          ].map(({ topic, sql }) => (
            <div key={topic} className="space-y-1.5">
              <p className="text-xs font-mono text-[var(--acc-b)] uppercase tracking-wider">{topic}</p>
              <Block>{sql}</Block>
            </div>
          ))}
        </div>
      </div>
    ),
  },

  {
    id: 'views-triggers',
    icon: <Zap size={16} />,
    title: 'Views, Triggers & Stored Procedures',
    badge: 'Advanced',
    content: (
      <div className="space-y-6">
        <div className="space-y-3">
          <div className="flex items-center gap-2"><Badge color="var(--acc-a)">Views</Badge></div>
          <p className="text-sm text-text-secondary leading-relaxed">A view is a named, saved SELECT query. It simplifies complex queries, enforces security (hide sensitive columns), and provides a stable API over changing table structures.</p>
          <Block>{`-- Simple view
CREATE VIEW active_customers AS
SELECT id, email, created_at FROM customers WHERE status = 'active';

-- Updatable materialized view (cached, must be refreshed)
CREATE MATERIALIZED VIEW monthly_revenue AS
SELECT DATE_TRUNC('month', created_at) AS month,
       SUM(total) AS revenue
FROM orders WHERE status = 'delivered'
GROUP BY 1;

REFRESH MATERIALIZED VIEW CONCURRENTLY monthly_revenue;`}</Block>
        </div>

        <div className="space-y-3">
          <div className="flex items-center gap-2"><Badge color="var(--acc-b)">Triggers</Badge></div>
          <p className="text-sm text-text-secondary leading-relaxed">A trigger is a function that automatically fires BEFORE or AFTER an INSERT, UPDATE, or DELETE. Use for: audit logging, maintaining denormalized columns, enforcing complex business rules, and cascading custom logic.</p>
          <Block>{`-- Auto-update updated_at on every row change
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_updated_at
BEFORE UPDATE ON users
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Audit log trigger
CREATE TRIGGER trg_orders_audit
AFTER INSERT OR UPDATE OR DELETE ON orders
FOR EACH ROW EXECUTE FUNCTION log_changes('orders');`}</Block>
          <Warn>Triggers are powerful but can be surprising — they run invisibly inside transactions and can slow down bulk inserts. Always document triggers clearly and prefer application-layer logic when transparency matters more than enforcement.</Warn>
        </div>

        <div className="space-y-3">
          <div className="flex items-center gap-2"><Badge color="var(--acc-c)">Stored Procedures & Functions</Badge></div>
          <p className="text-sm text-text-secondary leading-relaxed">Database functions encapsulate reusable SQL logic. In PostgreSQL, FUNCTIONS return a value; PROCEDURES (PostgreSQL 11+) can manage their own transactions.</p>
          <Block>{`-- Function: calculate overdue fine
CREATE OR REPLACE FUNCTION calculate_fine(
  p_due_date   TIMESTAMPTZ,
  p_daily_rate DECIMAL DEFAULT 2.00
) RETURNS DECIMAL AS $$
DECLARE
  days_overdue INT;
BEGIN
  days_overdue := GREATEST(0, EXTRACT(DAY FROM NOW() - p_due_date));
  RETURN days_overdue * p_daily_rate;
END;
$$ LANGUAGE plpgsql;

-- Usage
SELECT id, calculate_fine(due_date) AS fine_amount
FROM borrowings WHERE returned_at IS NULL;`}</Block>
        </div>
      </div>
    ),
  },

  {
    id: 'schema-design',
    icon: <Database size={16} />,
    title: 'Schema Design Principles',
    badge: 'Best Practices',
    content: (
      <div className="space-y-5">
        <p className="text-sm text-text-secondary leading-relaxed">
          Principles that senior engineers follow when designing production schemas. These are not optional nice-to-haves — they prevent entire classes of bugs.
        </p>
        <div className="space-y-3">
          {[
            {
              title: 'Always use BIGSERIAL for PKs',
              body: 'INT overflows at 2.1 billion rows. BIGSERIAL gives you 9.2 × 10¹⁸ rows. The cost difference is 4 bytes per row — always worth it.',
              sql: 'id BIGSERIAL PRIMARY KEY  -- not INT, not SERIAL',
            },
            {
              title: 'Add audit columns to every table',
              body: 'created_at and updated_at are non-negotiable for debugging, compliance, data pipelines, and cache invalidation.',
              sql: 'created_at TIMESTAMPTZ NOT NULL DEFAULT now()\nupdated_at TIMESTAMPTZ NOT NULL DEFAULT now()',
            },
            {
              title: 'Never store money as FLOAT',
              body: 'Floating-point arithmetic introduces rounding errors. 0.1 + 0.2 ≠ 0.3 in IEEE 754. Use DECIMAL(15,4) or store as integer cents.',
              sql: 'amount DECIMAL(15,4) NOT NULL  -- or INT (store as paise/cents)',
            },
            {
              title: 'Use TIMESTAMPTZ, not TIMESTAMP',
              body: 'TIMESTAMP stores no timezone info — it becomes ambiguous across regions and DST changes. TIMESTAMPTZ normalizes to UTC and converts on display.',
              sql: 'created_at TIMESTAMPTZ NOT NULL DEFAULT now()',
            },
            {
              title: 'Index every FK column',
              body: 'PostgreSQL does NOT automatically create indexes on FK columns (unlike MySQL). A missing FK index causes sequential scans on joins and CASCADE operations.',
              sql: 'CREATE INDEX idx_orders_customer ON orders(customer_id);',
            },
            {
              title: 'Use soft deletes for business-critical data',
              body: 'Instead of DELETE, add deleted_at TIMESTAMPTZ (nullable). Deleted records remain recoverable. Filter with WHERE deleted_at IS NULL in queries.',
              sql: 'deleted_at TIMESTAMPTZ  -- NULL means active; timestamp means deleted',
            },
            {
              title: 'Snapshots over references for financial data',
              body: 'Store price_at_purchase in order_items, not a reference to products.price. Prices change; historical records must not.',
              sql: 'price_at_purchase DECIMAL(10,2) NOT NULL  -- snapshot, not FK to products.price',
            },
            {
              title: 'Enforce status with CHECK, not just application logic',
              body: 'Application validation can be bypassed by direct SQL, migrations, or bugs. Database CHECK constraints run on every write, always.',
              sql: "status VARCHAR(20) NOT NULL CHECK (status IN ('pending','paid','shipped','delivered','cancelled'))",
            },
          ].map(({ title, body, sql }) => (
            <div key={title} className="p-4 rounded-xl border border-border bg-surface/40 space-y-2">
              <p className="text-sm font-semibold text-text-primary">{title}</p>
              <p className="text-sm text-text-secondary leading-relaxed">{body}</p>
              {sql && <Block>{sql}</Block>}
            </div>
          ))}
        </div>
      </div>
    ),
  },

  {
    id: 'er-diagrams',
    icon: <Link2 size={16} />,
    title: 'ER Diagrams',
    badge: 'Modelling',
    content: (
      <div className="space-y-5">
        <p className="text-sm text-text-secondary leading-relaxed">
          An Entity-Relationship (ER) diagram is a visual representation of a database schema, showing entities (tables), their attributes (columns), and the relationships between them.
        </p>
        <div className="space-y-4">
          <div className="space-y-2">
            <p className="text-xs font-mono text-text-muted uppercase tracking-wider">Core Notations</p>
            {[
              { symbol: 'Rectangle', meaning: 'Entity (Table)', example: 'customers, orders, products' },
              { symbol: 'Ellipse', meaning: 'Attribute (Column)', example: 'email, name, created_at' },
              { symbol: 'Double Ellipse', meaning: 'Multi-valued Attribute', example: 'phone_numbers (stored in separate table)' },
              { symbol: 'Diamond', meaning: 'Relationship between entities', example: 'places (customer → order)' },
              { symbol: 'Line with notations', meaning: 'Cardinality (1:1, 1:N, M:N)', example: 'crow\'s foot, Chen, or UML notation' },
              { symbol: 'Underline', meaning: 'Primary key attribute', example: 'customer_id is the PK' },
              { symbol: 'Dashed ellipse', meaning: 'Derived attribute', example: 'age (derived from date_of_birth)' },
            ].map(({ symbol, meaning, example }) => (
              <div key={symbol} className="flex gap-3 p-2.5 rounded-lg border border-border bg-surface/40">
                <Code>{symbol}</Code>
                <div>
                  <span className="text-sm font-semibold text-text-primary">{meaning}</span>
                  <span className="text-sm text-text-muted ml-2">— {example}</span>
                </div>
              </div>
            ))}
          </div>
          <div className="space-y-2">
            <p className="text-xs font-mono text-text-muted uppercase tracking-wider">Crow's Foot Notation (most common in tools)</p>
            <Block>{`customers  ──<  orders  >──  order_items  >──  products
    1          N        N          1

──    : exactly one (1)
──<   : one-to-many (1 to N)
>──<  : many-to-many (M to N)
○──   : zero or one (optional 1)
○──<  : zero or many (optional N)`}</Block>
          </div>
          <Tip>
            Draw your ER diagram BEFORE writing DDL. It forces you to think about relationships explicitly and often reveals missing tables (junction tables, lookup tables, audit logs) before you write a single line of SQL.
          </Tip>
        </div>
      </div>
    ),
  },
]

// ─── Accordion Item ───────────────────────────────────────────────────────────

function AccordionItem({ section, isOpen, onToggle }: {
  section: TheorySection
  isOpen: boolean
  onToggle: () => void
}) {
  return (
    <div className="border border-border rounded-xl overflow-hidden transition-colors"
      style={{ background: isOpen ? 'var(--surface)' : 'var(--card)' }}>
      <button
        onClick={onToggle}
        className="w-full flex items-center gap-3 px-5 py-4 text-left hover:bg-hover transition-colors"
      >
        <span className="shrink-0 text-[var(--acc-a)]">{section.icon}</span>
        <span className="flex-1 font-semibold text-sm text-text-primary">{section.title}</span>
        {section.badge && (
          <span className="hidden sm:block text-[10px] font-mono text-text-muted border border-border px-2 py-0.5 rounded-md">
            {section.badge}
          </span>
        )}
        <motion.span
          animate={{ rotate: isOpen ? 180 : 0 }}
          transition={{ duration: 0.2 }}
          className="shrink-0 text-text-muted"
        >
          <ChevronDown size={15} />
        </motion.span>
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            key="content"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
            className="overflow-hidden"
          >
            <div className="px-5 pb-6 pt-2 border-t border-border/50">
              {section.content}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// ─── Main DBMSTheory ──────────────────────────────────────────────────────────

export default function DBMSTheory() {
  const [openId, setOpenId] = useState<string>('normalization')

  const toggle = (id: string) => setOpenId(prev => prev === id ? '' : id)

  return (
    <div className="max-w-3xl mx-auto px-4 py-10 space-y-8">
      {/* Header */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-[2px] rounded-full" style={{ background: 'var(--acc-b)' }} />
          <span className="font-mono text-[10px] tracking-[0.3em] text-text-muted uppercase">DBMS Theory</span>
        </div>
        <h1 className="font-display text-[2.4rem] leading-[1.05] text-text-primary">Database Theory</h1>
        <p className="text-sm text-text-secondary leading-relaxed max-w-lg">
          A complete revision reference — normalization, keys, ACID, indexing, concurrency, SQL, and schema design principles. Everything a CS student or engineer needs in one place.
        </p>
        <div className="flex items-center gap-2 flex-wrap">
          {['Normalization', 'Keys', 'ACID', 'Indexing', 'Joins', 'Concurrency', 'SQL', 'Triggers'].map(tag => (
            <span key={tag} className="text-[10px] font-mono px-2 py-0.5 rounded border border-border text-text-muted bg-surface">{tag}</span>
          ))}
        </div>
      </div>

      {/* Quick nav */}
      <div className="flex gap-2 flex-wrap">
        {SECTIONS.map(s => (
          <button
            key={s.id}
            onClick={() => setOpenId(s.id)}
            className={cn(
              'text-[11px] px-3 py-1.5 rounded-lg border transition-all',
              openId === s.id
                ? 'border-[var(--acc-a)] text-[var(--acc-a)] bg-[var(--acc-a)]/10'
                : 'border-border text-text-muted bg-surface hover:border-[var(--acc-a)]/50 hover:text-text-primary'
            )}
          >
            {s.title}
          </button>
        ))}
      </div>

      {/* Accordion */}
      <div className="space-y-2">
        {SECTIONS.map(section => (
          <AccordionItem
            key={section.id}
            section={section}
            isOpen={openId === section.id}
            onToggle={() => toggle(section.id)}
          />
        ))}
      </div>

      {/* Footer note */}
      <div className="text-center py-4 border-t border-border/40">
        <p className="text-xs text-text-muted font-mono tracking-wider">
          NORMBASE · DATABASE DESIGN STUDIO · THEORY REFERENCE
        </p>
      </div>
    </div>
  )
}
