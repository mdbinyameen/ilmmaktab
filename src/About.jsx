import React from "react";
export default function About() {
  return (
    <article>
      <h1>About IlmMaktab</h1>
      <p>Part of the IlmShelf family. This is an early version, 0.1.0.</p>
      <h3>What has been checked</h3>
      <ul>
        <li>All 571 ayahs in the app match QuranEnc exactly. Their letters and vowels also match Tanzil.</li>
        <li>A test reads each Qaida word letter by letter and compares it with the printed reading.</li>
        <li>The letters in each Tajweed example match the rule being taught.</li>
      </ul>
      <h3>What has not been checked</h3>
      <ul>
        <li>No Tajweed teacher or scholar has reviewed the lessons yet. A computer check can find a wrong letter, but it cannot judge teaching.</li>
        <li>There is no recitation audio. Learn the sounds from a teacher.</li>
      </ul>
      <h3>Sources</h3>
      <ul>
        <li>Quran text, Hafs Uthmani script: QuranEnc.com.</li>
        <li>Second text used for checking: Tanzil.net.</li>
        <li>English word meanings and Tajweed colours: Quran.com. The authors are not named there.</li>
        <li>Qaida, Tajweed and Arabic lessons: written for IlmShelf. The Urdu was also written for it.</li>
        <li>Fonts: Amiri, Figtree and Noto Nastaliq Urdu, under the SIL Open Font License.</li>
      </ul>
      <h3>Privacy</h3>
      <p>There are no accounts, ads or tracking. Progress, classes and passcodes stay on this phone. A recording is kept only while its page is open, and leaves the phone only when a grown-up sends it. Zoom and Google Meet have their own rules and ages, so a parent should set them up.</p>
    </article>
  );
}
