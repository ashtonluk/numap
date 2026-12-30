#!/bin/bash
# Bản đồ Liquid Glass — bấm đúp file này để chạy máy chủ thử nghiệm và mở trình duyệt.
# Nếu cổng đang bị tiến trình cũ giữ thì script tự tắt tiến trình đó trước khi chạy.
# Dừng: nhấn Ctrl+C hoặc đóng cửa sổ Terminal.

cd "$(dirname "$0")" || exit 1

PORT="${PORT:-8080}"
URL="http://localhost:${PORT}"

# Tắt mọi tiến trình đang nghe trên cổng này
PIDS=$(lsof -nP -t -iTCP:"$PORT" -sTCP:LISTEN 2>/dev/null)
if [ -n "$PIDS" ]; then
  for PID in $PIDS; do
    echo "Tắt tiến trình cũ đang giữ cổng $PORT: $(basename "$(ps -p "$PID" -o comm= 2>/dev/null)") (PID $PID)"
    kill "$PID" 2>/dev/null
  done

  # Chờ tối đa 5 giây để cổng được giải phóng; nếu chưa xong thì buộc tắt
  for _ in 1 2 3 4 5; do
    lsof -nP -t -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1 || break
    sleep 1
  done
  for PID in $(lsof -nP -t -iTCP:"$PORT" -sTCP:LISTEN 2>/dev/null); do
    echo "Buộc tắt PID $PID vì chưa dừng sau 5 giây"
    kill -9 "$PID" 2>/dev/null
  done
  sleep 1

  # Vẫn còn bị chiếm (ví dụ tiến trình của user khác) thì báo và dừng
  if lsof -nP -t -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; then
    echo "Không tắt được tiến trình đang giữ cổng $PORT."
    read -n 1 -s -r -p "Nhấn phím bất kỳ để thoát..."
    echo
    exit 1
  fi
fi

echo "=============================================="
echo "  Bản đồ Liquid Glass"
echo "  Địa chỉ: $URL"
echo "  Nhấn Ctrl+C hoặc đóng cửa sổ để dừng."
echo "=============================================="

# Chờ máy chủ khởi động rồi mở trình duyệt
( sleep 1 && open "$URL" ) &

# Chỉ nghe trên máy này (127.0.0.1), không mở cho mạng LAN
exec python3 -m http.server "$PORT" --bind 127.0.0.1
