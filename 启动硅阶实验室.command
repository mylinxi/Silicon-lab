#!/bin/zsh
cd -- "$(dirname -- "$0")" || exit 1
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null 2>&1; then
  printf '%s\n' '未找到 Node.js。无需安装，也可以直接用 Chrome 打开 public/index.html。'
  read -r '?按回车键关闭。'
  exit 1
fi
PORT=4178 node tools/start.mjs --open
result=$?
if [[ $result -ne 0 && $result -ne 130 ]]; then
  read -r '?按回车键关闭。'
fi
exit $result
