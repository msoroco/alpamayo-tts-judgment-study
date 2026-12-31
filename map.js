'use strict';

(function () {
  const svgNS = "http://www.w3.org/2000/svg";
  const STYLES = {
    l: ["#d9e2ea", "#8aa0b3"],
    x: ["#efe6c9", "#b7a56a"],
    i: ["#e7edf2", "#8aa0b3"],
    s: ["none", "#1b2430"],
    c: ["none", "#c9a227"],
    m: ["#d5e0d4", "#6f8a72"]
  };
  let scene = null;
  let candidate = null;
  let frameIndex = 0;

  function $(id) { return document.getElementById(id); }

  function element(tag, attrs) {
    const node = document.createElementNS(svgNS, tag);
    Object.entries(attrs || {}).forEach(([key, value]) => node.setAttribute(key, value));
    return node;
  }

  function positioned(actor) {
    return actor && actor.p && actor.p.length >= 2 && actor.p.every(Number.isFinite);
  }

  function drawActor(actor, ego) {
    if (!positioned(actor)) return null;
    const [x, y] = actor.p;
    const heading = actor.h || [];
    const extent = actor.e || [];
    const oriented = heading.length >= 2 && heading.every(Number.isFinite)
      && Math.hypot(heading[0], heading[1]) > 0
      && extent.length >= 2 && extent.every(value => Number.isFinite(value) && value > 0);
    const yaw = oriented ? Math.atan2(heading[1], heading[0]) * 180 / Math.PI : 0;
    const group = element("g", {transform: `translate(${x} ${-y}) rotate(${-yaw})`});
    const color = ego ? "#e0b000" : (actor.k === "p" ? "#d46aa8" : (actor.k === "v" ? "#3d7eb8" : "#7a74c9"));
    if (oriented) {
      const [length, width] = extent;
      group.append(element("rect", {
        x: -length, y: -width, width: 2 * length, height: 2 * width,
        rx: Math.min(width, length) * 0.24, fill: color, "fill-opacity": ego ? 0.95 : 0.78,
        stroke: ego ? "#1b2430" : "#23425c", "stroke-width": 1, "vector-effect": "non-scaling-stroke"
      }));
    } else {
      group.append(element("circle", {r: 0.5, fill: color, stroke: "#1b2430", "vector-effect": "non-scaling-stroke"}));
    }
    return group;
  }

  function pathPoints(points) {
    return points.map(point => `${point[0]},${-point[1]}`).join(" ");
  }

  function focusBox() {
    const points = [];
    (candidate.history || []).forEach(point => points.push(point));
    (candidate.frames || []).forEach(frame => {
      if (positioned(frame.ego)) points.push(frame.ego.p);
    });
    if (!points.length) {
      (scene.structures || []).forEach(region => (region.b || []).forEach(point => points.push(point)));
    }
    if (!points.length) return [-20, -20, 40, 40];
    const xs = points.map(point => point[0]);
    const ys = points.map(point => -point[1]);
    const x0 = Math.min(...xs) - 12;
    const x1 = Math.max(...xs) + 12;
    const y0 = Math.min(...ys) - 12;
    const y1 = Math.max(...ys) + 12;
    return [x0, y0, Math.max(24, x1 - x0), Math.max(24, y1 - y0)];
  }

  function drawStatic(svg) {
    const layer = svg.querySelector("[data-map-layer]");
    const nodes = [];
    (scene.structures || []).forEach(region => {
      const style = STYLES[region.k] || STYLES.l;
      const tag = (region.b || []).length === 2 ? "polyline" : "polygon";
      nodes.push(element(tag, {
        points: pathPoints(region.b || []),
        fill: style[0], stroke: style[1], "stroke-width": 0.8, "vector-effect": "non-scaling-stroke"
      }));
    });
    if ((candidate.history || []).length) {
      nodes.push(element("polyline", {
        points: pathPoints(candidate.history), fill: "none", stroke: "#7d8b99",
        "stroke-width": 2, "vector-effect": "non-scaling-stroke"
      }));
    }
    const egoPath = (candidate.frames || []).filter(frame => frame.t >= candidate.t0 && positioned(frame.ego)).map(frame => frame.ego.p);
    if (egoPath.length) {
      nodes.push(element("polyline", {
        points: pathPoints(egoPath), fill: "none", stroke: "#c49200",
        "stroke-width": 2.2, "vector-effect": "non-scaling-stroke"
      }));
    }
    layer.replaceChildren(...nodes);
    svg.setAttribute("viewBox", focusBox().join(" "));
  }

  function frameForTime(seconds) {
    const target = candidate.t0 + Math.max(0, seconds) * 1000;
    let best = 0;
    (candidate.frames || []).forEach((frame, index) => {
      if (Math.abs(frame.t - target) < Math.abs(candidate.frames[best].t - target)) best = index;
    });
    return best;
  }

  function render() {
    const svg = $("study-map-svg");
    if (!svg || !scene || !candidate) return;
    const frame = candidate.frames[frameIndex];
    const sceneFrame = (scene.frames || []).find(row => row.t === frame.t) || {actors: []};
    const nodes = (sceneFrame.actors || []).map(actor => drawActor(actor, false)).filter(Boolean);
    const ego = drawActor(frame.ego, true);
    if (ego) nodes.push(ego);
    svg.querySelector("[data-actor-layer]").replaceChildren(...nodes);
  }

  window.syncStudyMap = function (seconds) {
    if (!candidate) return;
    frameIndex = frameForTime(seconds);
    render();
  };

  window.showStudyMapError = function (text) {
    const host = $("study-map");
    const svg = $("study-map-svg");
    const error = $("study-map-error");
    if (!host) return;
    host.hidden = false;
    if (svg) svg.style.display = "none";
    if (error) {
      error.hidden = false;
      error.textContent = text || "The map could not be loaded.";
    }
  };

  window.mountStudyMap = async function (views) {
    const host = $("study-map");
    const svg = $("study-map-svg");
    const error = $("study-map-error");
    scene = null;
    candidate = null;
    frameIndex = 0;
    if (!host || !svg) return;
    if (error) {
      error.hidden = true;
      error.textContent = "";
    }
    const src = ((views || [])[0] || {}).src || "";
    const match = src.match(/media\/(c-[0-9a-f]{16})\//);
    if (!match) {
      host.hidden = true;
      return;
    }
    host.hidden = false;
    svg.style.display = "";
    const candidateResponse = await fetch("./maps/" + match[1] + ".json", {cache: "no-cache"});
    if (!candidateResponse.ok) throw new Error("The map for this trajectory is missing.");
    candidate = await candidateResponse.json();
    const sceneResponse = await fetch("./maps/" + candidate.scene + ".json", {cache: "no-cache"});
    if (!sceneResponse.ok) throw new Error("The map scene is missing.");
    scene = await sceneResponse.json();
    drawStatic(svg);
    window.syncStudyMap(0);
  };
})();
