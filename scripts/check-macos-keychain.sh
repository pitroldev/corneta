#!/bin/bash
set -euo pipefail
[[ $(uname -s) == Darwin && ${CORNETA_CONTRIBUTOR:-} == 1 && ${RUNNER_ENVIRONMENT:-} == github-hosted ]] || exit 1
export CARGO_TARGET_DIR="$PWD/.artifacts/contributor/target"
check() {
  cargo test --locked --manifest-path src-tauri/Cargo.toml --lib -- --ignored --exact keys::tests::contributor_keychain_round_trip --nocapture
}
default_keychain() {
  /usr/bin/security default-keychain -d user | sed -E 's/^[[:space:]]*"//; s/"[[:space:]]*$//'
}
check
original=$(default_keychain)
[[ -f "$original" ]] || { echo "The runner has no default user Keychain." >&2; exit 1; }
work=$(mktemp -d "${RUNNER_TEMP:?}/corneta-keychain.XXXXXXXX")
fixture="$work/fixture.keychain-db"
cleanup() {
  /usr/bin/security default-keychain -d user -s "$original" || return 1
  if [[ -f "$fixture" ]]; then /usr/bin/security delete-keychain "$fixture" || return 1; fi
  rmdir "$work"
}
trap cleanup EXIT
/usr/bin/security create-keychain -p corneta-ci "$fixture"
/usr/bin/security default-keychain -d user -s "$fixture"
[[ "$fixture" -ef "$(default_keychain)" ]] || { echo "The fixture is not the default Keychain." >&2; exit 1; }
/usr/bin/security unlock-keychain -p corneta-ci "$fixture"
CORNETA_TEST_KEYCHAIN_PATH="$fixture" check
