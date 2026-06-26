# GID-128 Database Storage

Preferred storage is a 16-byte binary column. Text storage is acceptable when binary storage is inconvenient.

## General Rules

- Store canonical `gid_s` bytes as the primary identity.
- Do not store both `gid_s` and `gid_x` unless an application has a specific audit need.
- Generate `gid_x` only at public API boundaries.
- Prefer binary storage for ordering and indexing. Text storage is a fallback for systems where binary storage is inconvenient.

## PostgreSQL

Preferred:

```sql
id BYTEA PRIMARY KEY CHECK (octet_length(id) = 16)
```

Text fallback:

```sql
id CHAR(22) PRIMARY KEY
```

## MySQL / MariaDB

Preferred:

```sql
id BINARY(16) PRIMARY KEY
```

Text fallback:

```sql
id CHAR(22) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY
```

## SQLite

Preferred:

```sql
id BLOB PRIMARY KEY CHECK (length(id) = 16)
```

Text fallback:

```sql
id TEXT PRIMARY KEY CHECK (length(id) = 22)
```

## Notes For Other Databases

- SQL Server / Oracle: prefer fixed 16-byte binary columns.
- MongoDB: store as binary data or canonical 22-character text.
- DynamoDB / Redis: binary or text both work; choose based on application tooling.
- ClickHouse / BigQuery / Snowflake / DuckDB: fixed binary is preferred where available; otherwise use 22-character text.
