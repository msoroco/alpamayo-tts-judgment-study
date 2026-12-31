'use strict';

(function () {
  const svgNS = "http://www.w3.org/2000/svg";
  let overlay = null;
  let frames = [];
  let visible = true;
  let lastIndex = -1;

  function element(tag, attrs) {
    const node = document.createElementNS(svgNS, tag);
    Object.entries(attrs || {}).forEach(([key, value]) => node.setAttribute(key, value));
    return node;
  }

  function frontFigure() {
    return document.querySelector('#views figure[data-camera="camera_front_wide_120fov"]');
  }

  function setVisible(next) {
    visible = next;
    document.querySelectorAll("#study-player .waypoints-toggle input").forEach(input => {
      input.checked = visible;
    });
    if (overlay) overlay.classList.toggle("off", !visible);
    lastIndex = -1;
    const lead = document.querySelector("#views video");
    window.syncStudyWaypoints(lead ? lead.currentTime : 0);
  }

  function fitOverlay() {
    const figure = frontFigure();
    if (!figure || !overlay) return;
    const video = figure.querySelector("video");
    const stage = figure.querySelector(".view-stage");
    if (!video || !stage) return;
    const sw = stage.clientWidth;
    const sh = stage.clientHeight;
    const vw = video.videoWidth || 16;
    const vh = video.videoHeight || 9;
    if (!sw || !sh) return;
    const scale = Math.min(sw / vw, sh / vh);
    const width = vw * scale;
    const height = vh * scale;
    overlay.style.left = ((sw - width) / 2) + "px";
    overlay.style.top = ((sh - height) / 2) + "px";
    overlay.style.width = width + "px";
    overlay.style.height = height + "px";
  }

  function draw(index) {
    if (!overlay) return;
    const points = frames[index] || [];
    const nodes = [];
    if (visible && points.length) {
      const path = points.map(point => (point[0] / 10) + "," + (point[1] / 10)).join(" ");
      nodes.push(element("polyline", {
        points: path, fill: "none", stroke: "#f0c000", "stroke-width": 1.6,
        "stroke-linecap": "round", "stroke-linejoin": "round", "vector-effect": "non-scaling-stroke"
      }));
      points.forEach((point, i) => {
        nodes.push(element("circle", {
          cx: point[0] / 10, cy: point[1] / 10, r: i === 0 ? 1.7 : 1.15,
          fill: "#f0c000", stroke: "#1b2430", "stroke-width": 0.28
        }));
      });
    }
    overlay.replaceChildren(...nodes);
  }

  window.syncStudyWaypoints = function (seconds) {
    if (!overlay) return;
    fitOverlay();
    const fps = 30;
    const index = Math.max(0, Math.min(frames.length - 1, Math.round((seconds || 0) * fps)));
    if (index === lastIndex && overlay.childNodes.length) return;
    lastIndex = index;
    draw(index);
  };

  window.mountStudyWaypoints = async function (views) {
    overlay = null;
    frames = [];
    lastIndex = -1;
    const figure = frontFigure();
    const svg = figure && figure.querySelector(".waypoints");
    if (!svg) return;
    overlay = svg;
    overlay.classList.toggle("off", !visible);
    const src = ((views || []).find(view => view.camera === "camera_front_wide_120fov") || {}).src || "";
    const match = src.match(/media\/(c-[0-9a-f]{16})\//);
    if (!match) {
      overlay.replaceChildren();
      return;
    }
    const response = await fetch("./overlays/" + match[1] + ".json", {cache: "no-cache"});
    if (!response.ok) {
      overlay.replaceChildren();
      return;
    }
    const payload = await response.json();
    frames = payload.frames || [];
    window.syncStudyWaypoints(0);
  };

  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("#study-player .waypoints-toggle input").forEach(input => {
      input.checked = visible;
      input.addEventListener("change", () => setVisible(input.checked));
    });
    window.addEventListener("resize", () => {
      lastIndex = -1;
      const lead = document.querySelector("#views video");
      window.syncStudyWaypoints(lead ? lead.currentTime : 0);
    });
    document.addEventListener("fullscreenchange", () => {
      lastIndex = -1;
      const lead = document.querySelector("#views video");
      window.syncStudyWaypoints(lead ? lead.currentTime : 0);
    });
  });
})();
