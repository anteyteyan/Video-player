const video = document.getElementById("video");
const playerContainer = document.getElementById("playerContainer");
const playPauseBtn = document.getElementById("playPause");
const rewindBtn = document.getElementById("rewind");
const forwardBtn = document.getElementById("forward");
const muteBtn = document.getElementById("mute");
const volumeSlider = document.getElementById("volume");
const progress = document.getElementById("progress");
const timeDisplay = document.getElementById("timeDisplay");
const speedSelect = document.getElementById("speed");
const pipBtn = document.getElementById("pip");
const fullscreenBtn = document.getElementById("fullscreen");
const fileInput = document.getElementById("fileInput");
const urlInput = document.getElementById("urlInput");

function formatTime(sec) {
  if (isNaN(sec)) return "00:00";
  const m = Math.floor(sec / 60).toString().padStart(2, "0");
  const s = Math.floor(sec % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function togglePlay() {
  if (video.paused) {
    video.play();
  } else {
    video.pause();
  }
}

playPauseBtn.addEventListener("click", togglePlay);
video.addEventListener("click", togglePlay);

video.addEventListener("play", () => (playPauseBtn.textContent = "❚❚"));
video.addEventListener("pause", () => (playPauseBtn.textContent = "▶"));

rewindBtn.addEventListener("click", () => (video.currentTime -= 10));
forwardBtn.addEventListener("click", () => (video.currentTime += 10));

video.addEventListener("timeupdate", () => {
  if (!video.duration) return;
  progress.value = (video.currentTime / video.duration) * 100;
  timeDisplay.textContent = `${formatTime(video.currentTime)} / ${formatTime(video.duration)}`;
});

video.addEventListener("loadedmetadata", () => {
  timeDisplay.textContent = `00:00 / ${formatTime(video.duration)}`;
});

progress.addEventListener("input", () => {
  if (!video.duration) return;
  video.currentTime = (progress.value / 100) * video.duration;
});

volumeSlider.addEventListener("input", () => {
  video.volume = volumeSlider.value;
  video.muted = video.volume === 0;
  muteBtn.textContent = video.muted ? "🔇" : "🔊";
});

muteBtn.addEventListener("click", () => {
  video.muted = !video.muted;
  muteBtn.textContent = video.muted ? "🔇" : "🔊";
});

speedSelect.addEventListener("change", () => {
  video.playbackRate = parseFloat(speedSelect.value);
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

// Load local video file
fileInput.addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  video.src = URL.createObjectURL(file);
  video.play();
});

// Load direct video URL
urlInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && urlInput.value.trim()) {
    video.src = urlInput.value.trim();
    video.play();
  }
});

// Keyboard shortcuts
document.addEventListener("keydown", (e) => {
  if (document.activeElement === urlInput) return;
  if (e.code === "Space") {
    e.preventDefault();
    togglePlay();
  } else if (e.key.toLowerCase() === "j") {
    video.currentTime -= 10;
  } else if (e.key.toLowerCase() === "l") {
    video.currentTime += 10;
  } else if (e.key.toLowerCase() === "m") {
    video.muted = !video.muted;
  } else if (e.key.toLowerCase() === "f") {
    fullscreenBtn.click();
  }
});
