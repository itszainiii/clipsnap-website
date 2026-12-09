(function () {
  "use strict";

  var LANG_LABELS = {
    eng: "English",
    spa: "Spanish",
    fra: "French",
    deu: "German",
    por: "Portuguese"
  };

  function initOcrTool() {
    var app = document.getElementById("ocr-app");
    var cdnErrorEl = document.getElementById("ocr-cdn-error");
    var fileInput = document.getElementById("ocr-file-input");
    var uploadBtn = document.getElementById("ocr-upload-btn");
    var emptyUploadBtn = document.getElementById("ocr-empty-upload-btn");
    var pasteBtn = document.getElementById("ocr-paste-btn");
    var langSelect = document.getElementById("ocr-lang");
    var runBtn = document.getElementById("ocr-run-btn");
    var dropStage = document.getElementById("ocr-drop-stage");
    var emptyState = document.getElementById("ocr-empty-state");
    var previewWrap = document.getElementById("ocr-preview-wrap");
    var previewImg = document.getElementById("ocr-preview-img");
    var progressWrap = document.getElementById("ocr-progress-wrap");
    var progressFill = document.getElementById("ocr-progress-fill");
    var progressLabel = document.getElementById("ocr-progress-label");
    var outputBox = document.getElementById("ocr-output");
    var copyBtn = document.getElementById("ocr-copy-btn");
    var downloadBtn = document.getElementById("ocr-download-btn");
    var clearBtn = document.getElementById("ocr-clear-btn");
    var statusEl = document.getElementById("ocr-status");
    var countsEl = document.getElementById("ocr-counts");

    if (!app) return;

    function setStatus(text) {
      if (statusEl) statusEl.textContent = text;
    }

    function updateProgress(pct, label) {
      var clamped = Math.max(0, Math.min(100, Math.round(pct || 0)));
      if (progressFill) progressFill.style.width = clamped + "%";
      if (progressLabel) progressLabel.textContent = label || (clamped + "%");
    }

    function updateCounts() {
      if (!countsEl || !outputBox) return;
      var text = outputBox.value || "";
      var trimmed = text.trim();
      var words = trimmed ? trimmed.split(/\s+/).length : 0;
      countsEl.textContent = words + " words, " + text.length + " characters";
      var hasText = text.length > 0;
      if (copyBtn) copyBtn.disabled = !hasText;
      if (downloadBtn) downloadBtn.disabled = !hasText;
    }

    if (typeof window.Tesseract === "undefined") {
      if (cdnErrorEl) cdnErrorEl.hidden = false;
      if (emptyState) emptyState.hidden = true;
      [uploadBtn, pasteBtn, langSelect, runBtn, copyBtn, downloadBtn, clearBtn].forEach(function (el) {
        if (el) el.disabled = true;
      });
      setStatus("OCR library failed to load from the CDN.");
      return;
    }

    var currentImageSrc = null;
    var isRunning = false;

    function setControlsBusy(busy) {
      isRunning = busy;
      if (runBtn) runBtn.disabled = busy || !currentImageSrc;
      if (langSelect) langSelect.disabled = busy;
      if (uploadBtn) uploadBtn.disabled = busy;
      if (pasteBtn) pasteBtn.disabled = busy;
    }

    function runOcr() {
      if (!currentImageSrc || isRunning) return;
      var lang = langSelect ? langSelect.value : "eng";
      var langLabel = LANG_LABELS[lang] || lang;

      setControlsBusy(true);
      if (progressWrap) progressWrap.hidden = false;
      updateProgress(5, "Starting " + langLabel + " OCR...");
      setStatus("Running " + langLabel + " OCR locally in your browser...");

      window.Tesseract.recognize(currentImageSrc, lang, {
        logger: function (m) {
          if (!m) return;
          var pct = typeof m.progress === "number" ? m.progress * 100 : 10;
          var statusText = m.status ? m.status.replace(/_/g, " ") : "Working";
          updateProgress(pct, statusText + " (" + Math.round(pct) + "%)");
        }
      }).then(function (result) {
        var extracted = (result && result.data && result.data.text) ? result.data.text.trim() : "";
        if (outputBox) {
          outputBox.value = extracted;
        }
        updateCounts();
        updateProgress(100, "Complete (100%)");
        setStatus(
          extracted
            ? "Text extracted locally (" + langLabel + ")."
            : "Finished (" + langLabel + "), no readable text detected."
        );
      }).catch(function () {
        updateProgress(0, "Failed");
        if (lang !== "eng") {
          setStatus("Could not load " + langLabel + " language data. Try English or check your connection.");
        } else {
          setStatus("OCR failed for this image. Try another image.");
        }
      }).finally(function () {
        setControlsBusy(false);
      });
    }

    function loadFile(file) {
      if (!file || !file.type || file.type.indexOf("image/") !== 0) {
        setStatus("Please choose a valid image file.");
        return;
      }
      var reader = new FileReader();
      reader.onload = function (ev) {
        if (!ev.target || !ev.target.result) return;
        currentImageSrc = ev.target.result;
        if (previewImg) previewImg.src = currentImageSrc;
        if (emptyState) emptyState.hidden = true;
        if (previewWrap) previewWrap.hidden = false;
        if (clearBtn) clearBtn.disabled = false;
        if (runBtn) runBtn.disabled = false;
        runOcr();
      };
      reader.readAsDataURL(file);
    }

    function triggerUpload() {
      if (fileInput && !isRunning) fileInput.click();
    }

    if (uploadBtn) uploadBtn.addEventListener("click", triggerUpload);
    if (emptyUploadBtn) emptyUploadBtn.addEventListener("click", triggerUpload);

    if (fileInput) {
      fileInput.addEventListener("change", function () {
        if (fileInput.files && fileInput.files[0]) {
          loadFile(fileInput.files[0]);
          fileInput.value = "";
        }
      });
    }

    if (pasteBtn) {
      pasteBtn.addEventListener("click", function () {
        if (navigator.clipboard && navigator.clipboard.read) {
          navigator.clipboard.read().then(function (items) {
            for (var i = 0; i < items.length; i++) {
              var types = items[i].types;
              for (var j = 0; j < types.length; j++) {
                if (types[j].indexOf("image/") === 0) {
                  items[i].getType(types[j]).then(function (blob) {
                    loadFile(blob);
                  });
                  return;
                }
              }
            }
            setStatus("No image found in clipboard. Copy an image and press Ctrl+V.");
          }).catch(function () {
            setStatus("Press Ctrl+V (or Command+V on Mac) anywhere on this page to paste.");
          });
        } else {
          setStatus("Press Ctrl+V (or Command+V on Mac) anywhere on this page to paste.");
        }
      });
    }

    document.addEventListener("paste", function (event) {
      if (event.target === outputBox) return;
      var items = event.clipboardData && event.clipboardData.items;
      if (!items) return;
      for (var i = 0; i < items.length; i++) {
        if (items[i].type.indexOf("image/") === 0) {
          var blob = items[i].getAsFile();
          if (blob) {
            event.preventDefault();
            loadFile(blob);
          }
          return;
        }
      }
    });

    if (dropStage) {
      dropStage.addEventListener("dragover", function (event) {
        event.preventDefault();
        dropStage.classList.add("is-dragover");
      });
      dropStage.addEventListener("dragleave", function () {
        dropStage.classList.remove("is-dragover");
      });
      dropStage.addEventListener("drop", function (event) {
        event.preventDefault();
        dropStage.classList.remove("is-dragover");
        if (event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0]) {
          loadFile(event.dataTransfer.files[0]);
        }
      });
    }

    document.addEventListener("dragover", function (event) {
      event.preventDefault();
    });
    document.addEventListener("drop", function (event) {
      if (dropStage && dropStage.contains(event.target)) return;
      event.preventDefault();
      if (event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0]) {
        loadFile(event.dataTransfer.files[0]);
      }
    });

    if (runBtn) {
      runBtn.addEventListener("click", runOcr);
    }

    if (langSelect) {
      langSelect.addEventListener("change", function () {
        if (currentImageSrc && !isRunning) {
          runOcr();
        }
      });
    }

    if (outputBox) {
      outputBox.addEventListener("input", updateCounts);
    }

    if (copyBtn) {
      copyBtn.addEventListener("click", function () {
        if (!outputBox || !outputBox.value) return;
        var text = outputBox.value;
        function showCopied() {
          var prev = copyBtn.textContent;
          copyBtn.textContent = "Copied!";
          setStatus("Extracted text copied to clipboard.");
          setTimeout(function () {
            copyBtn.textContent = prev;
          }, 1500);
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(showCopied).catch(function () {
            outputBox.select();
            try { document.execCommand("copy"); showCopied(); } catch (e) {}
          });
        } else {
          outputBox.select();
          try { document.execCommand("copy"); showCopied(); } catch (e) {}
        }
      });
    }

    if (downloadBtn) {
      downloadBtn.addEventListener("click", function () {
        if (!outputBox || !outputBox.value) return;
        var blob = new Blob([outputBox.value], { type: "text/plain;charset=utf-8" });
        var url = URL.createObjectURL(blob);
        var link = document.createElement("a");
        link.href = url;
        link.download = "clipsnap-ocr.txt";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        setStatus("Downloaded clipsnap-ocr.txt.");
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        if (isRunning) return;
        currentImageSrc = null;
        if (previewImg) previewImg.removeAttribute("src");
        if (previewWrap) previewWrap.hidden = true;
        if (emptyState) emptyState.hidden = false;
        if (progressWrap) progressWrap.hidden = true;
        if (outputBox) outputBox.value = "";
        if (runBtn) runBtn.disabled = true;
        clearBtn.disabled = true;
        updateCounts();
        setStatus("Ready. Upload, paste with Ctrl+V, or drop an image to extract text.");
      });
    }

    updateCounts();
  }

  document.addEventListener("DOMContentLoaded", initOcrTool);
})();
