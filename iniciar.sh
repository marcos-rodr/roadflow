#!/usr/bin/env bash
set -e

cd "$(dirname "$0")"

PORT=8080

if [ ! -d "dist" ]; then
  echo "📦 Pasta dist/ não encontrada. Gerando build de produção..."
  npm run build
fi

LOCAL_IP=$(hostname -I 2>/dev/null | awk '{print $1}')
if [ -z "$LOCAL_IP" ]; then
  LOCAL_IP="localhost"
fi

echo "=================================================="
echo "  RoadFlow — Servidor Local Offline-First"
echo "=================================================="
echo "  💻 No PC:      http://localhost:${PORT}"
echo "  📱 No Celular: http://${LOCAL_IP}:${PORT}  (mesma rede Wi-Fi)"
echo "=================================================="
echo "  Pressione Ctrl+C para encerrar."
echo ""

if command -v xdg-open >/dev/null 2>&1; then
  (sleep 1 && xdg-open "http://localhost:${PORT}" >/dev/null 2>&1) &
fi

if command -v python3 >/dev/null 2>&1; then
  exec python3 -m http.server "${PORT}" --directory dist --bind 0.0.0.0
elif command -v npx >/dev/null 2>&1; then
  exec npx serve -s dist -l "${PORT}"
else
  echo "❌ Erro: Python 3 ou Node.js (npx) não encontrado."
  exit 1
fi
