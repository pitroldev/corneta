#!/bin/bash
set -euo pipefail
[[ $(uname -s) == Darwin && ${CORNETA_CONTRIBUTOR:-} == 1 ]] || exit 1
app=${1:?Expected the Contributor bundle}
name='Corneta Contributor.app'
id=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$app/Contents/Info.plist")
[[ $(basename "$app") == "$name" && "$id" == br.com.pitroldev.corneta.contributor ]] || exit 1
version=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' "$app/Contents/Info.plist")
work=$(mktemp -d "$PWD/.artifacts/contributor/install.XXXXXXXX")
work_device=$(stat -f %d "$work")
cleanup() {
  if [[ -d "$work/mount" ]]; then
    local device
    device=$(stat -f %d "$work/mount") || return 1
    if [[ "$device" != "$work_device" ]]; then hdiutil detach "$work/mount" || return 1; fi
  fi
  rm -rf -- "$work"
}
trap cleanup EXIT
mkdir "$work/previous" "$work/mount" "$work/Applications"
previous="$work/previous/$name"
installed="$work/Applications/$name"
ditto "$app" "$previous"
for field in CFBundleVersion CFBundleShortVersionString; do
  /usr/libexec/PlistBuddy -c "Set :$field 0.0.1" "$previous/Contents/Info.plist"
done
codesign --force --sign - "$previous"
bash scripts/create-macos-dmg.sh "$previous" "$work/Contributor.dmg"
bash scripts/attach-contributor-dmg.sh "$work/Contributor.dmg" "$work/mount"
[[ $(readlink "$work/mount/Applications") == /Applications ]]
ditto "$work/mount/$name" "$installed"
hdiutil detach "$work/mount"
codesign --verify --deep --strict "$installed"
if [[ ${RUNNER_ENVIRONMENT:-} == github-hosted ]]; then
  python3 scripts/macos_hosted_icons.py "$work"
  xcrun swift scripts/check-macos-launch.swift "$installed"
fi

# Package the current build with an ephemeral updater key in the disposable checkout.
cli=node_modules/@tauri-apps/cli/tauri.js
node "$cli" signer generate --ci -p '' -w "$work/key" >/dev/null
signing_config=$(node -e 'console.log(JSON.stringify({bundle:{active:true,createUpdaterArtifacts:true,macOS:{signingIdentity:"-"}},plugins:{updater:{pubkey:require("node:fs").readFileSync(process.argv[1],"utf8").trim()}}}))' "$work/key.pub")
TAURI_SIGNING_PRIVATE_KEY="$(cat "$work/key")" TAURI_SIGNING_PRIVATE_KEY_PASSWORD='' \
  node "$cli" bundle --bundles app --config src-tauri/tauri.contributor.conf.json --config "$signing_config"
cp "$app.tar.gz" "$work/update.tar.gz"
cp "$app.tar.gz.sig" "$work/update.tar.gz.sig"
CORNETA_INSTALL_FIXTURE="$work" cargo test --locked --manifest-path src-tauri/Cargo.toml \
  --test macos_update -- --ignored --exact update_installed_contributor
actual=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' "$installed/Contents/Info.plist")
[[ "$actual" == "$version" ]] || { echo "Expected installed version $version, found $actual." >&2; exit 1; }
codesign --verify --deep --strict "$installed"
diff -qr "$app" "$installed"
if [[ ${RUNNER_ENVIRONMENT:-} == github-hosted ]]; then
  xcrun swift scripts/check-macos-launch.swift "$installed" --check-login
  # The XCTest runner can read fixtures here but cannot create directories outside its sandbox.
  recording_dir="$work"
  while (( ${#recording_dir} <= 400 )); do
    recording_dir="$recording_dir/season-recordings-with-previews-and-replays"
  done
  recording_dir="$recording_dir/Café sessions"
  mkdir -p "$recording_dir" "$work/exports" "$work/after-relaunch"
  cp scripts/fixtures/macos-settings.json "$work/exports/Synthetic settings – café.json"
  TEST_RUNNER_CORNETA_INSTALLED_APP="$installed" TEST_RUNNER_CORNETA_UI_EXPORTS="$work/exports" \
    TEST_RUNNER_CORNETA_UI_RECORDING_DIR="$recording_dir" \
    xcodebuild test -project scripts/macos-ui/CornetaUI.xcodeproj -scheme CornetaUITests \
      -destination "platform=macOS,arch=$(uname -m)" -derivedDataPath "$work/xcode" \
      -parallel-testing-enabled NO -test-timeouts-enabled YES -maximum-test-execution-time-allowance 600
fi
echo "Installed the Contributor DMG and updated its application from 0.0.1 to $version."
