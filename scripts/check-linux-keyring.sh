#!/bin/bash
set -euo pipefail
[[ $(uname -s) == Linux && $(id -u) != 0 ]] || { echo 'Use a disposable unprivileged Linux user.' >&2; exit 1; }
test_executable=$(realpath "$1")
profile=$(mktemp -d "${TMPDIR:-/tmp}/corneta-linux-vault.XXXXXXXX")
bus_pid=
cleanup() {
  if [[ -n "$bus_pid" ]]; then kill "$bus_pid" 2>/dev/null || true; fi
  rm -rf -- "$profile"
}
trap cleanup EXIT
export HOME="$profile" XDG_DATA_HOME="$profile/data" XDG_CONFIG_HOME="$profile/config" XDG_RUNTIME_DIR="$profile"
mapfile -t bus < <(dbus-daemon --session --fork --address="unix:path=$profile/bus" --print-address=1 --print-pid=1)
[[ ${#bus[@]} == 2 && ${bus[1]} =~ ^[0-9]+$ ]] || { echo 'Could not start the disposable session bus.' >&2; exit 1; }
bus_pid=${bus[1]}
export DBUS_SESSION_BUS_ADDRESS=${bus[0]}
printf '%s\n' 'corneta-synthetic-keyring-fixture' | gnome-keyring-daemon --unlock --components=secrets >/dev/null
"$test_executable" --ignored --exact keys::tests::contributor_secret_service_round_trip
