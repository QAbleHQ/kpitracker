pipeline {
  agent any

  options {
    timestamps()
    disableConcurrentBuilds()
  }

  environment {
    APP_DIR      = '/root/devops/kpi/kpitracker'
    RELEASES_DIR = '/root/devops/kpi/releases'
    PUBLIC_PORT  = '3001'
    BLUE_PORT    = '3101'
    GREEN_PORT   = '3102'
    LOG_DIR      = '/var/log/kpitracker'
    GIT_REPO     = 'https://github.com/QAbleHQ/kpitracker.git'
    GIT_BRANCH   = 'main'
    ECOSYSTEM    = '/root/devops/kpi/kpitracker/ecosystem.config.cjs'
  }

  stages {
    stage('Checkout') {
      steps {
        echo "Deploying branch: ${GIT_BRANCH}"
        dir("${APP_DIR}") {
          git branch: "${GIT_BRANCH}",
              url: "${GIT_REPO}",
              credentialsId: 'github-creds'
        }
      }
    }

    stage('Install & Migrate') {
      steps {
        dir("${APP_DIR}") {
          sh '''#!/usr/bin/env bash
            set -euo pipefail
            test -f .env || { echo "ERROR: .env missing at ${APP_DIR}/.env — create it on the server first"; exit 1; }

            cp .env .env.local
            command -v rsync >/dev/null || apt-get install -y rsync
            command -v pm2 >/dev/null || npm install -g pm2
            npm ci
            npm run db:migrate
          '''
        }
      }
    }

    stage('Build') {
      steps {
        dir("${APP_DIR}") {
          sh '''#!/usr/bin/env bash
            set -euo pipefail
            # Fresh Next build each deploy — avoids stale .next output on the server
            rm -rf .next
            npm run build
          '''
        }
      }
    }

    stage('Blue-Green Deploy (PM2)') {
      steps {
        sh '''#!/usr/bin/env bash
          set -euo pipefail

          NGINX_SITE="/etc/nginx/sites-available/kpitracker"
          NGINX_LINK="/etc/nginx/sites-enabled/kpitracker"
          UPSTREAM_FILE="/etc/nginx/kpitracker-upstream.conf"
          ACTIVE_FILE="${LOG_DIR}/active_slot"
          HEALTH_PATH="/login"

          mkdir -p "${LOG_DIR}" "${RELEASES_DIR}/blue" "${RELEASES_DIR}/green"

          # Jenkins must not kill PM2 child processes when the build ends
          export BUILD_ID=dontKillMe
          export JENKINS_NODE_COOKIE=dontKillMe

          slot_port() {
            case "$1" in
              blue) echo "${BLUE_PORT}" ;;
              green) echo "${GREEN_PORT}" ;;
              *) echo "unknown slot: $1" >&2; exit 1 ;;
            esac
          }

          slot_app() {
            echo "kpitracker-$1"
          }

          healthy() {
            curl -fsS --max-time 3 "$1" >/dev/null 2>&1
          }

          wait_healthy() {
            local url="$1"
            local label="$2"
            local i
            for i in $(seq 1 40); do
              if healthy "${url}"; then
                echo "${label} is healthy: ${url}"
                return 0
              fi
              sleep 1
            done
            echo "ERROR: ${label} failed health check: ${url}"
            return 1
          }

          current_active() {
            if [[ -f "${ACTIVE_FILE}" ]]; then
              cat "${ACTIVE_FILE}"
              return 0
            fi
            if grep -q ":${BLUE_PORT}" "${UPSTREAM_FILE}" 2>/dev/null; then
              echo blue
              return 0
            fi
            if grep -q ":${GREEN_PORT}" "${UPSTREAM_FILE}" 2>/dev/null; then
              echo green
              return 0
            fi
            echo none
          }

          write_upstream() {
            local port="$1"
            cat > "${UPSTREAM_FILE}" <<EOF
upstream kpitracker_backend {
    server 127.0.0.1:${port};
}
EOF
          }

          write_nginx_site() {
            {
              echo 'include /etc/nginx/kpitracker-upstream.conf;'
              echo ''
              echo 'server {'
              echo "    listen ${PUBLIC_PORT};"
              echo '    server_name _;'
              echo ''
              echo '    location / {'
              echo '        proxy_pass http://kpitracker_backend;'
              echo '        proxy_http_version 1.1;'
              echo '        proxy_set_header Host $http_host;'
              echo '        proxy_set_header X-Forwarded-Host $http_host;'
              echo '        proxy_set_header X-Forwarded-Port $server_port;'
              echo '        proxy_set_header X-Real-IP $remote_addr;'
              echo '        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;'
              echo '        proxy_set_header X-Forwarded-Proto $scheme;'
              echo '        proxy_set_header Upgrade $http_upgrade;'
              echo '        proxy_set_header Connection "upgrade";'
              echo '        proxy_read_timeout 60s;'
              echo '    }'
              echo '}'
            } > "${NGINX_SITE}"
            ln -sfn "${NGINX_SITE}" "${NGINX_LINK}"
          }

          kill_port() {
            local port="$1"
            local pids
            pids="$(ss -tlnp | grep ":${port} " | awk '{
              s=$0
              while ((i=index(s, "pid=")) > 0) {
                s=substr(s, i+4)
                split(s, a, ",")
                print a[1]+0
              }
            }' | sort -u || true)"
            if [[ -n "${pids}" ]]; then
              echo "Stopping leftover PIDs on port ${port}: ${pids}"
              # shellcheck disable=SC2086
              kill -9 ${pids} >/dev/null 2>&1 || true
            fi
          }

          stop_slot() {
            local slot="$1"
            local app
            app="$(slot_app "${slot}")"
            echo "PM2 stop ${app}"
            pm2 stop "${app}" >/dev/null 2>&1 || true
            pm2 delete "${app}" >/dev/null 2>&1 || true
            kill_port "$(slot_port "${slot}")"
          }

          start_slot() {
            local slot="$1"
            local port release_dir app
            port="$(slot_port "${slot}")"
            release_dir="${RELEASES_DIR}/${slot}"
            app="$(slot_app "${slot}")"

            echo "Syncing build → ${release_dir}"
            rsync -a --delete \
              --exclude '.git/' \
              --exclude 'kpitracker.log' \
              --exclude 'logs/' \
              "${APP_DIR}/" "${release_dir}/"

            # Always refresh .env into this slot so PM2 restart picks new values
            cp "${APP_DIR}/.env" "${release_dir}/.env"
            cp "${APP_DIR}/.env" "${release_dir}/.env.local"

            stop_slot "${slot}"
            sleep 1

            echo "PM2 start ${app} (continuous process + logs from ecosystem.config.cjs)"
            pm2 start "${ECOSYSTEM}" --only "${app}"
            pm2 save >/dev/null 2>&1 || true

            if ! wait_healthy "http://127.0.0.1:${port}${HEALTH_PATH}" "${slot} / ${app} (port ${port})"; then
              echo "---- pm2 logs ${app} ----"
              pm2 logs "${app}" --lines 80 --nostream || true
              exit 1
            fi
          }

          echo "=== kpitracker blue-green deploy (PM2 + ecosystem.config.cjs) ==="
          test -f "${APP_DIR}/.env" || { echo "ERROR: ${APP_DIR}/.env missing"; exit 1; }
          test -d "${APP_DIR}/.next" || { echo "ERROR: build output missing (${APP_DIR}/.next)"; exit 1; }
          test -f "${ECOSYSTEM}" || { echo "ERROR: ${ECOSYSTEM} missing"; exit 1; }
          command -v nginx >/dev/null || { echo "ERROR: nginx is required"; exit 1; }
          command -v pm2 >/dev/null || { echo "ERROR: pm2 is required"; exit 1; }

          ACTIVE="$(current_active)"
          if [[ "${ACTIVE}" == "blue" ]]; then
            TARGET=green
          elif [[ "${ACTIVE}" == "green" ]]; then
            TARGET=blue
          else
            TARGET=blue
          fi
          TARGET_PORT="$(slot_port "${TARGET}")"
          TARGET_APP="$(slot_app "${TARGET}")"

          echo "Active slot : ${ACTIVE}"
          echo "Deploy slot : ${TARGET} (${TARGET_APP} → 127.0.0.1:${TARGET_PORT})"
          echo "Public URL  : http://208.87.133.122:${PUBLIC_PORT}"

          start_slot "${TARGET}"

          PUBLIC_HAS_NGINX=false
          if ss -tlnp | grep -q ":${PUBLIC_PORT} " && ss -tlnp | grep ":${PUBLIC_PORT} " | grep -q nginx; then
            PUBLIC_HAS_NGINX=true
          fi

          if [[ "${PUBLIC_HAS_NGINX}" == "true" ]]; then
            echo "Switching nginx upstream → ${TARGET_PORT} (${TARGET_APP})"
            write_upstream "${TARGET_PORT}"
            write_nginx_site
            nginx -t
            nginx -s reload
          else
            echo "First cutover: moving public port ${PUBLIC_PORT} to nginx"
            write_upstream "${TARGET_PORT}"
            write_nginx_site
            nginx -t
            kill_port "${PUBLIC_PORT}"
            sleep 1
            nginx -s reload || nginx
            if ! ss -tlnp | grep ":${PUBLIC_PORT} " | grep -q nginx; then
              sleep 1
              nginx -s reload || true
            fi
            if ! ss -tlnp | grep ":${PUBLIC_PORT} " | grep -q nginx; then
              echo "ERROR: nginx did not bind public port ${PUBLIC_PORT}"
              ss -tlnp | grep ":${PUBLIC_PORT} " || true
              exit 1
            fi
          fi

          if ! wait_healthy "http://127.0.0.1:${PUBLIC_PORT}${HEALTH_PATH}" "public port ${PUBLIC_PORT}"; then
            echo "Public health check failed; leaving new slot running for debug"
            exit 1
          fi

          echo "${TARGET}" > "${ACTIVE_FILE}"

          if [[ "${ACTIVE}" != "none" && "${ACTIVE}" != "${TARGET}" ]]; then
            echo "Stopping old slot via PM2: ${ACTIVE}"
            sleep 2
            stop_slot "${ACTIVE}"
            pm2 save >/dev/null 2>&1 || true
          fi

          echo "---- pm2 status ----"
          pm2 status || true
          echo "Deployed ${TARGET_APP} behind :${PUBLIC_PORT} → 127.0.0.1:${TARGET_PORT}"
        '''
      }
    }
  }

  post {
    success {
      echo "Blue-green (PM2) deployed ${GIT_BRANCH} → http://208.87.133.122:${PUBLIC_PORT}"
    }
    failure {
      echo 'Deploy failed. Check console + pm2 logs: pm2 logs kpitracker-blue / kpitracker-green'
    }
  }
}
