pipeline {
  agent any

  options {
    timestamps()
    disableConcurrentBuilds()
  }

  environment {
    APP_DIR  = '/root/devops/kpi/kpitracker'
    APP_PORT = '3001'
    LOG_DIR  = '/var/log/kpitracker'
    LOG_FILE = '/var/log/kpitracker/app.log'
    GIT_REPO = 'https://github.com/QAbleHQ/kpitracker.git'
    GIT_BRANCH = 'main'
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

    stage('Restart') {
      steps {
        dir("${APP_DIR}") {
          sh '''#!/usr/bin/env bash
            set -euo pipefail
            mkdir -p "${LOG_DIR}"

            if command -v fuser >/dev/null 2>&1; then
              fuser -k -9 "${APP_PORT}/tcp" || true
            fi
            sleep 2

            export BUILD_ID=dontKillMe
            export JENKINS_NODE_COOKIE=dontKillMe

            set -a
            source .env
            set +a

            nohup setsid npm start > "${LOG_FILE}" 2>&1 < /dev/null &
            echo $! > "${LOG_DIR}/app.pid"

            for i in $(seq 1 30); do
              if curl -fsS "http://127.0.0.1:${APP_PORT}/login" >/dev/null 2>&1; then
                echo "kpitracker is up on port ${APP_PORT}"
                exit 0
              fi
              sleep 1
            done

            echo "App failed to become healthy. Last log lines:"
            tail -n 80 "${LOG_FILE}" || true
            exit 1
          '''
        }
      }
    }
  }

  post {
    success {
      echo "Deployed ${GIT_BRANCH} → http://208.87.133.122:${APP_PORT}"
    }
    failure {
      echo 'Deploy failed. Check this build console and /var/log/kpitracker/app.log'
    }
  }
}
