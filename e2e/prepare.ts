/**
 * Starts every test run from a clean slate: drops and recreates the test
 * database, applies the migrations and adds a super admin. It only ever
 * touches the database named zakat_e2e.
 */
import { execSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import { hashPassword } from "better-auth/crypto";
import { Client } from "pg";
import { ADMIN, ADMIN_DATABASE_URL, DATABASE_URL, MAIL_PATH } from "./env";

async function main() {
  if (!DATABASE_URL.endsWith("/zakat_e2e")) {
    throw new Error("Refusing to reset a database that is not zakat_e2e.");
  }

  const server = new Client({ connectionString: ADMIN_DATABASE_URL });
  await server.connect();
  await server.query("DROP DATABASE IF EXISTS zakat_e2e WITH (FORCE)");
  await server.query("CREATE DATABASE zakat_e2e");
  await server.end();

  execSync("npx prisma migrate deploy", {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL },
  });

  const db = new Client({ connectionString: DATABASE_URL });
  await db.connect();
  const id = randomUUID();
  await db.query(
    `insert into "User" (id, name, email, "emailVerified", "isSuperAdmin", "updatedAt")
     values ($1, $2, $3, true, true, now())`,
    [id, ADMIN.name, ADMIN.email],
  );
  await db.query(
    `insert into "Account" (id, "userId", "accountId", "providerId", password, "updatedAt")
     values ($1, $2, $2, 'credential', $3, now())`,
    [randomUUID(), id, await hashPassword(ADMIN.password)],
  );
  await db.end();

  fs.rmSync(MAIL_PATH, { recursive: true, force: true });
  console.log("e2e database ready");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
