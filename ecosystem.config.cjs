// PM2 process list: the web app and one background job worker.
/* eslint-disable @typescript-eslint/no-require-imports -- PM2 loads this file as CommonJS. */
const fs = require("node:fs");
const { parse } = require("dotenv");

const root = "/srv/zakat/current";

// The settings are passed to the apps here, not only inherited from the
// shell: PM2 keeps the environment it first started with, so a changed
// .env would otherwise be ignored until PM2 itself restarted.
const settings = fs.existsSync(`${root}/.env`)
  ? parse(fs.readFileSync(`${root}/.env`))
  : {};

module.exports = {
  apps: [
    {
      name: "zakat-web",
      cwd: root,
      script: "node_modules/next/dist/bin/next",
      // No -H: with a hostname set, Next.js 16.5 turns the proxy's locale
      // rewrite into an absolute localhost URL and "/" redirects to itself.
      // Port 3000 stays closed to the internet by the cloud firewall.
      args: "start -p 3000",
      exec_mode: "cluster",
      instances: Number(process.env.WEB_INSTANCES || 2),
      max_memory_restart: "700M",
      env: { ...settings, NODE_ENV: "production" },
    },
    {
      name: "zakat-worker",
      cwd: root,
      // Compiled at deploy time (npm run build:worker), so no TypeScript is
      // compiled while it runs.
      script: "build/worker.mjs",
      node_args: "--enable-source-maps",
      // One process; fork mode loads the ES module directly.
      exec_mode: "fork",
      instances: 1,
      max_memory_restart: "1G",
      kill_timeout: 30000,
      env: { ...settings, NODE_ENV: "production" },
    },
  ],
};
