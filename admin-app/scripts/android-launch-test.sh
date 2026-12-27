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

# Layout check: the side menu, an edit sheet and a question box, with gesture navigation and with
# the 3-button bar, so the screenshots show whether anything sits under the system bars.
for NAV in gestural threebutton; do
  adb shell cmd overlay enable-exclusive --category "com.android.internal.systemui.navbar.$NAV" >/dev/null 2>&1 \
    || adb shell cmd overlay enable "com.android.internal.systemui.navbar.$NAV" || true
  sleep 4
  for SHOW in menu sheet dialog; do
    adb shell am force-stop "$PKG"
    adb shell "am start -W -a android.intent.action.VIEW -d 'rannashikhunadmin://layout-check?show=$SHOW' $PKG" >/dev/null
    sleep 12
    adb exec-out screencap -p > "$OUT/layout-$NAV-$SHOW.png" || true
  done
  echo "--- $NAV"; adb shell dumpsys window | grep -iE "type=navigationBars|type=statusBars" | head -6 || true
done
adb shell dumpsys window | grep -iE "navigationBar|InsetsSource" | head -40 > "$OUT/insets.txt" || true

# Draft check: opens a recipe folder from GitHub the way "খসড়া রেসিপি → খুলুন" does (download + shrink pictures).
adb shell am force-stop "$PKG"
adb logcat -c
adb shell "am start -W -a android.intent.action.VIEW -d 'rannashikhunadmin://layout-check?show=draft' $PKG" >/dev/null
for i in $(seq 1 30); do
  sleep 3
  adb logcat -d | grep -q "DRAFTCHECK" && break
done
adb exec-out screencap -p > "$OUT/layout-draft.png" || true
DRAFTLINE=$(adb logcat -d | grep "DRAFTCHECK" | tail -1)
echo "Draft check: $DRAFTLINE"
case "$DRAFTLINE" in
  *"DRAFTCHECK OK"*) ;;
  *) echo "::error::Opening a draft on the phone did not work: $DRAFTLINE"; exit 1 ;;
esac

# Comments check: reads the blog's recipe list and counts comments (public reads only), then shows the comments sheet.
adb shell am force-stop "$PKG"
adb logcat -c
adb shell "am start -W -a android.intent.action.VIEW -d 'rannashikhunadmin://layout-check?show=comments' $PKG" >/dev/null
for i in $(seq 1 30); do
  sleep 3
  adb logcat -d | grep -q "COMMENTSCHECK" && break
done
sleep 6
adb exec-out screencap -p > "$OUT/layout-comments.png" || true
CLINE=$(adb logcat -d | grep "COMMENTSCHECK" | tail -1)
echo "Comments check: $CLINE"
case "$CLINE" in
  *"COMMENTSCHECK OK"*) ;;
  *) echo "::error::The comments page check did not work on the phone: $CLINE"; exit 1 ;;
esac
echo "Reply box check: $(adb logcat -d | grep "REPLYCHECK" | tail -1)"
echo "Admin picture check: $(adb logcat -d | grep "PHOTOCHECK" | tail -1)"

# Tips and blog drafts check: opens two made-up drafts from admin-app/test-fixtures the way "খসড়া টিপস ও ব্লগ" does.
adb shell am force-stop "$PKG"
adb logcat -c
adb shell "am start -W -a android.intent.action.VIEW -d 'rannashikhunadmin://layout-check?show=postdraft' $PKG" >/dev/null
for i in $(seq 1 30); do
  sleep 3
  adb logcat -d | grep -q "POSTDRAFTCHECK" && break
done
sleep 4
adb exec-out screencap -p > "$OUT/layout-postdraft.png" || true
PLINE=$(adb logcat -d | grep "POSTDRAFTCHECK" | tail -1)
echo "Tips and blog drafts check: $PLINE"
case "$PLINE" in
  *"POSTDRAFTCHECK OK"*) ;;
  *) echo "::error::Opening a tip or blog draft on the phone did not work: $PLINE"; exit 1 ;;
esac

# "টিপস ও ব্লগ": the tips and blog posts list (public reads) and the editor, without saving anything.
adb shell am force-stop "$PKG"
adb logcat -c
adb shell "am start -W -a android.intent.action.VIEW -d 'rannashikhunadmin://layout-check?show=posts' $PKG" >/dev/null
for i in $(seq 1 40); do
  sleep 3
  adb logcat -d | grep -q "POSTSCHECK" && break
done
sleep 4
adb exec-out screencap -p > "$OUT/layout-posts.png" || true
SLINE=$(adb logcat -d | grep "POSTSCHECK" | tail -1)
echo "Tips and blog page check: $SLINE"
case "$SLINE" in
  *"POSTSCHECK OK"*) ;;
  *)
    adb logcat -d | grep -E "ReactNativeJS|AndroidRuntime|POSTSSTEP" | tail -40 || true
    echo "::error::The tips and blog page did not work on the phone: $SLINE"; exit 1 ;;
esac
# "ইউজারের বার্তা": the conversation list and one conversation open, with made-up messages (reads nothing).
adb shell am force-stop "$PKG"
adb logcat -c
adb shell "am start -W -a android.intent.action.VIEW -d 'rannashikhunadmin://layout-check?show=chat' $PKG" >/dev/null
for i in $(seq 1 20); do
  sleep 3
  adb logcat -d | grep -q "CHATCHECK" && break
done
sleep 3
adb exec-out screencap -p > "$OUT/layout-chat.png" || true
MLINE=$(adb logcat -d | grep "CHATCHECK" | tail -1)
echo "User messages check: $MLINE"
case "$MLINE" in
  *"CHATCHECK OK"*) ;;
  *) adb logcat -d | grep -E "ReactNativeJS|AndroidRuntime" | tail -40 || true; echo "::error::The user messages page did not work on the phone: $MLINE"; exit 1 ;;
esac
# "হোমের নোটিস": the notice cards in three designs, then the composer open (made-up notices, writes nothing).
for SHOW in notice notice-edit; do
  adb shell am force-stop "$PKG"
  adb logcat -c
  adb shell "am start -W -a android.intent.action.VIEW -d 'rannashikhunadmin://layout-check?show=$SHOW' $PKG" >/dev/null
  for i in $(seq 1 15); do
    sleep 2
    adb logcat -d | grep -q "NOTICECHECK" && break
  done
  sleep 4
  adb exec-out screencap -p > "$OUT/layout-$SHOW.png" || true
  NLINE=$(adb logcat -d | grep "NOTICECHECK" | tail -1)
  echo "Notice composer check ($SHOW): $NLINE"
  case "$NLINE" in
    *"NOTICECHECK OK"*) ;;
    *) adb logcat -d | grep -E "ReactNativeJS|AndroidRuntime" | tail -40 || true; echo "::error::The notice page did not work on the phone ($SHOW): $NLINE"; exit 1 ;;
  esac
  if adb logcat -d | grep -E "AndroidRuntime: FATAL|ReactNativeJS: .*(TypeError|ReferenceError|Invariant)" >/dev/null; then
    adb logcat -d | grep -E "ReactNativeJS|AndroidRuntime" | tail -40 || true
    echo "::error::The notice page threw an error on the phone ($SHOW)"; exit 1
  fi
done
# The phone design: top bar, switches and bottom tabs, as a made-up admin (nothing is signed in or written).
for SHOW in shell tab-content tab-drafts tab-inbox tab-more tab-customize tab-settings tab-notify tab-chat; do
  adb shell am force-stop "$PKG"
  adb logcat -c
  adb shell "am start -W -a android.intent.action.VIEW -d 'rannashikhunadmin://layout-check?show=$SHOW' $PKG" >/dev/null
  for i in $(seq 1 10); do
    sleep 2
    adb logcat -d | grep -q "SHELLCHECK" && break
  done
  sleep 8
  adb exec-out screencap -p > "$OUT/layout-$SHOW.png" || true
  SH=$(adb logcat -d | grep "SHELLCHECK" | tail -1)
  echo "Phone design check $SHOW: $SH"
  if [ -z "$(adb shell pidof "$PKG" | tr -d '\r')" ]; then
    adb logcat -d | grep -E "ReactNativeJS|AndroidRuntime" | tail -40 || true
    echo "::error::The admin app closed while showing $SHOW"; exit 1
  fi
  case "$SH" in
    *"SHELLCHECK OK"*) ;;
    *) adb logcat -d | grep -E "ReactNativeJS|AndroidRuntime" | tail -40 || true; echo "::error::The phone design did not open ($SHOW): $SH"; exit 1 ;;
  esac
  adb logcat -d | grep -E "ReactNativeJS.*(Error|error)" | head -5 || true
done
# "নোটিফিকেশন পাঠান": the page with made-up history; checks the message for Firebase and the limits (sends nothing).
adb shell am force-stop "$PKG"
adb logcat -c
adb shell "am start -W -a android.intent.action.VIEW -d 'rannashikhunadmin://layout-check?show=notify' $PKG" >/dev/null
for i in $(seq 1 20); do
  sleep 3
  adb logcat -d | grep -q "NOTIFYCHECK" && break
done
sleep 3
adb exec-out screencap -p > "$OUT/layout-notify.png" || true
NLINE=$(adb logcat -d | grep "NOTIFYCHECK" | tail -1)
echo "Notifications check: $NLINE"
case "$NLINE" in
  *"NOTIFYCHECK OK"*) ;;
  *) echo "::error::The notifications page did not work on the phone: $NLINE"; exit 1 ;;
esac
adb shell cmd overlay list | grep -i navbar > "$OUT/navbar-overlays.txt" || true

# The test report's screenshots, small, in the log too (so they can be read without downloading the files).
cat "$OUT/navbar-overlays.txt" 2>/dev/null || true
adb shell wm size || true
adb shell wm density || true
cat "$OUT/insets.txt" 2>/dev/null || true
command -v convert >/dev/null 2>&1 || sudo apt-get install -y -qq imagemagick >/dev/null 2>&1 || true
for f in "$OUT"/layout-*.png; do
  [ -s "$f" ] || continue
  echo "=== IMG $(basename "$f")"
  if command -v convert >/dev/null 2>&1; then convert "$f" -resize 360x -quality 55 jpg:- | base64 -w0; else base64 -w0 "$f"; fi
  echo
  echo "=== END"
done
