#!/bin/bash
# Builds the app for the simulator, into build/e2e. Only needed again when something native changes:
# e2e/run.sh puts the current JavaScript in it. Needs Xcode, and internet the first time
set -eo pipefail
cd "$(dirname "$0")/.."
mkdir -p build
bundle install --quiet
# Some checksums in Podfile.lock depend on the computer, so it is put back
cp ios/Podfile.lock build/Podfile.lock; trap 'mv build/Podfile.lock ios/Podfile.lock' EXIT
(cd ios && LANG=en_US.UTF-8 bundle exec pod install)
xcodebuild -quiet -workspace ios/RaiderTestApp.xcworkspace -scheme RaiderTestApp -configuration Release \
  -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' -derivedDataPath build/ios \
  ARCHS="$(uname -m)" ONLY_ACTIVE_ARCH=NO CODE_SIGNING_ALLOWED=NO
rm -rf build/e2e; mkdir -p build/e2e
mv build/ios/Build/Products/Release-iphonesimulator/RaiderTestApp.app build/e2e/
rm -rf build/ios
