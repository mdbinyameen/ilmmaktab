import React from "react";
import { Notice } from "./Listen.jsx";
import TouchChoice from "./shelf/TouchChoice.jsx";
import { SyncChoice } from "./Sync.jsx";
export default function About({ sync }) {
  return (
    <article>
      <h1>About IlmMaktab</h1>
      <p>Part of the IlmShelf family. This is an early version, 0.7.0.</p>
      <h3>What has been checked</h3>
      <ul>
        <li>All 571 ayahs in the app match QuranEnc exactly. Their letters and vowels also match Tanzil.</li>
        <li>A test reads each Qaida word letter by letter and compares it with the printed reading.</li>
        <li>The letters in each Tajweed example match the rule being taught.</li>
      </ul>
      <h3>What has not been checked</h3>
      <ul>
        <li>No Tajweed teacher or scholar has reviewed the lessons, or the ready-made courses and their homework, yet. A computer check can find a wrong letter, but it cannot judge teaching.</li>
        <li>Listening is a trial. A computer model compares a reading with the lesson, and it can be wrong both ways. It learned mostly from grown men, so it may refuse a child who reads correctly. It has not been tested with a child reading alone, and single words are harder for it than whole ayahs. It cannot hear every rule, or tell four counts from six. Only a teacher can say that a reading is correct.</li>
        <li>The app has no recordings of its own. A teacher can record each lesson and surah and send it to their students. What they say is theirs, and nobody at IlmMaktab checks it.</li>
      </ul>
      <h3>About the listening</h3>
      <Notice />
      <h3>Sources</h3>
      <ul>
        <li>Quran text, Hafs Uthmani script: QuranEnc.com.</li>
        <li>Second text used for checking: Tanzil.net.</li>
        <li>English word meanings and Tajweed colours: Quran.com. The authors are not named there.</li>
        <li>Qaida, Tajweed and Arabic lessons: written for IlmShelf. The Urdu was also written for it.</li>
        <li>Ready-made courses and homework: written for IlmMaktab from these lessons. Nothing is copied from another academy.</li>
        <li>Listening model: Tajweed v2 by HisnLabs, Apache License 2.0. It builds on Whisper Base Quran by Tarteel and Quran Muaalem by obadx. Sound scripts: quran-transcript by obadx, MIT License, made from the Quran text of Tanzil.net. It runs with ONNX Runtime by Microsoft, MIT License. <a href="/THIRD_PARTY_NOTICES.txt">Read the full licences</a>.</li>
        <li>Fonts: Amiri, Figtree, Literata and Noto Nastaliq Urdu, under the SIL Open Font License.</li>
      </ul>
      <TouchChoice />
      <SyncChoice sync={sync} />
      <h3>Privacy</h3>
      <p>There are no ads, and IlmMaktab has no server. Signing in with Google is your choice. If you do, your classes and passcodes, homework, students, payments and lesson progress are kept in a private folder in your own Google Drive, under Google's terms. IlmMaktab's makers cannot open it, and recordings and writing are not in it. Google Analytics is off unless a teacher says yes under My students, and children's pages are never counted. Progress, classes, homework and passcodes stay on this phone. So do a teacher's students, with their attendance, marks, notes and payments, until the teacher deletes them, saves a copy or signs in with Google. When the app listens, the check runs on this phone, and the sound is dropped straight after it. A recording made while memorising is kept only while its page is open. Homework recordings and writing stay on the phone until you delete the homework. They leave it only when a grown-up sends them, and then a copy is in the app you sent them with and on the teacher's phone. A link to a class recording opens on Zoom, Google Drive or YouTube. Those sites and Google Meet have their own rules and ages, so a parent should set them up.</p>
      <p><a href="./privacy.html">Read the full privacy policy</a></p>
    </article>
  );
}
