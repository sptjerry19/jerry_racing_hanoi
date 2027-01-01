#!/usr/bin/env bash
# Writes the game cars from the studio files in assets/cars: the ones to drive to public/models, and a light one of every file to public/traffic.
#   npm run cars              all; or name some files: npm run cars -- "My car"
#   Both are put into the same form as the game reads: see tools/lighten-car.mjs.
# Blender is taken from $BLENDER, then the PATH, then E:\.
set -euo pipefail
shopt -s nullglob
cd "$(dirname "$0")/../.."
blender="${BLENDER:-$(command -v blender || echo /e/blender.exe)}"
run() { # file, script, out, options
  "$blender" --background --factory-startup --disable-autoexec --python-exit-code 1 "$1" --python "tools/blender/$2" -- "${@:3}" | grep -E "^(PART|TOTAL|Traceback|.*Error)|not mapped|nothing to export"
}
# The two cars of the player: Blender reads every surface into .work/cars (looking for hidden ones takes minutes the first time), node makes it light.
car() { # file, id, out, millimetres the body may be off, the wheels, options
  local parts=".work/cars/$2${6:+-$6}"
  run "$1" export_car.py "$parts" ${6:+"$6"}
  node tools/lighten-car.mjs "$parts" "$3" "$4" "$5"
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
  [ -n "${TRAFFIC_ONLY:-}" ] || car "$file" "$id" "public/models/$id.glb" 0.4 0.6
  car "$file" "$id" "public/traffic/$id.glb" 1.5 3 traffic
done
ls -l public/models public/traffic
