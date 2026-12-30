(function () {
  "use strict";

  var csInterface = new CSInterface();

  // ── Application State ──
  var state = {
    csvPath: "",
    csvContent: "",
    csvFileName: "",
    csvHeaders: [],
    valueColIndex: 1,
    csvData: [],
    mode: "line",
    decimals: 2,
    trackingActive: false,
    comps: [],
    busy: false,
    hasGenerated: false
  };

  // ── DOM References ──
  var els = {
    activeCompLabel: document.getElementById("activeCompLabel"),
    btnRefreshState: document.getElementById("btnRefreshState"),

    csvBadge: document.getElementById("csvBadge"),
    csvDropzone: document.getElementById("csvDropzone"),
    csvLoaded: document.getElementById("csvLoaded"),
    csvFileName: document.getElementById("csvFileName"),
    csvFileMeta: document.getElementById("csvFileMeta"),
    btnChangeCsv: document.getElementById("btnChangeCsv"),
    sparkArea: document.getElementById("sparkArea"),
    sparkLine: document.getElementById("sparkLine"),
    csvColRow: document.getElementById("csvColRow"),
    csvColSelect: document.getElementById("csvColSelect"),
    csvTruncateNotice: document.getElementById("csvTruncateNotice"),

    modeButtons: document.querySelectorAll(".mode-item"),
    compName: document.getElementById("compName"),
    chartTitle: document.getElementById("chartTitle"),
    minY: document.getElementById("minY"),
    maxY: document.getElementById("maxY"),
    btnAutoRange: document.getElementById("btnAutoRange"),

    durAnim: document.getElementById("durAnim"),
    durComp: document.getElementById("durComp"),
    fps: document.getElementById("fps"),
    compWidth: document.getElementById("compWidth"),
    compHeight: document.getElementById("compHeight"),
    timingSummary: document.getElementById("timingSummary"),
    presetButtons: document.querySelectorAll(".preset-btn"),

    valPrefix: document.getElementById("valPrefix"),
    valSuffix: document.getElementById("valSuffix"),
    decimalButtons: document.querySelectorAll("#decimalGroup .seg-btn"),
    indicatorPreview: document.getElementById("indicatorPreview"),

    btnGenerate: document.getElementById("btnGenerate"),
    btnValueIndikator: document.getElementById("btnValueIndikator"),
    btnTrackCenter: document.getElementById("btnTrackCenter"),
    trackBtnLabel: document.getElementById("trackBtnLabel"),

    compCountBadge: document.getElementById("compCountBadge"),
    compSelect: document.getElementById("compSelect"),
    btnOpenComp: document.getElementById("btnOpenComp"),
    btnDeleteComp: document.getElementById("btnDeleteComp"),
    compNormalBar: document.getElementById("compNormalBar"),
    compConfirmBar: document.getElementById("compConfirmBar"),
    confirmText: document.getElementById("confirmText"),
    btnCancelDelete: document.getElementById("btnCancelDelete"),
    btnConfirmDelete: document.getElementById("btnConfirmDelete"),

    statusBar: document.getElementById("statusBar"),
    statusText: document.getElementById("statusText")
  };

  // ── Host Bridge Helper ──
  var hostChecked = false;

  function ensureHostLoaded() {
    return new Promise(function (resolve) {
      if (!csInterface.isInCEP() || hostChecked) {
        resolve();
        return;
      }
      csInterface.evalScript("typeof CSVTableVisualizer !== 'undefined'", function (exists) {
        if (exists === "true") {
          hostChecked = true;
          resolve();
          return;
        }
        var extPath = csInterface.getSystemPath(SystemPath.EXTENSION);
        if (!extPath) {
          resolve();
          return;
        }
        var jsxPath = (extPath.replace(/\\/g, "/") + "/host/index.jsx").replace(/'/g, "\\'");
        csInterface.evalScript("$.evalFile('" + jsxPath + "')", function () {
          hostChecked = true;
          resolve();
        });
      });
    });
  }

  function callHost(method, payload) {
    return ensureHostLoaded().then(function () {
      return new Promise(function (resolve) {
        if (!csInterface.isInCEP()) {
          resolve({ ok: false, message: "Mode preview browser (After Effects tidak terdeteksi)." });
          return;
        }

        var expr =
          payload === undefined
            ? "CSVTableVisualizer." + method + "()"
            : 'CSVTableVisualizer.' + method + '("' + encodeURIComponent(JSON.stringify(payload)) + '")';

        csInterface.evalScript(expr, function (raw) {
          if (!raw || raw === "EvalScript error.") {
            resolve({ ok: false, message: "ExtendScript tidak merespons. Pastikan project AE aktif." });
            return;
          }
          try {
            resolve(JSON.parse(raw));
          } catch (e) {
            resolve({ ok: false, message: "Respon host tidak valid: " + raw });
          }
        });
      });
    });
  }

  // ── Theme Sync with After Effects ──
  function syncHostTheme() {
    try {
      var env = csInterface.getHostEnvironment();
      if (!env || !env.appSkinInfo || !env.appSkinInfo.panelBackgroundColor) return;
      var c = env.appSkinInfo.panelBackgroundColor.color;
      if (!c) return;
      var r = Math.round(c.red);
      var g = Math.round(c.green);
      var b = Math.round(c.blue);
      var lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;

      var appBg = "rgb(" + Math.max(12, r - 10) + "," + Math.max(13, g - 10) + "," + Math.max(16, b - 8) + ")";
      var surfaceBg = "rgb(" + Math.max(18, r - 3) + "," + Math.max(20, g - 2) + "," + Math.max(24, b) + ")";
      var inputBg = "rgb(" + Math.max(10, r - 14) + "," + Math.max(11, g - 13) + "," + Math.max(14, b - 11) + ")";

      if (lum < 90) {
        document.documentElement.style.setProperty("--bg-app", appBg);
        document.documentElement.style.setProperty("--bg-surface", surfaceBg);
        document.documentElement.style.setProperty("--bg-input", inputBg);
      }
    } catch (e) {}
  }

  // ── UI Helpers ──
  function setStatus(message, type) {
    els.statusBar.setAttribute("data-state", type || "idle");
    els.statusText.textContent = message;
    els.statusText.title = message;
  }

  function setBusy(isBusy, label) {
    state.busy = isBusy;
    els.btnGenerate.disabled = isBusy;
    els.btnTrackCenter.disabled = isBusy;
    els.btnValueIndikator.disabled = isBusy || (!state.csvPath && !state.csvContent);

    var icon = els.btnGenerate.querySelector(".btn-icon");
    var spinner = els.btnGenerate.querySelector(".spinner");
    var btnLbl = els.btnGenerate.querySelector(".btn-label");

    if (isBusy) {
      icon.classList.add("hidden");
      spinner.classList.remove("hidden");
      if (label) btnLbl.textContent = label;
    } else {
      icon.classList.remove("hidden");
      spinner.classList.add("hidden");
      btnLbl.textContent = "Generate / Add Mode";
    }
  }

  // True rounding + negative sign support (matches host/index.jsx 100%)
  function formatNumberID(num, decimals) {
    if (isNaN(num)) return "0";
    var d = Math.max(0, Math.min(4, parseInt(decimals, 10) || 0));
    var isNeg = num < 0;
    var fixedStr = Math.abs(Number(num)).toFixed(d);
    if (parseFloat(fixedStr) === 0) isNeg = false;

    var parts = fixedStr.split(".");
    var mainStr = parts[0];
    var decStr = d > 0 && parts.length > 1 ? "," + parts[1] : "";

    var reg = /(\d+)(\d{3})/;
    while (reg.test(mainStr)) {
      mainStr = mainStr.replace(reg, "$1.$2");
    }
    return (isNeg ? "-" : "") + mainStr + decStr;
  }

  function updateIndicatorPreview() {
    var sampleVal = state.csvData.length > 0 ? state.csvData[state.csvData.length - 1].nilai : 1250;
    var formatted =
      (els.valPrefix.value || "") +
      formatNumberID(sampleVal, state.decimals) +
      (els.valSuffix.value || "");
    els.indicatorPreview.textContent = formatted;
  }

  function syncAspectPresetButtons() {
    var w = parseInt(els.compWidth.value, 10);
    var h = parseInt(els.compHeight.value, 10);
    Array.prototype.forEach.call(els.presetButtons, function (btn) {
      var pw = parseInt(btn.getAttribute("data-w"), 10);
      var ph = parseInt(btn.getAttribute("data-h"), 10);
      btn.classList.toggle("active", pw === w && ph === h);
    });
  }

  function updateTimingSummary() {
    var a = parseFloat(els.durAnim.value) || 4;
    var c = parseFloat(els.durComp.value) || 6;
    if (c < a) {
      c = a;
      els.durComp.value = String(c);
    }
    var f = els.fps.value || "24";
    var w = els.compWidth.value || "1920";
    var h = els.compHeight.value || "1080";
    els.timingSummary.textContent = a + "s · " + c + "s · " + f + "fps · " + w + "×" + h;
    syncAspectPresetButtons();
  }

  function updateTrackingUI(isActive) {
    state.trackingActive = !!isActive;
    if (state.trackingActive) {
      els.btnTrackCenter.classList.add("tracking-active");
      els.trackBtnLabel.textContent = "Back to Default";
    } else {
      els.btnTrackCenter.classList.remove("tracking-active");
      els.trackBtnLabel.textContent = "Tracking";
    }
  }

  function renderSparkline(data) {
    if (!data || data.length < 2) {
      els.sparkLine.setAttribute("d", "");
      els.sparkArea.setAttribute("d", "");
      return;
    }

    var W = 260;
    var H = 44;
    var padX = 4;
    var padY = 6;
    var vals = data.map(function (d) { return d.nilai; });
    var minV = Math.min.apply(null, vals);
    var maxV = Math.max.apply(null, vals);
    var range = maxV - minV || 1;

    var points = data.map(function (d, i) {
      var x = padX + (i / (data.length - 1)) * (W - padX * 2);
      var y = (H - padY) - ((d.nilai - minV) / range) * (H - padY * 2);
      return [Number(x.toFixed(1)), Number(y.toFixed(1))];
    });

    var linePath = points
      .map(function (p, i) { return (i === 0 ? "M" : "L") + p[0] + " " + p[1]; })
      .join(" ");

    var areaPath =
      linePath +
      " L" + points[points.length - 1][0] + " " + H +
      " L" + points[0][0] + " " + H + " Z";

    els.sparkLine.setAttribute("d", linePath);
    els.sparkArea.setAttribute("d", areaPath);
  }

  function renderColumnSelector(headers, selectedIdx) {
    if (!headers || headers.length <= 2) {
      els.csvColRow.classList.add("hidden");
      els.csvColSelect.innerHTML = "";
      return;
    }

    els.csvColSelect.innerHTML = "";
    for (var i = 1; i < headers.length; i++) {
      var opt = document.createElement("option");
      opt.value = String(i);
      opt.textContent = headers[i];
      els.csvColSelect.appendChild(opt);
    }
    els.csvColSelect.value = String(selectedIdx || 1);
    els.csvColRow.classList.remove("hidden");
  }

  function applyLoadedCSV(summary, keepManualRange) {
    state.csvPath = summary.path !== undefined ? summary.path : state.csvPath;
    state.csvContent = summary.content !== undefined ? summary.content : state.csvContent;
    state.csvFileName = summary.fileName || state.csvFileName || "data.csv";
    state.csvHeaders = summary.headers || [];
    state.valueColIndex = summary.valueColIndex || 1;
    state.csvData = summary.data || [];

    els.csvDropzone.classList.add("hidden");
    els.csvLoaded.classList.remove("hidden");

    els.csvFileName.textContent = state.csvFileName;
    els.csvFileName.title = state.csvPath || state.csvFileName;

    renderColumnSelector(state.csvHeaders, state.valueColIndex);

    if (summary.truncated) {
      els.csvTruncateNotice.textContent =
        "Menampilkan 24 dari " + summary.totalRows + " baris pertama (batas maks 24 titik).";
      els.csvTruncateNotice.classList.remove("hidden");
    } else {
      els.csvTruncateNotice.classList.add("hidden");
    }

    if (state.csvData.length > 0) {
      els.csvBadge.textContent = state.csvData.length + " baris";
      els.csvFileMeta.textContent =
        "Min " + formatNumberID(summary.min, 0) + "  ·  Max " + formatNumberID(summary.max, 0);

      // Keep Min Y / Max Y empty by default so Auto Nice Scale works cleanly
      if (!keepManualRange) {
        els.minY.value = "";
        els.maxY.value = "";
      }

      renderSparkline(state.csvData);
      updateIndicatorPreview();
      els.btnValueIndikator.disabled = false;
      setStatus(
        "CSV dimuat: " + state.csvFileName + " (" + state.csvData.length + " baris · Skala Auto).",
        "success"
      );
    } else {
      els.csvBadge.textContent = "0 baris";
      els.csvFileMeta.textContent = "Tidak ada data numerik valid di kolom ini";
      renderSparkline([]);
      setStatus("Kolom CSV terpilih tidak memiliki data numerik valid.", "error");
    }
  }

  // Client-side multi-column CSV parser fallback (drag-and-drop without file.path)
  function splitCSVLineClient(line, delimiter) {
    var cols = [];
    var current = "";
    var inQuotes = false;
    for (var c = 0; c < line.length; c++) {
      var ch = line.charAt(c);
      if (ch === '"') {
        if (inQuotes && c + 1 < line.length && line.charAt(c + 1) === '"') {
          current += '"';
          c++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delimiter && !inQuotes) {
        cols.push(current);
        current = "";
      } else {
        current += ch;
      }
    }
    cols.push(current);
    return cols;
  }

  function parseCSVClient(text, requestedColIdx) {
    var clean = String(text || "").replace(/^\uFEFF/, "");
    var lines = clean.split(/\r?\n/);

    var headerIdx = -1;
    for (var h = 0; h < lines.length; h++) {
      if (lines[h].trim()) {
        headerIdx = h;
        break;
      }
    }
    if (headerIdx === -1) {
      return { data: [], headers: [], valueColIndex: 1, totalRows: 0, truncated: false };
    }

    var headerLine = lines[headerIdx].trim();
    var delimiter = headerLine.indexOf(";") !== -1 ? ";" : ",";
    var headers = splitCSVLineClient(headerLine, delimiter).map(function (col, idx) {
      return col.trim() || "Kolom " + (idx + 1);
    });

    var headerCount = headers.length;
    var valCol = parseInt(requestedColIdx, 10);
    if (isNaN(valCol) || valCol < 1 || valCol >= headerCount) valCol = 1;

    var data = [];
    var totalValid = 0;

    for (var i = headerIdx + 1; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) continue;

      var cols = splitCSVLineClient(line, delimiter);
      if (cols.length < 2) continue;

      var tanggal = cols[0].trim();
      var rawValStr =
        headerCount <= 2 && cols.length > 2
          ? cols.slice(1).join(delimiter)
          : (valCol < cols.length ? cols[valCol] : cols[1]);

      var rawNilai = rawValStr.trim().replace(/[^0-9.,\-+]/g, "");
      var lastDot = rawNilai.lastIndexOf(".");
      var lastComma = rawNilai.lastIndexOf(",");

      if (lastComma !== -1 && lastDot !== -1) {
        if (lastComma > lastDot) rawNilai = rawNilai.replace(/\./g, "").replace(/,/g, ".");
        else rawNilai = rawNilai.replace(/,/g, "");
      } else if (lastComma !== -1) {
        if (rawNilai.indexOf(",") !== lastComma) rawNilai = rawNilai.replace(/,/g, "");
        else rawNilai = rawNilai.replace(/,/g, ".");
      } else if (lastDot !== -1) {
        if (rawNilai.indexOf(".") !== lastDot) {
          rawNilai = rawNilai.replace(/\./g, "");
        } else {
          var parts = rawNilai.split(".");
          if (parts[parts.length - 1].length === 3 && parts[0].replace(/[^0-9]/g, "") !== "0") {
            rawNilai = rawNilai.replace(/\./g, "");
          }
        }
      }

      var nilai = parseFloat(rawNilai);
      if (!isNaN(nilai)) {
        totalValid++;
        if (data.length < 24) data.push({ tanggal: tanggal, nilai: nilai });
      }
    }

    return {
      data: data,
      headers: headers,
      valueColIndex: valCol,
      totalRows: totalValid,
      truncated: totalValid > 24
    };
  }

  function renderCompsList(comps, preferredName) {
    state.comps = comps || [];
    var prevSelected = preferredName || els.compSelect.value;

    els.compSelect.innerHTML = "";
    hideDeleteConfirm();

    if (state.comps.length === 0) {
      var emptyOpt = document.createElement("option");
      emptyOpt.value = "";
      emptyOpt.textContent = "Belum ada komposisi";
      els.compSelect.appendChild(emptyOpt);
      els.compCountBadge.textContent = "0 comp";
      els.btnOpenComp.disabled = true;
      els.btnDeleteComp.disabled = true;
      return;
    }

    state.comps.forEach(function (name) {
      var opt = document.createElement("option");
      opt.value = name;
      opt.textContent = name;
      els.compSelect.appendChild(opt);
    });

    if (prevSelected && state.comps.indexOf(prevSelected) !== -1) {
      els.compSelect.value = prevSelected;
    } else {
      els.compSelect.selectedIndex = 0;
    }

    els.compCountBadge.textContent = state.comps.length + " comp";
    els.btnOpenComp.disabled = false;
    els.btnDeleteComp.disabled = false;
  }

  function showDeleteConfirm() {
    var selected = els.compSelect.value;
    if (!selected) return;
    els.confirmText.textContent = "Hapus '" + selected + "'?";
    els.compNormalBar.classList.add("hidden");
    els.compConfirmBar.classList.remove("hidden");
  }

  function hideDeleteConfirm() {
    els.compConfirmBar.classList.add("hidden");
    els.compNormalBar.classList.remove("hidden");
  }

  // ── Actions ──
  async function refreshAppState(silent) {
    var res = await callHost("getAppState");
    if (!res.ok) {
      if (!silent) setStatus(res.message || "Gagal menyinkronkan status.", "error");
      return;
    }

    els.activeCompLabel.textContent = res.activeCompName
      ? "Aktif: " + res.activeCompName
      : "After Effects Panel";
    updateTrackingUI(res.trackingActive);
    renderCompsList(res.comps);

    if (!silent) setStatus("Status disinkronkan.", "idle");
  }

  async function browseCSV() {
    setStatus("Membuka dialog file CSV...", "working");
    var res = await callHost("browseCSV");
    if (res.cancelled) {
      setStatus("Pemilihan file dibatalkan.", "idle");
      return;
    }
    if (!res.ok) {
      setStatus(res.message || "Gagal memuat file CSV.", "error");
      return;
    }
    state.csvContent = "";
    applyLoadedCSV(res, false);
  }

  async function handleColumnChange() {
    var nextCol = parseInt(els.csvColSelect.value, 10) || 1;
    state.valueColIndex = nextCol;

    if (state.csvPath && csInterface.isInCEP()) {
      var res = await callHost("inspectCSV", {
        path: state.csvPath,
        valueColIndex: nextCol
      });
      if (res.ok) {
        applyLoadedCSV(res, false);
        return;
      }
    }

    if (state.csvContent) {
      var parsed = parseCSVClient(state.csvContent, nextCol);
      var vals = parsed.data.map(function (d) { return d.nilai; });
      applyLoadedCSV(
        {
          path: state.csvPath,
          content: state.csvContent,
          fileName: state.csvFileName,
          headers: parsed.headers,
          valueColIndex: parsed.valueColIndex,
          rowCount: parsed.data.length,
          totalRows: parsed.totalRows,
          truncated: parsed.truncated,
          min: vals.length ? Math.min.apply(null, vals) : 0,
          max: vals.length ? Math.max.apply(null, vals) : 0,
          data: parsed.data
        },
        false
      );
    }
  }

  async function handleDroppedFile(file) {
    if (!file) return;
    if (!/\.csv$/i.test(file.name)) {
      setStatus("Format file harus .csv", "error");
      return;
    }

    if (file.path && csInterface.isInCEP()) {
      setStatus("Membaca " + file.name + "...", "working");
      var res = await callHost("inspectCSV", { path: file.path, valueColIndex: 1 });
      if (res.ok) {
        state.csvContent = "";
        applyLoadedCSV(res, false);
        return;
      }
    }

    var reader = new FileReader();
    reader.onload = function (ev) {
      var rawText = String(ev.target.result || "");
      var parsed = parseCSVClient(rawText, 1);
      var vals = parsed.data.map(function (d) { return d.nilai; });
      applyLoadedCSV(
        {
          path: file.path || "",
          content: rawText,
          fileName: file.name,
          headers: parsed.headers,
          valueColIndex: parsed.valueColIndex,
          rowCount: parsed.data.length,
          totalRows: parsed.totalRows,
          truncated: parsed.truncated,
          min: vals.length ? Math.min.apply(null, vals) : 0,
          max: vals.length ? Math.max.apply(null, vals) : 0,
          data: parsed.data
        },
        false
      );
    };
    reader.onerror = function () {
      setStatus("Gagal membaca file yang ditarik.", "error");
    };
    reader.readAsText(file);
  }

  async function handleGenerate() {
    if (!state.csvPath && !state.csvContent) {
      setStatus("Pilih file CSV terlebih dahulu.", "error");
      return;
    }

    updateTimingSummary();
    setBusy(true, "Memproses...");
    setStatus("Membuat visualisasi " + state.mode.toUpperCase() + "...", "working");

    var payload = {
      csvPath: state.csvPath,
      csvContent: state.csvPath ? "" : state.csvContent,
      valueColIndex: state.valueColIndex,
      compName: els.compName.value.trim() || "Visualisasi_Data",
      chartTitle: els.chartTitle.value.trim() || "Estimasi Trafik Data Seluler Indonesia",
      minY: els.minY.value.trim(),
      maxY: els.maxY.value.trim(),
      durAnim: els.durAnim.value,
      durComp: els.durComp.value,
      fps: els.fps.value,
      width: els.compWidth.value,
      height: els.compHeight.value,
      mode: state.mode
    };

    var res = await callHost("generate", payload);
    setBusy(false);

    if (!res.ok) {
      setStatus(res.message || "Gagal membuat visualisasi.", "error");
      return;
    }

    state.hasGenerated = true;
    els.btnValueIndikator.disabled = false;
    els.activeCompLabel.textContent = "Aktif: " + res.compName;
    if (res.durComp) els.durComp.value = String(res.durComp);
    updateTimingSummary();
    updateTrackingUI(res.trackingActive);
    renderCompsList(res.comps, res.compName);
    setStatus(res.message, "success");
  }

  async function handleAddValueIndikator() {
    if (!state.csvPath && !state.csvContent) {
      setStatus("Pilih file CSV terlebih dahulu.", "error");
      return;
    }

    setBusy(true, "Menambahkan...");
    setStatus("Menambahkan Value Indikator...", "working");

    var payload = {
      csvPath: state.csvPath,
      csvContent: state.csvPath ? "" : state.csvContent,
      valueColIndex: state.valueColIndex,
      compName: els.compName.value.trim() || "Visualisasi_Data",
      durAnim: els.durAnim.value,
      prefix: els.valPrefix.value,
      suffix: els.valSuffix.value,
      decimals: state.decimals
    };

    var res = await callHost("addValueIndikator", payload);
    setBusy(false);

    if (!res.ok) {
      setStatus(res.message || "Gagal menambahkan Value Indikator.", "error");
      return;
    }

    setStatus(res.message, "success");
  }

  async function handleToggleTracking() {
    setStatus("Mengubah mode Tracking...", "working");
    var res = await callHost("toggleTracking");
    if (!res.ok) {
      setStatus(res.message || "Gagal mengubah Tracking.", "error");
      return;
    }
    updateTrackingUI(res.trackingActive);
    setStatus(res.message, "success");
  }

  async function handleOpenComp() {
    var target = els.compSelect.value;
    if (!target) return;
    var res = await callHost("openComp", { compName: target });
    if (!res.ok) {
      setStatus(res.message || "Gagal membuka komposisi.", "error");
      return;
    }
    els.compName.value = res.activeCompName;
    els.activeCompLabel.textContent = "Aktif: " + res.activeCompName;
    updateTrackingUI(res.trackingActive);
    setStatus(res.message, "success");
  }

  async function handleConfirmDelete() {
    var target = els.compSelect.value;
    if (!target) return;

    hideDeleteConfirm();
    setStatus("Menghapus komposisi '" + target + "'...", "working");

    var res = await callHost("deleteComp", { compName: target });
    if (!res.ok) {
      setStatus(res.message || "Gagal menghapus komposisi.", "error");
      return;
    }
    renderCompsList(res.comps);
    setStatus(res.message, "success");
  }

  // ── Event Bindings ──
  function bindEvents() {
    els.btnRefreshState.addEventListener("click", function () {
      refreshAppState(false);
    });

    // Dropzone click & keyboard
    els.csvDropzone.addEventListener("click", browseCSV);
    els.csvDropzone.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        browseCSV();
      }
    });
    els.btnChangeCsv.addEventListener("click", browseCSV);
    els.csvColSelect.addEventListener("change", handleColumnChange);

    // Drag & Drop CSV
    [els.csvDropzone, els.csvLoaded].forEach(function (zone) {
      zone.addEventListener("dragover", function (e) {
        e.preventDefault();
        e.stopPropagation();
        els.csvDropzone.classList.add("drag-over");
      });
      zone.addEventListener("dragleave", function (e) {
        e.preventDefault();
        e.stopPropagation();
        els.csvDropzone.classList.remove("drag-over");
      });
      zone.addEventListener("drop", function (e) {
        e.preventDefault();
        e.stopPropagation();
        els.csvDropzone.classList.remove("drag-over");
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          handleDroppedFile(e.dataTransfer.files[0]);
        }
      });
    });

    // Mode selection
    Array.prototype.forEach.call(els.modeButtons, function (btn) {
      btn.addEventListener("click", function () {
        Array.prototype.forEach.call(els.modeButtons, function (b) {
          b.classList.remove("active");
          b.setAttribute("aria-checked", "false");
        });
        btn.classList.add("active");
        btn.setAttribute("aria-checked", "true");
        state.mode = btn.getAttribute("data-mode");
      });
    });

    // Auto range reset
    els.btnAutoRange.addEventListener("click", function () {
      els.minY.value = "";
      els.maxY.value = "";
      setStatus("Rentang Y diatur ke Auto.", "idle");
    });

    // Collapsible sections
    document.querySelectorAll(".collapse-trigger").forEach(function (trigger) {
      trigger.addEventListener("click", function () {
        var targetId = trigger.getAttribute("data-target");
        var section = document.getElementById(targetId);
        if (!section) return;
        var isOpen = section.classList.toggle("open");
        trigger.setAttribute("aria-expanded", isOpen ? "true" : "false");
      });
    });

    // Aspect ratio presets
    Array.prototype.forEach.call(els.presetButtons, function (btn) {
      btn.addEventListener("click", function () {
        els.compWidth.value = btn.getAttribute("data-w");
        els.compHeight.value = btn.getAttribute("data-h");
        updateTimingSummary();
      });
    });

    // Live timing summary updates
    [els.durAnim, els.durComp, els.fps, els.compWidth, els.compHeight].forEach(function (input) {
      input.addEventListener("input", updateTimingSummary);
    });

    // Live indicator preview updates
    [els.valPrefix, els.valSuffix].forEach(function (input) {
      input.addEventListener("input", updateIndicatorPreview);
    });

    Array.prototype.forEach.call(els.decimalButtons, function (btn) {
      btn.addEventListener("click", function () {
        Array.prototype.forEach.call(els.decimalButtons, function (b) {
          b.classList.remove("active");
        });
        btn.classList.add("active");
        state.decimals = parseInt(btn.getAttribute("data-dec"), 10) || 0;
        updateIndicatorPreview();
      });
    });

    // Primary & secondary actions
    els.btnGenerate.addEventListener("click", handleGenerate);
    els.btnValueIndikator.addEventListener("click", handleAddValueIndikator);
    els.btnTrackCenter.addEventListener("click", handleToggleTracking);

    // Composition management
    els.btnOpenComp.addEventListener("click", handleOpenComp);
    els.btnDeleteComp.addEventListener("click", showDeleteConfirm);
    els.btnCancelDelete.addEventListener("click", hideDeleteConfirm);
    els.btnConfirmDelete.addEventListener("click", handleConfirmDelete);
    els.compSelect.addEventListener("change", hideDeleteConfirm);

    // Theme changes from After Effects
    csInterface.addEventListener(CSInterface.THEME_COLOR_CHANGED_EVENT, syncHostTheme);

    // Refresh AE state when panel regains focus
    window.addEventListener("focus", function () {
      if (!state.busy) refreshAppState(true);
    });
  }

  // ── Init ──
  function init() {
    syncHostTheme();
    updateTimingSummary();
    updateIndicatorPreview();
    bindEvents();
    refreshAppState(true);
  }

  init();
})();
