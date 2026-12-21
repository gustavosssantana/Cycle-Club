import "dotenv/config";
import { existsSync, copyFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * SEGURANCA.md item A15: script de backup do banco (o servidor é da
 * cliente — precisa de um jeito simples e confiável de fazer backup, sem
 * depender de nenhuma ferramenta além do que já está instalado).
 *
 * - SQLite (`DATABASE_URL="file:..."`, usado em desenvolvimento): copia o
 *   arquivo do banco pra `backups/` com data e hora no nome.
 * - PostgreSQL (`DATABASE_URL="postgresql://..."` ou `"postgres://..."`,
 *   usado em produção): roda `pg_dump` e salva um `.sql` em `backups/`.
 *
 * Restaurar: ver instruções no README ("Backup e restauração").
 */
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const apiRoot = path.resolve(__dirname, "..");
const backupsDir = path.join(apiRoot, "backups");

function timestamp(): string {
  return new Date().toISOString().replace(/[:.]/g, "-");
}

function backupSqlite(databaseUrl: string): void {
  // "file:./dev.db" ou "file:../caminho/banco.db" — relativo à pasta prisma/.
  const relativePath = databaseUrl.replace(/^file:/, "");
  const dbPath = path.resolve(apiRoot, "prisma", relativePath);
  if (!existsSync(dbPath)) {
    throw new Error(`Banco SQLite não encontrado em ${dbPath}.`);
  }

  mkdirSync(backupsDir, { recursive: true });
  const destino = path.join(backupsDir, `backup-${timestamp()}.db`);
  copyFileSync(dbPath, destino);
  console.log(`[backup] Banco SQLite copiado para ${destino}`);
}

function backupPostgres(databaseUrl: string): void {
  mkdirSync(backupsDir, { recursive: true });
  const destino = path.join(backupsDir, `backup-${timestamp()}.sql`);
  // pg_dump lê a conexão da env PGCONNECTION/--dbname — passar a URL direto
  // evita ter que desmontar usuário/senha/host na mão.
  execFileSync("pg_dump", ["--dbname", databaseUrl, "--file", destino], { stdio: "inherit" });
  console.log(`[backup] Dump do PostgreSQL salvo em ${destino}`);
}

function main(): void {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL não está definida (verifique o .env).");

  if (databaseUrl.startsWith("file:")) {
    backupSqlite(databaseUrl);
  } else if (databaseUrl.startsWith("postgres://") || databaseUrl.startsWith("postgresql://")) {
    backupPostgres(databaseUrl);
  } else {
    throw new Error(`DATABASE_URL com esquema não reconhecido: ${databaseUrl.split(":")[0]}:`);
  }
}

main();
