#!/usr/bin/env bash
# Run only on a disposable GitHub-hosted Linux runner.
set -euo pipefail
test "${GITHUB_ACTIONS:-}" = true
mkdir -p check
export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$PATH"
export ANDROID_USER_HOME="$HOME/.android"
export ANDROID_AVD_HOME="$ANDROID_USER_HOME/avd"
mkdir -p "$ANDROID_AVD_HOME"
sudo setfacl -m "u:$(id -un):rw" /dev/kvm || sudo chown "$(id -un)" /dev/kvm
image='system-images;android-35;google_apis;x86_64'
sdkmanager --install 'emulator' 'platform-tools' "$image" >check/sdk.log
echo no | avdmanager create avd --name pension --package "$image" --device pixel_5 --force
if ! emulator -list-avds | grep -Fx pension; then
  # Different SDK tool versions use .config/.android or .android for descriptors.
  descriptor=$(find "$HOME" -type f -name pension.ini -print -quit)
  test -n "$descriptor"
  cp "$descriptor" "$ANDROID_AVD_HOME/pension.ini"
  emulator -list-avds | grep -Fx pension
fi
emulator @pension -no-window -no-snapshot -no-boot-anim -noaudio -gpu swiftshader_indirect -camera-back none -camera-front none -cores 2 >check/avd.log 2>&1 &
emu=$!
function finish_emulator_check() {
  timeout 8 adb exec-out screencap -p > check/screen.png || true
  timeout 8 adb logcat -d -t 800 > check/device.txt || true
  timeout 8 adb emu kill || true
}
trap finish_emulator_check EXIT
for attempt in {1..80}; do
  kill -0 "$emu" || { tail -30 check/avd.log; exit 1; }
  if adb devices | grep -Eq '^emulator-[0-9]+[[:space:]]+device'; then break; fi
  sleep 2
done
timeout 15 adb wait-for-device
for attempt in {1..120}; do
  kill -0 "$emu" || { tail -30 check/avd.log; exit 1; }
  if [[ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = 1 ]]; then break; fi
  sleep 2
done
adb shell input keyevent 82
adb shell settings put global window_animation_scale 0
adb shell settings put global transition_animation_scale 0
adb shell settings put global animator_duration_scale 0
adb shell settings put system screen_off_timeout 600000
adb shell wm size 720x1560
adb shell wm density 300
# Allow the launcher and document providers to finish first boot.
sleep 12
adb shell svc wifi disable
adb shell svc data disable
adb install -r android/dist/voennaya-pensiya-test.apk
adb install -r -t android/app/build/outputs/apk/androidTest/pilot/*-androidTest.apk
adb shell pm grant ru.voennayapensiya.app.pilot android.permission.POST_NOTIFICATIONS
timeout 240 adb shell am instrument -w -r ru.voennayapensiya.app.pilot.test/androidx.test.runner.AndroidJUnitRunner | tee check/run.txt
adb pull /sdcard/Android/data/ru.voennayapensiya.app.pilot/files/home.png check/home.png || true
grep -Fq 'OK (1 test)' check/run.txt
