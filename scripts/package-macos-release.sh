#!/bin/bash
set -euo pipefail
: "${APPLE_CERTIFICATE:?Missing Developer ID certificate}" "${APPLE_CERTIFICATE_PASSWORD:?Missing certificate password}"
: "${APPLE_SIGNING_IDENTITY:?Missing Developer ID identity}" "${APPLE_API_KEY:?Missing notarization key ID}"
: "${APPLE_API_ISSUER:?Missing notarization issuer}" "${APPLE_API_KEY_P8:?Missing notarization key}"
: "${TAURI_SIGNING_PRIVATE_KEY:?Missing updater signing key}" "${RELEASE_TAG:?Missing release tag}" "${RUNNER_TEMP:?Expected an ephemeral release runner}"
[[ "$APPLE_SIGNING_IDENTITY" == "Developer ID Application: "* ]] || { echo 'Expected a Developer ID Application identity.' >&2; exit 1; }
version=$(node -p 'require("./src-tauri/tauri.conf.json").version')
[[ "$RELEASE_TAG" == "v$version" ]] || { echo 'Release tag and bundle version differ.' >&2; exit 1; }
case "$(uname -m)" in
  arm64) arch=aarch64 ;;
  x86_64) arch=x86_64 ;;
  *) echo 'Unsupported release architecture.' >&2; exit 1 ;;
esac

umask 077
work=$(mktemp -d "$RUNNER_TEMP/corneta-sign.XXXXXXXX")
keychain="$work/signing.keychain-db"
cleanup() {
  hdiutil detach "$work/mounted" >/dev/null 2>&1 || true
  security delete-keychain "$keychain" >/dev/null 2>&1 || true
  rm -rf -- "$work"
}
trap cleanup EXIT
export APPLE_API_KEY_PATH="$work/notary.p8"
printf '%s' "$APPLE_API_KEY_P8" > "$APPLE_API_KEY_PATH"
printf '%s' "$APPLE_CERTIFICATE" | base64 -D > "$work/identity.p12"
keychain_pass=$(openssl rand -hex 32)
security create-keychain -p "$keychain_pass" "$keychain"
security unlock-keychain -p "$keychain_pass" "$keychain"
security set-keychain-settings -lut 21600 "$keychain"
security import "$work/identity.p12" -k "$keychain" -P "$APPLE_CERTIFICATE_PASSWORD" -T /usr/bin/codesign
security set-key-partition-list -S apple-tool:,apple: -s -k "$keychain_pass" "$keychain" >/dev/null
security list-keychains -d user -s "$keychain" "$HOME/Library/Keychains/login.keychain-db"
unset APPLE_CERTIFICATE APPLE_CERTIFICATE_PASSWORD APPLE_API_KEY_P8 keychain_pass
umask 022
# Sign with Developer ID here; submit explicitly so a polling failure can reuse Apple's submission ID.
env -u APPLE_API_KEY -u APPLE_API_ISSUER -u APPLE_API_KEY_PATH \
  node node_modules/@tauri-apps/cli/tauri.js build --bundles app --config src-tauri/tauri.release.conf.json \
    --config '{"bundle":{"createUpdaterArtifacts":false}}' -- --locked
app=src-tauri/target/release/bundle/macos/Corneta.app
update="$app.tar.gz"
codesign --verify --deep --strict "$app"
ditto -c -k --keepParent "$app" "$work/Corneta.zip"
node scripts/notarize-macos.mjs "$work/Corneta.zip" "$app"
bash scripts/create-macos-update.sh "$app" "$version"
cargo run --locked --manifest-path scripts/distribution-verify/Cargo.toml -- "$update" "$update.sig" src-tauri/tauri.conf.json
mkdir "$work/update" "$work/mounted"
tar -xzf "$update" -C "$work/update"
bash scripts/check-macos-app.sh "$work/update/Corneta.app"
xcrun stapler validate "$work/update/Corneta.app"
diff -qr "$app" "$work/update/Corneta.app"
codesign --verify --deep --strict "$work/update/Corneta.app"

output="$RUNNER_TEMP/macos-distribution"
mkdir "$output"
stem="$output/Corneta_${version}_${arch}"
bash scripts/create-macos-dmg.sh "$app" "$stem.dmg"
codesign --sign "$APPLE_SIGNING_IDENTITY" --timestamp "$stem.dmg"
node scripts/notarize-macos.mjs "$stem.dmg" "$stem.dmg"
codesign --verify --strict "$stem.dmg"
hdiutil attach -readonly -nobrowse -mountpoint "$work/mounted" "$stem.dmg"
diff -qr "$app" "$work/mounted/Corneta.app"
spctl --assess --type execute "$work/mounted/Corneta.app"
cp "$update" "$stem.app.tar.gz"
cp "$update.sig" "$stem.app.tar.gz.sig"
