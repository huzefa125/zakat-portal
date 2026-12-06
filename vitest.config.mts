import path from "node:path";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

const database = "postgresql://zakat:zakat_local@localhost:5433/zakat_test";

// Only these two are read from .env, so tests never use real keys or services.
const stripe = loadEnv("test", import.meta.dirname, [
  "STRIPE_TEST_SECRET",
  "STRIPE_API_BASE",
]);

export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: {
    include: ["tests/**/*.test.ts"],
    // One shared database.
    fileParallelism: false,
    globalSetup: "tests/setup.ts",
    env: {
      DATABASE_URL: database,
      // Tests never send real email.
      SMTP_HOST: "",
      ORG_NAME: "Test Org",
      ORG_EIN: "00-0000000",
      // stripe-mock from docker-compose.yml, with its dummy key.
      STRIPE_SECRET_KEY: stripe.STRIPE_TEST_SECRET || "sk_test_123",
      STRIPE_API_BASE: stripe.STRIPE_API_BASE || "127.0.0.1:12111",
    },
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
});
