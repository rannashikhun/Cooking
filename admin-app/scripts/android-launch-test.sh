#!/usr/bin/env bash
# Installs the admin APK on the CI emulator, opens it, and checks it is still
# running after a while. Saves the log and a screenshot for the test report.
set -u
APK="$1"
OUT="$2"
PKG=com.rannashikhun.admin
mkdir -p "$OUT"
adb wait-for-device
adb shell 'while [ "$(getprop sys.boot_completed)" != "1" ]; do sleep 2; done'
adb install -r "$APK" || { echo "install failed"; exit 1; }
adb logcat -c
adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1
sleep 40
adb exec-out screencap -p > "$OUT/screen.png" || true
adb logcat -d > "$OUT/logcat.txt"
grep -E "AndroidRuntime|ReactNativeJS|FATAL|Exception|Error" "$OUT/logcat.txt" | head -200 > "$OUT/errors.txt" || true
cat "$OUT/errors.txt"
PID=$(adb shell pidof "$PKG" | tr -d '\r')
if [ -z "$PID" ]; then
  echo "::error::The admin app is not running 40 seconds after opening (it closed)."
  exit 1
fi
echo "The admin app is running (pid $PID)."
