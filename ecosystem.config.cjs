// PM2 = process manager only (keep alive + logs + restart = new .env)
// Blue-green decisions = Jenkinsfile only (never here)

module.exports = {
  apps: [
    {
      name: 'kpitracker-blue',
      cwd: '/root/devops/kpi/releases/blue',
      script: 'node_modules/next/dist/bin/next',
      args: 'start -H 127.0.0.1 -p 3101',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '512M',
      env: { NODE_ENV: 'production' },
      error_file: '/var/log/kpitracker/blue.pm2-error.log',
      out_file: '/var/log/kpitracker/blue.pm2-out.log',
      merge_logs: true,
      time: true,
    },
    {
      name: 'kpitracker-green',
      cwd: '/root/devops/kpi/releases/green',
      script: 'node_modules/next/dist/bin/next',
      args: 'start -H 127.0.0.1 -p 3102',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '512M',
      env: { NODE_ENV: 'production' },
      error_file: '/var/log/kpitracker/green.pm2-error.log',
      out_file: '/var/log/kpitracker/green.pm2-out.log',
      merge_logs: true,
      time: true,
    },
  ],
}
