(function () {
  "use strict";

  var MAX_HISTORY = 30;
  var DB_NAME = "clipsnap-tool-handoff";
  var STORE_NAME = "pending";
  var PENDING_KEY = "image";
  var SESSION_KEY = "clipsnap-pending-image";

  function readPendingImage(callback) {
    var done = false;
    function finish(dataUrl) {
      if (done) return;
      done = true;
      callback(dataUrl || null);
    }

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
            var store = tx.objectStore(STORE_NAME);
            var getReq = store.get(PENDING_KEY);
            getReq.onsuccess = function () {
              var val = getReq.result;
              if (val) {
                store.delete(PENDING_KEY);
                finish(val);
                return;
              }
              try {
                var fallback = sessionStorage.getItem(SESSION_KEY);
                if (fallback) sessionStorage.removeItem(SESSION_KEY);
                finish(fallback);
              } catch (e) {
                finish(null);
              }
            };
            getReq.onerror = function () {
              finish(null);
            };
          } catch (e) {
            finish(null);
          }
        };
        req.onerror = function () {
          try {
            var fallback = sessionStorage.getItem(SESSION_KEY);
            if (fallback) sessionStorage.removeItem(SESSION_KEY);
            finish(fallback);
          } catch (e) {
            finish(null);
          }
        };
        return;
      } catch (e) {}
    }

    try {
      var data = sessionStorage.getItem(SESSION_KEY);
      if (data) sessionStorage.removeItem(SESSION_KEY);
      finish(data);
    } catch (e) {
      finish(null);
    }
  }

  function initEditor() {
    var app = document.getElementById("editor-app");
    var cdnErrorEl = document.getElementById("editor-cdn-error");
    var canvasEl = document.getElementById("editor-canvas");
    var canvasWrap = document.getElementById("editor-canvas-wrap");
    var emptyState = document.getElementById("editor-empty-state");
    var stageOuter = document.getElementById("editor-stage");
    var statusEl = document.getElementById("editor-status");

    var fileInput = document.getElementById("editor-file-input");
    var uploadBtn = document.getElementById("editor-upload-btn");
    var emptyUploadBtn = document.getElementById("editor-empty-upload-btn");
    var pasteBtn = document.getElementById("editor-paste-btn");
    var colorInput = document.getElementById("editor-color");
    var sizeSelect = document.getElementById("editor-size");
    var undoBtn = document.getElementById("editor-undo");
    var redoBtn = document.getElementById("editor-redo");
    var deleteBtn = document.getElementById("editor-delete");
    var clearBtn = document.getElementById("editor-clear");
    var formatSelect = document.getElementById("editor-export-format");
    var exportBtn = document.getElementById("editor-export-btn");
    var cropBar = document.getElementById("editor-crop-bar");
    var cropApplyBtn = document.getElementById("editor-crop-apply");
    var cropCancelBtn = document.getElementById("editor-crop-cancel");
    var toolButtons = Array.prototype.slice.call(document.querySelectorAll("[data-tool]"));
    var swatchButtons = Array.prototype.slice.call(document.querySelectorAll("[data-swatch]"));

    if (!app || !canvasEl) return;

    function setStatus(message) {
      if (statusEl) statusEl.textContent = message;
    }

    if (typeof window.fabric === "undefined") {
      if (cdnErrorEl) cdnErrorEl.hidden = false;
      if (emptyState) emptyState.hidden = true;
      if (canvasWrap) canvasWrap.hidden = true;
      toolButtons.forEach(function (btn) { btn.disabled = true; });
      [undoBtn, redoBtn, deleteBtn, clearBtn, exportBtn, uploadBtn, pasteBtn].forEach(function (btn) {
        if (btn) btn.disabled = true;
      });
      setStatus("Editor library failed to load from the CDN.");
      return;
    }

    var fabric = window.fabric;
    var canvas = new fabric.Canvas("editor-canvas", {
      preserveObjectStacking: true,
      selection: true
    });

    var state = {
      hasImage: false,
      tool: "select",
      color: colorInput ? colorInput.value : "#ef4444",
      strokeWidth: sizeSelect ? Number(sizeSelect.value) : 4,
      isDrawingShape: false,
      startX: 0,
      startY: 0,
      activeShape: null,
      activeHead: null,
      cropRect: null,
      history: [],
      historyIndex: -1,
      isRestoring: false
    };

    function updateHistoryButtons() {
      if (undoBtn) undoBtn.disabled = state.historyIndex <= 0;
      if (redoBtn) redoBtn.disabled = state.historyIndex >= state.history.length - 1;
      if (exportBtn) exportBtn.disabled = !state.hasImage;
      if (clearBtn) clearBtn.disabled = !state.hasImage;
      if (deleteBtn) deleteBtn.disabled = !state.hasImage;
    }

    function fitCanvasToContainer() {
      if (!state.hasImage || !stageOuter) return;
      var naturalW = canvas.getWidth();
      var naturalH = canvas.getHeight();
      if (!naturalW || !naturalH) return;

      var availW = Math.max(240, stageOuter.clientWidth - 32);
      var scale = Math.min(1, availW / naturalW);
      var displayW = Math.round(naturalW * scale);
      var displayH = Math.round(naturalH * scale);

      canvas.setDimensions(
        { width: displayW + "px", height: displayH + "px" },
        { cssOnly: true }
      );
    }

    function pushHistory() {
      if (state.isRestoring || !state.hasImage) return;
      var entry = {
        width: canvas.getWidth(),
        height: canvas.getHeight(),
        json: canvas.toJSON(["selectable", "evented"])
      };
      state.history = state.history.slice(0, state.historyIndex + 1);
      state.history.push(entry);
      if (state.history.length > MAX_HISTORY) {
        state.history.shift();
      }
      state.historyIndex = state.history.length - 1;
      updateHistoryButtons();
    }

    function restoreHistory(targetIndex) {
      if (targetIndex < 0 || targetIndex >= state.history.length) return;
      var entry = state.history[targetIndex];
      state.isRestoring = true;
      cancelCropMode(true);

      canvas.setDimensions({ width: entry.width, height: entry.height });
      canvas.loadFromJSON(entry.json, function () {
        canvas.renderAll();
        fitCanvasToContainer();
        state.historyIndex = targetIndex;
        state.isRestoring = false;
        updateHistoryButtons();
      });
    }

    function cancelCropMode(silent) {
      if (state.cropRect) {
        canvas.remove(state.cropRect);
        state.cropRect = null;
        canvas.renderAll();
      }
      if (cropBar) cropBar.hidden = true;
      if (!silent && state.tool === "crop") {
        setActiveTool("select");
      }
    }

    function startCropMode() {
      if (!state.hasImage) {
        setStatus("Load a screenshot before cropping.");
        setActiveTool("select");
        return;
      }
      cancelCropMode(true);
      var w = canvas.getWidth();
      var h = canvas.getHeight();
      var padX = Math.round(w * 0.1);
      var padY = Math.round(h * 0.1);

      var rect = new fabric.Rect({
        left: padX,
        top: padY,
        width: Math.max(40, w - padX * 2),
        height: Math.max(40, h - padY * 2),
        fill: "rgba(91, 70, 246, 0.12)",
        stroke: "#5b46f6",
        strokeWidth: 2,
        strokeDashArray: [8, 6],
        cornerColor: "#5b46f6",
        cornerStyle: "circle",
        transparentCorners: false,
        hasRotatingPoint: false,
        lockRotation: true
      });
      rect.setControlVisible("mtr", false);
      state.cropRect = rect;
      canvas.add(rect);
      canvas.setActiveObject(rect);
      canvas.renderAll();
      if (cropBar) cropBar.hidden = false;
      setStatus("Drag the crop box handles, then click Apply Crop.");
    }

    function applyCrop() {
      if (!state.cropRect || !state.hasImage) return;
      var bound = state.cropRect.getBoundingRect(true);
      var cw = canvas.getWidth();
      var ch = canvas.getHeight();

      var left = Math.max(0, Math.round(bound.left));
      var top = Math.max(0, Math.round(bound.top));
      var width = Math.min(cw - left, Math.round(bound.width));
      var height = Math.min(ch - top, Math.round(bound.height));

      if (width < 12 || height < 12) {
        setStatus("Crop area is too small. Drag a larger box.");
        return;
      }

      canvas.remove(state.cropRect);
      state.cropRect = null;
      if (cropBar) cropBar.hidden = true;
      canvas.discardActiveObject();
      canvas.renderAll();

      var croppedUrl = canvas.toDataURL({
        format: "png",
        left: left,
        top: top,
        width: width,
        height: height
      });

      fabric.Image.fromURL(croppedUrl, function (img) {
        state.isRestoring = true;
        canvas.clear();
        canvas.setDimensions({ width: width, height: height });
        canvas.setBackgroundImage(img, function () {
          canvas.renderAll();
          fitCanvasToContainer();
          state.isRestoring = false;
          pushHistory();
          setActiveTool("select");
          setStatus("Cropped to " + width + " x " + height + " px.");
        }, { originX: "left", originY: "top" });
      });
    }

    function createBlurredPatch(left, top, width, height, mode) {
      var cw = canvas.getWidth();
      var ch = canvas.getHeight();
      var x = Math.max(0, Math.round(left));
      var y = Math.max(0, Math.round(top));
      var w = Math.min(cw - x, Math.round(width));
      var h = Math.min(ch - y, Math.round(height));
      if (w < 6 || h < 6) return null;

      var sourceEl = canvas.toCanvasElement(1);
      var outCanvas = document.createElement("canvas");
      outCanvas.width = w;
      outCanvas.height = h;
      var ctx = outCanvas.getContext("2d");

      if (mode === "pixelate") {
        var block = Math.max(8, Math.round(Math.min(w, h) / 7));
        block = Math.min(block, 18);
        var tinyW = Math.max(2, Math.round(w / block));
        var tinyH = Math.max(2, Math.round(h / block));
        var tiny = document.createElement("canvas");
        tiny.width = tinyW;
        tiny.height = tinyH;
        var tctx = tiny.getContext("2d");
        tctx.drawImage(sourceEl, x, y, w, h, 0, 0, tinyW, tinyH);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(tiny, 0, 0, tinyW, tinyH, 0, 0, w, h);
      } else {
        var pad = 16;
        var sx = Math.max(0, x - pad);
        var sy = Math.max(0, y - pad);
        var sx2 = Math.min(cw, x + w + pad);
        var sy2 = Math.min(ch, y + h + pad);
        var sw = sx2 - sx;
        var sh = sy2 - sy;

        var buf = document.createElement("canvas");
        buf.width = sw;
        buf.height = sh;
        var bctx = buf.getContext("2d");
        if (typeof bctx.filter !== "undefined") {
          bctx.filter = "blur(10px)";
          bctx.drawImage(sourceEl, sx, sy, sw, sh, 0, 0, sw, sh);
          bctx.filter = "none";
          ctx.drawImage(buf, x - sx, y - sy, w, h, 0, 0, w, h);
        } else {
          var smW = Math.max(2, Math.round(w / 10));
          var smH = Math.max(2, Math.round(h / 10));
          var sm = document.createElement("canvas");
          sm.width = smW;
          sm.height = smH;
          sm.getContext("2d").drawImage(sourceEl, x, y, w, h, 0, 0, smW, smH);
          ctx.imageSmoothingEnabled = true;
          ctx.drawImage(sm, 0, 0, smW, smH, 0, 0, w, h);
        }
      }

      return new fabric.Image(outCanvas, {
        left: x,
        top: y,
        selectable: true
      });
    }

    function setActiveTool(toolName) {
      if (state.tool === "crop" && toolName !== "crop") {
        cancelCropMode(true);
      }
      state.tool = toolName;

      toolButtons.forEach(function (btn) {
        var active = btn.getAttribute("data-tool") === toolName;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", String(active));
      });

      if (toolName === "pencil") {
        canvas.isDrawingMode = true;
        canvas.selection = false;
        canvas.freeDrawingBrush = new fabric.PencilBrush(canvas);
        canvas.freeDrawingBrush.color = state.color;
        canvas.freeDrawingBrush.width = state.strokeWidth;
      } else if (toolName === "select") {
        canvas.isDrawingMode = false;
        canvas.selection = true;
      } else if (toolName === "crop") {
        canvas.isDrawingMode = false;
        canvas.selection = false;
        startCropMode();
      } else {
        canvas.isDrawingMode = false;
        canvas.selection = false;
        canvas.discardActiveObject();
        canvas.renderAll();
      }
    }

    function loadDataUrl(dataUrl, label) {
      fabric.Image.fromURL(dataUrl, function (img) {
        if (!img || !img.width || !img.height) {
          setStatus("Could not read that image file. Try PNG, JPEG, or WebP.");
          return;
        }
        state.isRestoring = true;
        cancelCropMode(true);
        canvas.clear();
        canvas.setDimensions({ width: img.width, height: img.height });
        canvas.setBackgroundImage(img, function () {
          state.hasImage = true;
          if (emptyState) emptyState.hidden = true;
          if (canvasWrap) canvasWrap.hidden = false;
          canvas.renderAll();
          fitCanvasToContainer();
          state.history = [];
          state.historyIndex = -1;
          state.isRestoring = false;
          pushHistory();
          setActiveTool("select");
          setStatus((label || "Image loaded") + " (" + img.width + " x " + img.height + " px).");
        }, { originX: "left", originY: "top" });
      });
    }

    function handleFile(file) {
      if (!file || !file.type || file.type.indexOf("image/") !== 0) {
        setStatus("Please choose a valid image file.");
        return;
      }
      var reader = new FileReader();
      reader.onload = function (ev) {
        if (ev.target && ev.target.result) {
          loadDataUrl(ev.target.result, file.name || "Image loaded");
        }
      };
      reader.readAsDataURL(file);
    }

    function setColor(hex) {
      state.color = hex;
      if (colorInput) colorInput.value = hex;
      swatchButtons.forEach(function (btn) {
        btn.classList.toggle("is-active", btn.getAttribute("data-swatch") === hex);
      });
      if (canvas.freeDrawingBrush) {
        canvas.freeDrawingBrush.color = hex;
      }
      var activeObj = canvas.getActiveObject();
      if (activeObj && activeObj !== state.cropRect) {
        if (activeObj.type === "i-text") {
          activeObj.set("fill", hex);
        } else if (activeObj.type === "group") {
          activeObj.getObjects().forEach(function (child) {
            if (child.type === "triangle") child.set("fill", hex);
            else child.set("stroke", hex);
          });
        } else if (activeObj.fill && activeObj.fill !== "transparent") {
          activeObj.set("fill", hex);
        } else {
          activeObj.set("stroke", hex);
        }
        canvas.renderAll();
        pushHistory();
      }
    }

    canvas.on("path:created", function () {
      pushHistory();
    });

    canvas.on("object:modified", function (ev) {
      if (ev.target && ev.target !== state.cropRect) {
        pushHistory();
      }
    });

    canvas.on("mouse:down", function (opt) {
      if (!state.hasImage) return;
      if (state.tool === "select" || state.tool === "pencil" || state.tool === "crop") return;

      var pointer = canvas.getPointer(opt.e);
      state.startX = pointer.x;
      state.startY = pointer.y;

      if (state.tool === "text") {
        if (opt.target && opt.target.type === "i-text") return;
        var textObj = new fabric.IText("Type text", {
          left: pointer.x,
          top: pointer.y,
          fill: state.color,
          fontSize: Math.max(18, state.strokeWidth * 4 + 8),
          fontFamily: "Inter, sans-serif",
          fontWeight: "600"
        });
        canvas.add(textObj);
        canvas.setActiveObject(textObj);
        textObj.enterEditing();
        textObj.selectAll();
        canvas.renderAll();
        pushHistory();
        setActiveTool("select");
        return;
      }

      state.isDrawingShape = true;
      var shape = null;

      if (state.tool === "line") {
        shape = new fabric.Line([pointer.x, pointer.y, pointer.x, pointer.y], {
          stroke: state.color,
          strokeWidth: state.strokeWidth,
          strokeLineCap: "round",
          selectable: false
        });
      } else if (state.tool === "arrow") {
        shape = new fabric.Line([pointer.x, pointer.y, pointer.x, pointer.y], {
          stroke: state.color,
          strokeWidth: state.strokeWidth,
          strokeLineCap: "round",
          selectable: false
        });
        var headSize = Math.max(12, state.strokeWidth * 3.5);
        state.activeHead = new fabric.Triangle({
          left: pointer.x,
          top: pointer.y,
          width: headSize,
          height: headSize,
          fill: state.color,
          originX: "center",
          originY: "center",
          selectable: false
        });
        canvas.add(state.activeHead);
      } else if (state.tool === "rect") {
        shape = new fabric.Rect({
          left: pointer.x,
          top: pointer.y,
          width: 0,
          height: 0,
          fill: "transparent",
          stroke: state.color,
          strokeWidth: state.strokeWidth,
          strokeUniform: true,
          selectable: false
        });
      } else if (state.tool === "circle") {
        shape = new fabric.Ellipse({
          left: pointer.x,
          top: pointer.y,
          rx: 0,
          ry: 0,
          fill: "transparent",
          stroke: state.color,
          strokeWidth: state.strokeWidth,
          strokeUniform: true,
          selectable: false
        });
      } else if (state.tool === "solid-redact") {
        shape = new fabric.Rect({
          left: pointer.x,
          top: pointer.y,
          width: 0,
          height: 0,
          fill: state.color,
          strokeWidth: 0,
          selectable: false
        });
      } else if (state.tool === "blur" || state.tool === "pixelate") {
        shape = new fabric.Rect({
          left: pointer.x,
          top: pointer.y,
          width: 0,
          height: 0,
          fill: "rgba(91, 70, 246, 0.14)",
          stroke: "#5b46f6",
          strokeWidth: 1.5,
          strokeDashArray: [5, 4],
          selectable: false
        });
      }

      if (shape) {
        state.activeShape = shape;
        canvas.add(shape);
      }
    });

    canvas.on("mouse:move", function (opt) {
      if (!state.isDrawingShape || !state.activeShape) return;
      var pointer = canvas.getPointer(opt.e);
      var x1 = state.startX;
      var y1 = state.startY;
      var x2 = pointer.x;
      var y2 = pointer.y;

      if (state.tool === "line" || state.tool === "arrow") {
        state.activeShape.set({ x2: x2, y2: y2 });
        if (state.tool === "arrow" && state.activeHead) {
          var angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI + 90;
          state.activeHead.set({ left: x2, top: y2, angle: angle });
        }
      } else if (state.tool === "circle") {
        state.activeShape.set({
          left: Math.min(x1, x2),
          top: Math.min(y1, y2),
          rx: Math.abs(x2 - x1) / 2,
          ry: Math.abs(y2 - y1) / 2
        });
      } else {
        state.activeShape.set({
          left: Math.min(x1, x2),
          top: Math.min(y1, y2),
          width: Math.abs(x2 - x1),
          height: Math.abs(y2 - y1)
        });
      }
      canvas.renderAll();
    });

    canvas.on("mouse:up", function () {
      if (!state.isDrawingShape || !state.activeShape) return;
      state.isDrawingShape = false;

      var shape = state.activeShape;
      var head = state.activeHead;
      state.activeShape = null;
      state.activeHead = null;

      if (state.tool === "arrow") {
        var dx = shape.x2 - shape.x1;
        var dy = shape.y2 - shape.y1;
        canvas.remove(shape);
        if (head) canvas.remove(head);
        if (Math.hypot(dx, dy) > 8 && head) {
          var finalLine = new fabric.Line([shape.x1, shape.y1, shape.x2, shape.y2], {
            stroke: state.color,
            strokeWidth: state.strokeWidth,
            strokeLineCap: "round"
          });
          var group = new fabric.Group([finalLine, head], { selectable: true });
          canvas.add(group);
          canvas.renderAll();
          pushHistory();
        }
        return;
      }

      if (state.tool === "blur" || state.tool === "pixelate") {
        var left = shape.left;
        var top = shape.top;
        var width = shape.width;
        var height = shape.height;
        canvas.remove(shape);
        canvas.renderAll();
        var patch = createBlurredPatch(left, top, width, height, state.tool);
        if (patch) {
          canvas.add(patch);
          canvas.renderAll();
          pushHistory();
        }
        return;
      }

      if (state.tool === "line") {
        var ldx = shape.x2 - shape.x1;
        var ldy = shape.y2 - shape.y1;
        if (Math.hypot(ldx, ldy) < 6) {
          canvas.remove(shape);
          return;
        }
      } else if ((shape.width || 0) < 4 && (shape.rx || 0) < 3) {
        canvas.remove(shape);
        return;
      }

      shape.set({ selectable: true });
      shape.setCoords();
      canvas.renderAll();
      pushHistory();
    });

    toolButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var name = btn.getAttribute("data-tool");
        if (name) setActiveTool(name);
      });
    });

    swatchButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var hex = btn.getAttribute("data-swatch");
        if (hex) setColor(hex);
      });
    });

    if (colorInput) {
      colorInput.addEventListener("input", function () {
        setColor(colorInput.value);
      });
    }

    if (sizeSelect) {
      sizeSelect.addEventListener("change", function () {
        state.strokeWidth = Number(sizeSelect.value) || 4;
        if (canvas.freeDrawingBrush) {
          canvas.freeDrawingBrush.width = state.strokeWidth;
        }
      });
    }

    if (undoBtn) {
      undoBtn.addEventListener("click", function () {
        restoreHistory(state.historyIndex - 1);
      });
    }

    if (redoBtn) {
      redoBtn.addEventListener("click", function () {
        restoreHistory(state.historyIndex + 1);
      });
    }

    if (deleteBtn) {
      deleteBtn.addEventListener("click", function () {
        var active = canvas.getActiveObject();
        if (!active) return;
        if (active === state.cropRect) {
          cancelCropMode(false);
          return;
        }
        canvas.remove(active);
        canvas.discardActiveObject();
        canvas.renderAll();
        pushHistory();
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        if (!state.hasImage) return;
        cancelCropMode(true);
        canvas.getObjects().slice().forEach(function (obj) {
          canvas.remove(obj);
        });
        canvas.renderAll();
        pushHistory();
        setStatus("Cleared all annotations.");
      });
    }

    if (cropApplyBtn) cropApplyBtn.addEventListener("click", applyCrop);
    if (cropCancelBtn) cropCancelBtn.addEventListener("click", function () { cancelCropMode(false); });

    function triggerUpload() {
      if (fileInput) fileInput.click();
    }

    if (uploadBtn) uploadBtn.addEventListener("click", triggerUpload);
    if (emptyUploadBtn) emptyUploadBtn.addEventListener("click", triggerUpload);

    if (fileInput) {
      fileInput.addEventListener("change", function () {
        if (fileInput.files && fileInput.files[0]) {
          handleFile(fileInput.files[0]);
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
                    handleFile(blob);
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
          event.preventDefault();
          var blob = items[i].getAsFile();
          if (blob) handleFile(blob);
          return;
        }
      }
    });

    if (stageOuter) {
      stageOuter.addEventListener("dragover", function (event) {
        event.preventDefault();
        stageOuter.classList.add("is-dragover");
      });
      stageOuter.addEventListener("dragleave", function () {
        stageOuter.classList.remove("is-dragover");
      });
      stageOuter.addEventListener("drop", function (event) {
        event.preventDefault();
        stageOuter.classList.remove("is-dragover");
        if (event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0]) {
          handleFile(event.dataTransfer.files[0]);
        }
      });
    }

    document.addEventListener("dragover", function (event) {
      event.preventDefault();
    });
    document.addEventListener("drop", function (event) {
      if (stageOuter && stageOuter.contains(event.target)) return;
      event.preventDefault();
      if (event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0]) {
        handleFile(event.dataTransfer.files[0]);
      }
    });

    if (exportBtn) {
      exportBtn.addEventListener("click", function () {
        if (!state.hasImage) return;
        cancelCropMode(true);
        canvas.discardActiveObject();
        var fmt = formatSelect ? formatSelect.value : "png";
        var prevBg = canvas.backgroundColor;
        if (fmt === "jpeg" && !prevBg) {
          canvas.setBackgroundColor("#ffffff", canvas.renderAll.bind(canvas));
        } else {
          canvas.renderAll();
        }
        var dataUrl = canvas.toDataURL({
          format: fmt,
          quality: 0.92
        });
        if (fmt === "jpeg" && !prevBg) {
          canvas.setBackgroundColor(null, canvas.renderAll.bind(canvas));
        }

        var link = document.createElement("a");
        link.download = "clipsnap-edited." + fmt;
        link.href = dataUrl;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setStatus("Exported clipsnap-edited." + fmt + ".");
      });
    }

    document.addEventListener("keydown", function (event) {
      var active = canvas.getActiveObject();
      if (active && active.isEditing) return;
      if (event.target && (event.target.tagName === "INPUT" || event.target.tagName === "SELECT")) return;

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) {
          restoreHistory(state.historyIndex + 1);
        } else {
          restoreHistory(state.historyIndex - 1);
        }
      } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "y") {
        event.preventDefault();
        restoreHistory(state.historyIndex + 1);
      } else if ((event.key === "Delete" || event.key === "Backspace") && active) {
        event.preventDefault();
        if (active === state.cropRect) {
          cancelCropMode(false);
        } else {
          canvas.remove(active);
          canvas.discardActiveObject();
          canvas.renderAll();
          pushHistory();
        }
      }
    });

    window.addEventListener("resize", fitCanvasToContainer);

    updateHistoryButtons();
    readPendingImage(function (pendingDataUrl) {
      if (pendingDataUrl) {
        loadDataUrl(pendingDataUrl, "Screenshot ready");
      }
    });
  }

  document.addEventListener("DOMContentLoaded", initEditor);
})();
