#!/bin/bash
# tools/probe/run.sh variant
mkdir -p shots; node tools/probe/serve.cjs & sleep 2
adb shell pm list packages | grep -iE 'webview|chrome'
adb shell am start -n org.chromium.webview_shell/.WebViewBrowserActivity -a android.intent.action.VIEW -d "http://10.0.2.2:8000/?v=$1"
for i in 1 2 3 4 5 6 7 8; do sleep 10; if ! adb get-state > /dev/null 2>&1; then echo "RESULT $1 $GPU: THE PHONE DIED after ${i}0 s"; sudo dmesg | tail -3; exit 0; fi; done
adb exec-out screencap -p > shots/$1-$GPU.png; echo "RESULT $1 $GPU: alive"; adb logcat -d -t 400 | grep -iE 'chromium|gles|egl' | tail -15
