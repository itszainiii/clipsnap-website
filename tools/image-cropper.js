(function () {
  "use strict";

  var RATIO_MAP = {
    free: NaN,
    "1:1": 1,
    "4:3": 4 / 3,
    "16:9": 16 / 9,
    "3:2": 3 / 2
  };

  function initCropperTool() {
    var app = document.getElementById("cropper-app");
    var cdnErrorEl = document.getElementById("cropper-cdn-error");
    var fileInput = document.getElementById("cropper-file-input");
    var uploadBtn = document.getElementById("cropper-upload-btn");
    var emptyUploadBtn = document.getElementById("cropper-empty-upload-btn");
    var pasteBtn = document.getElementById("cropper-paste-btn");
    var stage = document.getElementById("cropper-stage");
    var emptyState = document.getElementById("cropper-empty-state");
    var workspaceWrap = document.getElementById("cropper-workspace-wrap");
    var targetImg = document.getElementById("cropper-img");
    var ratioButtons = Array.prototype.slice.call(document.querySelectorAll("[data-ratio]"));
    var rotateLeftBtn = document.getElementById("cropper-rotate-left");
    var rotateRightBtn = document.getElementById("cropper-rotate-right");
    var flipHBtn = document.getElementById("cropper-flip-h");
    var flipVBtn = document.getElementById("cropper-flip-v");
    var zoomInBtn = document.getElementById("cropper-zoom-in");
    var zoomOutBtn = document.getElementById("cropper-zoom-out");
    var resetBtn = document.getElementById("cropper-reset");
    var formatSelect = document.getElementById("cropper-export-format");
    var downloadBtn = document.getElementById("cropper-download-btn");
    var statusEl = document.getElementById("cropper-status");
    var dimensionsEl = document.getElementById("cropper-dimensions");

    if (!app) return;

    function setStatus(text) {
      if (statusEl) statusEl.textContent = text;
    }

    function setDimensions(text) {
      if (dimensionsEl) dimensionsEl.textContent = text;
    }

    function setImageControlsEnabled(enabled) {
      [rotateLeftBtn, rotateRightBtn, flipHBtn, flipVBtn, zoomInBtn, zoomOutBtn, resetBtn, formatSelect, downloadBtn].forEach(function (el) {
        if (el) el.disabled = !enabled;
      });
    }

    if (typeof window.Cropper === "undefined") {
      if (cdnErrorEl) cdnErrorEl.hidden = false;
      if (emptyState) emptyState.hidden = true;
      [uploadBtn, pasteBtn].concat(ratioButtons).forEach(function (el) {
        if (el) el.disabled = true;
      });
      setImageControlsEnabled(false);
      setStatus("Image cropper library failed to load from the CDN.");
      return;
    }

    var cropper = null;
    var activeRatioKey = "free";
    var flipX = 1;
    var flipY = 1;

    function setActiveRatioButton(key) {
      activeRatioKey = key;
      ratioButtons.forEach(function (btn) {
        var active = btn.getAttribute("data-ratio") === key;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", active ? "true" : "false");
      });
    }

    function mountCropper(dataUrl) {
      if (cropper) {
        cropper.destroy();
        cropper = null;
      }

      flipX = 1;
      flipY = 1;
      if (emptyState) emptyState.hidden = true;
      if (workspaceWrap) workspaceWrap.hidden = false;

      targetImg.onload = function () {
        if (cropper) {
          cropper.destroy();
          cropper = null;
        }
        var ratio = RATIO_MAP.hasOwnProperty(activeRatioKey) ? RATIO_MAP[activeRatioKey] : NaN;
        cropper = new window.Cropper(targetImg, {
          aspectRatio: ratio,
          viewMode: 1,
          autoCropArea: 0.85,
          responsive: true,
          background: false,
          checkOrientation: true,
          crop: function (event) {
            var w = Math.max(1, Math.round(event.detail.width || 0));
            var h = Math.max(1, Math.round(event.detail.height || 0));
            setDimensions("Selection: " + w + " x " + h + " px");
          }
        });
        setImageControlsEnabled(true);
        setStatus("Image loaded. Drag handles to adjust the crop area, then click Download.");
      };
      targetImg.src = dataUrl;
    }

    function loadFile(file) {
      if (!file || !file.type || file.type.indexOf("image/") !== 0) {
        setStatus("Please choose a valid image file.");
        return;
      }
      var reader = new FileReader();
      reader.onload = function (ev) {
        if (!ev.target || !ev.target.result) return;
        mountCropper(ev.target.result);
      };
      reader.readAsDataURL(file);
    }

    function triggerUpload() {
      if (fileInput) fileInput.click();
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

    if (stage) {
      stage.addEventListener("dragover", function (event) {
        event.preventDefault();
        stage.classList.add("is-dragover");
      });
      stage.addEventListener("dragleave", function () {
        stage.classList.remove("is-dragover");
      });
      stage.addEventListener("drop", function (event) {
        event.preventDefault();
        stage.classList.remove("is-dragover");
        if (event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0]) {
          loadFile(event.dataTransfer.files[0]);
        }
      });
    }

    document.addEventListener("dragover", function (event) {
      event.preventDefault();
    });
    document.addEventListener("drop", function (event) {
      if (stage && stage.contains(event.target)) return;
      event.preventDefault();
      if (event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0]) {
        loadFile(event.dataTransfer.files[0]);
      }
    });

    ratioButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var key = btn.getAttribute("data-ratio") || "free";
        setActiveRatioButton(key);
        if (cropper) {
          var ratio = RATIO_MAP.hasOwnProperty(key) ? RATIO_MAP[key] : NaN;
          cropper.setAspectRatio(ratio);
          setStatus(key === "free" ? "Aspect ratio set to Free." : "Aspect ratio locked to " + key + ".");
        }
      });
    });

    if (rotateLeftBtn) {
      rotateLeftBtn.addEventListener("click", function () {
        if (!cropper) return;
        cropper.rotate(-90);
        setStatus("Rotated 90 degrees left.");
      });
    }

    if (rotateRightBtn) {
      rotateRightBtn.addEventListener("click", function () {
        if (!cropper) return;
        cropper.rotate(90);
        setStatus("Rotated 90 degrees right.");
      });
    }

    if (flipHBtn) {
      flipHBtn.addEventListener("click", function () {
        if (!cropper) return;
        flipX = flipX === 1 ? -1 : 1;
        cropper.scaleX(flipX);
        setStatus("Flipped horizontally.");
      });
    }

    if (flipVBtn) {
      flipVBtn.addEventListener("click", function () {
        if (!cropper) return;
        flipY = flipY === 1 ? -1 : 1;
        cropper.scaleY(flipY);
        setStatus("Flipped vertically.");
      });
    }

    if (zoomInBtn) {
      zoomInBtn.addEventListener("click", function () {
        if (!cropper) return;
        cropper.zoom(0.15);
        setStatus("Zoomed in.");
      });
    }

    if (zoomOutBtn) {
      zoomOutBtn.addEventListener("click", function () {
        if (!cropper) return;
        cropper.zoom(-0.15);
        setStatus("Zoomed out.");
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        if (!cropper) return;
        flipX = 1;
        flipY = 1;
        setActiveRatioButton("free");
        cropper.setAspectRatio(NaN);
        cropper.reset();
        setStatus("Reset crop area and transforms.");
      });
    }

    if (downloadBtn) {
      downloadBtn.addEventListener("click", function () {
        if (!cropper) return;
        var format = formatSelect ? formatSelect.value : "png";
        var mimeType = format === "jpeg" ? "image/jpeg" : format === "webp" ? "image/webp" : "image/png";
        var canvasOptions = format === "jpeg"
          ? { fillColor: "#ffffff", imageSmoothingQuality: "high" }
          : { imageSmoothingQuality: "high" };

        var croppedCanvas = cropper.getCroppedCanvas(canvasOptions);
        if (!croppedCanvas) {
          setStatus("Could not generate cropped image.");
          return;
        }

        croppedCanvas.toBlob(function (blob) {
          if (!blob) {
            setStatus("Export failed in this browser.");
            return;
          }
          var url = URL.createObjectURL(blob);
          var link = document.createElement("a");
          link.href = url;
          link.download = "clipsnap-cropped." + format;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
          setStatus("Downloaded clipsnap-cropped." + format + " (" + croppedCanvas.width + " x " + croppedCanvas.height + " px).");
        }, mimeType, format === "png" ? undefined : 0.92);
      });
    }

    setImageControlsEnabled(false);
    setDimensions("No image loaded");
  }

  document.addEventListener("DOMContentLoaded", initCropperTool);
})();
