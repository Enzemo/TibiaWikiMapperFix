// ==UserScript==
// @name         TibiaWiki Mapper to TibiaMaps.io
// @namespace    https://github.com/Enzemo
// @version      1.0.0
// @description  Redirects TibiaWiki Mapper URLs and rewrites on-page Mapper links to TibiaMaps.io.
// @author       Enzemo
// @match        *://tibia.fandom.com/*
// @match        *://tibia.wikia.com/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function () {
  "use strict";

  function toTibiaMapsUrl(rawUrl) {
    let url;
    try {
      url = new URL(rawUrl, window.location.origin);
    } catch {
      return null;
    }

    const isWikiHost =
      url.hostname === "tibia.fandom.com" || url.hostname === "tibia.wikia.com";
    if (!isWikiHost || !url.pathname.toLowerCase().endsWith("/wiki/mapper")) {
      return null;
    }

    const coordsParam = url.searchParams.get("coords");
    if (!coordsParam) return null;

    // Handles xTile.xOffset-yTile.yOffset-z[-zoom...] and legacy comma-separated links
    const parts = coordsParam.split(/[-,]/);
    if (parts.length < 3) return null;

    const [xTile, xOffset = 0] = parts[0].split(".").map(Number);
    const [yTile, yOffset = 0] = parts[1].split(".").map(Number);
    const z = Number(parts[2]);
    const zoom =
      parts[3] !== undefined && !Number.isNaN(Number(parts[3]))
        ? Number(parts[3])
        : 2;

    if ([xTile, xOffset, yTile, yOffset, z].some(Number.isNaN)) {
      return null;
    }

    const absX = xTile * 256 + xOffset;
    const absY = yTile * 256 + yOffset;

    return `https://tibiamaps.io/map#${absX},${absY},${z}:${zoom}`;
  }

  // 1. Immediate redirect if navigating directly to /wiki/Mapper?coords=...
  const directRedirect = toTibiaMapsUrl(window.location.href);
  if (directRedirect) {
    window.location.replace(directRedirect);
    return;
  }

  // 2. Rewrite all on-page Mapper links
  function rewriteLinks(root = document) {
    const anchors = root.querySelectorAll('a[href*="/wiki/Mapper"]');
    for (const anchor of anchors) {
      const converted = toTibiaMapsUrl(anchor.href);
      if (converted && anchor.href !== converted) {
        anchor.dataset.originalMapperUrl = anchor.href;
        anchor.href = converted;
        anchor.title = `Open on TibiaMaps.io (${converted.split("#")[1]})`;
      }
    }
  }

  function initObserver() {
    rewriteLinks();

    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node.nodeType === Node.ELEMENT_NODE) {
            if (node.matches?.('a[href*="/wiki/Mapper"]')) {
              rewriteLinks(node.parentElement || document);
            } else if (node.querySelectorAll) {
              rewriteLinks(node);
            }
          }
        }
      }
    });

    observer.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initObserver, { once: true });
  } else {
    initObserver();
  }
})();