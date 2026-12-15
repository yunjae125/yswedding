import { readFileSync, writeFileSync } from "node:fs";

const [backupPath, outputPath] = process.argv.slice(2);
if (!backupPath || !outputPath) {
  throw new Error("Usage: node scripts/guestbook-import.mjs BACKUP OUTPUT_SQL");
}

const backup = JSON.parse(readFileSync(backupPath, "utf8"));
if (
  backup.version !== 1 ||
  !Array.isArray(backup.rows) ||
  backup.model_projection?.truncated !== false ||
  backup.model_projection?.next_offset !== null
) {
  throw new Error("Expected a complete, verified guestbook backup");
}

const ids = new Set();
const sqlText = (value) => "CAST(X'" + Buffer.from(value).toString("hex") + "' AS TEXT)";
const sql = backup.rows.map((row) => {
  if (
    !/^[a-f0-9-]{36}$/.test(row.id) ||
    ids.has(row.id) ||
    typeof row.name !== "string" ||
    typeof row.message !== "string" ||
    !/^[a-f0-9]{32}$/.test(row.salt) ||
    !/^[a-f0-9]{64}$/.test(row.hash) ||
    !Number.isSafeInteger(row.created)
  ) {
    throw new Error("Invalid or duplicate guestbook row");
  }

  ids.add(row.id);
  const textValues = [row.id, row.name, row.message, row.salt, row.hash].map(sqlText);
  return `INSERT INTO messages (id, name, message, salt, hash, created)
VALUES (${textValues.join(", ")}, ${row.created}) ON CONFLICT(id) DO NOTHING;`;
});
writeFileSync(outputPath, sql.join("\n") + "\n", { flag: "wx", mode: 0o600 });
console.log(`Prepared ${sql.length} records for import.`);
