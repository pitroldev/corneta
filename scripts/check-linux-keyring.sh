#!/bin/bash
set -euo pipefail
[[ $(uname -s) == Linux && $(id -u) != 0 ]] || { echo 'Use a disposable unprivileged Linux user.' >&2; exit 1; }
test_executable=$(realpath "$1")
password=corneta-synthetic-keyring-fixture

unlock_at_login() {
  printf '%s\n' "$password" | gnome-keyring-daemon --unlock --components=secrets >/dev/null
}

# Automatic logins and window managers leave no collection, so the first save has to ask for a password.
answer_first_prompt() {
  {
    for _ in $(seq 150); do
      prompt=$(xdotool search --onlyvisible --class gcr-prompter 2>/dev/null | tail -1) || true
      [[ -z "$prompt" ]] || break
      sleep 0.2
    done
    xdotool windowfocus --sync "$prompt"
    for keys in "type $password" 'key Tab' "type $password" 'key Return'; do
      # shellcheck disable=SC2086
      xdotool $keys
      sleep 0.2
    done
  } &
}

check_vault() (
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
  "$1"
  timeout 90 "$test_executable" --ignored --exact keys::tests::contributor_secret_service_round_trip
)

check_vault unlock_at_login
check_vault answer_first_prompt
