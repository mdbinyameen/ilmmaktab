#!/usr/bin/env bash
# Builds and checks the version in android/app/build.gradle. With --publish it also makes the GitHub release, from main only.
set -euo pipefail
cd "$(dirname "$0")/.."
repo=mdbinyameen/ilmmaktab
version="$(sed -n 's/.*versionName "\(.*\)".*/\1/p' android/app/build.gradle)"
notes="docs/release-notes/$version.md" out="builds/v$version"
test -s "$notes"
test "$(node -p 'require("./package.json").version')" = "$version"
if [ "${1:-}" = --publish ]; then
  git fetch -q origin main
  if [ -n "$(git status --porcelain)" ] || [ "$(git rev-parse HEAD)" != "$(git rev-parse FETCH_HEAD)" ]; then
    echo "Publish only from a clean main that matches GitHub." >&2; exit 1
  fi
  if gh release view "v$version" --repo "$repo" >/dev/null 2>&1; then echo "v$version already exists." >&2; exit 1; fi
fi

python3 -m unittest discover -s tools -p '*_test.py'
npm run build
npm run smoke
npx cap sync android
./android/gradlew -p android :app:assembleRelease
mkdir -p "$out"
cp android/app/build/outputs/apk/release/app-release.apk "$out/IlmMaktab-Android.apk"
(cd "$out" && shasum -a 256 IlmMaktab-Android.apk > SHA256SUMS)
echo "Built $out"

if [ "${1:-}" = --publish ]; then
  gh release create "v$version" "$out/IlmMaktab-Android.apk" "$out/SHA256SUMS" --repo "$repo" --target "$(git rev-parse HEAD)" \
    --title "IlmMaktab $version" --notes-file "$notes" --latest
  python3 -c "import sys; sys.path.insert(0, 'tools'); import issues; issues.released('$version')" || echo "The release is out, but its issues were not updated."
fi
