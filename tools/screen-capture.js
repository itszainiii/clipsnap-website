(function () {
  "use strict";

  function initScreenCaptureTool() {
    var app = document.getElementById("capture-app");
    var startBtn = document.getElementById("capture-start-btn");
    var emptyStartBtn = document.getElementById("capture-empty-start-btn");
    var frameBtn = document.getElementById("capture-frame-btn");
    var stopBtn = document.getElementById("capture-stop-btn");
    var sampleBtn = document.getElementById("capture-sample-btn");
    var emptySampleBtn = document.getElementById("capture-empty-sample-btn");
    var fallbackSampleBtn = document.getElementById("capture-fallback-sample-btn");
    var downloadPngBtn = document.getElementById("capture-download-png");
    var downloadJpegBtn = document.getElementById("capture-download-jpeg");

    var fallbackBanner = document.getElementById("capture-fallback-msg");
    var fallbackTitle = document.getElementById("capture-fallback-title");
    var fallbackText = document.getElementById("capture-fallback-text");

    var emptyState = document.getElementById("capture-empty-state");
    var liveWrap = document.getElementById("capture-live-wrap");
    var videoEl = document.getElementById("capture-video");
    var streamBadge = document.getElementById("capture-stream-badge");

    var stillEmpty = document.getElementById("capture-still-empty");
    var stillWrap = document.getElementById("capture-still-wrap");
    var canvasEl = document.getElementById("capture-canvas");
    var frameDimsEl = document.getElementById("capture-frame-dims");
    var statusEl = document.getElementById("capture-status");

    if (!app) return;

    var activeStream = null;
    var hasCapturedFrame = false;

    function setStatus(text) {
      if (statusEl) statusEl.textContent = text;
    }

    function showFallbackMessage(title, text) {
      if (fallbackTitle && title) fallbackTitle.textContent = title;
      if (fallbackText && text) fallbackText.textContent = text;
      if (fallbackBanner) fallbackBanner.hidden = false;
    }

    function hideFallbackMessage() {
      if (fallbackBanner) fallbackBanner.hidden = true;
    }

    function updateDownloadButtons(enabled) {
      hasCapturedFrame = enabled;
      if (downloadPngBtn) downloadPngBtn.disabled = !enabled;
      if (downloadJpegBtn) downloadJpegBtn.disabled = !enabled;
    }

    function updateStreamControls(streaming) {
      if (frameBtn) frameBtn.disabled = !streaming;
      if (stopBtn) stopBtn.disabled = !streaming;
      if (streamBadge) streamBadge.textContent = streaming ? "Live" : "Idle";
    }

    function stopCaptureStream() {
      if (activeStream) {
        activeStream.getTracks().forEach(function (track) {
          try {
            track.stop();
          } catch (e) {}
        });
        activeStream = null;
      }
      if (videoEl) {
        videoEl.srcObject = null;
      }
      if (liveWrap) liveWrap.hidden = true;
      if (emptyState) emptyState.hidden = false;
      updateStreamControls(false);
    }

    function drawSourceToCanvas(source, width, height, label) {
      if (!canvasEl || !width || !height) return;
      canvasEl.width = width;
      canvasEl.height = height;
      var ctx = canvasEl.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(source, 0, 0, width, height);

      if (stillEmpty) stillEmpty.hidden = true;
      if (stillWrap) stillWrap.hidden = false;
      if (frameDimsEl) frameDimsEl.textContent = width + " x " + height + " px" + (label ? " (" + label + ")" : "");
      updateDownloadButtons(true);
    }

    function startCapture() {
      hideFallbackMessage();

      if (!navigator.mediaDevices || typeof navigator.mediaDevices.getDisplayMedia !== "function") {
        showFallbackMessage(
          "Screen capture is not supported in this browser",
          "Your current browser context does not support screen sharing with getDisplayMedia. Use Chrome desktop, or install the ClipSnap AI Chrome extension to capture full pages in one click with no screen-sharing prompt."
        );
        setStatus("Screen capture API not supported in this browser. Try the sample image or Chrome extension.");
        return;
      }

      setStatus("Choose a screen, window, or browser tab in the prompt...");
      navigator.mediaDevices.getDisplayMedia({ video: true, audio: false }).then(function (stream) {
        stopCaptureStream();
        activeStream = stream;

        var tracks = stream.getVideoTracks();
        if (tracks.length > 0) {
          tracks[0].addEventListener("ended", function () {
            stopCaptureStream();
            setStatus("Screen sharing ended. Click Capture Frame earlier next time or Start Capture again.");
          });
        }

        if (videoEl) {
          videoEl.srcObject = stream;
          videoEl.play().catch(function () {});
        }
        if (emptyState) emptyState.hidden = true;
        if (liveWrap) liveWrap.hidden = false;
        updateStreamControls(true);
        setStatus("Live preview active. Click Capture Frame to save a still image.");
      }).catch(function (err) {
        var name = err && err.name ? err.name : "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError" || name === "AbortError") {
          showFallbackMessage(
            "Screen capture permission was denied",
            "Browser screen capture requires screen-sharing permission to read a tab, window, or monitor. If you prefer one-click screenshots with no permission prompt, add the ClipSnap AI Chrome extension or try with a sample image below."
          );
          setStatus("Permission denied or cancelled. Try with a sample image or use the Chrome extension.");
        } else {
          showFallbackMessage(
            "Could not start browser screen capture",
            "This browser could not open the screen-sharing picker. Install the ClipSnap AI Chrome extension for full-page capture or try with a sample image below."
          );
          setStatus("Screen capture unavailable in this session. Try a sample image or the Chrome extension.");
        }
      });
    }

    function captureFrameFromVideo() {
      if (!activeStream || !videoEl || !videoEl.videoWidth || !videoEl.videoHeight) {
        setStatus("Live video is not ready yet. Wait a moment and click Capture Frame again.");
        return;
      }
      drawSourceToCanvas(videoEl, videoEl.videoWidth, videoEl.videoHeight, "Captured");
      setStatus("Captured frame (" + videoEl.videoWidth + " x " + videoEl.videoHeight + " px). Ready to download.");
    }

    function loadSampleImage() {
      hideFallbackMessage();
      var img = new Image();
      img.onload = function () {
        var w = img.naturalWidth || 1280;
        var h = img.naturalHeight || 720;
        drawSourceToCanvas(img, w, h, "Sample");
        setStatus("Sample image loaded (" + w + " x " + h + " px). Click Download PNG or Download JPEG.");
      };
      img.onerror = function () {
        if (!canvasEl) return;
        var w = 960;
        var h = 540;
        canvasEl.width = w;
        canvasEl.height = h;
        var ctx = canvasEl.getContext("2d");
        if (ctx) {
          var grad = ctx.createLinearGradient(0, 0, w, h);
          grad.addColorStop(0, "#eef0ff");
          grad.addColorStop(1, "#e2f5f3");
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = "#161b3a";
          ctx.font = "bold 34px Inter, sans-serif";
          ctx.fillText("ClipSnap AI Sample Frame", 70, 120);
          ctx.font = "20px Inter, sans-serif";
          ctx.fillStyle = "#5b46f6";
          ctx.fillText("Generated locally in your browser (960 x 540 px)", 70, 170);
        }
        if (stillEmpty) stillEmpty.hidden = true;
        if (stillWrap) stillWrap.hidden = false;
        if (frameDimsEl) frameDimsEl.textContent = w + " x " + h + " px (Sample)";
        updateDownloadButtons(true);
        setStatus("Sample frame ready (" + w + " x " + h + " px). Click Download PNG or Download JPEG.");
      };
      img.src = "../assets/03-editor-light-ai.webp";
    }

    function downloadCanvas(format) {
      if (!hasCapturedFrame || !canvasEl) return;
      var isJpeg = format === "jpeg";
      var mimeType = isJpeg ? "image/jpeg" : "image/png";
      var ext = isJpeg ? "jpg" : "png";

      var exportCanvas = canvasEl;
      if (isJpeg) {
        exportCanvas = document.createElement("canvas");
        exportCanvas.width = canvasEl.width;
        exportCanvas.height = canvasEl.height;
        var ectx = exportCanvas.getContext("2d");
        if (ectx) {
          ectx.fillStyle = "#ffffff";
          ectx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
          ectx.drawImage(canvasEl, 0, 0);
        }
      }

      exportCanvas.toBlob(function (blob) {
        if (!blob) {
          setStatus("Export failed in this browser.");
          return;
        }
        var url = URL.createObjectURL(blob);
        var link = document.createElement("a");
        link.href = url;
        link.download = "clipsnap-capture." + ext;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        setStatus("Downloaded clipsnap-capture." + ext + " (" + canvasEl.width + " x " + canvasEl.height + " px).");
      }, mimeType, isJpeg ? 0.92 : undefined);
    }

    if (startBtn) startBtn.addEventListener("click", startCapture);
    if (emptyStartBtn) emptyStartBtn.addEventListener("click", startCapture);
    if (frameBtn) frameBtn.addEventListener("click", captureFrameFromVideo);
    if (stopBtn) {
      stopBtn.addEventListener("click", function () {
        stopCaptureStream();
        setStatus("Screen capture stopped.");
      });
    }
    if (sampleBtn) sampleBtn.addEventListener("click", loadSampleImage);
    if (emptySampleBtn) emptySampleBtn.addEventListener("click", loadSampleImage);
    if (fallbackSampleBtn) fallbackSampleBtn.addEventListener("click", loadSampleImage);
    if (downloadPngBtn) {
      downloadPngBtn.addEventListener("click", function () { downloadCanvas("png"); });
    }
    if (downloadJpegBtn) {
      downloadJpegBtn.addEventListener("click", function () { downloadCanvas("jpeg"); });
    }

    updateStreamControls(false);
    updateDownloadButtons(false);
  }

  document.addEventListener("DOMContentLoaded", initScreenCaptureTool);
})();
