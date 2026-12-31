import React from "react";
import TouchChoice from "./shelf/TouchChoice.jsx";
import { SyncChoice } from "./Sync.jsx";
export default function About({ sync }) {
  return (
    <article>
      <h1>About IlmMaktab</h1>
      <p>Part of the IlmShelf family. This is an early version, 0.6.0.</p>
      <h3>What has been checked</h3>
      <ul>
        <li>All 571 ayahs in the app match QuranEnc exactly. Their letters and vowels also match Tanzil.</li>
        <li>A test reads each Qaida word letter by letter and compares it with the printed reading.</li>
        <li>The letters in each Tajweed example match the rule being taught.</li>
      </ul>
      <h3>What has not been checked</h3>
      <ul>
        <li>No Tajweed teacher or scholar has reviewed the lessons, or the ready-made courses and their homework, yet. A computer check can find a wrong letter, but it cannot judge teaching.</li>
        <li>The app has no recordings of its own. A teacher can record each lesson and surah and send it to their students. What they say is theirs, and nobody at IlmMaktab checks it.</li>
      </ul>
      <h3>Sources</h3>
      <ul>
        <li>Quran text, Hafs Uthmani script: QuranEnc.com.</li>
        <li>Second text used for checking: Tanzil.net.</li>
        <li>English word meanings and Tajweed colours: Quran.com. The authors are not named there.</li>
        <li>Qaida, Tajweed and Arabic lessons: written for IlmShelf. The Urdu was also written for it.</li>
        <li>Ready-made courses and homework: written for IlmMaktab from these lessons. Nothing is copied from another academy.</li>
        <li>Fonts: Amiri, Figtree, Literata and Noto Nastaliq Urdu, under the SIL Open Font License.</li>
      </ul>
      <TouchChoice />
      <SyncChoice sync={sync} />
      <h3>Privacy</h3>
      <p>There are no ads, and IlmMaktab has no server. Signing in with Google is your choice. If you do, your classes and passcodes, homework, students, payments and lesson progress are kept in a private folder in your own Google Drive, under Google's terms. IlmMaktab's makers cannot open it, and recordings and writing are not in it. Google Analytics is off unless a teacher says yes under My students, and children's pages are never counted. Progress, classes, homework and passcodes stay on this phone. So do a teacher's students, with their attendance, marks, notes and payments, until the teacher deletes them, saves a copy or signs in with Google. A recording made while memorising is kept only while its page is open. Homework recordings and writing stay on the phone until you delete the homework. They leave it only when a grown-up sends them, and then a copy is in the app you sent them with and on the teacher's phone. A link to a class recording opens on Zoom, Google Drive or YouTube. Those sites and Google Meet have their own rules and ages, so a parent should set them up.</p>
      <p><a href="./privacy.html">Read the full privacy policy</a></p>
    </article>
  );
}
