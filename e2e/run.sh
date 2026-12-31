#!/bin/bash
# Runs the flows in this folder, or the ones named after it, with Maestro on the simulator that is on.
# e2e/build.sh has to have run once. Pictures and logs go to $E2E_OUT
set -e
cd "$(dirname "$0")/.."
out=${E2E_OUT:-$PWD/build/e2e/results}; mkdir -p "$out"
[ -d build/e2e/RaiderTestApp.app ] || { echo "Run e2e/build.sh first"; exit 2; }
device=$(xcrun simctl list devices booted | sed -nE 's/^ *(iPhone .*) \(([0-9A-F-]{36})\) \(Booted\).*/\2/p' | head -1)
[ -n "$device" ] || { echo "No iPhone simulator is on"; exit 2; }
export JAVA_HOME=${JAVA_HOME:-/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home}
export MAESTRO_CLI_NO_ANALYTICS=1 MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED=true
export PATH="$PATH:$HOME/.maestro/bin"

# The built app with the JavaScript of now
app="$out/RaiderTestApp.app"; rm -rf "$app"; cp -Rc build/e2e/RaiderTestApp.app "$app"
node_modules/.bin/react-native bundle --platform ios --dev false --reset-cache --entry-file index.js \
  --bundle-output "$out/main.js" --assets-dest "$app"
node_modules/hermes-compiler/hermesc/osx-bin/hermesc -emit-binary -O -w -out "$app/main.jsbundle" "$out/main.js"
xcrun simctl install "$device" "$app"

[ $# -gt 0 ] || set -- e2e
maestro --device "$device" test --format junit --output "$out/junit.xml" --debug-output "$out/maestro" --flatten-debug-output "$@"
