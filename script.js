const diaryText = document.querySelector("#diaryText");
const analyzeButton = document.querySelector("#analyzeButton");
const moodName = document.querySelector("#moodName");
const matchTitle = document.querySelector("#matchTitle");
const calmScore = document.querySelector("#calmScore");
const melancholyScore = document.querySelector("#melancholyScore");
const energyScore = document.querySelector("#energyScore");
const keywordCloud = document.querySelector("#keywordCloud");
const recommendationGrid = document.querySelector("#recommendationGrid");
const emotionOrb = document.querySelector("#emotionOrb");
const apiStatus = document.querySelector("#apiStatus");
const topPlayButton = document.querySelector("#topPlayButton");
const historyList = document.querySelector("#historyList");
const detailTitle = document.querySelector("#detailTitle");
const detailDiary = document.querySelector("#detailDiary");
const detailSongs = document.querySelector("#detailSongs");

const STORAGE_KEY = "moodtune.archive.v2";
const todayKey = new Date().toISOString().slice(0, 10);

let currentProfile = null;
let currentSongs = [];

const moodProfiles = {
  calm: {
    title: "Quiet night",
    match: "Rainy Neon Drive",
    scores: { calm: 82, melancholy: 68, energy: 24 },
    keywords: ["rain", "night", "soft synth", "slow walk", "city lights"],
    colors: ["#00d9ff", "#9b4dff", "#ff1f8f"],
    query: "rainy neon lofi night drive",
    songs: [
      fallbackSong("jfKfPfyJRdk", "Lofi Girl - beats to relax/study to", "lofi hip hop radio"),
      fallbackSong("5qap5aO4i9A", "ChilledCow live radio", "late night lofi stream"),
      fallbackSong("DWcJFNfaw9c", "Rainy night jazz", "soft rainy ambience")
    ]
  },
  lonely: {
    title: "Blue afterglow",
    match: "Blue Hour Echoes",
    scores: { calm: 58, melancholy: 88, energy: 18 },
    keywords: ["lonely", "blue hour", "echo", "slow piano", "memory"],
    colors: ["#3467ff", "#00d9ff", "#b11cff"],
    query: "blue hour lonely piano playlist",
    songs: [
      fallbackSong("lFcSrYw-ARY", "Sad piano music", "blue hour piano"),
      fallbackSong("T6wbugWrfLU", "Dream pop playlist", "soft after dark vocals"),
      fallbackSong("MYPVQccHhAQ", "Midnight ambience", "quiet ride home")
    ]
  },
  bright: {
    title: "Light spark",
    match: "Sunrise Pop Lift",
    scores: { calm: 54, melancholy: 20, energy: 76 },
    keywords: ["hopeful", "fresh", "spark", "new start", "warm pop"],
    colors: ["#ffe600", "#ff1f8f", "#00ff95"],
    query: "fresh hopeful indie pop playlist",
    songs: [
      fallbackSong("ZbZSe6N_BXs", "Happy - Pharrell Williams", "bright pop energy"),
      fallbackSong("ru0K8uYEZWw", "Can't Stop the Feeling", "feel good pop"),
      fallbackSong("OPf0YbXqDm0", "Uptown Funk", "upbeat drive")
    ]
  },
  focus: {
    title: "Clear focus",
    match: "Deep Work Pulse",
    scores: { calm: 70, melancholy: 22, energy: 62 },
    keywords: ["focus", "steady beat", "minimal", "clear mind", "flow"],
    colors: ["#00ff95", "#00d9ff", "#9b4dff"],
    query: "deep focus electronic no vocals",
    songs: [
      fallbackSong("WPni755-Krg", "Deep focus music", "minimal electronic flow"),
      fallbackSong("S_MOd40zlYU", "Ambient coding session", "soft focus textures"),
      fallbackSong("kgx4WGK0oNU", "Electronic concentration mix", "steady work rhythm")
    ]
  }
};

const templates = {
  calm: "Today was quiet. Nothing big happened, but my mind slowly settled. I want soft music, dim lights, and a little space to breathe.",
  lonely: "I was around people but felt far away. The air on the way home was cold, and old memories kept returning in small waves.",
  bright: "Something small but good happened. It feels like a new beginning might be close, and my steps were lighter than usual.",
  focus: "I finished things one by one. My head was messy at first, but once I found a rhythm, everything became clearer."
};

function fallbackSong(videoId, title, description) {
  return {
    id: videoId,
    title,
    description,
    channel: "YouTube",
    thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    url: `https://www.youtube.com/watch?v=${videoId}`
  };
}

function fallbackMood(text) {
  const lower = text.toLowerCase();
  const checks = [
    ["bright", ["bright", "good", "hope", "start", "light", "happy", "fresh"]],
    ["focus", ["focus", "work", "finished", "clear", "plan", "rhythm"]],
    ["lonely", ["lonely", "cold", "far", "memory", "sad", "blue"]],
    ["calm", ["rain", "calm", "quiet", "breathe", "night", "soft"]]
  ];
  const ranked = checks
    .map(([mood, words]) => [mood, words.filter((word) => lower.includes(word)).length])
    .sort((a, b) => b[1] - a[1]);
  return ranked[0][1] > 0 ? ranked[0][0] : "calm";
}

function loadArchive() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch {
    return {};
  }
}

function saveArchive(archive) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(archive));
}

function normalizeSong(song) {
  const id = song.id || song.videoId || new URL(song.url || "https://youtube.com").searchParams.get("v") || song.title;
  return {
    id,
    title: song.title || "Untitled YouTube video",
    description: song.description || song.channel || "YouTube music recommendation",
    channel: song.channel || song.description || "YouTube",
    thumbnail: song.thumbnail || (id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : ""),
    url: song.url || (id ? `https://www.youtube.com/watch?v=${id}` : "https://www.youtube.com")
  };
}

function normalizeAnalysis(data, source = "local") {
  if (!data || !data.title) {
    return { ...moodProfiles[fallbackMood(diaryText.value)], source };
  }
  return {
    title: data.title,
    match: data.match || `${data.title} mix`,
    scores: {
      calm: clampScore(data.scores?.calm ?? 50),
      melancholy: clampScore(data.scores?.melancholy ?? 30),
      energy: clampScore(data.scores?.energy ?? 40)
    },
    keywords: Array.isArray(data.keywords) ? data.keywords.slice(0, 6) : ["daily mood", "playlist"],
    colors: Array.isArray(data.colors) && data.colors.length >= 3 ? data.colors.slice(0, 3) : moodProfiles.calm.colors,
    query: data.youtubeQuery || data.query || "mood playlist",
    songs: data.songs || [],
    source
  };
}

function clampScore(value) {
  return Math.max(0, Math.min(100, Number(value) || 0));
}

function getRecord(dateKey = todayKey) {
  const archive = loadArchive();
  return archive[dateKey] || {
    date: dateKey,
    diary: "",
    mood: "",
    match: "",
    keywords: [],
    songs: [],
    likedSongs: []
  };
}

function updateTodayRecord(patch) {
  const archive = loadArchive();
  archive[todayKey] = { ...getRecord(todayKey), ...patch, date: todayKey };
  saveArchive(archive);
  renderHistory();
  markCalendarRecords();
}

function isLiked(song) {
  return getRecord(todayKey).likedSongs.some((liked) => liked.id === song.id || liked.url === song.url);
}

function toggleLike(song) {
  const normalized = normalizeSong(song);
  const record = getRecord(todayKey);
  const alreadyLiked = record.likedSongs.some((liked) => liked.id === normalized.id || liked.url === normalized.url);
  const likedSongs = alreadyLiked
    ? record.likedSongs.filter((liked) => liked.id !== normalized.id && liked.url !== normalized.url)
    : [normalized, ...record.likedSongs];

  updateTodayRecord({
    diary: diaryText.value,
    mood: currentProfile?.title || record.mood,
    match: currentProfile?.match || record.match,
    keywords: currentProfile?.keywords || record.keywords,
    songs: currentSongs,
    likedSongs
  });
  renderSongs(currentSongs);
  showDayDetail(todayKey);
}

function renderProfile(profile, songs = profile.songs) {
  currentProfile = profile;
  currentSongs = (songs?.length ? songs : moodProfiles[fallbackMood(diaryText.value)].songs).map(normalizeSong);

  moodName.textContent = profile.title;
  matchTitle.textContent = profile.match;
  calmScore.textContent = `${Math.round(profile.scores.calm)}%`;
  melancholyScore.textContent = `${Math.round(profile.scores.melancholy)}%`;
  energyScore.textContent = `${Math.round(profile.scores.energy)}%`;

  emotionOrb.style.background = `
    radial-gradient(circle at 32% 24%, rgba(255,255,255,.95), transparent 0 10%, transparent 18%),
    radial-gradient(circle at 35% 34%, ${profile.colors[0]}, transparent 0 18%, transparent 38%),
    radial-gradient(circle at 62% 70%, ${profile.colors[1]}, transparent 0 24%, transparent 44%),
    linear-gradient(135deg, ${profile.colors[2]}, #17172d)
  `;

  keywordCloud.innerHTML = profile.keywords.map((keyword) => `<span>${keyword}</span>`).join("");
  renderSongs(currentSongs);
  updateTodayRecord({
    diary: diaryText.value,
    mood: profile.title,
    match: profile.match,
    keywords: profile.keywords,
    songs: currentSongs
  });
}

function renderSongs(songs) {
  const firstUrl = songs[0]?.url || "https://www.youtube.com";
  topPlayButton.href = firstUrl;
  recommendationGrid.innerHTML = songs
    .slice(0, 6)
    .map((song, index) => {
      const liked = isLiked(song);
      const thumbnail = song.thumbnail
        ? `<img class="recommendation-thumb" src="${song.thumbnail}" alt="" loading="lazy" />`
        : `<span></span>`;
      return `
        <article class="recommendation-card">
          <div class="recommendation-cover" style="filter:hue-rotate(${index * 24}deg)">${thumbnail}</div>
          <div>
            <h3>${song.title}</h3>
            <p>${song.description || song.channel || "YouTube music recommendation"}</p>
          </div>
          <div class="card-actions">
            <button class="like-button ${liked ? "is-liked" : ""}" type="button" data-song-id="${song.id}" aria-label="${liked ? "Remove from liked songs" : "Save to liked songs"}">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78Z"/></svg>
            </button>
            <a class="youtube-button" href="${song.url}" target="_blank" rel="noreferrer" aria-label="${song.title} on YouTube">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7-11-7Z"/></svg>
            </a>
          </div>
        </article>
      `;
    })
    .join("");

  recommendationGrid.querySelectorAll(".like-button").forEach((button) => {
    button.addEventListener("click", () => {
      const song = currentSongs.find((item) => String(item.id) === button.dataset.songId);
      if (song) toggleLike(song);
    });
  });
}

function renderHistory() {
  const archive = loadArchive();
  const liked = Object.values(archive)
    .flatMap((record) => (record.likedSongs || []).map((song) => ({ ...song, date: record.date })))
    .slice(0, 6);

  if (!liked.length) {
    historyList.innerHTML = `<p class="empty-note">Tap hearts on recommended songs to build your archive.</p>`;
    return;
  }

  historyList.innerHTML = liked
    .map((song) => `
      <a class="history-item" href="${song.url}" target="_blank" rel="noreferrer">
        <img src="${song.thumbnail}" alt="" loading="lazy" />
        <span><strong>${song.title}</strong><small>${song.date} · ${song.channel || "YouTube"}</small></span>
      </a>
    `)
    .join("");
}

function showDayDetail(dateKey) {
  const record = getRecord(dateKey);
  detailTitle.textContent = `${dateKey} diary`;
  detailDiary.textContent = record.diary || "No diary saved for this date yet.";

  if (!record.likedSongs.length) {
    detailSongs.innerHTML = `<p class="empty-note">No liked songs saved for this date.</p>`;
    return;
  }

  detailSongs.innerHTML = record.likedSongs
    .map((song) => `
      <a class="detail-song" href="${song.url}" target="_blank" rel="noreferrer">
        <img src="${song.thumbnail}" alt="" loading="lazy" />
        <span><strong>${song.title}</strong><small>${song.channel || song.description || "YouTube"}</small></span>
      </a>
    `)
    .join("");
}

function markCalendarRecords() {
  const archive = loadArchive();
  document.querySelectorAll("[data-date]").forEach((button) => {
    const record = archive[button.dataset.date];
    button.classList.toggle("has-record", Boolean(record?.diary));
    button.classList.toggle("has-likes", Boolean(record?.likedSongs?.length));
  });
}

async function fetchJson(url, options) {
  const response = await fetch(url, options);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body.error || `Request failed: ${response.status}`);
  }
  return body;
}

async function analyzeDiary() {
  analyzeButton.disabled = true;
  apiStatus.textContent = "Analyzing diary with OpenAI...";

  try {
    const analysisResponse = await fetchJson("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ diary: diaryText.value })
    });
    const profile = normalizeAnalysis(analysisResponse.analysis, analysisResponse.source);
    renderProfile(profile);

    apiStatus.textContent = "Finding the top YouTube videos...";
    const recommendations = await fetchJson("/api/recommend", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query: profile.query, keywords: profile.keywords, mood: profile.title })
    });

    renderProfile(profile, recommendations.songs.map(normalizeSong));
    const aiLabel = analysisResponse.source === "openai" ? "OpenAI" : "local fallback";
    const ytLabel = recommendations.source === "youtube" ? "YouTube top videos" : "fallback video links";
    apiStatus.textContent = `Connected via ${aiLabel} + ${ytLabel}.`;
  } catch (error) {
    const profile = moodProfiles[fallbackMood(diaryText.value)];
    renderProfile(profile);
    apiStatus.textContent = `${error.message}. Showing fallback video links.`;
  } finally {
    analyzeButton.disabled = false;
  }
}

document.querySelectorAll("[data-template]").forEach((button) => {
  button.addEventListener("click", () => {
    diaryText.value = templates[button.dataset.template];
    renderProfile(moodProfiles[button.dataset.template]);
  });
});

document.querySelectorAll("[data-date]").forEach((button) => {
  button.addEventListener("click", () => showDayDetail(button.dataset.date));
});

analyzeButton.addEventListener("click", analyzeDiary);
renderProfile(moodProfiles.calm);
renderHistory();
markCalendarRecords();
showDayDetail(todayKey);
