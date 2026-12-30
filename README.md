# IlmMaktab

Qaida, Tajweed, Arabic and memorising for children, with class reminders, tap to join for Zoom or Google Meet, homework, and recordings by the teacher. Version 0.3.0, a test version.

- `npm install`, then `npm test` and `npx vite build && npm run smoke`.
- `tools/build-data.mjs` packs the Quran text and lessons from IlmShelf. `tools/check-sources.py` compares every ayah with QuranEnc and Tanzil.

## Homework and recordings

There is no server. Homework and feedback travel as messages, and a student's work or a teacher's reading as an `.ilmmaktab` file that people send each other.

- `src/homework.js` checks everything that arrives and keeps recordings in IndexedDB. `src/Homework.jsx` holds the screens, `src/WritingPad.jsx` the paper, and `src/Voice.jsx` the teacher's reading of a step or surah.
- `src/plans.js` holds the ready-made courses, one homework a week for each lesson. If you add or move a lesson, add its week in the same place. The tests check that each rule is in the ayahs of its homework.
- A teacher's reading is kept under the step's title. If you rename a step, its recordings no longer show.
- `src/shelf/` is the look and the book reader of IlmShelf 2.1.0. IlmFiqh has the same files. Change them in both.

## Not checked yet

- No Tajweed teacher has reviewed the lessons or the ready-made courses.
- The app has not been tried on a real phone.
- The app has no recordings of its own. A changed class needs a new invite.
- Sending `.ilmmaktab` files through WhatsApp or other apps has not been tried.

## Issues and releases

Report a bug or an idea under **Issues**. A finished issue joins the open milestone, and the release closes that milestone.

1. Raise `versionCode` and `versionName` in `android/app/build.gradle` and `version` in `package.json`, and write `docs/release-notes/VERSION.md`. Merge it into `main` by pull request.
2. On GitHub, open **Actions > Release** and start it on `main`. With both boxes off it only builds and checks. **publish** makes the GitHub release, and **play_upload** sends a signed bundle to the Google Play track you choose. From a Mac, `./tools/release.sh --publish` makes the same GitHub release.

An administrator adds these secrets in the GitHub settings. Never commit their values.

| Secret | Purpose |
| --- | --- |
| `DEBUG_KEYSTORE_B64` | Test key that signs the APK on GitHub, in base64. Needed to publish, because Android updates an app only with the same key |
| `UPLOAD_KEYSTORE_B64` | Google Play upload key (PKCS12, alias `upload`), in base64 |
| `UPLOAD_KEY_PASSWORD` | Its password |
| `PLAY_SERVICE_ACCOUNT_JSON` | Google service account with release access to this app |

Google Play needs the app to exist in Play Console first, with its first bundle uploaded there by hand. Production also needs the repository variable `PLAY_PRODUCTION_ENABLED=true`.
