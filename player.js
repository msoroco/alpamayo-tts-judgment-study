'use strict';

(function () {
  let videos = [];
  let playing = true;
  let rate = 1;
  let timer = 0;

  function $(id) { return document.getElementById(id); }

  function formatTime(seconds) {
    const value = Math.max(0, seconds || 0);
    const whole = Math.floor(value);
    const tenths = Math.floor((value - whole) * 10);
    return Math.floor(whole / 60) + ":" + String(whole % 60).padStart(2, "0") + "." + tenths;
  }

  function master() { return videos[0] || null; }

  function syncFromMaster() {
    const lead = master();
    if (!lead) return;
    videos.slice(1).forEach(video => {
      if (Math.abs((video.currentTime || 0) - (lead.currentTime || 0)) > 0.08) {
        try { video.currentTime = lead.currentTime; } catch (ignore) {}
      }
      if (video.playbackRate !== rate) video.playbackRate = rate;
      if (playing && video.paused) video.play().catch(() => {});
      if (!playing && !video.paused) video.pause();
    });
    $("clock").textContent = formatTime(lead.currentTime);
  }

  function setPlaying(next) {
    playing = next;
    $("play").textContent = playing ? "Pause" : "Play";
    videos.forEach(video => {
      video.playbackRate = rate;
      if (playing) video.play().catch(() => {});
      else video.pause();
    });
  }

  function setRate(next) {
    rate = next;
    videos.forEach(video => { video.playbackRate = rate; });
    document.querySelectorAll("#rates button").forEach(button => {
      button.classList.toggle("on", Number(button.dataset.rate) === rate);
    });
  }

  window.mountPlayer = function (views) {
    const box = $("views");
    box.replaceChildren();
    videos = [];
    playing = true;
    rate = 1;
    $("play").textContent = "Pause";
    setRate(1);
    (views || []).forEach(view => {
      const figure = document.createElement("figure");
      const caption = document.createElement("figcaption");
      caption.textContent = view.label || view.camera || "View";
      const video = document.createElement("video");
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.preload = "auto";
      video.src = view.src;
      figure.append(caption, video);
      box.append(figure);
      videos.push(video);
    });
    const lead = master();
    if (lead) {
      lead.addEventListener("timeupdate", syncFromMaster);
      lead.addEventListener("play", () => { if (!playing) setPlaying(true); });
    }
    setPlaying(true);
    if (timer) cancelAnimationFrame(timer);
    const tick = () => { syncFromMaster(); timer = requestAnimationFrame(tick); };
    timer = requestAnimationFrame(tick);
  };

  document.addEventListener("DOMContentLoaded", () => {
    $("play").addEventListener("click", () => setPlaying(!playing));
    $("rates").addEventListener("click", event => {
      const button = event.target.closest("button[data-rate]");
      if (button) setRate(Number(button.dataset.rate));
    });
  });
})();
