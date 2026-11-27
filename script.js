const video = document.getElementById("video");
const playerContainer = document.getElementById("playerContainer");
const playPauseBtn = document.getElementById("playPause");
const rewindBtn = document.getElementById("rewind");
const forwardBtn = document.getElementById("forward");
const muteBtn = document.getElementById("mute");
const volumeSlider = document.getElementById("volume");
const progress = document.getElementById("progress");
const scrubberFill = document.getElementById("scrubberFill");
const scrubberBuffer = document.getElementById("scrubberBuffer");
const timeDisplay = document.getElementById("timeDisplay");
const speedSelect = document.getElementById("speed");
const pipBtn = document.getElementById("pip");
const fullscreenBtn = document.getElementById("fullscreen");
const fileInput = document.getElementById("fileInput");
const subInput = document.getElementById("subInput");
const urlInput = document.getElementById("urlInput");
const loadUrlBtn = document.getElementById("loadUrlBtn");
const nowPlayingTitle = document.getElementById("nowPlayingTitle");
const centerToast = document.getElementById("centerToast");
const boostBadge = document.getElementById("boostBadge");

// Tabs DOM
const tabBtns = document.querySelectorAll(".tab-btn");
const tabContents = document.querySelectorAll(".tab-content");

// Internet Archive DOM
const archiveQueryInput = document.getElementById("archiveQueryInput");
const archiveSearchBtn = document.getElementById("archiveSearchBtn");
const genreChips = document.querySelectorAll(".chip");
const archiveStatus = document.getElementById("archiveStatus");
const movieGrid = document.getElementById("movieGrid");

// Subtitle DOM
const subtitleCue = document.getElementById("subtitleCue");
const subStatusBadge = document.getElementById("subStatusBadge");
const movieQueryInput = document.getElementById("movieQueryInput");
const searchSubsBtn = document.getElementById("searchSubsBtn");
const subResults = document.getElementById("subResults");
const openSubLink = document.getElementById("openSubLink");
const subdlLink = document.getElementById("subdlLink");
const yifySubLink = document.getElementById("yifySubLink");
const subDelayMinus = document.getElementById("subDelayMinus");
const subDelayPlus = document.getElementById("subDelayPlus");
const subDelayReset = document.getElementById("subDelayReset");
const subDelayReadout = document.getElementById("subDelayReadout");
const subSizeSlider = document.getElementById("subSizeSlider");
const toggleSubBtn = document.getElementById("toggleSubBtn");

// Playlist DOM
const workspace = document.querySelector(".workspace");
const togglePlaylistBtn = document.getElementById("togglePlaylistBtn");
const addMultipleBtn = document.getElementById("addMultipleBtn");
const multiFileInput = document.getElementById("multiFileInput");
const queueList = document.getElementById("queueList");

let cues = [];
let subOffset = 0;
let subsEnabled = true;
let hudTimer = null;
let hlsInstance = null;

let playlist = [
  {
    title: "Big Buck Bunny (Demo)",
    src: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4"
  },
  {
    title: "Tears of Steel (Sci-Fi Demo)",
    src: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4"
  }
];
let currentIndex = 0;

// --- Tab Switching ---
function switchTab(tabId) {
  tabBtns.forEach((b) => b.classList.toggle("active", b.dataset.tab === tabId));
  tabContents.forEach((c) => c.classList.toggle("active", c.id === tabId));
}

tabBtns.forEach((btn) => {
  btn.addEventListener("click", () => switchTab(btn.dataset.tab));
});

// --- Web Audio API 200% Volume Booster ---
let audioCtx, gainNode;
function initAudioBoost() {
  if (audioCtx) return;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AudioContext();
    const source = audioCtx.createMediaElementSource(video);
    gainNode = audioCtx.createGain();
    source.connect(gainNode);
    gainNode.connect(audioCtx.destination);
  } catch (e) {}
}

function showToast(msg) {
  centerToast.textContent = msg;
  centerToast.classList.add("show");
  clearTimeout(centerToast._t);
  centerToast._t = setTimeout(() => centerToast.classList.remove("show"), 950);
}

function formatTime(sec) {
  if (isNaN(sec)) return "00:00";
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60).toString().padStart(2, "0");
  const s = Math.floor(sec % 60).toString().padStart(2, "0");
  return h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`;
}

// --- Clean Movie Title Extractor ---
function extractCleanTitle(rawName) {
  return rawName
    .replace(/\.[^/.]+$/, "")
    .replace(/[._-]+/g, " ")
    .replace(/\b(1080p|720p|2160p|4k|x264|x265|hevc|webrip|bluray|brrip|hdrip|aac|dts|yify|rarbg)\b.*/gi, "")
    .trim();
}

function updateSubtitleSearchLinks(title) {
  const clean = extractCleanTitle(title || "");
  movieQueryInput.value = clean;
  const q = encodeURIComponent(clean);
  openSubLink.href = `https://www.opensubtitles.org/en/search2/sublanguageid-eng/moviename-${q}`;
  subdlLink.href = `https://subdl.com/search/${q}`;
  yifySubLink.href = `https://yifysubtitles.ch/search?q=${q}`;
}

// --- Load Video (Supports MP4, WebM, and HLS .m3u8) ---
function loadSource(src, title) {
  if (hlsInstance) {
    hlsInstance.destroy();
    hlsInstance = null;
  }

  nowPlayingTitle.textContent = title;
  updateSubtitleSearchLinks(title);

  if (src.includes(".m3u8") && window.Hls && Hls.isSupported()) {
    hlsInstance = new Hls();
    hlsInstance.loadSource(src);
    hlsInstance.attachMedia(video);
    hlsInstance.on(Hls.Events.MANIFEST_PARSED, () => video.play());
  } else {
    video.src = src;
    video.play().catch(() => {});
  }
  renderQueue();
}

// --- Internet Archive Movie Search & Stream ---
async function searchArchiveMovies(queryOrCollection, isRawQuery = false) {
  archiveStatus.textContent = "Searching Internet Archive movies...";
  movieGrid.innerHTML = "";

  const q = isRawQuery
    ? `mediatype:(movies) AND (${queryOrCollection})`
    : `mediatype:(movies) AND ${queryOrCollection}`;

  const apiUrl = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(
    q
  )}&fl[]=identifier&fl[]=title&fl[]=year&fl[]=downloads&sort[]=downloads+desc&rows=24&page=1&output=json`;

  try {
    const res = await fetch(apiUrl);
    const data = await res.json();
    const docs = data?.response?.docs || [];

    if (docs.length === 0) {
      archiveStatus.textContent = "No movies found. Try another title or category.";
      return;
    }

    archiveStatus.textContent = `Showing ${docs.length} free public domain titles — tap any poster to play`;

    docs.forEach((doc) => {
      const card = document.createElement("div");
      card.className = "movie-card";
      const posterUrl = `https://archive.org/services/img/${doc.identifier}`;
      const title = Array.isArray(doc.title) ? doc.title[0] : doc.title || doc.identifier;
      const year = doc.year || "Classic";

      card.innerHTML = `
        <img class="movie-poster" src="${posterUrl}" alt="${title}" loading="lazy" />
        <div class="movie-info">
          <div class="movie-title">${title}</div>
          <div class="movie-meta">
            <span>${year}</span>
            <span>▶ Play</span>
          </div>
        </div>
      `;

      card.addEventListener("click", () => playArchiveItem(doc.identifier, title));
      movieGrid.appendChild(card);
    });
  } catch (err) {
    archiveStatus.textContent = "Could not reach Internet Archive. Check your connection and try again.";
  }
}

async function playArchiveItem(identifier, title) {
  showToast("Fetching stream...");
  archiveStatus.textContent = `Loading playable video stream for "${title}"...`;

  try {
    const metaRes = await fetch(`https://archive.org/metadata/${identifier}`);
    const meta = await metaRes.json();
    const files = meta?.files || [];

    // Find best MP4 file (prefer h.264 / standard .mp4)
    const mp4Files = files.filter(
      (f) =>
        f.name &&
        f.name.toLowerCase().endsWith(".mp4") &&
        !f.name.toLowerCase().includes("_512kb")
    );
    const fallbackMp4 = files.find((f) => f.name && f.name.toLowerCase().endsWith(".mp4"));
    const chosen = mp4Files[0] || fallbackMp4;

    if (!chosen) {
      archiveStatus.textContent = `No browser-playable MP4 found for "${title}". Try another title.`;
      showToast("No MP4 stream available");
      return;
    }

    const streamUrl = `https://archive.org/download/${identifier}/${encodeURIComponent(chosen.name)}`;

    // Also check if Archive item already bundles an .srt or .vtt subtitle!
    const subFile = files.find(
      (f) => f.name && (f.name.toLowerCase().endsWith(".vtt") || f.name.toLowerCase().endsWith(".srt"))
    );
    if (subFile) {
      try {
        const subRes = await fetch(`https://archive.org/download/${identifier}/${encodeURIComponent(subFile.name)}`);
        const subText = await subRes.text();
        cues = parseSubtitles(subText);
        if (cues.length > 0) {
          subsEnabled = true;
          subStatusBadge.textContent = `CC (${cues.length})`;
          subStatusBadge.classList.add("active");
          toggleSubBtn.textContent = "CC: ON";
        }
      } catch (e) {}
    }

    const item = { title, src: streamUrl };
    playlist.unshift(item);
    currentIndex = 0;
    loadSource(item.src, item.title);
    archiveStatus.textContent = `Now playing: ${title}`;
    playerContainer.scrollIntoView({ behavior: "smooth" });
  } catch (err) {
    archiveStatus.textContent = "Failed to load movie stream from Internet Archive.";
  }
}

archiveSearchBtn.addEventListener("click", () => {
  const q = archiveQueryInput.value.trim();
  if (!q) return;
  genreChips.forEach((c) => c.classList.remove("active"));
  searchArchiveMovies(q, true);
});

archiveQueryInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") archiveSearchBtn.click();
});

genreChips.forEach((chip) => {
  chip.addEventListener("click", () => {
    genreChips.forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
    archiveQueryInput.value = "";
    searchArchiveMovies(chip.dataset.query, false);
  });
});

// --- Playlist Management ---
function renderQueue() {
  queueList.innerHTML = "";
  playlist.forEach((item, idx) => {
    const li = document.createElement("li");
    li.className = "queue-item" + (idx === currentIndex ? " active" : "");
    li.textContent = `${idx + 1}. ${item.title}`;
    li.addEventListener("click", () => {
      currentIndex = idx;
      loadSource(item.src, item.title);
    });
    queueList.appendChild(li);
  });
}

video.addEventListener("ended", () => {
  if (currentIndex + 1 < playlist.length) {
    currentIndex++;
    loadSource(playlist[currentIndex].src, playlist[currentIndex].title);
  }
});

togglePlaylistBtn.addEventListener("click", () => {
  workspace.classList.toggle("no-sidebar");
});

addMultipleBtn.addEventListener("click", () => multiFileInput.click());
multiFileInput.addEventListener("change", (e) => {
  const files = Array.from(e.target.files);
  files.forEach((file) => {
    playlist.push({
      title: file.name,
      src: URL.createObjectURL(file)
    });
  });
  renderQueue();
  showToast(`Added ${files.length} video(s)`);
});

// --- Playback Controls ---
function togglePlay() {
  initAudioBoost();
  if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
  if (video.paused) {
    video.play();
    showToast("▶ Play");
  } else {
    video.pause();
    showToast("❚❚ Pause");
  }
}

playPauseBtn.addEventListener("click", togglePlay);
video.addEventListener("click", () => {
  revealHud();
  togglePlay();
});

video.addEventListener("play", () => (playPauseBtn.textContent = "❚❚"));
video.addEventListener("pause", () => (playPauseBtn.textContent = "▶"));

rewindBtn.addEventListener("click", () => {
  video.currentTime = Math.max(0, video.currentTime - 10);
  showToast("↺ -10s");
});

forwardBtn.addEventListener("click", () => {
  video.currentTime = Math.min(video.duration || 0, video.currentTime + 10);
  showToast("+10s ↻");
});

// Double tap left/right on touchscreens
function bindDoubleTap(el, delta, label) {
  let lastTap = 0;
  el.addEventListener("touchend", (e) => {
    const now = Date.now();
    if (now - lastTap < 300) {
      e.preventDefault();
      video.currentTime = Math.max(0, video.currentTime + delta);
      showToast(label);
    } else {
      revealHud();
    }
    lastTap = now;
  });
}
bindDoubleTap(document.getElementById("tapLeft"), -10, "↺ -10s");
bindDoubleTap(document.getElementById("tapRight"), 10, "+10s ↻");

// Timeline & Subtitle Renderer
video.addEventListener("timeupdate", () => {
  if (video.duration) {
    const pct = (video.currentTime / video.duration) * 100;
    progress.value = pct;
    scrubberFill.style.width = `${pct}%`;
    timeDisplay.textContent = `${formatTime(video.currentTime)} / ${formatTime(video.duration)}`;
  }

  if (!subsEnabled || cues.length === 0) {
    subtitleCue.textContent = "";
    return;
  }
  const t = video.currentTime - subOffset;
  const active = cues.find((c) => t >= c.start && t <= c.end);
  subtitleCue.textContent = active ? active.text : "";
});

video.addEventListener("progress", () => {
  if (video.duration && video.buffered.length > 0) {
    const end = video.buffered.end(video.buffered.length - 1);
    scrubberBuffer.style.width = `${(end / video.duration) * 100}%`;
  }
});

progress.addEventListener("input", () => {
  if (!video.duration) return;
  video.currentTime = (progress.value / 100) * video.duration;
});

// Volume + 200% Gain Boost
volumeSlider.addEventListener("input", () => {
  initAudioBoost();
  const val = parseFloat(volumeSlider.value);
  if (val <= 1) {
    video.volume = val;
    if (gainNode) gainNode.gain.value = 1;
  } else {
    video.volume = 1;
    if (gainNode) gainNode.gain.value = val;
  }
  video.muted = val === 0;
  muteBtn.textContent = video.muted ? "🔇" : "🔊";
  boostBadge.textContent = `${Math.round(val * 100)}% VOL`;
  boostBadge.classList.toggle("active", val > 1);
});

muteBtn.addEventListener("click", () => {
  video.muted = !video.muted;
  muteBtn.textContent = video.muted ? "🔇" : "🔊";
});

speedSelect.addEventListener("change", () => {
  video.playbackRate = parseFloat(speedSelect.value);
  showToast(`Speed ${speedSelect.value}×`);
});

pipBtn.addEventListener("click", async () => {
  if (document.pictureInPictureElement) {
    await document.exitPictureInPicture();
  } else if (document.pictureInPictureEnabled) {
    await video.requestPictureInPicture();
  }
});

fullscreenBtn.addEventListener("click", () => {
  if (!document.fullscreenElement) {
    playerContainer.requestFullscreen();
  } else {
    document.exitFullscreen();
  }
});

// Auto-Hide HUD
function revealHud() {
  playerContainer.classList.remove("hud-hidden");
  clearTimeout(hudTimer);
  hudTimer = setTimeout(() => {
    if (!video.paused) playerContainer.classList.add("hud-hidden");
  }, 3000);
}
playerContainer.addEventListener("mousemove", revealHud);

// Single Local File & URL Loaders
fileInput.addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const item = { title: file.name, src: URL.createObjectURL(file) };
  playlist.unshift(item);
  currentIndex = 0;
  loadSource(item.src, item.title);
});

function handleUrlLoad() {
  const url = urlInput.value.trim();
  if (!url) return;
  const name = decodeURIComponent(url.split("/").pop().split("?")[0]) || "Network Stream";
  const item = { title: name, src: url };
  playlist.unshift(item);
  currentIndex = 0;
  loadSource(item.src, item.title);
  urlInput.value = "";
}
loadUrlBtn.addEventListener("click", handleUrlLoad);
urlInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") handleUrlLoad();
});

// --- SRT & VTT Subtitle Parser ---
function timeToSeconds(ts) {
  const clean = ts.trim().replace(",", ".");
  const parts = clean.split(":");
  if (parts.length === 3) {
    return parseFloat(parts[0]) * 3600 + parseFloat(parts[1]) * 60 + parseFloat(parts[2]);
  }
  return parseFloat(parts[0]) * 60 + parseFloat(parts[1]);
}

function parseSubtitles(rawText) {
  const blocks = rawText.replace(/\r/g, "").split(/\n\n+/);
  const parsed = [];
  for (const block of blocks) {
    const lines = block.trim().split("\n");
    const timeLineIdx = lines.findIndex((l) => l.includes("-->"));
    if (timeLineIdx === -1) continue;
    const [startStr, endStr] = lines[timeLineIdx].split("-->");
    const start = timeToSeconds(startStr);
    const end = timeToSeconds(endStr.split(" ")[0]);
    const text = lines
      .slice(timeLineIdx + 1)
      .join("\n")
      .replace(/<[^>]+>/g, "");
    if (!isNaN(start) && !isNaN(end) && text) {
      parsed.push({ start, end, text });
    }
  }
  return parsed;
}

subInput.addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    cues = parseSubtitles(reader.result);
    subsEnabled = true;
    subStatusBadge.textContent = `CC (${cues.length})`;
    subStatusBadge.classList.add("active");
    toggleSubBtn.textContent = "CC: ON";
    showToast(`Loaded ${cues.length} subtitle lines`);
  };
  reader.readAsText(file);
});

// Online Subtitle Search via Public OpenSubtitles REST Endpoint
searchSubsBtn.addEventListener("click", async () => {
  const query = movieQueryInput.value.trim();
  if (!query) return;
  updateSubtitleSearchLinks(query);
  subResults.innerHTML = `<div class="sub-result-item">Searching subtitles for "${query}"...</div>`;

  try {
    const res = await fetch(
      `https://rest.opensubtitles.org/search/query-${encodeURIComponent(query)}/sublanguageid-eng`,
      { headers: { "X-User-Agent": "TemporaryUserAgent" } }
    );
    if (!res.ok) throw new Error("API blocked");
    const data = await res.json();
    if (!data || data.length === 0) {
      subResults.innerHTML = `<div class="sub-result-item">No direct results — use the quick search links above.</div>`;
      return;
    }
    subResults.innerHTML = "";
    data.slice(0, 6).forEach((sub) => {
      const row = document.createElement("div");
      row.className = "sub-result-item";
      row.innerHTML = `
        <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${sub.MovieReleaseName || sub.SubFileName}</span>
        <a href="${sub.SubDownloadLink.replace(".gz", "")}" target="_blank" rel="noopener" class="mini-btn" style="text-decoration:none;">Download</a>
      `;
      subResults.appendChild(row);
    });
  } catch (err) {
    subResults.innerHTML = `<div class="sub-result-item">Direct API blocked by browser CORS — tap OpenSubtitles / SubDL above to grab the .srt and load it with <b>+ Subtitles</b>.</div>`;
  }
});

// Subtitle Offset & Styling
subDelayMinus.addEventListener("click", () => {
  subOffset = +(subOffset - 0.5).toFixed(1);
  subDelayReadout.textContent = `Sync: ${subOffset > 0 ? "+" : ""}${subOffset}s`;
});
subDelayPlus.addEventListener("click", () => {
  subOffset = +(subOffset + 0.5).toFixed(1);
  subDelayReadout.textContent = `Sync: ${subOffset > 0 ? "+" : ""}${subOffset}s`;
});
subDelayReset.addEventListener("click", () => {
  subOffset = 0;
  subDelayReadout.textContent = "Sync: 0.0s";
});
subSizeSlider.addEventListener("input", () => {
  subtitleCue.style.fontSize = `${subSizeSlider.value}px`;
});
toggleSubBtn.addEventListener("click", () => {
  subsEnabled = !subsEnabled;
  toggleSubBtn.textContent = subsEnabled ? "CC: ON" : "CC: OFF";
});
document.getElementById("subDrawerToggle").addEventListener("click", () => {
  switchTab("subtitleTab");
  document.getElementById("subStudio").scrollIntoView({ behavior: "smooth" });
});

// Keyboard Shortcuts
document.addEventListener("keydown", (e) => {
  if (["INPUT", "SELECT"].includes(document.activeElement.tagName)) return;
  if (e.code === "Space") {
    e.preventDefault();
    togglePlay();
  } else if (e.key.toLowerCase() === "j") {
    rewindBtn.click();
  } else if (e.key.toLowerCase() === "l") {
    forwardBtn.click();
  } else if (e.key.toLowerCase() === "m") {
    muteBtn.click();
  } else if (e.key.toLowerCase() === "f") {
    fullscreenBtn.click();
  }
});

// Init
updateSubtitleSearchLinks(playlist[0].title);
renderQueue();
searchArchiveMovies("collection:feature_films", false);
