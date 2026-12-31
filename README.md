# IlmMaktab

Qaida, Tajweed, Arabic and memorising for children, with class reminders, tap to join for Zoom or Google Meet, homework, recordings by the teacher, and a teacher's own records of students. Version 0.7.0, a test version.

- `npm install`, then `npm test` and `npx vite build && npm run smoke`.
- `tools/build-data.mjs` packs the Quran text and lessons from IlmShelf. `tools/check-sources.py` compares every ayah with QuranEnc and Tanzil.

## Homework and recordings

IlmMaktab has no server of its own. Homework and feedback travel as messages, and a student's work or a teacher's reading as an `.ilmmaktab` file that people send each other.

- `src/homework.js` checks everything that arrives and keeps recordings in IndexedDB. `src/Homework.jsx` holds the screens, `src/WritingPad.jsx` the paper, and `src/Voice.jsx` the teacher's reading of a step or surah.
- `src/plans.js` holds the ready-made courses, one homework a week for each lesson. If you add or move a lesson, add its week in the same place. The tests check that each rule is in the ayahs of its homework.
- A teacher's reading is kept under the step's title. If you rename a step, its recordings no longer show.
- `src/shelf/` is the look and the book reader of IlmShelf 2.1.0. IlmFiqh has the same files. Change them in both.

## Listening (trial)

A switch in the Qaida and Tajweed steps lets the app listen. A match opens the next word. After three tries the child goes on, and the step is marked for the teacher.

- `src/Listen.jsx` records, `src/listen-worker.js` runs `public/listen/tajweed-v2.onnx`, and `src/listen-core.js` decides. It asks whether the sound fits the correct reading better than the usual mistake for the rule. Nothing leaves the phone.
- `src/listen-notice.js` is the AI notice of Quran Muaalem. Keep it before the first use and in About, always with the Arabic. That licence allows no ads and no paywall in an app with this model. `public/THIRD_PARTY_NOTICES.txt` has the licences.
- `src/data/listen.json` holds the expected sounds. `tools/build-listen.py` makes them, and `tools/listen-check.mjs` keeps only those that agree with `tools/sounds.mjs`. Run them again when a word or an example changes.
- `tools/listen-try.mjs` measures it on recordings outside Git. Correct readings that matched: 226 of 259 words recorded one by one, 112 of 120 ayahs by three reciters, 103 of 130 of those words made higher by computer, and 17 of 28 ayahs repeated by a group of children (some of those cuts miss the start). When one sound was changed in the expected text, 38 of 845 single words and 6 of 477 ayahs still matched. The model probably learned from some of these reciters. An earlier count of 7 of 35 words used words cut out of joined speech.
- Adding voice heights, choosing the surest heights, comparing with near letters and the full-size model (83 MB) were tried. None was clearly better: each let more wrong readings through, or refused more correct ones. A real gain needs a model trained on children and single words.
- Not tested: one child reading alone, a real phone, room noise, a spoken Tajweed mistake.

## Students, attendance and payments

A teacher adds students to a class. `src/roster.js` works out attendance, reading, homework results and what is owed, and `src/Students.jsx` holds the screens. A student uses the schedule of the class, so a one-to-one lesson is a class with one student.

- Records are kept in IndexedDB on the teacher's phone. "Save a copy" makes a file, and Google sync is optional.
- Amounts are whole numbers in hundredths. Each month and lesson keeps the fee of its time, so a new fee never changes the past.
- The app does not move money. Do not send these amounts to a server without tax advice: in the UK, a platform that knows what sellers are paid may have to report it to HMRC.

## Google sync and statistics

- Sync is optional. `GoogleDrive.java` gets a token for the `drive.appdata` scope only, `src/drive.js` talks to Google, `src/merge.js` joins the copies, and `src/Sync.jsx` runs it. Each phone writes only its own file in the hidden folder and reads all of them.
- Every record carries the time it last changed. The newest wins, and a deletion is remembered. Recordings, writing and unfinished homework are not synced.
- If the saved form changes, raise `VERSION` in `src/merge.js`. Older apps then stop instead of losing what they do not know.
- Sign-in needs an Android OAuth client in Google Cloud for `app.ilmmaktab` with the SHA-1 of the key that signed the app, and the Drive API switched on. Test downloads, the Play upload key and Play's own signing key have different SHA-1 values.
- Google Analytics needs `android/app/google-services.json`, which Git ignores. Without it the question is not shown. It counts four teacher pages, only after a yes, and never children's pages.

## Privacy

The app needs no account, has no ads and sends nothing to BM Tech Studios. The full policy is in [privacy.html](public/privacy.html), and the About page has a short version. Change both when you change what the app keeps or sends.

| Data | Where it goes |
| --- | --- |
| Progress, classes, homework, recordings, students and payments | Stays on the phone, unless someone shares it |
| The same without recordings, writing and unfinished homework | The user's own Google Drive, only after signing in |
| How often four teacher pages are opened, with a random ID, phone details and rough location | Google Analytics, only after a teacher says yes |

Before a public release, put the policy on a public web address, add that address to Play Console and the Google sign-in screen, and fill in the Data safety form. No lawyer has checked the policy.

## Not checked yet

- No Tajweed teacher has reviewed the lessons or the ready-made courses.
- The app has not been tried on a real phone. Google sync was tested only with a pretend Google Drive. Google's own sign-in page opens on an emulator, but no real account has been used.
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
