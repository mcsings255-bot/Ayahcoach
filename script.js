
// ==========================================
// AYAHCOACH - COMPLETE JAVASCRIPT
// Quran Reader
// Listen & Repeat
// Recitation Coach
// Tajweed
// Automatic Location Prayer Times
// Automatic Adhan
// ==========================================

const API = "https://api.alquran.cloud/v1";

const AUDIO_URL =
  "https://cdn.islamic.network/quran/audio/128/ar.alafasy/";

let allSurahs = [];
let currentAudio = null;
let repeatEnabled = false;

let mediaRecorder = null;
let recordedChunks = [];
let recordingStream = null;

let prayerTimings = {};
let prayerTimezone = null;
let prayerInterval = null;
let adhanEnabled = false;
let lastAdhanPlayed = "";

let detectedLatitude = null;
let detectedLongitude = null;
let detectedCity = "";
let detectedCountry = "";

// ==========================================
// HELPERS
// ==========================================

function getElement(id) {
  return document.getElementById(id);
}

function setText(id, text) {
  const element = getElement(id);
  if (element) element.textContent = text;
}

function showPage(pageId) {
  document.querySelectorAll(".page").forEach(page => {
    page.classList.remove("active");
  });

  const page = getElement(pageId);

  if (page) {
    page.classList.add("active");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
}

function stopCurrentAudio() {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }
}

// ==========================================
// QURAN - LOAD SURAH LIST
// ==========================================

async function loadSurahs() {
  const list = getElement("surahList");
  const listenSelect = getElement("listenSurah");

  if (list) {
    list.innerHTML = "<p>Loading Surahs...</p>";
  }

  try {
    const response = await fetch(`${API}/surah`);

    if (!response.ok) {
      throw new Error("Quran API request failed.");
    }

    const result = await response.json();

    if (result.code !== 200 || !Array.isArray(result.data)) {
      throw new Error("Invalid Surah data.");
    }

    allSurahs = result.data;

    if (list) {
      list.innerHTML = "";

      allSurahs.forEach(surah => {
        const button = document.createElement("button");

        button.type = "button";
        button.innerHTML = `
          <strong>${surah.number}. ${surah.englishName}</strong>
          <br>
          <span>${surah.name} · ${surah.numberOfAyahs} Ayahs</span>
        `;

        button.addEventListener("click", () => {
          loadSurah(surah.number);
        });

        list.appendChild(button);
      });
    }

    if (listenSelect) {
      listenSelect.innerHTML =
        '<option value="">Choose a Surah</option>';

      allSurahs.forEach(surah => {
        const option = document.createElement("option");

        option.value = surah.number;
        option.textContent =
          `${surah.number}. ${surah.englishName}`;

        listenSelect.appendChild(option);
      });
    }

    console.log("114 Surahs loaded.");

  } catch (error) {
    console.error("Surah error:", error);

    if (list) {
      list.innerHTML = `
        <p>Unable to load Surahs.</p>
        <button onclick="loadSurahs()">Try Again</button>
      `;
    }
  }
}

// ==========================================
// QURAN - LOAD AYahs AND TRANSLATION
// ==========================================

async function loadSurah(surahNumber) {
  const content = getElement("quranContent");

  if (!content) return;

  content.innerHTML = "<p>Loading Ayahs...</p>";

  try {
    const response = await fetch(
      `${API}/surah/${surahNumber}/editions/quran-uthmani,en.sahih`
    );

    if (!response.ok) {
      throw new Error("Quran request failed.");
    }

    const result = await response.json();

    if (
      result.code !== 200 ||
      !Array.isArray(result.data) ||
      result.data.length < 2
    ) {
      throw new Error("Ayahs unavailable.");
    }

    const arabicData = result.data[0];
    const englishData = result.data[1];

    if (
      !arabicData.ayahs ||
      !englishData.ayahs
    ) {
      throw new Error("Ayah data missing.");
    }

    content.innerHTML = "";

    const heading = document.createElement("div");
    heading.className = "surah-heading";

    heading.innerHTML = `
      <h2>${arabicData.englishName}</h2>
      <p>${arabicData.name}</p>
      <p>${arabicData.englishNameTranslation}</p>
      <p>${arabicData.numberOfAyahs} Ayahs</p>
    `;

    content.appendChild(heading);

    if (surahNumber !== 1 && surahNumber !== 9) {
      const bismillah = document.createElement("div");
      bismillah.className = "selected-ayah";
      bismillah.textContent =
        "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ";

      content.appendChild(bismillah);
    }

    arabicData.ayahs.forEach((ayah, index) => {
      const englishAyah = englishData.ayahs[index];

      const card = document.createElement("div");
      card.className = "ayah-card";

      const number = document.createElement("p");
      number.className = "ayah-number";
      number.textContent = `Ayah ${ayah.numberInSurah}`;

      const arabic = document.createElement("p");
      arabic.className = "ayah-arabic";
      arabic.textContent = ayah.text;

      const translation = document.createElement("p");
      translation.className = "ayah-translation";
      translation.textContent =
        englishAyah?.text || "Translation unavailable.";

      const playButton = document.createElement("button");
      playButton.textContent = "▶ Play Ayah";

      playButton.addEventListener("click", () => {
        playAyah(ayah.number);
      });

      card.appendChild(number);
      card.appendChild(arabic);
      card.appendChild(translation);
      card.appendChild(playButton);

      content.appendChild(card);
    });

    console.log("Surah loaded:", arabicData.englishName);

  } catch (error) {
    console.error("Ayah loading error:", error);

    content.innerHTML = `
      <h3>Unable to load Ayahs</h3>
      <p>Please check your internet connection.</p>
      <button onclick="loadSurah(${surahNumber})">
        Try Again
      </button>
    `;
  }
}

// ==========================================
// QURAN AUDIO
// ==========================================

function playAyah(globalNumber) {
  stopCurrentAudio();

  currentAudio = new Audio(
    `${AUDIO_URL}${globalNumber}.mp3`
  );

  currentAudio.play().catch(error => {
    console.error("Audio error:", error);
    alert("Unable to play Quran audio. Check your connection.");
  });
}

// ==========================================
// LISTEN & REPEAT
// ==========================================

function updateListenAyahs() {
  const surahSelect = getElement("listenSurah");
  const ayahSelect = getElement("listenAyah");

  if (!surahSelect || !ayahSelect) return;

  const surahNumber = Number(surahSelect.value);

  ayahSelect.innerHTML =
    '<option value="">Choose an Ayah</option>';

  const surah = allSurahs.find(
    item => item.number === surahNumber
  );

  if (!surah) return;

  for (let i = 1; i <= surah.numberOfAyahs; i++) {
    const option = document.createElement("option");
    option.value = i;
    option.textContent = `Ayah ${i}`;
    ayahSelect.appendChild(option);
  }

  setText("selectedAyahText", "اختر سورة وآية");
  setText("listenMessage", "");
  stopCurrentAudio();
}

async function updateSelectedAyah() {
  const surahNumber = Number(getElement("listenSurah")?.value);
  const ayahNumber = Number(getElement("listenAyah")?.value);

  if (!surahNumber || !ayahNumber) return;

  try {
    const response = await fetch(
      `${API}/surah/${surahNumber}/editions/quran-uthmani`
    );

    if (!response.ok) throw new Error("Ayah request failed.");

    const result = await response.json();
    const ayah = result.data.ayahs[ayahNumber - 1];

    if (!ayah) throw new Error("Ayah not found.");

    setText("selectedAyahText", ayah.text);
    setText(
      "listenMessage",
      `Surah ${result.data.englishName} · Ayah ${ayahNumber}`
    );

  } catch (error) {
    console.error(error);
    setText("listenMessage", "Unable to load selected Ayah.");
  }
}

function getSelectedGlobalAyah() {
  const surahNumber = Number(getElement("listenSurah")?.value);
  const ayahNumber = Number(getElement("listenAyah")?.value);

  if (!surahNumber || !ayahNumber) return null;

  const surah = allSurahs.find(
    item => item.number === surahNumber
  );

  if (!surah || ayahNumber > surah.numberOfAyahs) return null;

  const previousAyahs = allSurahs
    .filter(item => item.number < surahNumber)
    .reduce(
      (total, item) => total + item.numberOfAyahs,
      0
    );

  return previousAyahs + ayahNumber;
}

function playSelectedAyah() {
  const globalNumber = getSelectedGlobalAyah();

  if (!globalNumber) {
    setText("listenMessage", "Select a Surah and Ayah first.");
    return;
  }

  stopCurrentAudio();

  currentAudio = new Audio(
    `${AUDIO_URL}${globalNumber}.mp3`
  );

  currentAudio.addEventListener("ended", () => {
    if (repeatEnabled) {
      currentAudio.currentTime = 0;
      currentAudio.play().catch(console.error);
    }
  });

  currentAudio.play().catch(error => {
    console.error(error);
    setText("listenMessage", "Unable to play audio.");
  });

  setText("listenMessage", "Playing recitation...");
}

function changeAyah(direction) {
  const surahSelect = getElement("listenSurah");
  const ayahSelect = getElement("listenAyah");

  if (!surahSelect || !ayahSelect || !surahSelect.value) {
    setText("listenMessage", "Select a Surah first.");
    return;
  }

  let surahNumber = Number(surahSelect.value);
  let ayahNumber = Number(ayahSelect.value) || 1;

  const surah = allSurahs.find(
    item => item.number === surahNumber
  );

  if (!surah) return;

  ayahNumber += direction;

  if (ayahNumber > surah.numberOfAyahs) {
    if (surahNumber === 114) {
      ayahNumber = surah.numberOfAyahs;
    } else {
      surahNumber++;
      ayahNumber = 1;
    }
  }

  if (ayahNumber < 1) {
    if (surahNumber === 1) {
      ayahNumber = 1;
    } else {
      surahNumber--;
      const previousSurah = allSurahs.find(
        item => item.number === surahNumber
      );
      ayahNumber = previousSurah.numberOfAyahs;
    }
  }

  surahSelect.value = surahNumber;
  updateListenAyahs();

  ayahSelect.value = ayahNumber;

  stopCurrentAudio();
  updateSelectedAyah();
}

// ==========================================
// RECITATION COACH
// ==========================================

async function startRecording() {
  if (!navigator.mediaDevices?.getUserMedia) {
    setText(
      "coachMessage",
      "Microphone requires HTTPS or localhost."
    );
    return;
  }

  try {
    recordingStream = await navigator.mediaDevices.getUserMedia({
      audio: true
    });

    recordedChunks = [];

    mediaRecorder = new MediaRecorder(recordingStream);

    mediaRecorder.ondataavailable = event => {
      if (event.data.size > 0) {
        recordedChunks.push(event.data);
      }
    };

    mediaRecorder.onstop = () => {
      const blob = new Blob(recordedChunks, {
        type: mediaRecorder.mimeType || "audio/webm"
      });

      const audioURL = URL.createObjectURL(blob);

      const playback = getElement("recordingPlayback");

      if (playback) playback.src = audioURL;

      recordingStream?.getTracks().forEach(track => track.stop());
      recordingStream = null;

      setText("recordingStatus", "Recording complete.");
      setText("coachMessage", "Your recording is ready.");
    };

    mediaRecorder.start();

    getElement("startRecording").disabled = true;
    getElement("stopRecording").disabled = false;

    setText("recordingStatus", "🔴 Recording...");
    setText("coachMessage", "Recite your Quran passage.");

  } catch (error) {
    console.error("Recording error:", error);

    setText(
      "coachMessage",
      "Microphone permission was denied or unavailable."
    );
  }
}

function stopRecording() {
  if (mediaRecorder && mediaRecorder.state === "recording") {
    mediaRecorder.stop();
  }

  if (getElement("startRecording")) {
    getElement("startRecording").disabled = false;
  }

  if (getElement("stopRecording")) {
    getElement("stopRecording").disabled = true;
  }
}

// ==========================================
// AUTOMATIC LOCATION DETECTION
// ==========================================

function loadPrayerTimes() {
  const status = getElement("prayerStatus");

  if (status) {
    status.textContent = "Detecting your location...";
  }

  if (!navigator.geolocation) {
    setText(
      "prayerStatus",
      "Your browser does not support location detection."
    );
    return;
  }

  navigator.geolocation.getCurrentPosition(
    async position => {
      detectedLatitude = position.coords.latitude;
      detectedLongitude = position.coords.longitude;

      await getLocationName();
      await fetchPrayerTimes();
    },

    error => {
      console.error("Location error:", error);

      setText(
        "prayerStatus",
        "Location permission is required. Allow location access and try again."
      );
    },

    {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 300000
    }
  );
}

// ==========================================
// DETECT CITY AND COUNTRY
// ==========================================

async function getLocationName() {
  try {
    const response = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${detectedLatitude}&longitude=${detectedLongitude}&localityLanguage=en`
    );

    if (!response.ok) {
      throw new Error("Location name request failed.");
    }

    const data = await response.json();

    detectedCity =
      data.city ||
      data.locality ||
      data.principalSubdivision ||
      "Your Location";

    detectedCountry = data.countryName || "";

  } catch (error) {
    console.error("City detection error:", error);

    detectedCity = "Your Location";
    detectedCountry = "";
  }
}

// ==========================================
// GET LOCAL PRAYER TIMES
// ==========================================

async function fetchPrayerTimes() {
  setText("prayerStatus", "Loading local prayer times...");

  try {
    const timestamp = Math.floor(Date.now() / 1000);

    const url =
      `https://api.aladhan.com/v1/timings/${timestamp}` +
      `?latitude=${detectedLatitude}` +
      `&longitude=${detectedLongitude}` +
      `&method=3`;

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error("Prayer time API failed.");
    }

    const result = await response.json();

    if (result.code !== 200 || !result.data) {
      throw new Error("Prayer times unavailable.");
    }

    prayerTimings = result.data.timings;
    prayerTimezone = result.data.meta.timezone;

    if (!prayerTimezone) {
      throw new Error("Location timezone unavailable.");
    }

    setText(
      "prayerStatus",
      `📍 ${detectedCity}, ${detectedCountry}`
    );

    const prayers = [
      "Fajr",
      "Dhuhr",
      "Asr",
      "Maghrib",
      "Isha"
    ];

    prayers.forEach(prayer => {
      setText(prayer, prayerTimings[prayer] || "--:--");
    });

    if (prayerInterval) {
      clearInterval(prayerInterval);
    }

    updateNextPrayer();

    prayerInterval = setInterval(() => {
      updateNextPrayer();
      checkAutomaticAdhan();

      // Refresh the daily timings when the detected
      // location's calendar date changes.
      checkPrayerDateChange();
    }, 1000);

    console.log("Prayer times loaded for:", prayerTimezone);

  } catch (error) {
    console.error("Prayer time error:", error);

    setText(
      "prayerStatus",
      "Unable to load prayer times. Check your connection and refresh."
    );
  }
}

// ==========================================
// LOCATION TIMEZONE HELPERS
// ==========================================

function getLocationDateParts(date = new Date()) {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: prayerTimezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  });

  const parts = formatter.formatToParts(date);

  const values = {};

  parts.forEach(part => {
    values[part.type] = part.value;
  });

  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day)
  };
}

function getLocationClockParts(date = new Date()) {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: prayerTimezone,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23"
  });

  const parts = formatter.formatToParts(date);
  const values = {};

  parts.forEach(part => {
    values[part.type] = part.value;
  });

  return {
    hour: Number(values.hour),
    minute: Number(values.minute),
    second: Number(values.second)
  };
}

function getPrayerDate(timeString, dayOffset = 0) {
  if (!prayerTimezone || !timeString) return null;

  const dateParts = getLocationDateParts();
  const clockParts = getLocationClockParts();

  const [hours, minutes] = timeString
    .split(" ")[0]
    .split(":")
    .map(Number);

  // Represent the current local wall-clock time as UTC
  // so it can be compared with the prayer wall-clock time.
  const currentWallClock = Date.UTC(
    dateParts.year,
    dateParts.month - 1,
    dateParts.day,
    clockParts.hour,
    clockParts.minute,
    clockParts.second
  );

  const targetDate = new Date(Date.UTC(
    dateParts.year,
    dateParts.month - 1,
    dateParts.day + dayOffset,
    hours,
    minutes,
    0
  ));

  const targetWallClock = targetDate.getTime();

  // Difference between wall-clock values is also the
  // real-time difference when both are in the same zone.
  const difference = targetWallClock - currentWallClock;

  return new Date(Date.now() + difference);
}

function getLocationDateKey() {
  if (!prayerTimezone) return "";

  const parts = getLocationDateParts();

  return `${parts.year}-${parts.month}-${parts.day}`;
}

let lastPrayerDateKey = "";

function checkPrayerDateChange() {
  const currentKey = getLocationDateKey();

  if (!currentKey) return;

  if (lastPrayerDateKey && currentKey !== lastPrayerDateKey) {
    lastPrayerDateKey = currentKey;
    fetchPrayerTimes();
    return;
  }

  if (!lastPrayerDateKey) {
    lastPrayerDateKey = currentKey;
  }
}

// ==========================================
// NEXT PRAYER COUNTDOWN
// ==========================================

function updateNextPrayer() {
  if (!prayerTimings.Fajr || !prayerTimezone) return;

  const prayers = [
    { name: "Fajr", time: prayerTimings.Fajr },
    { name: "Dhuhr", time: prayerTimings.Dhuhr },
    { name: "Asr", time: prayerTimings.Asr },
    { name: "Maghrib", time: prayerTimings.Maghrib },
    { name: "Isha", time: prayerTimings.Isha }
  ];

  const now = new Date();

  let upcoming = null;

  for (const prayer of prayers) {
    const prayerDate = getPrayerDate(prayer.time);

    if (prayerDate && prayerDate > now) {
      upcoming = {
        ...prayer,
        date: prayerDate
      };
      break;
    }
  }

  if (!upcoming) {
    const tomorrowFajr = getPrayerDate(
      prayerTimings.Fajr,
      1
    );

    upcoming = {
      name: "Fajr",
      time: prayerTimings.Fajr,
      date: tomorrowFajr
    };
  }

  nextPrayer = upcoming;

  setText("nextPrayerName", upcoming.name);
  setText("nextPrayerTime", upcoming.time);

  const difference = Math.max(0, upcoming.date - now);

  const hours = Math.floor(difference / 3600000);
  const minutes = Math.floor((difference % 3600000) / 60000);
  const seconds = Math.floor((difference % 60000) / 1000);

  const countdown = [
    hours,
    minutes,
    seconds
  ].map(value => String(value).padStart(2, "0")).join(":");

  setText("prayerCountdown", countdown);
}

// ==========================================
// AUTOMATIC ADHAN
// ==========================================

function playAdhan() {
  const audio = getElement("adhanAudio");

  if (!audio) {
    setText("adhanMessage", "Adhan audio file not found.");
    return;
  }

  audio.currentTime = 0;

  audio.play().then(() => {
    setText("adhanMessage", "Adhan is playing.");
  }).catch(error => {
    console.error("Adhan playback error:", error);

    setText(
      "adhanMessage",
      "Browser blocked audio. Press Test Adhan to allow playback."
    );
  });
}

function checkAutomaticAdhan() {
  if (!adhanEnabled || !prayerTimezone) return;

  const prayers = [
    "Fajr",
    "Dhuhr",
    "Asr",
    "Maghrib",
    "Isha"
  ];

  const now = Date.now();

  prayers.forEach(prayer => {
    const prayerDate = getPrayerDate(prayerTimings[prayer]);

    if (!prayerDate) return;

    const difference = Math.floor(
      (now - prayerDate.getTime()) / 1000
    );

    const key =
      `${getLocationDateKey()}-${prayer}`;

    if (
      difference >= 0 &&
      difference < 60 &&
      lastAdhanPlayed !== key
    ) {
      lastAdhanPlayed = key;
      playAdhan();
    }
  });
}

// ==========================================
// REFRESH LOCATION
// ==========================================

function refreshPrayerLocation() {
  detectedLatitude = null;
  detectedLongitude = null;
  detectedCity = "";
  detectedCountry = "";
  prayerTimings = {};
  prayerTimezone = null;
  lastPrayerDateKey = "";
  lastAdhanPlayed = "";

  if (prayerInterval) {
    clearInterval(prayerInterval);
    prayerInterval = null;
  }

  loadPrayerTimes();
}

// ==========================================
// INITIALIZE APP
// ==========================================

document.addEventListener("DOMContentLoaded", () => {

  // Quran
  loadSurahs();

  // Listen & Repeat
  getElement("listenSurah")?.addEventListener(
    "change",
    updateListenAyahs
  );

  getElement("listenAyah")?.addEventListener(
    "change",
    updateSelectedAyah
  );

  getElement("listenButton")?.addEventListener(
    "click",
    playSelectedAyah
  );

  getElement("pauseButton")?.addEventListener(
    "click",
    () => {
      if (currentAudio) {
        currentAudio.pause();
        setText("listenMessage", "Recitation paused.");
      }
    }
  );

  getElement("previousAyah")?.addEventListener(
    "click",
    () => changeAyah(-1)
  );

  getElement("nextAyah")?.addEventListener(
    "click",
    () => changeAyah(1)
  );

  getElement("repeatAyah")?.addEventListener(
    "change",
    event => {
      repeatEnabled = event.target.checked;

      setText(
        "listenMessage",
        repeatEnabled ? "Repeat enabled." : "Repeat disabled."
      );
    }
  );

  // Recording
  getElement("startRecording")?.addEventListener(
    "click",
    startRecording
  );

  getElement("stopRecording")?.addEventListener(
    "click",
    stopRecording
  );

  // Location
  getElement("refreshLocation")?.addEventListener(
    "click",
    refreshPrayerLocation
  );

  // Adhan
  getElement("adhanToggle")?.addEventListener(
    "change",
    event => {
      adhanEnabled = event.target.checked;

      setText(
        "adhanMessage",
        adhanEnabled
          ? "Automatic Adhan enabled."
          : "Automatic Adhan disabled."
      );
    }
  );

  getElement("testAdhan")?.addEventListener(
    "click",
    playAdhan
  );

  // Start location detection
  loadPrayerTimes();

  console.log("AyahCoach is ready.");

});
