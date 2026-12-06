// PM2 process list: the web app and one background job worker.
const root = "/srv/zakat/current";

module.exports = {
  apps: [
    {
      name: "zakat-web",
      cwd: root,
      script: "node_modules/next/dist/bin/next",
      args: "start -H 127.0.0.1 -p 3000",
      exec_mode: "cluster",
      instances: Number(process.env.WEB_INSTANCES || 2),
      max_memory_restart: "700M",
      env: { NODE_ENV: "production" },
    },
    {
      name: "zakat-worker",
      cwd: root,
      script: "node_modules/tsx/dist/cli.mjs",
      args: "src/worker/index.ts",
      instances: 1,
      max_memory_restart: "1G",
      kill_timeout: 30000,
      env: { NODE_ENV: "production" },
    },
  ],
};
