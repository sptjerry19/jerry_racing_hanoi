#!/usr/bin/env bash
# Writes the game cars from the studio files in assets/cars: the ones to drive to public/models, and a light one of every file to public/traffic.
#   npm run cars              all; or name some files: npm run cars -- "My car"
# Blender is taken from $BLENDER, then the PATH, then E:\.
set -euo pipefail
shopt -s nullglob
cd "$(dirname "$0")/../.."
blender="${BLENDER:-$(command -v blender || echo /e/blender.exe)}"
run() { # file, script, out, options
  "$blender" --background --factory-startup --disable-autoexec --python-exit-code 1 "$1" --python "tools/blender/$2" -- "${@:3}" | grep -E "^(PART|TOTAL|Traceback|.*Error)|not mapped|nothing to export"
}
mkdir -p public/traffic
wanted() { [ $# -lt 2 ] || { local n=$1; shift; for w in "$@"; do [ "$w" = "$n" ] && return 0; done; return 1; }; }
for file in assets/cars/*.blend; do
  name="$(basename "$file" .blend)"; wanted "$name" "$@" || continue
  echo "== $name"
  case "$name" in
    Porsche-911-Carrera-GTS) id=porsche ;;
    Lamborghini-Nero) id=lamborghini ;;
    *) run "$file" export_any.py "public/traffic/$name.glb"; continue ;;
  esac
  [ -n "${TRAFFIC_ONLY:-}" ] || run "$file" export_car.py "public/models/$id.glb"
  run "$file" export_car.py "public/traffic/$id.glb" traffic
done
ls -l public/models public/traffic
