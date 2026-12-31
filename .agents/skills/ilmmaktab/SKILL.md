---
name: ilmmaktab
description: Develop, debug, test or release IlmMaktab, the Android app for children's Qaida, Tajweed, Arabic and memorising, with classes, homework and a teacher's student records. Use for any work in this repository.
---

# IlmMaktab

Start with `git status -sb`, `git log -3 --oneline` and `gh pr list`, and keep any unfinished work you find. Pull requests may be stacked, so the newest code is often on a branch and not on `main`. `README.md` describes the features, limits, privacy and release. Read it first. The code is the authority: if a document disagrees with it, fix the document.

## The family

IlmShelf (library, prayer times, watch), IlmMaktab (children and teachers) and IlmFiqh (finds hadith and fatwas) are three repositories of one maker, BM Tech Studios. They share one look. `src/shelf/` must stay identical in IlmMaktab and IlmFiqh. `Wheel.jsx` is the same in all three.

## Rules

- **Authenticity first.** Never invent, rewrite or machine-translate Quran, hadith or rulings. Compare religious text letter by letter with its source, in a test that fails the build. Hide doubtful text and say so.
- Say what no teacher or scholar has reviewed.
- Merge, release, publish or upload only when the user asks for that one. Never merge with `--admin`.
- Never create, print or commit credentials. `google-services*.json` stays out of Git.
- This is an app for children. No ads, and nothing is counted on children's pages. Anything that leaves the phone comes after the grown-up question (`GrownUp` in `src/ui.jsx`).
- When what the app keeps or sends changes, change `public/privacy.html`, `src/About.jsx` and the README together.
- Use `Wheel.jsx` for a list of choices, never a plain `<select>`, and `src/shelf/haptics.js` for touch feedback.
- Write for people with simple English. Say whether a result came from a test, an emulator or a real phone.

## Where things are

| Part | Files |
| --- | --- |
| Lessons | `src/lessons/`, `src/Steps.jsx`, `src/Course.jsx`, ready-made courses in `src/plans.js` |
| Classes and reminders | `src/classes.js`, `src/Classes.jsx` |
| Listening (trial) | `src/Listen.jsx`, `src/listen-core.js`, `src/listen-worker.js`, measured with `tools/listen-try.mjs` |
| Homework, writing, recordings | `src/homework.js`, `src/Homework.jsx`, `src/WritingPad.jsx`, `src/Voice.jsx` |
| Students, attendance, payments | `src/roster.js`, `src/Students.jsx` |
| Google sync | `src/merge.js`, `src/drive.js`, `src/Sync.jsx`, `GoogleDrive.java` |
| Usage counts | `src/usage.jsx`, `UsageCounts.java` |

## Traps

- Every saved record carries the time it changed (`t`). Delete through `drop` in `src/merge.js`, or a synced phone brings the record back. Raise `VERSION` there when the saved form changes.
- `index.html` has a content security policy. A new web address fails without an error on the page until it is added to `connect-src`.
- The smoke tests read `dist`, so build first. `npm run build`, then the four files in `test/*smoke.mjs` can run at the same time.
- Android needs JDK 21: `npx vite build && npx cap sync android && ./android/gradlew -p android :app:assembleRelease`.
- Sign-in works only for an app signed with a key whose SHA-1 is in Google Cloud.
