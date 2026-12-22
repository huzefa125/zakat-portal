// PM2 process list: the web app and one background job worker.
const root = "/srv/zakat/current";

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
      env: { NODE_ENV: "production" },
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
      env: { NODE_ENV: "production" },
    },
  ],
};
