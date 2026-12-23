(function () {
  "use strict";

  var SCREENSHOTS = [
    {
      src: "assets/01-quick-capture-popup.webp",
      title: "Quick capture popup",
      caption: "Choose Select Area, Visible Page, or Full Page in one click.",
      alt: "ClipSnap AI quick capture popup showing Select Area, Visible Page, and Full Page options"
    },
    {
      src: "assets/02-area-select.webp",
      title: "Area selection and action bar",
      caption: "Select any region on screen, then copy, edit, run OCR, or save right away.",
      alt: "ClipSnap AI area selection with Copy, Edit, OCR, and Save action bar"
    },
    {
      src: "assets/03-editor-light-ai.webp",
      title: "Built-in light editor and AI panel",
      caption: "Annotate with arrows, shapes, text, blur, and pixelate beside the Gemini AI panel.",
      alt: "ClipSnap AI light editor with annotation tools and AI panel"
    },
    {
      src: "assets/04-explain-screenshot.webp",
      title: "AI Explain Screenshot",
      caption: "Get an instant image overview powered by Google Gemini through the ClipSnap service, no key needed.",
      alt: "ClipSnap AI Explain Screenshot panel with image overview"
    },
    {
      src: "assets/05-editor-light-ai-insight.webp",
      title: "AI insight workspace",
      caption: "Summarize key points, extract tasks, pull links, translate text, enhance clarity, and write notes.",
      alt: "ClipSnap AI light editor with AI insight panel"
    },
    {
      src: "assets/06-resize-dialog.webp",
      title: "Resize image dialog",
      caption: "Set exact pixel width and height inside the built-in editor before saving or sharing.",
      alt: "ClipSnap AI resize image dialog inside the editor"
    },
    {
      src: "assets/07-ocr-enhancement.webp",
      title: "Offline English OCR and analysis",
      caption: "Turn screenshots into copyable text right on your device with offline English OCR.",
      alt: "ClipSnap AI OCR enhancement and image analysis panel"
    },
    {
      src: "assets/08-export-format.webp",
      title: "Export PNG, JPEG, or WebP",
      caption: "Pick PNG, JPEG, or WebP from the export dropdown and save directly to your device.",
      alt: "ClipSnap AI export format dropdown showing PNG, JPEG, and WebP options"
    },
    {
      src: "assets/09-gallery.webp",
      title: "Local-first screenshot gallery",
      caption: "Keep good ideas well kept in your browser gallery with search and favorites.",
      alt: "ClipSnap AI gallery with captures, Good ideas well kept"
    },
    {
      src: "assets/10-gallery-good-ideas.webp",
      title: "Gallery folders and tags",
      caption: "Group captures into folders and apply tags so every screenshot stays easy to find.",
      alt: "ClipSnap AI gallery organizer with folders and tags"
    }
  ];

  function initThemeToggle() {
    var root = document.documentElement;
    var toggleBtn = document.getElementById("theme-toggle");
    var themeMeta = document.querySelector('meta[name="theme-color"]');

    function applyTheme(theme) {
      var isDark = theme === "dark";
      root.setAttribute("data-theme", theme);
      if (toggleBtn) {
        toggleBtn.setAttribute("aria-pressed", String(isDark));
        toggleBtn.setAttribute(
          "aria-label",
          isDark ? "Switch to light mode" : "Switch to dark mode"
        );
      }
      if (themeMeta) {
        themeMeta.setAttribute("content", isDark ? "#0b0d1b" : "#f5f4ff");
      }
      try {
        localStorage.setItem("clipsnap-theme", theme);
      } catch (e) {}
    }

    var current = root.getAttribute("data-theme") === "dark" ? "dark" : "light";
    applyTheme(current);

    if (toggleBtn) {
      toggleBtn.addEventListener("click", function () {
        var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
        applyTheme(next);
      });
    }
  }

  function initMobileMenu() {
    var menuBtn = document.getElementById("mobile-menu-btn");
    var drawer = document.getElementById("mobile-drawer");
    if (!menuBtn || !drawer) return;

    function setOpen(open) {
      menuBtn.setAttribute("aria-expanded", String(open));
      menuBtn.setAttribute(
        "aria-label",
        open ? "Close navigation menu" : "Open navigation menu"
      );
      drawer.hidden = !open;
    }

    menuBtn.addEventListener("click", function () {
      var isOpen = menuBtn.getAttribute("aria-expanded") === "true";
      setOpen(!isOpen);
    });

    drawer.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        setOpen(false);
      });
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && menuBtn.getAttribute("aria-expanded") === "true") {
        setOpen(false);
        menuBtn.focus();
      }
    });
  }

  function initScrollReveal() {
    var revealEls = Array.prototype.slice.call(document.querySelectorAll("[data-reveal]"));
    if (!revealEls.length) return;

    function revealVisibleNow() {
      var thresholdY = (window.innerHeight || 900) + 140;
      revealEls.forEach(function (el) {
        if (el.classList.contains("is-visible")) return;
        var rect = el.getBoundingClientRect();
        if (rect.top <= thresholdY) {
          var delay = Number(el.getAttribute("data-reveal-delay") || 0);
          if (delay > 0) {
            el.style.transitionDelay = delay + "ms";
          }
          el.classList.add("is-visible");
        }
      });
    }

    var reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion || window.location.hash || !("IntersectionObserver" in window)) {
      revealEls.forEach(function (el) {
        el.classList.add("is-visible");
      });
      if (window.location.hash) {
        var target = document.getElementById(window.location.hash.slice(1));
        if (target) {
          target.scrollIntoView({ behavior: "instant" });
        }
      }
      return;
    }

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          var delay = Number(entry.target.getAttribute("data-reveal-delay") || 0);
          if (delay > 0) {
            entry.target.style.transitionDelay = delay + "ms";
          }
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.05, rootMargin: "120px 0px 120px 0px" }
    );

    revealEls.forEach(function (el) {
      observer.observe(el);
    });

    revealVisibleNow();
    window.addEventListener("load", revealVisibleNow);
    window.addEventListener("scroll", revealVisibleNow, { passive: true });
    window.addEventListener("hashchange", revealVisibleNow);
    setTimeout(revealVisibleNow, 400);
  }

  function initShowcaseAndLightbox() {
    var tabs = document.querySelectorAll(".showcase-tab");
    var thumbs = document.querySelectorAll(".thumb-card");
    var mainTrigger = document.getElementById("showcase-main-trigger");
    var mainImg = document.getElementById("showcase-main-img");
    var showcaseTitle = document.getElementById("showcase-title");
    var showcaseCaption = document.getElementById("showcase-caption");
    var showcaseCounter = document.getElementById("showcase-counter");
    var prevBtn = document.getElementById("showcase-prev");
    var nextBtn = document.getElementById("showcase-next");

    var lightbox = document.getElementById("lightbox");
    var lightboxBackdrop = document.getElementById("lightbox-backdrop");
    var lightboxClose = document.getElementById("lightbox-close");
    var lightboxPrev = document.getElementById("lightbox-prev");
    var lightboxNext = document.getElementById("lightbox-next");
    var lightboxImg = document.getElementById("lightbox-img");
    var lightboxTitle = document.getElementById("lightbox-title");
    var lightboxCaption = document.getElementById("lightbox-caption");
    var lightboxCounter = document.getElementById("lightbox-counter");

    var activeIndex = 0;
    var lightboxIndex = 0;
    var lastFocused = null;

    function normalizeIndex(index) {
      var len = SCREENSHOTS.length;
      return ((index % len) + len) % len;
    }

    function setShowcaseSlide(index) {
      activeIndex = normalizeIndex(index);
      var item = SCREENSHOTS[activeIndex];

      if (mainImg) {
        mainImg.src = item.src;
        mainImg.alt = item.alt;
      }
      if (mainTrigger) {
        mainTrigger.setAttribute("data-lightbox-index", String(activeIndex));
      }
      if (showcaseTitle) {
        showcaseTitle.textContent = item.title;
      }
      if (showcaseCaption) {
        showcaseCaption.textContent = item.caption;
      }
      if (showcaseCounter) {
        showcaseCounter.textContent = activeIndex + 1 + " / " + SCREENSHOTS.length;
      }

      tabs.forEach(function (tab, i) {
        var selected = i === activeIndex;
        tab.classList.toggle("is-active", selected);
        tab.setAttribute("aria-selected", String(selected));
      });

      thumbs.forEach(function (thumb, i) {
        thumb.classList.toggle("is-active", i === activeIndex);
      });
    }

    function updateLightbox(index) {
      lightboxIndex = normalizeIndex(index);
      var item = SCREENSHOTS[lightboxIndex];

      if (lightboxImg) {
        lightboxImg.src = item.src;
        lightboxImg.alt = item.alt;
      }
      if (lightboxTitle) lightboxTitle.textContent = item.title;
      if (lightboxCaption) lightboxCaption.textContent = item.caption;
      if (lightboxCounter) {
        lightboxCounter.textContent = lightboxIndex + 1 + " / " + SCREENSHOTS.length;
      }
    }

    function openLightbox(index) {
      if (!lightbox) return;
      lastFocused = document.activeElement;
      updateLightbox(index);
      lightbox.hidden = false;
      document.body.style.overflow = "hidden";
      if (lightboxClose) lightboxClose.focus();
    }

    function closeLightbox() {
      if (!lightbox || lightbox.hidden) return;
      lightbox.hidden = true;
      document.body.style.overflow = "";
      if (lastFocused && typeof lastFocused.focus === "function") {
        lastFocused.focus();
      }
    }

    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        var idx = Number(tab.getAttribute("data-slide") || 0);
        setShowcaseSlide(idx);
      });
    });

    thumbs.forEach(function (thumb) {
      thumb.addEventListener("click", function () {
        var idx = Number(thumb.getAttribute("data-slide") || 0);
        setShowcaseSlide(idx);
      });
    });

    if (prevBtn) {
      prevBtn.addEventListener("click", function () {
        setShowcaseSlide(activeIndex - 1);
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener("click", function () {
        setShowcaseSlide(activeIndex + 1);
      });
    }

    document.querySelectorAll("[data-lightbox-index]").forEach(function (trigger) {
      trigger.addEventListener("click", function () {
        var idx = Number(trigger.getAttribute("data-lightbox-index") || 0);
        openLightbox(idx);
      });
    });

    if (lightboxClose) lightboxClose.addEventListener("click", closeLightbox);
    if (lightboxBackdrop) lightboxBackdrop.addEventListener("click", closeLightbox);
    if (lightboxPrev) {
      lightboxPrev.addEventListener("click", function () {
        updateLightbox(lightboxIndex - 1);
      });
    }
    if (lightboxNext) {
      lightboxNext.addEventListener("click", function () {
        updateLightbox(lightboxIndex + 1);
      });
    }

    document.addEventListener("keydown", function (event) {
      if (!lightbox || lightbox.hidden) return;
      if (event.key === "Escape") {
        closeLightbox();
      } else if (event.key === "ArrowLeft") {
        updateLightbox(lightboxIndex - 1);
      } else if (event.key === "ArrowRight") {
        updateLightbox(lightboxIndex + 1);
      }
    });

    setShowcaseSlide(0);
  }

  function initFaq() {
    var triggers = document.querySelectorAll(".faq-trigger");
    triggers.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var expanded = btn.getAttribute("aria-expanded") === "true";
        var panelId = btn.getAttribute("aria-controls");
        var panel = panelId ? document.getElementById(panelId) : null;
        var item = btn.closest(".faq-item");

        btn.setAttribute("aria-expanded", String(!expanded));
        if (panel) panel.hidden = expanded;
        if (item) item.classList.toggle("is-open", !expanded);
      });
    });
  }

  function savePendingImageAndOpenEditor(dataUrl) {
    var DB_NAME = "clipsnap-tool-handoff";
    var STORE_NAME = "pending";
    var PENDING_KEY = "image";
    var SESSION_KEY = "clipsnap-pending-image";
    var targetUrl = "/tools/screenshot-editor.html";

    if ("indexedDB" in window) {
      try {
        var req = window.indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = function () {
          var db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME);
          }
        };
        req.onsuccess = function () {
          try {
            var db = req.result;
            var tx = db.transaction(STORE_NAME, "readwrite");
            tx.objectStore(STORE_NAME).put(dataUrl, PENDING_KEY);
            tx.oncomplete = function () {
              window.location.href = targetUrl;
            };
            tx.onerror = function () {
              try { sessionStorage.setItem(SESSION_KEY, dataUrl); } catch (e) {}
              window.location.href = targetUrl;
            };
          } catch (e) {
            try { sessionStorage.setItem(SESSION_KEY, dataUrl); } catch (err) {}
            window.location.href = targetUrl;
          }
        };
        req.onerror = function () {
          try { sessionStorage.setItem(SESSION_KEY, dataUrl); } catch (e) {}
          window.location.href = targetUrl;
        };
        return;
      } catch (e) {}
    }

    try { sessionStorage.setItem(SESSION_KEY, dataUrl); } catch (e) {}
    window.location.href = targetUrl;
  }

  function initHeroToolDropzone() {
    var dropzone = document.getElementById("hero-dropzone");
    var fileInput = document.getElementById("hero-file-input");
    var uploadBtn = document.getElementById("hero-upload-btn");
    if (!dropzone) return;

    function handleImageFile(file) {
      if (!file || !file.type || file.type.indexOf("image/") !== 0) return;
      var reader = new FileReader();
      reader.onload = function (ev) {
        if (ev.target && ev.target.result) {
          savePendingImageAndOpenEditor(ev.target.result);
        }
      };
      reader.readAsDataURL(file);
    }

    if (uploadBtn && fileInput) {
      uploadBtn.addEventListener("click", function () {
        fileInput.click();
      });
    }

    if (fileInput) {
      fileInput.addEventListener("change", function () {
        if (fileInput.files && fileInput.files[0]) {
          handleImageFile(fileInput.files[0]);
        }
      });
    }

    dropzone.addEventListener("dragover", function (event) {
      event.preventDefault();
      dropzone.classList.add("is-dragover");
    });

    dropzone.addEventListener("dragleave", function () {
      dropzone.classList.remove("is-dragover");
    });

    dropzone.addEventListener("drop", function (event) {
      event.preventDefault();
      dropzone.classList.remove("is-dragover");
      if (event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0]) {
        handleImageFile(event.dataTransfer.files[0]);
      }
    });

    document.addEventListener("paste", function (event) {
      var items = event.clipboardData && event.clipboardData.items;
      if (!items) return;
      for (var i = 0; i < items.length; i++) {
        if (items[i].type.indexOf("image/") === 0) {
          var blob = items[i].getAsFile();
          if (blob) {
            event.preventDefault();
            handleImageFile(blob);
          }
          return;
        }
      }
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    initThemeToggle();
    initMobileMenu();
    initScrollReveal();
    initShowcaseAndLightbox();
    initFaq();
    initHeroToolDropzone();
  });
})();
