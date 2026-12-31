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

  function fullscreenElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
  }

  function overlayFigure() {
    return document.querySelector("#views figure.expanded");
  }

  function closeOverlay() {
    const figure = overlayFigure();
    if (figure) figure.classList.remove("expanded");
    document.body.classList.remove("view-expanded");
    syncExpandButtons();
  }

  function openOverlay(figure) {
    closeOverlay();
    figure.classList.add("expanded");
    document.body.classList.add("view-expanded");
    syncExpandButtons();
  }

  function toggleFullscreen(figure) {
    if (overlayFigure() === figure) {
      closeOverlay();
      return;
    }
    const active = fullscreenElement();
    if (active === figure) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) Promise.resolve(exit.call(document)).catch(() => closeOverlay());
      return;
    }
    const request = figure.requestFullscreen || figure.webkitRequestFullscreen;
    if (!request) {
      openOverlay(figure);
      return;
    }
    Promise.resolve(request.call(figure)).then(() => {
      if (fullscreenElement() !== figure) openOverlay(figure);
    }).catch(() => openOverlay(figure));
  }

  function syncExpandButtons() {
    const active = fullscreenElement() || overlayFigure();
    document.querySelectorAll("#views figure").forEach(figure => {
      const button = figure.querySelector(".expand");
      if (button) button.textContent = active === figure ? "Exit full screen" : "Full screen";
    });
  }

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
    document.querySelectorAll("#study-player .clock").forEach(node => {
      node.textContent = formatTime(lead.currentTime);
    });
    if (window.syncStudyMap) window.syncStudyMap(lead.currentTime);
    if (window.syncStudyWaypoints) window.syncStudyWaypoints(lead.currentTime);
    if (window.syncStudySpeed) window.syncStudySpeed(lead.currentTime);
  }

  function setPlaying(next) {
    playing = next;
    document.querySelectorAll("#study-player .play").forEach(button => {
      button.textContent = playing ? "Pause" : "Play";
    });
    videos.forEach(video => {
      video.playbackRate = rate;
      if (playing) video.play().catch(() => {});
      else video.pause();
    });
  }

  function setRate(next) {
    rate = next;
    videos.forEach(video => { video.playbackRate = rate; });
    document.querySelectorAll("#study-player .rates button").forEach(button => {
      button.classList.toggle("on", Number(button.dataset.rate) === rate);
    });
  }

  window.mountPlayer = function (views) {
    const box = $("views");
    [...box.querySelectorAll("figure")].forEach(figure => figure.remove());
    videos = [];
    playing = true;
    rate = 1;
    document.querySelectorAll("#study-player .play").forEach(button => {
      button.textContent = "Pause";
    });
    setRate(1);
    const order = [
      "camera_front_wide_120fov",
      "camera_front_tele_30fov",
      "camera_cross_left_120fov",
      "camera_cross_right_120fov",
      "camera_rear_left_70fov",
      "camera_rear_right_70fov"
    ];
    const fullLabel = {
      camera_front_wide_120fov: "Front wide",
      camera_front_tele_30fov: "Front tele",
      camera_cross_left_120fov: "Cross left",
      camera_cross_right_120fov: "Cross right",
      camera_rear_left_70fov: "Rear left",
      camera_rear_right_70fov: "Rear right"
    };
    const byCamera = {};
    (views || []).forEach(view => { byCamera[view.camera] = view; });
    order.forEach(camera => {
      const view = byCamera[camera];
      if (!view) return;
      const figure = document.createElement("figure");
      figure.dataset.camera = camera;
      const caption = document.createElement("figcaption");
      caption.textContent = fullLabel[camera] || view.label || camera;
      const video = document.createElement("video");
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.preload = "auto";
      video.src = view.src;
      const expand = document.createElement("button");
      expand.type = "button";
      expand.className = "expand";
      expand.textContent = "Full screen";
      expand.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();
        toggleFullscreen(figure);
      });
      video.addEventListener("dblclick", event => {
        event.preventDefault();
        toggleFullscreen(figure);
      });
      const stage = document.createElement("div");
      stage.className = "view-stage";
      stage.append(video);
      if (camera === "camera_front_wide_120fov") {
        const overlay = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        overlay.classList.add("waypoints");
        overlay.setAttribute("viewBox", "0 0 100 100");
        overlay.setAttribute("preserveAspectRatio", "none");
        overlay.setAttribute("aria-hidden", "true");
        stage.append(overlay);
      }
      figure.append(caption, stage, expand);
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
    document.querySelectorAll("#study-player .play").forEach(button => {
      button.addEventListener("click", () => setPlaying(!playing));
    });
    document.querySelectorAll("#study-player .rates").forEach(rates => {
      rates.addEventListener("click", event => {
        const button = event.target.closest("button[data-rate]");
        if (button) setRate(Number(button.dataset.rate));
      });
    });
    document.addEventListener("fullscreenchange", syncExpandButtons);
    document.addEventListener("webkitfullscreenchange", syncExpandButtons);
    document.addEventListener("keydown", event => {
      if (event.key === "Escape") closeOverlay();
    });
  });
})();
