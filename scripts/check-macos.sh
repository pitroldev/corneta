#!/bin/bash
set -euo pipefail
[[ $(uname -s) == Darwin && ${CORNETA_CONTRIBUTOR:-} == 1 ]] || { echo 'Use a disposable macOS Contributor checkout.' >&2; exit 1; }
export PATH="$PWD/.artifacts/media-tools:$PATH"
export CARGO_TARGET_DIR="$PWD/.artifacts/contributor/target"
export MACOSX_DEPLOYMENT_TARGET=14.0
pnpm contrib:app:build
# Exercise the installed layout with the isolated identity and no distribution credentials.
node node_modules/@tauri-apps/cli/tauri.js bundle --bundles app \
  --config src-tauri/tauri.contributor.conf.json \
  --config '{"bundle":{"active":true,"createUpdaterArtifacts":false,"macOS":{"signingIdentity":"-"}}}'
app="$CARGO_TARGET_DIR/release/bundle/macos/Corneta Contributor.app"
bash scripts/check-macos-app.sh "$app"
"$app/Contents/MacOS/ffmpeg" -hide_banner -version
"$app/Contents/MacOS/mediamtx" --version
python3 scripts/check-macos-sidecar.py "$app/Contents/MacOS/ffmpeg"
if [[ ${RUNNER_ENVIRONMENT:-} == github-hosted ]]; then
  xcrun swift scripts/check-macos-launch.swift "$app"
fi
cargo clippy --locked --manifest-path src-tauri/Cargo.toml --all-targets --all-features -- -D warnings
cargo test --locked --manifest-path src-tauri/Cargo.toml --all-targets
cargo test --locked --manifest-path src-tauri/Cargo.toml --lib -- --ignored --skip contributor_keychain_round_trip --test-threads=1
if [[ ${RUNNER_ENVIRONMENT:-} == github-hosted ]]; then
  cargo test --locked --manifest-path src-tauri/Cargo.toml --lib -- --ignored --exact keys::tests::contributor_keychain_round_trip
fi
