#!/usr/bin/env bash
# One picture from Codex's built-in image tool.
# usage: tools/imagegen.sh <prompt.md> <out.png> [reference.png ...]
set -u
prompt="$(realpath "$1")"; out="$2"; shift 2; mkdir -p "$(dirname "$out")"; out="$(realpath -m "$out")"
work="$(mktemp -d)"; refs=(); for r in "$@"; do cp "$r" "$work/"; refs+=(-i "$(basename "$r")"); done
{ cat <<'HEAD'
Use your built-in image generation tool to make exactly ONE image and save it as out.png in the current working directory. Do not draw with code. If you have no image generation tool, reply exactly NO_IMAGE_TOOL and stop. Pass the brief below to the tool in full; do not shorten it.
Attached images are references. The brief says what each is for.

HEAD
cat "$prompt"; } > "$work/brief.md"
for try in 1 2; do
  ( cd "$work" && timeout 280 codex exec -m gpt-6.1-terra --skip-git-repo-check -s workspace-write -C "$(cygpath -w "$work")" "${refs[@]}" - < brief.md > log.txt 2>&1 )
  [ -s "$work/out.png" ] && break
done
if [ -s "$work/out.png" ]; then cp "$work/out.png" "$out"; echo "OK $out"; rm -rf "$work"; else echo "FAILED $out"; tail -5 "$work/log.txt"; rm -rf "$work"; exit 1; fi
