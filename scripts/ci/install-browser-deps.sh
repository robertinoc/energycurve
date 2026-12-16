#!/usr/bin/env bash
# Installs the system libraries ONE Playwright browser needs on a CI runner.
#
#   scripts/ci/install-browser-deps.sh <chromium|firefox|webkit>
#
# Called by the e2e-shard job in .github/workflows/ci.yml. Why it exists, in
# the order it was learnt (the long version is in docs/ci.md):
#
# - `npx playwright install-deps chromium webkit firefox`, in every shard, asked
#   apt for ~138 MB of packages whatever the shard was going to run. On a slow
#   day the Ubuntu mirror served that at under 1 MB/s.
# - The step wrapped each attempt in `timeout 240s`. The timeout killed npx, but
#   not the `sudo apt-get` underneath it, which kept running and kept the dpkg
#   lock. The second attempt then waited 180 s on that orphan and gave up with
#   "Could not get lock /var/lib/dpkg/lock-frontend ... held by process N
#   (apt-get)". All 38 jobs (22 runs) that failed at this step between the
#   lock timeout going in on 26/10 and 16/12/2026 failed exactly that way: the
#   lock holder was our own first attempt, not the runner's
#   unattended-upgrades.
#
# So this script:
#
# 1. Asks only for the browser this shard runs (`--dry-run` lists what is
#    missing: on the 20261129 image, 9 font packages / 21 MB for chromium,
#    181 packages / 114 MB for webkit).
# 2. Never kills apt. The step's `timeout-minutes` is the only ceiling, and it
#    stops the whole job, so nothing is left holding the lock for a retry.
# 3. Makes apt wait for the lock instead of giving up, and retry downloads.
# 4. Keeps the downloaded .deb files in a directory actions/cache can save,
#    so the next run installs from the cache instead of from the mirror.
# 5. Tries the runner image's package lists first and only runs
#    `apt-get update` (another 14 MB from the same mirror) if that fails.

set -euo pipefail

browser="${1:?usage: install-browser-deps.sh <chromium|firefox|webkit>}"
archives="${APT_ARCHIVES_DIR:-$HOME/.cache/apt-archives}"

# The runner's own apt timers, which can hold the lock when the job starts.
sudo systemctl stop unattended-upgrades.service 2>/dev/null || true
sudo systemctl disable --now apt-daily.timer apt-daily-upgrade.timer 2>/dev/null || true

mkdir -p "$archives"

# Whatever happens, leave the archive directory readable by the runner user,
# or actions/cache cannot save it (apt writes it as root).
finish() {
  sudo apt-get autoclean -qq >/dev/null 2>&1 || true
  sudo rm -rf "$archives/partial" "$archives/lock"
  sudo chown -R "$(id -u):$(id -g)" "$archives"
  echo "apt archive cache: $(find "$archives" -name '*.deb' | wc -l) packages, $(du -sh "$archives" | cut -f1)"
}
trap finish EXIT

# Global apt options, because `playwright install-deps` (the fallback below)
# calls apt-get itself and takes no flags.
sudo tee /etc/apt/apt.conf.d/99ci >/dev/null <<EOF
DPkg::Lock::Timeout "300";
Acquire::Retries "5";
Acquire::http::Timeout "30";
Acquire::https::Timeout "30";
Dir::Cache::Archives "$archives/";
APT::Sandbox::User "root";
EOF

if report="$(npx playwright install-deps --dry-run "$browser" 2>&1)"; then
  echo "All system dependencies for $browser are already on the runner."
  exit 0
fi

# "Missing system dependencies (N):" followed by one indented package per line.
missing="$(printf '%s\n' "$report" | sed -n 's/^  \([a-z0-9][a-z0-9.+:~-]*\)$/\1/p' | tr '\n' ' ')"

install() {
  sudo DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends "$@"
}

if [ -n "$missing" ]; then
  echo "Missing for $browser: $missing"
  # shellcheck disable=SC2086 # one word per package, on purpose
  if install $missing; then
    exit 0
  fi
  echo "::notice::apt could not install from the runner image's package lists; refreshing them and trying once more."
else
  printf '%s\n' "$report"
  echo "::notice::playwright install-deps --dry-run did not produce a package list; falling back to the full install."
fi

sudo apt-get update
if [ -n "$missing" ]; then
  # shellcheck disable=SC2086
  install $missing
else
  npx playwright install-deps "$browser"
fi
