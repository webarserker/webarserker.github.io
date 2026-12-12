#!/usr/bin/env bash
# =============================================================================
# 刷题页 · 单一数据源发布脚本
#
# 唯一维护稿：source/quiz/index.html
#   - 博客官网：Hexo Actions 直接用这份生成 /quiz/（文件头的 front-matter
#     让 Hexo 关闭主题布局，原样输出整页）。
#   - 独立应用：本脚本把 front-matter 剥掉，发布到 doubao-html 应用
#     app_17kst0zaq7m。
#
# 以后加词 / 改题 / 调样式，只改 source/quiz/index.html 这一份：
#   - 博客：提交 main，GitHub Actions 自动部署，无需手动操作。
#   - 独立应用：在博客仓库根目录执行
#         bash tools/publish-quiz-app.sh
#     脚本会自动剥离头部 YAML 并覆盖发布到同一应用。
#
# 注意：脚本放在 tools/ 而非 Hexo 的 scripts/ 目录——后者会被 Hexo
# 当插件自动加载，.sh 会被误当 JS 解析报错。
#
# 注意：--file-path 只接受相对当前目录的相对路径，所以发布前先 cd 到
# 临时产物目录，再用 ./index.html（与 html skill 约定一致）。
# =============================================================================
set -euo pipefail

APP_ID="app_17kst0zaq7m"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SRC="$ROOT/source/quiz/index.html"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

[ -f "$SRC" ] || { echo "❌ 找不到唯一源：$SRC"; exit 1; }

# 剥离开头的 YAML front-matter（第一行 --- 到第二行 --- 之间）
awk '
  BEGIN { fm = 0 }
  NR == 1 && $0 == "---" { fm = 1; next }
  fm && $0 == "---"     { fm = 0; next }
  fm { next }
  { print }
' "$SRC" > "$WORK/index.html"

# 校验产物：必须以 DOCTYPE 开头，且不得残留 front-matter 字段
head -n 1 "$WORK/index.html" | grep -qi '<!DOCTYPE html>' \
  || { echo "❌ 剥离异常：产物未以 DOCTYPE 开头"; exit 1; }
grep -qE '^(layout|title):' "$WORK/index.html" \
  && { echo "❌ front-matter 未剥干净"; exit 1; }

echo "✅ 已生成纯净产物：$WORK/index.html"
cd "$WORK" && ls ./index.html && lark-cli apps +deploy --file-path ./index.html --app-id "$APP_ID"
