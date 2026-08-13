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
            npm run build
          '''
        }
      }
    }

    stage('Blue-Green Deploy') {
      steps {
        sh '''#!/usr/bin/env bash
          set -euo pipefail

          NGINX_SITE="/etc/nginx/sites-available/kpitracker"
          NGINX_LINK="/etc/nginx/sites-enabled/kpitracker"
          UPSTREAM_FILE="/etc/nginx/kpitracker-upstream.conf"
          ACTIVE_FILE="${LOG_DIR}/active_slot"
          HEALTH_PATH="/login"

          mkdir -p "${LOG_DIR}" "${RELEASES_DIR}/blue" "${RELEASES_DIR}/green"

          slot_port() {
            case "$1" in
              blue) echo "${BLUE_PORT}" ;;
              green) echo "${GREEN_PORT}" ;;
              *) echo "unknown slot: $1" >&2; exit 1 ;;
            esac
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
            # Quoted lines so bash set -u does not expand nginx $host / $scheme vars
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
              echo '        proxy_set_header Host $host;'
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
              echo "Stopping PIDs on port ${port}: ${pids}"
              # shellcheck disable=SC2086
              kill -9 ${pids} >/dev/null 2>&1 || true
            fi
          }

          stop_slot() {
            local slot="$1"
            local port
            port="$(slot_port "${slot}")"
            kill_port "${port}"
            rm -f "${LOG_DIR}/${slot}.pid"
          }

          start_slot() {
            local slot="$1"
            local port release_dir
            port="$(slot_port "${slot}")"
            release_dir="${RELEASES_DIR}/${slot}"

            echo "Syncing build → ${release_dir}"
            rsync -a --delete \
              --exclude '.git/' \
              --exclude 'kpitracker.log' \
              "${APP_DIR}/" "${release_dir}/"

            stop_slot "${slot}"
            sleep 1

            export BUILD_ID=dontKillMe
            export JENKINS_NODE_COOKIE=dontKillMe

            (
              cd "${release_dir}"
              set -a
              source .env
              set +a
              export NODE_ENV=production
              export HOSTNAME=127.0.0.1
              export PORT="${port}"
              nohup setsid npx next start -H 127.0.0.1 -p "${port}" \
                > "${LOG_DIR}/${slot}.log" 2>&1 < /dev/null &
              echo $! > "${LOG_DIR}/${slot}.pid"
            )

            if ! wait_healthy "http://127.0.0.1:${port}${HEALTH_PATH}" "${slot} (port ${port})"; then
              echo "---- ${slot} log ----"
              tail -n 80 "${LOG_DIR}/${slot}.log" || true
              exit 1
            fi
          }

          echo "=== kpitracker blue-green deploy ==="
          test -f "${APP_DIR}/.env" || { echo "ERROR: ${APP_DIR}/.env missing"; exit 1; }
          test -d "${APP_DIR}/.next" || { echo "ERROR: build output missing (${APP_DIR}/.next)"; exit 1; }
          command -v nginx >/dev/null || { echo "ERROR: nginx is required"; exit 1; }

          ACTIVE="$(current_active)"
          if [[ "${ACTIVE}" == "blue" ]]; then
            TARGET=green
          elif [[ "${ACTIVE}" == "green" ]]; then
            TARGET=blue
          else
            TARGET=blue
          fi
          TARGET_PORT="$(slot_port "${TARGET}")"

          echo "Active slot: ${ACTIVE}"
          echo "Deploying to: ${TARGET} (127.0.0.1:${TARGET_PORT})"

          start_slot "${TARGET}"

          PUBLIC_HAS_NGINX=false
          if ss -tlnp | grep -q ":${PUBLIC_PORT} " && ss -tlnp | grep ":${PUBLIC_PORT} " | grep -q nginx; then
            PUBLIC_HAS_NGINX=true
          fi

          if [[ "${PUBLIC_HAS_NGINX}" == "true" ]]; then
            echo "Switching nginx upstream → ${TARGET_PORT}"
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
            echo "Stopping old slot: ${ACTIVE}"
            sleep 2
            stop_slot "${ACTIVE}"
          fi

          echo "Deployed ${TARGET} behind http://0.0.0.0:${PUBLIC_PORT} → 127.0.0.1:${TARGET_PORT}"
        '''
      }
    }
  }

  post {
    success {
      echo "Blue-green deployed ${GIT_BRANCH} → http://208.87.133.122:${PUBLIC_PORT}"
    }
    failure {
      echo 'Deploy failed. Check this build console and /var/log/kpitracker/{blue,green}.log'
    }
  }
}
