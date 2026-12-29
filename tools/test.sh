#!/usr/bin/env bash
# Vitest from PowerShell (it does not start from Git Bash on this machine); prints a short result.
cd "$(dirname "$0")/.."
powershell.exe -NoProfile -Command "Set-Location '$(cygpath -w "$PWD")'; npx vitest run $* --disable-console-intercept 2>&1 | Out-String -Width 220" |
  grep -E "FEEL|0-100|braking|lap |FAIL|Error:|Test Files|Tests |Duration"
