#!/bin/bash
# tools/probe/run.sh variant
mkdir -p shots; node tools/probe/serve.cjs > serve.log 2>&1 & S=$!; sleep 2
A="timeout 25 adb"
$A shell "echo 'chrome --disable-fre --no-default-browser-check --no-first-run' > /data/local/tmp/chrome-command-line"; $A shell am set-debug-app --persistent com.android.chrome
$A shell am start -a android.intent.action.VIEW -d "http://10.0.2.2:8000/?v=$1" com.android.chrome
R=alive; for i in 1 2 3 4 5 6 7 8; do sleep 8; if ! $A shell true > /dev/null 2>&1; then R="THE PHONE DIED after $((i * 8)) s"; break; fi; if [ $i = 3 ] || [ $i = 7 ]; then $A exec-out screencap -p > shots/$1-$GPU-$i.png; fi; done
cat serve.log | tail -40; echo "RESULT $1 $GPU: $R"; sudo dmesg | grep -i segf | tail -3; [ "$R" = alive ] && $A logcat -d -t 600 | grep -iE 'chromium|gles|egl|lowmemory' | tail -15
kill $S; exit 0
# run again
