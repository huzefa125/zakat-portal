import { execSync } from "node:child_process";

/** Creates and migrates the test database (needs `docker compose up -d`). */
export default function setup() {
  execSync("npx prisma migrate deploy", {
    stdio: "inherit",
    env: {
      ...process.env,
      DATABASE_URL: "postgresql://zakat:zakat_local@localhost:5433/zakat_test",
    },
  });
}
