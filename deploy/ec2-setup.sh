#!/usr/bin/env bash
# AWS EC2 Ubuntu 24.04 / 22.04 Production Setup for Skill-Twin 2.0
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/skill-twin}"
WEB_ROOT="/var/www/skill-twin/client/dist"

echo "==> 1. Installing system packages (curl, git, nginx)..."
sudo apt-get update -y
sudo apt-get install -y curl git nginx

if ! command -v node >/dev/null 2>&1 || [ "$(node -v | cut -d. -f1 | tr -d v)" -lt 20 ]; then
  echo "==> 2. Installing Node.js 22 LTS..."
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi

echo "==> 3. Installing dependencies & building Skill-Twin..."
cd "$APP_DIR"
npm --prefix server ci
npm --prefix client ci
npm --prefix server run build
npm --prefix client run build

echo "==> 4. Publishing static frontend to $WEB_ROOT..."
sudo mkdir -p "$WEB_ROOT"
sudo rsync -a --delete "$APP_DIR/client/dist/" "$WEB_ROOT/"

echo "==> 5. Configuring Nginx reverse proxy + WebSocket upgrade..."
sudo cp "$APP_DIR/deploy/nginx.conf" /etc/nginx/nginx.conf
sudo nginx -t
sudo systemctl restart nginx
sudo systemctl enable nginx

echo "==> 6. Creating systemd service (skill-twin.service)..."
sudo tee /etc/systemd/system/skill-twin.service >/dev/null <<EOF
[Unit]
Description=Skill-Twin 2.0 Node Cluster API & Socket.IO Server
After=network.target

[Service]
Type=simple
User=$USER
WorkingDirectory=$APP_DIR/server
Environment=NODE_ENV=production
ExecStart=/usr/bin/node $APP_DIR/server/dist/cluster.js
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable skill-twin
sudo systemctl restart skill-twin

echo "✅ Deployment complete! Check status: sudo systemctl status skill-twin"
