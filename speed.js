'use strict';

(function () {
  const MPS_TO_MPH = 3600 / 1609.344;
  const MPS_TO_KMH = 3.6;
  let payload = null;

  function $(id) { return document.getElementById(id); }

  function formatSpeed(mps, digits) {
    if (!Number.isFinite(mps)) return "—";
    const mph = mps * MPS_TO_MPH;
    const kmh = mps * MPS_TO_KMH;
    return mph.toFixed(digits) + " mph (" + kmh.toFixed(digits) + " km/h)";
  }

  function frameForTime(seconds) {
    const frames = (payload && payload.frames) || [];
    if (!frames.length) return null;
    const target = payload.t0 + Math.max(0, seconds) * 1000;
    let best = 0;
    frames.forEach((frame, index) => {
      if (Math.abs(frame.t - target) < Math.abs(frames[best].t - target)) best = index;
    });
    return frames[best];
  }

  function render(seconds) {
    const host = $("study-speed");
    const current = $("study-speed-current");
    const limit = $("study-speed-limit");
    const limitRow = $("study-speed-limit-row");
    if (!host || !current || !limit || !limitRow) return;
    const frame = frameForTime(seconds);
    if (!frame) {
      host.hidden = true;
      return;
    }
    host.hidden = false;
    current.textContent = formatSpeed(frame.v, 1);
    if (Number.isFinite(frame.lim)) {
      limitRow.hidden = false;
      limit.textContent = formatSpeed(frame.lim, 0);
    } else {
      limitRow.hidden = true;
      limit.textContent = "";
    }
  }

  window.syncStudySpeed = function (seconds) {
    if (!payload) return;
    render(seconds);
  };

  window.mountStudySpeed = async function (views) {
    const host = $("study-speed");
    payload = null;
    if (!host) return;
    host.hidden = true;
    const src = ((views || [])[0] || {}).src || "";
    const match = src.match(/media\/(c-[0-9a-f]{16})\//);
    if (!match) return;
    const response = await fetch("./speeds/" + match[1] + ".json", {cache: "no-cache"});
    if (!response.ok) return;
    payload = await response.json();
    render(0);
  };
})();
