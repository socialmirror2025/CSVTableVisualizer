(function () {
  "use strict";

  var csInterface = new CSInterface();

  var SERIES_PALETTE_HEX = ["#40c4ff", "#ff8a4c", "#a78bfa", "#34d399", "#f472b6", "#fbbf24"];
  var MAX_MULTI_SERIES = 6;

  // ── Application State ──
  var state = {
    activeTab: "generator",
    csvPath: "",
    csvContent: "",
    csvFileName: "",
    csvHeaders: [],
    valueColIndex: 1,
    valueColIndices: [1],
    maxRows: 0,
    maxXLabels: 12,
    csvData: [],
    csvSeries: [],
    csvLastValue: null,
    mode: "line",
    decimals: 2,
    activeCompName: "",
    targetSource: "none",
    multiSelected: false,
    activeCompWidth: 1920,
    activeCompHeight: 1080,
    activeSeriesCount: 1,
    isPluginComp: false,
    hasIndicator: false,
    trackingActive: false,
    comps: [],
    pendingDeleteComp: "",
    sampledFont: null,
    fontHistory: [],
    lastDetectedFontSig: "",
    fontLiveDetected: false,
    fontTargets: {
      title: true,
      xLabel: true,
      yLabel: true,
      valueIndikator: true
    },
    calloutStyle: "u-top",
    calloutFormat: "both",
    calloutState: { ready: false, count: 0, calloutCount: 0, items: [], viaLayer: false },
    lockRatio: true,
    aspectRatio: 1920 / 1080,
    busy: false,
    isAdjustingControl: false,
    lastSyncTs: 0
  };

  // ── DOM References ──
  var els = {
    activeCompPill: document.getElementById("activeCompPill"),
    activeCompLabel: document.getElementById("activeCompLabel"),
    ctrlLiveDot: document.getElementById("ctrlLiveDot"),
    tabButtons: document.querySelectorAll(".tab-btn"),
    paneGenerator: document.getElementById("paneGenerator"),
    paneControl: document.getElementById("paneControl"),
    generatorDock: document.getElementById("generatorDock"),

    csvBadge: document.getElementById("csvBadge"),
    csvDropzone: document.getElementById("csvDropzone"),
    csvLoaded: document.getElementById("csvLoaded"),
    csvFileName: document.getElementById("csvFileName"),
    csvFileMeta: document.getElementById("csvFileMeta"),
    btnChangeCsv: document.getElementById("btnChangeCsv"),
    sparkArea: document.getElementById("sparkArea"),
    sparkLine: document.getElementById("sparkLine"),
    sparkMultiGroup: document.getElementById("sparkMultiGroup"),
    csvColRow: document.getElementById("csvColRow"),
    csvSeriesChips: document.getElementById("csvSeriesChips"),
    csvSeriesCount: document.getElementById("csvSeriesCount"),
    multiSeriesColorCard: document.getElementById("multiSeriesColorCard"),
    multiSeriesBadge: document.getElementById("multiSeriesBadge"),
    csvLimitRow: document.getElementById("csvLimitRow"),
    csvMaxRows: document.getElementById("csvMaxRows"),
    csvXSkipRow: document.getElementById("csvXSkipRow"),
    csvMaxXLabels: document.getElementById("csvMaxXLabels"),
    csvTruncateNotice: document.getElementById("csvTruncateNotice"),

    modeButtons: document.querySelectorAll("#paneGenerator .mode-item"),
    compName: document.getElementById("compName"),
    chartTitle: document.getElementById("chartTitle"),
    minY: document.getElementById("minY"),
    maxY: document.getElementById("maxY"),
    btnAutoRange: document.getElementById("btnAutoRange"),

    durAnim: document.getElementById("durAnim"),
    durComp: document.getElementById("durComp"),
    fps: document.getElementById("fps"),
    chkGridIntro: document.getElementById("chkGridIntro"),
    chkLiveGridIntro: document.getElementById("chkLiveGridIntro"),
    compWidth: document.getElementById("compWidth"),
    compHeight: document.getElementById("compHeight"),
    btnLockRatio: document.getElementById("btnLockRatio"),
    timingSummary: document.getElementById("timingSummary"),
    presetButtons: document.querySelectorAll("#secTiming .preset-btn"),

    valPrefix: document.getElementById("valPrefix"),
    valSuffix: document.getElementById("valSuffix"),
    decimalButtons: document.querySelectorAll("#decimalGroup .seg-btn"),
    indicatorPreview: document.getElementById("indicatorPreview"),

    btnGenerate: document.getElementById("btnGenerate"),
    btnUpdateComp: document.getElementById("btnUpdateComp"),
    btnValueIndikator: document.getElementById("btnValueIndikator"),
    btnValueIndikatorLabel: document.getElementById("btnValueIndikatorLabel"),
    trackToggleButtons: document.querySelectorAll(".js-track-toggle"),

    compDock: document.getElementById("compDock"),
    compDockResizer: document.getElementById("compDockResizer"),
    compCountBadge: document.getElementById("compCountBadge"),
    compList: document.getElementById("compList"),

    // Live Control tab
    ctrlEmptyState: document.getElementById("ctrlEmptyState"),
    ctrlEmptyDesc: document.getElementById("ctrlEmptyDesc"),
    ctrlPanel: document.getElementById("ctrlPanel"),
    ctrlTargetKicker: document.getElementById("ctrlTargetKicker"),
    ctrlCompName: document.getElementById("ctrlCompName"),
    ctrlCompDims: document.getElementById("ctrlCompDims"),
    visButtons: document.querySelectorAll("#visModeGrid .vis-btn"),

    trackingHudCard: document.getElementById("trackingHudCard"),
    trackingControlBody: document.getElementById("trackingControlBody"),
    trackXPresetBtns: document.querySelectorAll("#trackXPresets .preset-btn"),
    btnResetMargins: document.getElementById("btnResetMargins"),
    chkTrackingHLine: document.getElementById("chkTrackingHLine"),
    hLineStyleBox: document.getElementById("hLineStyleBox"),
    chkHLineDash: document.getElementById("chkHLineDash"),

    chkHighLow: document.getElementById("chkHighLow"),
    highLowStyleBox: document.getElementById("highLowStyleBox"),
    chkHLDash: document.getElementById("chkHLDash"),
    highLowEmptyHint: document.getElementById("highLowEmptyHint"),

    chkLineFill: document.getElementById("chkLineFill"),
    lineFillStyleBox: document.getElementById("lineFillStyleBox"),
    lineFillEmptyHint: document.getElementById("lineFillEmptyHint"),

    calloutBadge: document.getElementById("calloutBadge"),
    calloutPreviewBox: document.getElementById("calloutPreviewBox"),
    calloutPairRow: document.getElementById("calloutPairRow"),
    calloutPairLabel: document.getElementById("calloutPairLabel"),
    calloutDiffPreview: document.getElementById("calloutDiffPreview"),
    calloutHint: document.getElementById("calloutHint"),
    calloutStyleButtons: document.querySelectorAll("#calloutStyleGroup .seg-btn"),
    calloutFormatButtons: document.querySelectorAll("#calloutFormatGroup .seg-btn"),
    btnCreateCallout: document.getElementById("btnCreateCallout"),
    btnClearCallouts: document.getElementById("btnClearCallouts"),
    clearCalloutsLabel: document.getElementById("clearCalloutsLabel"),
    calloutListWrap: document.getElementById("calloutListWrap"),
    calloutList: document.getElementById("calloutList"),

    chkIndVisible: document.getElementById("chkIndVisible"),
    indStyleBody: document.getElementById("indStyleBody"),
    indEmptyHint: document.getElementById("indEmptyHint"),
    indAlignButtons: document.querySelectorAll("#indAlignGroup .seg-btn"),
    chkIndFixedBg: document.getElementById("chkIndFixedBg"),
    chkIndFollowLine: document.getElementById("chkIndFollowLine"),
    indFollowPadBox: document.getElementById("indFollowPadBox"),

    fontDetectBadge: document.getElementById("fontDetectBadge"),
    fontPreviewBox: document.getElementById("fontPreviewBox"),
    fontHistorySelect: document.getElementById("fontHistorySelect"),
    fontSourceLayer: document.getElementById("fontSourceLayer"),
    fontTargetChips: document.querySelectorAll("#fontTargetChips .chip-btn"),
    btnApplyFont: document.getElementById("btnApplyFont"),

    statusBar: document.getElementById("statusBar"),
    statusText: document.getElementById("statusText"),
    btnUndo: document.getElementById("btnUndo"),
    btnRedo: document.getElementById("btnRedo"),

    loadingOverlay: document.getElementById("loadingOverlay"),
    loadingTitle: document.getElementById("loadingTitle"),
    loadingSub: document.getElementById("loadingSub"),

    // Custom AE-Style Pro Color Picker
    cpOverlay: document.getElementById("colorPickerOverlay"),
    cpModal: document.getElementById("colorPickerModal"),
    cpTitle: document.getElementById("cpTitle"),
    cpCloseBtn: document.getElementById("cpCloseBtn"),
    cpSvArea: document.getElementById("cpSvArea"),
    cpSvThumb: document.getElementById("cpSvThumb"),
    cpHueBar: document.getElementById("cpHueBar"),
    cpHueThumb: document.getElementById("cpHueThumb"),
    cpSwatchOld: document.getElementById("cpSwatchOld"),
    cpSwatchNew: document.getElementById("cpSwatchNew"),
    cpEyedropperBtn: document.getElementById("cpEyedropperBtn"),
    cpEyedropperLabel: document.getElementById("cpEyedropperLabel"),
    cpH: document.getElementById("cpH"),
    cpS: document.getElementById("cpS"),
    cpB: document.getElementById("cpB"),
    cpR: document.getElementById("cpR"),
    cpG: document.getElementById("cpG"),
    cpBlue: document.getElementById("cpBlue"),
    cpHex: document.getElementById("cpHex"),
    cpPasteBtn: document.getElementById("cpPasteBtn"),
    cpCopyBtn: document.getElementById("cpCopyBtn"),
    cpHint: document.getElementById("cpHint"),
    cpCancelBtn: document.getElementById("cpCancelBtn"),
    cpOkBtn: document.getElementById("cpOkBtn")
  };

  // Control descriptor mappings (100% of Control layer effects)
  var SLIDER_MAP = [
    { key: "lineSize", effect: "Line chart size", rng: "rngLineSize", num: "numLineSize", defaultVal: 3 },
    { key: "barSize", effect: "Bar size", rng: "rngBarSize", num: "numBarSize", defaultVal: 24 },
    { key: "dotCursorSize", effect: "Dot cursor size", rng: "rngDotCursor", num: "numDotCursor", defaultVal: 20 },
    { key: "dotTrailSize", effect: "Dot trail size", rng: "rngDotTrail", num: "numDotTrail", defaultVal: 14 },
    { key: "xLabelSize", effect: "X Label Size", rng: "rngXLabel", num: "numXLabel", defaultVal: 100 },
    { key: "yLabelSize", effect: "Y Label Size", rng: "rngYLabel", num: "numYLabel", defaultVal: 100 },
    { key: "marginLeft", effect: "Margin Left", rng: "rngMarginLeft", num: "numMarginLeft", defaultVal: 120 },
    { key: "marginRight", effect: "Margin Right", rng: "rngMarginRight", num: "numMarginRight", defaultVal: 120 },
    { key: "marginTop", effect: "Margin Top", rng: "rngMarginTop", num: "numMarginTop", defaultVal: 120 },
    { key: "marginBottom", effect: "Margin Bottom", rng: "rngMarginBottom", num: "numMarginBottom", defaultVal: 120 },
    { key: "yLabelTrackX", effect: "Y Label Track X", rng: "rngYTrackX", num: "numYTrackX", defaultVal: 864 },
    { key: "trackingHLineSize", effect: "Tracking H-Line Size", rng: "rngHLineSize", num: "numHLineSize", defaultVal: 1.5 },
    { key: "highLowSize", effect: "High-Low Size", rng: "rngHLSize", num: "numHLSize", defaultVal: 1.5 },
    { key: "lineFillOpacity", effect: "Line Fill Opacity", rng: "rngLineFillOpacity", num: "numLineFillOpacity", defaultVal: 22 },
    { key: "calloutLabelSize", effect: "Callout Label Size", rng: "rngCalloutSize", num: "numCalloutSize", defaultVal: 120 },
    { key: "gridStrokeWidth", effect: "Grid Stroke Width", rng: "rngGridStrokeWidth", num: "numGridStrokeWidth", defaultVal: 1 },
    { key: "gridOpacity", effect: "Grid Opacity", rng: "rngGridOpacity", num: "numGridOpacity", defaultVal: 20 },
    { key: "indicatorSize", effect: "Indicator Size", rng: "rngIndSize", num: "numIndSize", defaultVal: 112 },
    { key: "indicatorRadius", effect: "Indicator Radius", rng: "rngIndRadius", num: "numIndRadius", defaultVal: 8 },
    { key: "indicatorBgOpacity", effect: "Indicator BG Opacity", rng: "rngIndOpacity", num: "numIndOpacity", defaultVal: 90 },
    { key: "indicatorFollowPadding", effect: "Indicator Follow Padding", rng: "rngIndFollowPad", num: "numIndFollowPad", defaultVal: 200 }
  ];

  function getSliderDefaultValue(item) {
    if (!item) return 0;
    var compW = state.activeCompWidth || 1920;
    var compH = state.activeCompHeight || 1080;
    if (item.key === "marginLeft" || item.key === "marginRight") {
      return Math.min(120, Math.max(64, Math.round(compW * 0.115)));
    }
    if (item.key === "marginTop" || item.key === "marginBottom") {
      return Math.min(120, Math.max(72, Math.round(compH * 0.115)));
    }
    if (item.key === "yLabelTrackX") {
      return state.trackingActive ? 764 : Math.round(compW * 0.45);
    }
    if (item.key === "barSize") {
      var nRows = state.csvData ? state.csvData.length : 0;
      if (nRows >= 2) {
        var padX = Math.min(120, Math.max(64, Math.round(compW * 0.115)));
        var gridW = compW - padX * 2;
        var chartPadX = Math.min(40, Math.max(16, Math.round(gridW * 0.04)));
        var chartW = Math.max(20, gridW - chartPadX * 2);
        var slotW = chartW / (nRows - 1);
        var nSer = Math.max(1, state.activeSeriesCount || 1);
        var barWDef = nSer > 1 ? Math.max(2, (slotW * 0.72) / nSer) : Math.max(2, slotW * 0.4);
        return Math.round(barWDef * 10) / 10;
      }
    }
    return item.defaultVal !== undefined ? item.defaultVal : 0;
  }

  var COLOR_MAP = [
    { key: "lineColor", effect: "Line color", input: "ctrlLineColor", swatch: "swatchLineColor", hex: "hexLineColor" },
    { key: "barColor", effect: "Bar color", input: "ctrlBarColor", swatch: "swatchBarColor", hex: "hexBarColor" },
    { key: "dotColor", effect: "Dot color", input: "ctrlDotColor", swatch: "swatchDotColor", hex: "hexDotColor" },
    { key: "bgColor", effect: "Background color", input: "ctrlBgColor", swatch: "swatchBgColor", hex: "hexBgColor" },
    { key: "textColor", effect: "Text color", input: "ctrlTextColor", swatch: "swatchTextColor", hex: "hexTextColor" },
    { key: "series2Color", effect: "Series 2 Color", input: "ctrlSeries2Color", swatch: "swatchSeries2Color", hex: "hexSeries2Color" },
    { key: "series3Color", effect: "Series 3 Color", input: "ctrlSeries3Color", swatch: "swatchSeries3Color", hex: "hexSeries3Color" },
    { key: "series4Color", effect: "Series 4 Color", input: "ctrlSeries4Color", swatch: "swatchSeries4Color", hex: "hexSeries4Color" },
    { key: "series5Color", effect: "Series 5 Color", input: "ctrlSeries5Color", swatch: "swatchSeries5Color", hex: "hexSeries5Color" },
    { key: "series6Color", effect: "Series 6 Color", input: "ctrlSeries6Color", swatch: "swatchSeries6Color", hex: "hexSeries6Color" },
    { key: "trackingHLineColor", effect: "Tracking H-Line Color", input: "ctrlHLineColor", swatch: "swatchHLineColor", hex: "hexHLineColor" },
    { key: "highColor", effect: "High Color", input: "ctrlHighColor", swatch: "swatchHighColor", hex: "hexHighColor" },
    { key: "lowColor", effect: "Low Color", input: "ctrlLowColor", swatch: "swatchLowColor", hex: "hexLowColor" },
    { key: "lineFillColor", effect: "Line Fill Color", input: "ctrlLineFillColor", swatch: "swatchLineFillColor", hex: "hexLineFillColor" },
    { key: "gridColor", effect: "Grid Color", input: "ctrlGridColor", swatch: "swatchGridColor", hex: "hexGridColor" },
    { key: "indicatorTextColor", effect: "Indicator Text Color", input: "ctrlIndTextColor", swatch: "swatchIndTextColor", hex: "hexIndTextColor" },
    { key: "indicatorBgColor", effect: "Indicator BG Color", input: "ctrlIndBgColor", swatch: "swatchIndBgColor", hex: "hexIndBgColor" }
  ];

  // ── Host Bridge Helper (Serialized Queue + Lazy Safe Load) ──
  var hostChecked = false;
  var hostLoadPromise = null;
  var evalQueue = Promise.resolve();

  function runSerializedEval(script) {
    return new Promise(function (resolve) {
      evalQueue = evalQueue
        .catch(function () {})
        .then(function () {
          return new Promise(function (done) {
            if (!csInterface.isInCEP()) {
              resolve("EvalScript error.");
              done();
              return;
            }
            csInterface.evalScript(script, function (res) {
              resolve(res);
              done();
            });
          });
        });
    });
  }

  function ensureHostLoaded() {
    if (!csInterface.isInCEP() || hostChecked) {
      return Promise.resolve(true);
    }
    if (hostLoadPromise) {
      return hostLoadPromise;
    }

    var extPath = csInterface.getSystemPath(SystemPath.EXTENSION);
    var jsxPath = extPath
      ? (extPath.replace(/\\/g, "/") + "/host/index.jsx").replace(/'/g, "\\'")
      : "";

    var loaderScript = jsxPath
      ? "(function(){ if (typeof CSVTableVisualizer === 'undefined') { $.evalFile('" + jsxPath + "'); } return (typeof CSVTableVisualizer !== 'undefined') ? 'OK' : 'FAIL'; })()"
      : "(typeof CSVTableVisualizer !== 'undefined') ? 'OK' : 'FAIL'";

    hostLoadPromise = runSerializedEval(loaderScript).then(function (res) {
      hostLoadPromise = null;
      if (res === "OK") {
        hostChecked = true;
        return true;
      }
      return false;
    });
    return hostLoadPromise;
  }

  function callHost(method, payload) {
    if (!csInterface.isInCEP()) {
      return Promise.resolve({ ok: false, message: "Mode preview browser (After Effects tidak terdeteksi)." });
    }

    return ensureHostLoaded().then(function (loaded) {
      if (!loaded) {
        return { ok: false, message: "ExtendScript tidak merespons. Pastikan tidak ada dialog modal terbuka di AE." };
      }

      var expr =
        payload === undefined
          ? "CSVTableVisualizer." + method + "()"
          : 'CSVTableVisualizer.' + method + '("' + encodeURIComponent(JSON.stringify(payload)) + '")';

      return runSerializedEval(expr).then(function (raw) {
        if (!raw || raw === "EvalScript error.") {
          return { ok: false, message: "ExtendScript tidak merespons. Pastikan project AE aktif." };
        }
        try {
          return JSON.parse(raw);
        } catch (e) {
          return { ok: false, message: "Respon host tidak valid: " + raw };
        }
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

  function switchTab(tabName) {
    state.activeTab = tabName;
    Array.prototype.forEach.call(els.tabButtons, function (btn) {
      var active = btn.getAttribute("data-tab") === tabName;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });
    els.paneGenerator.classList.toggle("active", tabName === "generator");
    els.paneControl.classList.toggle("active", tabName === "control");
    if (els.generatorDock) {
      els.generatorDock.classList.toggle("hidden", tabName !== "generator");
    }
  }

  function showLoadingScreen(title, subtitle) {
    if (els.loadingTitle) els.loadingTitle.textContent = title || "Sedang Menggenerate Grafik";
    if (els.loadingSub) {
      els.loadingSub.textContent =
        subtitle || "Mohon menunggu, sedang membangun layer di After Effects...";
    }
    if (els.loadingOverlay) els.loadingOverlay.classList.remove("hidden");
  }

  function hideLoadingScreen() {
    if (els.loadingOverlay) els.loadingOverlay.classList.add("hidden");
  }

  // Wait for Chromium to paint the loading overlay before blocking AE ExtendScript runs
  function waitForNextPaint() {
    return new Promise(function (resolve) {
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          setTimeout(resolve, 25);
        });
      });
    });
  }

  function updateUpdateButtonState() {
    if (!els.btnUpdateComp) return;
    var targetName = (els.compName.value || "").trim();
    var compExists = targetName && state.comps.indexOf(targetName) !== -1;
    var canUpdate = !state.busy && (compExists || state.isPluginComp);
    els.btnUpdateComp.disabled = !canUpdate;
  }

  function updateIndicatorActionButton() {
    if (!els.btnValueIndikator) return;
    var isUpdate = state.isPluginComp && state.hasIndicator;
    var canRun = !state.busy && (!!state.csvPath || !!state.csvContent || isUpdate);

    els.btnValueIndikator.disabled = !canRun;
    els.btnValueIndikator.classList.toggle("is-update-mode", isUpdate);
    els.btnValueIndikator.title = isUpdate
      ? "Perbarui format Value Indikator saja tanpa generate ulang layer grafik"
      : "Tambahkan layer Value Indikator ke komposisi aktif";

    if (els.btnValueIndikatorLabel) {
      els.btnValueIndikatorLabel.textContent = isUpdate
        ? "Update Value Indikator"
        : "Tambah Value Indikator";
    }
    var iconAdd = els.btnValueIndikator.querySelector(".icon-ind-add");
    var iconUpd = els.btnValueIndikator.querySelector(".icon-ind-update");
    if (iconAdd) iconAdd.classList.toggle("hidden", isUpdate);
    if (iconUpd) iconUpd.classList.toggle("hidden", !isUpdate);
  }

  function setBusy(isBusy, label) {
    state.busy = isBusy;
    els.btnGenerate.disabled = isBusy;
    updateUpdateButtonState();
    Array.prototype.forEach.call(els.trackToggleButtons, function (btn) {
      btn.disabled = isBusy;
    });
    updateIndicatorActionButton();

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

  // ── After Effects-Style Safe Math Expression Evaluator (Zero eval) ──
  // Supports +, -, *, /, x, ×, ÷, ^, %, parentheses, unary +/-, and comma/dot decimals.
  function evaluateMathExpr(raw) {
    if (raw === null || raw === undefined) return NaN;
    var s = String(raw).trim();
    if (!s) return NaN;

    // Normalize common symbols & comma decimals
    s = s
      .replace(/,/g, ".")
      .replace(/[×xX]/g, "*")
      .replace(/÷/g, "/")
      .replace(/\s+/g, "");

    // Allow only safe arithmetic tokens
    if (!/^[0-9.+\-*/^()%]+$/.test(s)) return NaN;

    var pos = 0;
    var len = s.length;

    function parseExpr() {
      var val = parseTerm();
      while (pos < len && (s.charAt(pos) === "+" || s.charAt(pos) === "-")) {
        var op = s.charAt(pos++);
        var right = parseTerm();
        val = op === "+" ? val + right : val - right;
      }
      return val;
    }

    function parseTerm() {
      var val = parsePower();
      while (pos < len && (s.charAt(pos) === "*" || s.charAt(pos) === "/")) {
        var op = s.charAt(pos++);
        var right = parsePower();
        if (op === "/") {
          if (right === 0) return NaN;
          val = val / right;
        } else {
          val = val * right;
        }
      }
      return val;
    }

    function parsePower() {
      var base = parseUnary();
      if (pos < len && s.charAt(pos) === "^") {
        pos++;
        var exp = parsePower();
        return Math.pow(base, exp);
      }
      return base;
    }

    function parseUnary() {
      if (pos < len && s.charAt(pos) === "+") {
        pos++;
        return parseUnary();
      }
      if (pos < len && s.charAt(pos) === "-") {
        pos++;
        return -parseUnary();
      }
      return parsePostfix();
    }

    function parsePostfix() {
      var val = parsePrimary();
      while (pos < len && s.charAt(pos) === "%") {
        pos++;
        val = val / 100;
      }
      return val;
    }

    function parsePrimary() {
      if (pos < len && s.charAt(pos) === "(") {
        pos++;
        var inner = parseExpr();
        if (pos >= len || s.charAt(pos) !== ")") return NaN;
        pos++;
        return inner;
      }
      var start = pos;
      var hasDot = false;
      while (pos < len) {
        var ch = s.charAt(pos);
        if (ch >= "0" && ch <= "9") {
          pos++;
        } else if (ch === "." && !hasDot) {
          hasDot = true;
          pos++;
        } else {
          break;
        }
      }
      if (pos === start || (pos === start + 1 && hasDot)) return NaN;
      return parseFloat(s.slice(start, pos));
    }

    var result = parseExpr();
    if (pos !== len || isNaN(result) || !isFinite(result)) return NaN;
    return Math.round(result * 10000) / 10000;
  }

  function resolveMathInput(inputEl) {
    if (!inputEl) return NaN;
    var raw = String(inputEl.value || "").trim();
    var allowEmpty = inputEl.getAttribute("data-allow-empty") === "true";

    if (!raw) {
      if (allowEmpty) {
        inputEl.dataset.lastValid = "";
        return NaN;
      }
      if (inputEl.dataset.lastValid !== undefined) {
        inputEl.value = inputEl.dataset.lastValid;
        return parseFloat(inputEl.value);
      }
      return NaN;
    }

    var val = evaluateMathExpr(raw);
    if (isNaN(val)) {
      if (inputEl.dataset.lastValid !== undefined) {
        inputEl.value = inputEl.dataset.lastValid;
        return inputEl.value === "" ? NaN : parseFloat(inputEl.value);
      }
      return NaN;
    }

    var minAttr = inputEl.getAttribute("data-min");
    var maxAttr = inputEl.getAttribute("data-max");
    if (minAttr !== null && minAttr !== "") val = Math.max(parseFloat(minAttr), val);
    if (maxAttr !== null && maxAttr !== "") val = Math.min(parseFloat(maxAttr), val);
    if (inputEl.getAttribute("data-int") === "true") val = Math.round(val);

    inputEl.value = String(val);
    inputEl.dataset.lastValid = String(val);
    return val;
  }

  function applyAspectRatioFrom(changedSide) {
    if (!state.lockRatio) return;
    var w = evaluateMathExpr(els.compWidth.value);
    var h = evaluateMathExpr(els.compHeight.value);
    if (changedSide === "width" && !isNaN(w) && w >= 100 && state.aspectRatio > 0) {
      var nextH = Math.max(100, Math.round(w / state.aspectRatio));
      els.compHeight.value = String(nextH);
      els.compHeight.dataset.lastValid = String(nextH);
    } else if (changedSide === "height" && !isNaN(h) && h >= 100 && state.aspectRatio > 0) {
      var nextW = Math.max(100, Math.round(h * state.aspectRatio));
      els.compWidth.value = String(nextW);
      els.compWidth.dataset.lastValid = String(nextW);
    }
  }

  function updateRatioLockUI() {
    if (!els.btnLockRatio) return;
    els.btnLockRatio.classList.toggle("is-locked", state.lockRatio);
    els.btnLockRatio.setAttribute("aria-pressed", state.lockRatio ? "true" : "false");
    els.btnLockRatio.title = state.lockRatio
      ? "Rasio Lebar : Tinggi terkunci (klik untuk membuka)"
      : "Kunci rasio Lebar : Tinggi";
  }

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
    var sampleVal =
      state.csvLastValue !== null && state.csvLastValue !== undefined
        ? state.csvLastValue
        : (state.csvData.length > 0 ? state.csvData[state.csvData.length - 1].nilai : 1250);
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

  var CHART_INTRO_DUR = 0.8;

  function updateTimingSummary() {
    var a = evaluateMathExpr(els.durAnim.value);
    if (isNaN(a) || a <= 0) a = 4;
    var introOn = !els.chkGridIntro || !!els.chkGridIntro.checked;
    var introDur = introOn ? CHART_INTRO_DUR : 0;
    var minCompDur = Number((a + introDur).toFixed(2));
    var c = evaluateMathExpr(els.durComp.value);
    if (isNaN(c) || c <= 0) c = 6;
    if (c < minCompDur) {
      c = minCompDur;
      els.durComp.value = String(c);
      els.durComp.dataset.lastValid = String(c);
    }
    var f = evaluateMathExpr(els.fps.value);
    if (isNaN(f) || f <= 0) f = 24;
    var w = Math.round(evaluateMathExpr(els.compWidth.value) || 1920);
    var h = Math.round(evaluateMathExpr(els.compHeight.value) || 1080);
    var animText = introOn ? (CHART_INTRO_DUR + "s+" + a + "s") : (a + "s");
    els.timingSummary.textContent = animText + " · " + c + "s · " + f + "fps · " + w + "×" + h;
    syncAspectPresetButtons();
  }

  // ── Live Control UI Sync ──
  function updateSliderVisualFill(rangeEl) {
    if (!rangeEl) return;
    var min = parseFloat(rangeEl.min) || 0;
    var max = parseFloat(rangeEl.max) || 100;
    var val = parseFloat(rangeEl.value);
    if (isNaN(val)) val = min;
    var pct = Math.max(0, Math.min(100, ((val - min) / Math.max(0.0001, max - min)) * 100));
    var accentColor = rangeEl.id === "rngYTrackX" ? "var(--warning)" : "var(--accent)";
    rangeEl.style.background =
      "linear-gradient(to right, " + accentColor + " 0%, " + accentColor + " " + pct + "%, rgba(255,255,255,0.1) " + pct + "%, rgba(255,255,255,0.1) 100%)";
  }

  function updateTrackingUI(isActive) {
    state.trackingActive = !!isActive;

    Array.prototype.forEach.call(els.trackToggleButtons, function (btn) {
      btn.classList.toggle("tracking-active", state.trackingActive);
      var lbl = btn.querySelector(".js-track-label");
      if (lbl) {
        lbl.textContent = state.trackingActive ? "Back to Default" : "Tracking";
      }
    });

    // Update Tracking HUD card inside Live Control
    els.trackingHudCard.classList.toggle("is-active", state.trackingActive);
    els.trackingControlBody.classList.toggle("is-disabled", !state.trackingActive);
    var rngTrack = document.getElementById("rngYTrackX");
    var numTrack = document.getElementById("numYTrackX");
    if (rngTrack) rngTrack.disabled = !state.trackingActive;
    if (numTrack) numTrack.disabled = !state.trackingActive;
    Array.prototype.forEach.call(els.trackXPresetBtns, function (b) {
      b.disabled = !state.trackingActive;
    });

    updateActiveCompHeader();
  }

  function updateActiveCompHeader() {
    if (state.isPluginComp && state.activeCompName) {
      els.activeCompLabel.textContent =
        state.targetSource === "layer" ? "Layer · " + state.activeCompName : state.activeCompName;
      els.activeCompPill.setAttribute("data-state", state.trackingActive ? "tracking" : "connected");
      els.activeCompPill.title =
        state.targetSource === "layer"
          ? "Terhubung ke precomp '" + state.activeCompName + "' lewat layer terseleksi"
          : "Terhubung langsung ke komposisi aktif '" + state.activeCompName + "'";
      els.ctrlLiveDot.classList.remove("hidden");
    } else if (state.multiSelected) {
      els.activeCompLabel.textContent = "2+ layer terpilih";
      els.activeCompPill.setAttribute("data-state", "disconnected");
      els.activeCompPill.title = "Terpilih lebih dari 1 layer comp plugin. Pilih 1 layer saja.";
      els.ctrlLiveDot.classList.add("hidden");
    } else if (state.activeCompName) {
      els.activeCompLabel.textContent = state.activeCompName;
      els.activeCompPill.setAttribute("data-state", "disconnected");
      els.activeCompPill.title = "Bukan komposisi plugin — pilih 1 layer precomp plugin di Timeline.";
      els.ctrlLiveDot.classList.add("hidden");
    } else {
      els.activeCompLabel.textContent = "Tidak ada comp";
      els.activeCompPill.setAttribute("data-state", "disconnected");
      els.activeCompPill.title = "Otomatis mendeteksi komposisi aktif saat kursor masuk atau panel fokus";
      els.ctrlLiveDot.classList.add("hidden");
    }
  }

  function applyControlValuesToUI(controls) {
    if (!state.isPluginComp || !controls) {
      els.ctrlEmptyState.classList.remove("hidden");
      els.ctrlPanel.classList.add("hidden");
      if (els.ctrlEmptyDesc) {
        els.ctrlEmptyDesc.textContent = state.multiSelected
          ? "Terpilih lebih dari 1 layer komposisi plugin. Pilih 1 layer saja di Timeline, lalu arahkan kursor ke panel ini."
          : "Buka komposisi hasil generate atau pilih 1 layer precomp-nya di Timeline, lalu arahkan kursor ke panel ini.";
      }
      return;
    }

    els.ctrlEmptyState.classList.add("hidden");
    els.ctrlPanel.classList.remove("hidden");

    if (els.ctrlTargetKicker) {
      els.ctrlTargetKicker.textContent =
        state.targetSource === "layer" ? "Via Layer Precomp Terseleksi" : "Mengontrol Comp Aktif";
    }
    els.ctrlCompName.textContent = state.activeCompName || "—";
    els.ctrlCompDims.textContent = state.activeCompWidth + "×" + state.activeCompHeight;

    // Update dynamic max for Y Label Track X & Layout Margin sliders to match active comp size
    var rngTrackX = document.getElementById("rngYTrackX");
    var numTrackX = document.getElementById("numYTrackX");
    if (rngTrackX) rngTrackX.max = String(Math.max(100, state.activeCompWidth));
    if (numTrackX) numTrackX.setAttribute("data-max", String(Math.max(100, state.activeCompWidth * 2)));

    var maxMarginX = String(Math.max(120, Math.round(state.activeCompWidth * 0.45)));
    var maxMarginY = String(Math.max(120, Math.round(state.activeCompHeight * 0.45)));
    ["rngMarginLeft", "rngMarginRight"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.max = maxMarginX;
    });
    ["rngMarginTop", "rngMarginBottom"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.max = maxMarginY;
    });

    // Sync sliders & record committed baseline
    SLIDER_MAP.forEach(function (item) {
      var val = controls[item.key];
      if (val === undefined || val === null) return;
      lastCommittedValues[item.effect] = Number(val);
      var rng = document.getElementById(item.rng);
      var num = document.getElementById(item.num);
      if (rng) {
        rng.value = String(val);
        updateSliderVisualFill(rng);
      }
      if (num) {
        num.value = String(val);
        num.dataset.lastValid = String(val);
      }
    });

    // Sync colors & record committed baseline
    COLOR_MAP.forEach(function (item) {
      var hexVal = controls[item.key];
      if (!hexVal) return;
      lastCommittedValues[item.effect] = hexVal.toLowerCase();
      var inp = document.getElementById(item.input);
      var swatch = document.getElementById(item.swatch);
      var hexEl = document.getElementById(item.hex);
      if (inp) inp.value = hexVal;
      if (swatch) swatch.style.backgroundColor = hexVal;
      if (hexEl) hexEl.textContent = hexVal.toUpperCase();
    });

    // Sync Tracking H-Line checkbox & style sub-controls
    var hLineEnabled = !!controls.trackingHLine;
    if (els.chkTrackingHLine) {
      els.chkTrackingHLine.checked = hLineEnabled;
    }
    if (els.chkHLineDash) {
      els.chkHLineDash.checked = controls.trackingHLineDash !== false;
      lastCommittedValues["Tracking H-Line Dash"] = els.chkHLineDash.checked;
    }
    updateHLineStyleEnabled(hLineEnabled);

    // Sync Value Indikator style card
    updateIndicatorStyleUI(controls);

    // Sync High / Low Lines card
    updateHighLowUI(controls);

    // Sync Fill Gradasi Line card
    updateLineFillUI(controls);

    // Sync Grid & Label Intro animation toggle (Live Control + Generator)
    var introActive = controls.gridIntroAnim !== undefined ? !!controls.gridIntroAnim : true;
    if (els.chkLiveGridIntro) {
      els.chkLiveGridIntro.checked = introActive;
    }
    if (els.chkGridIntro) {
      els.chkGridIntro.checked = introActive;
      updateTimingSummary();
    }

    // Sync dynamic Multi-Series Colors card
    var sCount = Math.max(1, parseInt(controls.seriesCount, 10) || 1);
    state.activeSeriesCount = sCount;
    var sNames = controls.seriesNames || [];
    if (els.multiSeriesColorCard) {
      els.multiSeriesColorCard.classList.toggle("hidden", sCount < 2);
      if (els.multiSeriesBadge) els.multiSeriesBadge.textContent = sCount + " series";
      for (var sc = 2; sc <= MAX_MULTI_SERIES; sc++) {
        var tileEl = document.getElementById("tileSeries" + sc + "Color");
        var nameEl = document.getElementById("nameSeries" + sc + "Color");
        if (tileEl) tileEl.classList.toggle("hidden", sc > sCount);
        if (nameEl) nameEl.textContent = sNames[sc - 1] || ("Series " + sc);
      }
    }
  }

  function updateLineFillUI(controls) {
    var hasLF = !!(state.isPluginComp && controls && controls.hasLineFill);
    var isOn = hasLF && !!controls.lineFillVisible;

    if (els.chkLineFill) {
      els.chkLineFill.disabled = !hasLF;
      els.chkLineFill.checked = isOn;
    }
    if (els.lineFillEmptyHint) {
      els.lineFillEmptyHint.classList.toggle("hidden", hasLF);
    }
    if (els.lineFillStyleBox) {
      els.lineFillStyleBox.classList.toggle("is-disabled", !isOn);
    }
    ["ctrlLineFillColor", "rngLineFillOpacity", "numLineFillOpacity"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.disabled = !isOn;
    });
  }

  function updateHighLowUI(controls) {
    var hasHL = !!(state.isPluginComp && controls && controls.hasHighLow);
    var isOn = hasHL && !!controls.highLowVisible;

    if (els.chkHighLow) {
      els.chkHighLow.disabled = !hasHL;
      els.chkHighLow.checked = isOn;
    }
    if (els.highLowEmptyHint) {
      els.highLowEmptyHint.classList.toggle("hidden", hasHL);
    }
    if (els.highLowStyleBox) {
      els.highLowStyleBox.classList.toggle("is-disabled", !isOn);
    }
    if (els.chkHLDash) {
      els.chkHLDash.checked = controls ? controls.highLowDash !== false : true;
      lastCommittedValues["High-Low Dash"] = els.chkHLDash.checked;
    }
    ["rngHLSize", "numHLSize", "ctrlHighColor", "ctrlLowColor", "chkHLDash"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.disabled = !isOn;
    });
  }

  function updateIndicatorStyleUI(controls) {
    var hasInd = !!(state.isPluginComp && controls && controls.hasIndicator);
    if (els.chkIndVisible) {
      els.chkIndVisible.disabled = !hasInd;
      els.chkIndVisible.checked = hasInd && !!controls.indicatorVisible;
    }
    if (els.indStyleBody) {
      els.indStyleBody.classList.toggle("is-disabled", !hasInd);
    }
    if (els.indEmptyHint) {
      els.indEmptyHint.classList.toggle("hidden", hasInd);
    }

    var alignVal = controls && controls.indicatorAlign !== undefined ? Number(controls.indicatorAlign) : 1;
    Array.prototype.forEach.call(els.indAlignButtons, function (btn) {
      var a = parseInt(btn.getAttribute("data-align"), 10);
      btn.disabled = !hasInd;
      btn.classList.toggle("active", a === alignVal);
    });

    if (els.chkIndFixedBg) {
      els.chkIndFixedBg.disabled = !hasInd;
      els.chkIndFixedBg.checked = controls ? controls.indicatorFixedBG !== false : true;
      lastCommittedValues["Indicator Fixed BG"] = els.chkIndFixedBg.checked;
    }

    var followOn = hasInd && !!(controls && controls.indicatorFollowLine);
    if (els.chkIndFollowLine) {
      els.chkIndFollowLine.disabled = !hasInd;
      els.chkIndFollowLine.checked = followOn;
    }
    if (els.indFollowPadBox) {
      els.indFollowPadBox.classList.toggle("is-disabled", !followOn);
    }
    ["numIndFollowPad", "rngIndFollowPad"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.disabled = !followOn;
    });

    ["ctrlIndTextColor", "ctrlIndBgColor", "numIndSize", "rngIndSize", "numIndRadius", "rngIndRadius", "numIndOpacity", "rngIndOpacity"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.disabled = !hasInd;
    });
  }

  function updateHLineStyleEnabled(enabled) {
    if (!els.hLineStyleBox) return;
    els.hLineStyleBox.classList.toggle("is-disabled", !enabled);
    ["rngHLineSize", "numHLineSize", "ctrlHLineColor", "chkHLineDash"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.disabled = !enabled;
    });
  }

  // Commit control change to AE only on mouse release, Enter key, or blur/empty click
  var lastCommittedValues = {};

  function commitControlValue(effectName, type, value, onFail) {
    if (!state.isPluginComp) return;

    var normalized =
      type === "color"
        ? String(value).toLowerCase()
        : (type === "checkbox" ? !!value : Number(value));
    if (type === "slider" && isNaN(normalized)) return;
    if (lastCommittedValues[effectName] === normalized) return;

    lastCommittedValues[effectName] = normalized;
    callHost("setControlValue", {
      effectName: effectName,
      type: type,
      value: normalized,
      recordUndo: true
    }).then(function (res) {
      if (!res.ok) {
        delete lastCommittedValues[effectName];
        if (typeof onFail === "function") onFail();
        if (res.message) setStatus(res.message, "error");
      } else {
        var displayVal =
          type === "color"
            ? String(normalized).toUpperCase()
            : (type === "checkbox" ? (normalized ? "ON" : "OFF") : String(normalized));
        setStatus(effectName + " → " + displayVal, "idle");
      }
    });
  }

  // ── Sparkline & CSV Helpers ──
  function renderSparkline(data, seriesList) {
    if (els.sparkMultiGroup) els.sparkMultiGroup.innerHTML = "";
    var list = (seriesList && seriesList.length > 0)
      ? seriesList
      : (data && data.length >= 2 ? [{ data: data }] : []);

    if (list.length === 0 || !list[0].data || list[0].data.length < 2) {
      els.sparkLine.setAttribute("d", "");
      els.sparkArea.setAttribute("d", "");
      return;
    }

    var W = 260;
    var H = 44;
    var padX = 4;
    var padY = 6;
    var allVals = [];
    for (var s = 0; s < list.length; s++) {
      var arr = list[s].data || [];
      for (var i = 0; i < arr.length; i++) allVals.push(arr[i].nilai);
    }
    var minV = Math.min.apply(null, allVals);
    var maxV = Math.max.apply(null, allVals);
    var range = maxV - minV || 1;

    function buildPathFor(arr) {
      var pts = arr.map(function (d, idx) {
        var x = padX + (idx / Math.max(1, arr.length - 1)) * (W - padX * 2);
        var y = (H - padY) - ((d.nilai - minV) / range) * (H - padY * 2);
        return [Number(x.toFixed(1)), Number(y.toFixed(1))];
      });
      var dStr = pts.map(function (p, idx) { return (idx === 0 ? "M" : "L") + p[0] + " " + p[1]; }).join(" ");
      return { pts: pts, d: dStr };
    }

    var p0 = buildPathFor(list[0].data);
    var areaPath =
      p0.d +
      " L" + p0.pts[p0.pts.length - 1][0] + " " + H +
      " L" + p0.pts[0][0] + " " + H + " Z";

    els.sparkLine.setAttribute("d", p0.d);
    els.sparkArea.setAttribute("d", areaPath);

    if (els.sparkMultiGroup && list.length > 1) {
      var svgNS = "http://www.w3.org/2000/svg";
      for (var m = 1; m < list.length; m++) {
        if (!list[m].data || list[m].data.length < 2) continue;
        var pm = buildPathFor(list[m].data);
        var pathEl = document.createElementNS(svgNS, "path");
        pathEl.setAttribute("d", pm.d);
        pathEl.setAttribute("fill", "none");
        pathEl.setAttribute("stroke", SERIES_PALETTE_HEX[m] || "#ff8a4c");
        pathEl.setAttribute("stroke-width", "1.5");
        pathEl.setAttribute("stroke-linecap", "round");
        pathEl.setAttribute("stroke-linejoin", "round");
        els.sparkMultiGroup.appendChild(pathEl);
      }
    }
  }

  function renderColumnSelector(headers, selectedIndices) {
    if (!els.csvColRow || !els.csvSeriesChips) return;
    if (!headers || headers.length <= 2) {
      els.csvColRow.classList.add("hidden");
      els.csvSeriesChips.innerHTML = "";
      return;
    }

    var activeList = (selectedIndices && selectedIndices.length > 0) ? selectedIndices : [1];
    els.csvSeriesChips.innerHTML = "";

    for (var i = 1; i < headers.length; i++) {
      (function (colIdx) {
        var slotIdx = activeList.indexOf(colIdx);
        var isActive = slotIdx !== -1;
        var chip = document.createElement("button");
        chip.type = "button";
        chip.className = "series-chip" + (isActive ? " active" : "");
        chip.title = isActive
          ? ("Series " + (slotIdx + 1) + ": " + headers[colIdx] + " (klik untuk nonaktifkan)")
          : ("Tambahkan '" + headers[colIdx] + "' sebagai series perbandingan");

        var colorHex = isActive ? (SERIES_PALETTE_HEX[slotIdx] || "#40c4ff") : "";
        if (isActive) {
          chip.style.borderColor = colorHex;
          chip.style.backgroundColor = colorHex + "1a";
        }

        var dot = document.createElement("span");
        dot.className = "series-chip-dot";
        if (isActive) dot.style.backgroundColor = colorHex;

        var lbl = document.createElement("span");
        lbl.className = "series-chip-name";
        lbl.textContent = headers[colIdx];

        chip.appendChild(dot);
        chip.appendChild(lbl);

        chip.addEventListener("click", function () {
          handleSeriesChipToggle(colIdx);
        });

        els.csvSeriesChips.appendChild(chip);
      })(i);
    }

    if (els.csvSeriesCount) {
      els.csvSeriesCount.textContent =
        activeList.length > 1 ? (activeList.length + " series") : "1 series";
    }
    els.csvColRow.classList.remove("hidden");
  }

  function cleanNiceFloat(v) {
    if (!isFinite(v) || Math.abs(v) < 1e-12) return 0;
    return Number(v.toPrecision(12));
  }

  function computeNiceBounds(rawMin, rawMax, intervals) {
    var k = intervals || 4;
    var lo = Number(rawMin);
    var hi = Number(rawMax);
    if (!isFinite(lo) || !isFinite(hi)) return { min: null, max: null };
    if (lo > hi) {
      var tmp = lo;
      lo = hi;
      hi = tmp;
    }

    var rawRange = hi - lo;
    if (rawRange === 0) {
      if (lo === 0) return { min: 0, max: 100 };
      rawRange = Math.abs(lo) * 0.2;
      lo = lo >= 0 ? Math.max(0, lo - rawRange / 2) : lo - rawRange / 2;
      hi = hi + rawRange / 2;
      rawRange = hi - lo;
    }

    var pad = rawRange * 0.045;
    var minTarget = lo - pad;
    var maxTarget = hi + pad;
    if (lo >= 0 && minTarget < 0) minTarget = 0;
    if (hi <= 0 && maxTarget > 0) maxTarget = 0;

    var roughUnit = rawRange / 20;
    var mag = Math.pow(10, Math.floor(Math.log(roughUnit) / Math.LN10));
    var norm = roughUnit / mag;
    var niceNorm = 10;
    if (norm <= 1) niceNorm = 1;
    else if (norm <= 2) niceNorm = 2;
    else if (norm <= 2.5) niceNorm = 2.5;
    else if (norm <= 5) niceNorm = 5;
    var unit = cleanNiceFloat(niceNorm * mag);

    var loUnits = Math.floor(minTarget / unit + 1e-9);
    var hiUnits = Math.ceil(maxTarget / unit - 1e-9);
    if (lo >= 0 && loUnits < 0) loUnits = 0;
    if (hi <= 0 && hiUnits > 0) hiUnits = 0;
    if (hiUnits <= loUnits) hiUnits = loUnits + k;

    var spanDiv = (niceNorm === 2 || niceNorm === 10) ? 2 : k;
    var rem = (hiUnits - loUnits) % spanDiv;
    if (rem !== 0) {
      var need = spanDiv - rem;
      for (var s = 0; s < need; s++) {
        var botSlack = lo - loUnits * unit;
        var topSlack = hiUnits * unit - hi;
        var canGoDown = !(lo >= 0 && loUnits <= 0);
        var canGoUp = !(hi <= 0 && hiUnits >= 0);
        if (canGoDown && (!canGoUp || botSlack <= topSlack)) {
          loUnits--;
        } else {
          hiUnits++;
        }
      }
    }

    return {
      min: cleanNiceFloat(loUnits * unit),
      max: cleanNiceFloat(hiUnits * unit)
    };
  }

  function applyLoadedCSV(summary, keepManualRange, updateTitleFromFile) {
    var prevFileKey = (state.csvPath || "") + "|" + (state.csvFileName || "");
    state.csvPath = summary.path !== undefined ? summary.path : state.csvPath;
    state.csvContent = summary.content !== undefined ? summary.content : state.csvContent;
    state.csvFileName = summary.fileName || state.csvFileName || "data.csv";
    var nextFileKey = (state.csvPath || "") + "|" + (state.csvFileName || "");
    if (els.chartTitle && (updateTitleFromFile || nextFileKey !== prevFileKey)) {
      var cleanTitle = String(state.csvFileName || "").replace(/\.csv$/i, "").trim();
      if (cleanTitle) els.chartTitle.value = cleanTitle;
    }
    state.csvHeaders = summary.headers || [];
    state.valueColIndex = summary.valueColIndex || 1;
    state.valueColIndices =
      summary.valueColIndices && summary.valueColIndices.length > 0
        ? summary.valueColIndices.slice()
        : [state.valueColIndex];
    state.csvData = summary.data || [];
    state.csvSeries = summary.series || [];
    state.csvLastValue =
      summary.lastValue !== undefined && summary.lastValue !== null
        ? summary.lastValue
        : (state.csvData.length > 0 ? state.csvData[state.csvData.length - 1].nilai : null);

    var rowCount = summary.rowCount !== undefined ? summary.rowCount : state.csvData.length;
    var totalRows = summary.totalRows !== undefined ? summary.totalRows : rowCount;

    els.csvDropzone.classList.add("hidden");
    els.csvLoaded.classList.remove("hidden");

    els.csvFileName.textContent = state.csvFileName;
    els.csvFileName.title = state.csvPath || state.csvFileName;

    renderColumnSelector(state.csvHeaders, state.valueColIndices);

    // Show flexible row limit selector when totalRows > 24, and Auto-Skip X dropdown when active
    if (els.csvLimitRow) {
      els.csvLimitRow.classList.toggle("hidden", totalRows <= 24);
    }
    if (els.csvXSkipRow) {
      els.csvXSkipRow.classList.toggle("hidden", !summary.autoSkipActive);
    }

    if (summary.truncated) {
      els.csvTruncateNotice.classList.remove("info");
      els.csvTruncateNotice.textContent =
        "Menampilkan " +
        rowCount +
        " dari " +
        totalRows +
        " baris" +
        (summary.autoSkipActive ? " · Auto-skip " + summary.xLabelCount + " label X." : ".");
      els.csvTruncateNotice.classList.remove("hidden");
    } else if (summary.autoSkipActive) {
      els.csvTruncateNotice.classList.add("info");
      els.csvTruncateNotice.textContent =
        rowCount + " titik data · Auto-skip menampilkan " + summary.xLabelCount + " label X rapi.";
      els.csvTruncateNotice.classList.remove("hidden");
    } else {
      els.csvTruncateNotice.classList.add("hidden");
    }

    if (rowCount > 0) {
      els.csvBadge.textContent = rowCount + " baris";
      els.csvFileMeta.textContent =
        "Min " + formatNumberID(summary.min, 0) + "  ·  Max " + formatNumberID(summary.max, 0);

      if (!keepManualRange) {
        var niceBounds = computeNiceBounds(summary.min, summary.max, 4);
        var minStr = niceBounds.min !== null ? String(niceBounds.min) : "";
        var maxStr = niceBounds.max !== null ? String(niceBounds.max) : "";
        els.minY.value = minStr;
        els.minY.dataset.lastValid = minStr;
        els.maxY.value = maxStr;
        els.maxY.dataset.lastValid = maxStr;
      }

      renderSparkline(state.csvData, state.csvSeries);
      updateIndicatorPreview();
      updateIndicatorActionButton();
      var seriesNote = state.valueColIndices.length > 1 ? (" · " + state.valueColIndices.length + " series") : "";
      setStatus(
        "CSV dimuat: " + state.csvFileName + " (" + rowCount + " baris" + seriesNote + " · Min " + formatNumberID(summary.min, 0) + " – Max " + formatNumberID(summary.max, 0) + ").",
        "success"
      );
    } else {
      els.csvBadge.textContent = "0 baris";
      els.csvFileMeta.textContent = "Tidak ada data numerik valid di kolom ini";
      renderSparkline([], []);
      setStatus("Kolom CSV terpilih tidak memiliki data numerik valid.", "error");
    }
  }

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

  function computeClientXLabelCount(n, maxX) {
    if (n <= 24) return n;
    var limit = Math.max(2, parseInt(maxX, 10) || 12);
    var step = Math.ceil((n - 1) / Math.max(1, limit - 1));
    var arr = [];
    for (var idx = 0; idx < n - 1; idx += step) arr.push(idx);
    var lastIdx = n - 1;
    if (arr.length > 0 && lastIdx - arr[arr.length - 1] < step * 0.55) {
      arr[arr.length - 1] = lastIdx;
    } else {
      arr.push(lastIdx);
    }
    return arr.length;
  }

  function parseNumericClient(rawValStr) {
    var rawNilai = String(rawValStr || "").trim().replace(/[^0-9.,\-+]/g, "");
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
    return parseFloat(rawNilai);
  }

  function parseCSVClient(text, requestedColIndices, requestedMaxRows, requestedMaxXLabels) {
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
      return {
        data: [], series: [], headers: [], valueColIndex: 1, valueColIndices: [1],
        totalRows: 0, truncated: false, autoSkipActive: false, xLabelCount: 0,
        globalMin: null, globalMax: null
      };
    }

    var headerLine = lines[headerIdx].trim();
    var delimiter = headerLine.indexOf(";") !== -1 ? ";" : ",";
    var headers = splitCSVLineClient(headerLine, delimiter).map(function (col, idx) {
      return col.trim() || "Kolom " + (idx + 1);
    });

    var headerCount = headers.length;
    var rawCols = Array.isArray(requestedColIndices) ? requestedColIndices : [requestedColIndices || 1];
    var colIndices = [];
    rawCols.forEach(function (c) {
      var n = parseInt(c, 10);
      if (!isNaN(n) && n >= 1 && n < headerCount && colIndices.indexOf(n) === -1 && colIndices.length < MAX_MULTI_SERIES) {
        colIndices.push(n);
      }
    });
    if (colIndices.length === 0) colIndices = [1];

    var maxLimit = parseInt(requestedMaxRows, 10);
    if (isNaN(maxLimit) || maxLimit <= 0) maxLimit = 1000;
    else maxLimit = Math.max(2, Math.min(1000, maxLimit));

    var seriesList = colIndices.map(function (ci, idx) {
      return { colIndex: ci, name: headers[ci] || ("Series " + (idx + 1)), data: [] };
    });

    var totalValid = 0;
    var globalMin = null;
    var globalMax = null;

    for (var i = headerIdx + 1; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) continue;

      var cols = splitCSVLineClient(line, delimiter);
      if (cols.length < 2) continue;

      var tanggal = cols[0].trim();
      var rowVals = [];
      var allValid = true;
      for (var s = 0; s < colIndices.length; s++) {
        var ci = colIndices[s];
        var rawValStr =
          headerCount <= 2 && cols.length > 2 && colIndices.length === 1
            ? cols.slice(1).join(delimiter)
            : (ci < cols.length ? cols[ci] : "");
        var v = parseNumericClient(rawValStr);
        if (isNaN(v)) {
          allValid = false;
          break;
        }
        rowVals.push(v);
      }

      if (allValid) {
        totalValid++;
        if (seriesList[0].data.length < maxLimit) {
          for (var sj = 0; sj < seriesList.length; sj++) {
            var val = rowVals[sj];
            seriesList[sj].data.push({ tanggal: tanggal, nilai: val });
            if (globalMin === null || val < globalMin) globalMin = val;
            if (globalMax === null || val > globalMax) globalMax = val;
          }
        }
      }
    }

    var primaryData = seriesList[0].data;
    return {
      data: primaryData,
      series: seriesList,
      headers: headers,
      valueColIndex: colIndices[0],
      valueColIndices: colIndices,
      totalRows: totalValid,
      truncated: totalValid > primaryData.length,
      autoSkipActive: primaryData.length > 24,
      xLabelCount: computeClientXLabelCount(primaryData.length, requestedMaxXLabels),
      globalMin: globalMin,
      globalMax: globalMax
    };
  }

  function renderCompsList(comps) {
    if (comps !== undefined) {
      state.comps = comps || [];
    }
    if (state.pendingDeleteComp && state.comps.indexOf(state.pendingDeleteComp) === -1) {
      state.pendingDeleteComp = "";
    }

    els.compCountBadge.textContent = state.comps.length + " comp";
    els.compList.innerHTML = "";

    if (state.comps.length === 0) {
      var emptyDiv = document.createElement("div");
      emptyDiv.className = "comp-empty";
      emptyDiv.textContent = "Belum ada komposisi";
      els.compList.appendChild(emptyDiv);
      return;
    }

    state.comps.forEach(function (name) {
      var isActive = state.isPluginComp && name === state.activeCompName;
      var isConfirming = name === state.pendingDeleteComp;

      var row = document.createElement("div");
      row.className = "comp-item";
      if (isActive) row.classList.add("is-active");
      if (isActive && state.trackingActive) row.classList.add("is-tracking");
      if (isConfirming) row.classList.add("is-confirming");
      row.setAttribute("role", "option");
      row.setAttribute("aria-selected", isActive ? "true" : "false");

      var left = document.createElement("div");
      left.className = "comp-item-left";

      var sym = document.createElement("span");
      sym.className = "comp-status-sym";
      sym.setAttribute("aria-hidden", "true");
      left.appendChild(sym);

      var nameEl = document.createElement("span");
      nameEl.className = "comp-item-name";
      nameEl.textContent = isConfirming ? "Hapus '" + name + "'?" : name;
      nameEl.title = name;
      left.appendChild(nameEl);

      if (isActive && !isConfirming) {
        var tag = document.createElement("span");
        tag.className = "comp-active-tag";
        tag.textContent = state.trackingActive
          ? "Track"
          : (state.targetSource === "layer" ? "Layer" : "Aktif");
        left.appendChild(tag);
      }

      row.appendChild(left);

      if (isConfirming) {
        var confirmWrap = document.createElement("div");
        confirmWrap.className = "confirm-actions";

        var btnCancel = document.createElement("button");
        btnCancel.type = "button";
        btnCancel.className = "confirm-btn cancel";
        btnCancel.textContent = "Batal";
        btnCancel.addEventListener("click", function (e) {
          e.stopPropagation();
          cancelPendingFocusSync();
          state.pendingDeleteComp = "";
          renderCompsList();
        });

        var btnYes = document.createElement("button");
        btnYes.type = "button";
        btnYes.className = "confirm-btn danger";
        btnYes.textContent = "Hapus";
        btnYes.addEventListener("click", function (e) {
          e.stopPropagation();
          cancelPendingFocusSync();
          handleConfirmDelete(name);
        });

        confirmWrap.appendChild(btnCancel);
        confirmWrap.appendChild(btnYes);
        row.appendChild(confirmWrap);
      } else {
        var btnDel = document.createElement("button");
        btnDel.type = "button";
        btnDel.className = "comp-del-btn";
        btnDel.title = "Hapus komposisi '" + name + "'";
        btnDel.setAttribute("aria-label", "Hapus " + name);
        btnDel.innerHTML =
          '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
          '<polyline points="3 6 5 6 21 6"></polyline>' +
          '<path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>' +
          '<path d="M10 11v6"></path><path d="M14 11v6"></path>' +
          '<path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>' +
          "</svg>";
        btnDel.addEventListener("click", function (e) {
          e.stopPropagation();
          cancelPendingFocusSync();
          state.pendingDeleteComp = name;
          renderCompsList();
        });
        row.appendChild(btnDel);

        row.addEventListener("click", function () {
          cancelPendingFocusSync();
          handleOpenComp(name);
        });
      }

      els.compList.appendChild(row);
    });
  }

  function updateVisibilityUI(vis) {
    if (!els.visButtons) return;
    var v = vis || {
      hasLine: false, lineVisible: false,
      hasBar: false, barVisible: false,
      hasDot: false, dotVisible: false
    };

    var map = {
      line: { has: !!v.hasLine, on: !!v.lineVisible, label: "Line Draw" },
      bar: { has: !!v.hasBar, on: !!v.barVisible, label: "Bar Chart" },
      dot: { has: !!v.hasDot, on: !!v.dotVisible, label: "Dot Moving" }
    };

    Array.prototype.forEach.call(els.visButtons, function (btn) {
      var mode = btn.getAttribute("data-vis-mode");
      var info = map[mode];
      if (!info) return;
      var enabled = state.isPluginComp && info.has;
      btn.disabled = !enabled;
      btn.classList.toggle("active", enabled && info.on);
      btn.setAttribute("aria-pressed", enabled && info.on ? "true" : "false");
      if (!info.has) {
        btn.title = info.label + " belum digenerate di comp ini";
      } else {
        btn.title = info.on ? "Sembunyikan " + info.label : "Tampilkan " + info.label;
      }
    });
  }

  var FONT_HISTORY_STORAGE_KEY = "csvtv_font_history";
  var MAX_FONT_HISTORY = 20;

  function formatFontDisplayLabel(f) {
    if (!f || !f.font) return "Belum ada font terdeteksi";
    var niceName = f.fontFamily || f.font;
    if (f.fontStyle && niceName.toLowerCase().indexOf(f.fontStyle.toLowerCase()) === -1) {
      niceName = niceName + " · " + f.fontStyle;
    }
    return niceName;
  }

  function loadFontHistory() {
    try {
      var raw = localStorage.getItem(FONT_HISTORY_STORAGE_KEY);
      if (!raw) return;
      var parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        state.fontHistory = parsed.filter(function (item) {
          return item && typeof item.font === "string" && item.font.length > 0;
        }).slice(0, MAX_FONT_HISTORY);
        if (state.fontHistory.length > 0 && !state.sampledFont) {
          state.sampledFont = state.fontHistory[0];
        }
      }
    } catch (e) {}
  }

  function saveFontHistory() {
    try {
      localStorage.setItem(FONT_HISTORY_STORAGE_KEY, JSON.stringify(state.fontHistory));
    } catch (e) {}
  }

  function recordFontToHistory(fontObj) {
    if (!fontObj || !fontObj.font) return;
    var entry = {
      font: String(fontObj.font),
      fontFamily: fontObj.fontFamily ? String(fontObj.fontFamily) : String(fontObj.font),
      fontStyle: fontObj.fontStyle ? String(fontObj.fontStyle) : "",
      layerName: fontObj.layerName ? String(fontObj.layerName) : ""
    };

    var filtered = state.fontHistory.filter(function (item) {
      return item.font !== entry.font;
    });
    filtered.unshift(entry);
    state.fontHistory = filtered.slice(0, MAX_FONT_HISTORY);
    saveFontHistory();
  }

  function renderFontHistoryDropdown() {
    if (!els.fontHistorySelect) return;
    els.fontHistorySelect.innerHTML = "";

    if (state.fontHistory.length === 0) {
      var emptyOpt = document.createElement("option");
      emptyOpt.value = "";
      emptyOpt.textContent = "Belum ada font terdeteksi";
      els.fontHistorySelect.appendChild(emptyOpt);
      els.fontHistorySelect.disabled = true;
      return;
    }

    state.fontHistory.forEach(function (item) {
      var opt = document.createElement("option");
      opt.value = item.font;
      opt.textContent = formatFontDisplayLabel(item);
      els.fontHistorySelect.appendChild(opt);
    });

    els.fontHistorySelect.disabled = false;
    if (state.sampledFont && state.sampledFont.font) {
      els.fontHistorySelect.value = state.sampledFont.font;
    }
  }

  function updateFontCardUI() {
    if (!els.fontPreviewBox) return;
    var f = state.sampledFont;
    var hasAnyTarget =
      state.fontTargets.title ||
      state.fontTargets.xLabel ||
      state.fontTargets.yLabel ||
      state.fontTargets.valueIndikator;

    renderFontHistoryDropdown();

    if (f && f.font) {
      els.fontPreviewBox.classList.add("has-font");
      if (els.fontHistorySelect) els.fontHistorySelect.title = f.font;
      var srcText = f.layerName
        ? "Dari layer: " + f.layerName + " (" + f.font + ")"
        : "Riwayat font (" + f.font + ")";
      els.fontSourceLayer.textContent = srcText;
      els.fontSourceLayer.title = srcText;

      if (state.fontLiveDetected) {
        els.fontDetectBadge.textContent = "Terdeteksi";
        els.fontDetectBadge.classList.remove("subtle");
      } else {
        els.fontDetectBadge.textContent = "Riwayat (" + state.fontHistory.length + ")";
        els.fontDetectBadge.classList.add("subtle");
      }
    } else {
      els.fontPreviewBox.classList.remove("has-font");
      if (els.fontHistorySelect) els.fontHistorySelect.title = "";
      els.fontSourceLayer.textContent = "Pilih 1 layer teks di Timeline lalu arahkan kursor ke panel";
      els.fontDetectBadge.textContent = "Pilih Teks";
      els.fontDetectBadge.classList.add("subtle");
    }

    if (els.btnApplyFont) {
      els.btnApplyFont.disabled = !state.isPluginComp || !(f && f.font) || !hasAnyTarget || state.busy;
    }
  }

  function formatCalloutPreviewText(info, format) {
    var diff = info.diff;
    var pct = info.pct;
    var dec = info.decimals !== undefined ? info.decimals : 2;
    var sign = diff > 0 ? "+" : (diff < 0 ? "-" : "");
    var pref = info.prefix !== undefined ? info.prefix : (els.valPrefix ? els.valPrefix.value : "");
    var suff = info.suffix !== undefined ? info.suffix : (els.valSuffix ? els.valSuffix.value : "");
    var valPart = sign + pref + formatNumberID(Math.abs(diff), dec) + suff;
    var pctPart =
      pct !== null && pct !== undefined && !isNaN(pct)
        ? sign + formatNumberID(Math.abs(pct), 2) + "%"
        : "N/A";

    if (format === "value") return valPart;
    if (format === "percent") return pctPart;
    return pct !== null && pct !== undefined && !isNaN(pct)
      ? valPart + " (" + pctPart + ")"
      : valPart;
  }

  function updateCalloutCardUI() {
    if (!els.calloutPreviewBox) return;
    var info = state.calloutState || { ready: false, count: 0, calloutCount: 0, viaLayer: false };

    // Client-side fallback value enrichment if CSV was drag-dropped (no disk path in meta)
    var enriched = info;
    if (info.ready && !info.hasValues && state.csvContent) {
      var parsed = parseCSVClient(state.csvContent, state.valueColIndex, state.maxRows, state.maxXLabels);
      if (parsed.data && info.idxA < parsed.data.length && info.idxB < parsed.data.length) {
        var rowA = parsed.data[info.idxA];
        var rowB = parsed.data[info.idxB];
        var diff = rowB.nilai - rowA.nilai;
        var pct = rowA.nilai !== 0 ? (diff / Math.abs(rowA.nilai)) * 100 : null;
        enriched = {
          ready: true,
          count: 2,
          idxA: info.idxA,
          idxB: info.idxB,
          hasValues: true,
          labelA: rowA.tanggal,
          labelB: rowB.tanggal,
          valA: rowA.nilai,
          valB: rowB.nilai,
          diff: diff,
          pct: pct,
          isPositive: diff >= 0,
          prefix: els.valPrefix ? els.valPrefix.value : "",
          suffix: els.valSuffix ? els.valSuffix.value : "",
          decimals: state.decimals,
          calloutCount: info.calloutCount || 0
        };
      }
    }

    var calloutCount = info.calloutCount || 0;

    if (state.isPluginComp && enriched.ready) {
      els.calloutPreviewBox.classList.add("is-ready");
      els.calloutPairRow.classList.remove("hidden");
      els.calloutHint.classList.add("hidden");

      if (enriched.hasValues) {
        els.calloutPairLabel.textContent = enriched.labelA + " → " + enriched.labelB;
        els.calloutDiffPreview.textContent = formatCalloutPreviewText(enriched, state.calloutFormat);
        els.calloutDiffPreview.classList.toggle("is-gain", !!enriched.isPositive);
        els.calloutDiffPreview.classList.toggle("is-loss", !enriched.isPositive);
      } else {
        els.calloutPairLabel.textContent = "Trail_" + enriched.idxA + " → Trail_" + enriched.idxB;
        els.calloutDiffPreview.textContent = "Siap dihitung dari CSV";
        els.calloutDiffPreview.classList.remove("is-gain", "is-loss");
      }

      els.calloutBadge.textContent = "2 Dot Siap";
      els.calloutBadge.classList.remove("subtle");
    } else {
      els.calloutPreviewBox.classList.remove("is-ready");
      els.calloutPairRow.classList.add("hidden");
      els.calloutHint.classList.remove("hidden");

      if (info.viaLayer) {
        els.calloutHint.textContent = "Buka comp ini di Timeline AE lalu pilih 2 dot (Trail_* atau Dot_Cursor).";
      } else if (info.samePoint) {
        els.calloutHint.textContent = "Dot_Cursor berada di titik yang sama dengan Trail_" + info.sameIdx + " — geser playhead atau pilih dot lain.";
      } else if (info.count === 1) {
        els.calloutHint.textContent = "1 dot terpilih — Shift-klik 1 layer Trail_* atau Dot_Cursor lagi di Timeline.";
      } else if (info.count > 2) {
        els.calloutHint.textContent = "Terpilih " + info.count + " dot — pilih tepat 2 layer (Trail_* / Dot_Cursor) saja.";
      } else {
        els.calloutHint.textContent = "Pilih 2 dot (Trail_* atau Dot_Cursor) di Timeline AE lalu arahkan kursor ke panel.";
      }

      els.calloutBadge.textContent = calloutCount > 0 ? calloutCount + " aktif" : "Pilih 2 Dot";
      els.calloutBadge.classList.add("subtle");
    }

    if (els.btnCreateCallout) {
      els.btnCreateCallout.disabled = !state.isPluginComp || !enriched.ready || state.busy;
    }
    if (els.btnClearCallouts) {
      els.btnClearCallouts.disabled = !state.isPluginComp || calloutCount <= 0 || state.busy;
    }
    if (els.clearCalloutsLabel) {
      els.clearCalloutsLabel.textContent = calloutCount > 0 ? "Hapus (" + calloutCount + ")" : "Hapus";
    }

    renderCalloutList(info.items || []);
  }

  function renderCalloutList(items) {
    if (!els.calloutListWrap || !els.calloutList) return;
    if (!state.isPluginComp || !items || items.length === 0) {
      els.calloutListWrap.classList.add("hidden");
      els.calloutList.innerHTML = "";
      return;
    }

    els.calloutListWrap.classList.remove("hidden");
    els.calloutList.innerHTML = "";

    var STYLE_OPTS = [
      { key: "u-top", title: "U Atas", path: "M2 10V2.5h12V10" },
      { key: "u-bottom", title: "U Bawah", path: "M2 2v7.5h12V2" },
      { key: "l-top", title: "L Atas", path: "M2.5 10V2.5H14" },
      { key: "l-bottom", title: "L Bawah", path: "M2.5 2v7.5H14" }
    ];

    items.forEach(function (item) {
      var row = document.createElement("div");
      row.className = "callout-item" + (item.isPositive ? "" : " is-loss");
      row.setAttribute("role", "listitem");
      row.title = "Klik untuk memilih Callout_" + item.id + "_Line di Timeline AE";

      var topRow = document.createElement("div");
      topRow.className = "callout-item-top";

      var main = document.createElement("div");
      main.className = "callout-item-main";

      var tag = document.createElement("span");
      tag.className = "callout-style-tag";
      var isLStyle = item.style === "l" || item.style === "l-top" || item.style === "l-bottom";
      var isBelowSide = item.side === "below" || item.style === "u-bottom" || item.style === "l-bottom";
      var currentStyleKey = (isLStyle ? "l" : "u") + "-" + (isBelowSide ? "bottom" : "top");
      tag.textContent = (isLStyle ? "L" : "U") + (isBelowSide ? "↓" : "↑");
      tag.title = (isLStyle ? "Siku L " : "Siku U ") + (isBelowSide ? "Bawah" : "Atas");
      main.appendChild(tag);

      var infoBox = document.createElement("div");
      infoBox.className = "callout-item-info";

      var valEl = document.createElement("span");
      valEl.className = "callout-item-val";
      valEl.textContent = item.text;
      infoBox.appendChild(valEl);

      var subEl = document.createElement("span");
      subEl.className = "callout-item-sub";
      subEl.textContent = "#" + item.id + " · " + item.labelA + " → " + item.labelB;
      infoBox.appendChild(subEl);

      main.appendChild(infoBox);
      topRow.appendChild(main);

      var delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "callout-del-btn";
      delBtn.title = "Hapus Callout #" + item.id;
      delBtn.setAttribute("aria-label", "Hapus Callout #" + item.id);
      delBtn.innerHTML =
        '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
        '<polyline points="3 6 5 6 21 6"></polyline>' +
        '<path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>' +
        '<path d="M10 11v6"></path><path d="M14 11v6"></path>' +
        "</svg>";

      delBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        if (state.busy) return;
        setStatus("Menghapus Callout #" + item.id + "...", "working");
        callHost("deleteCallout", { id: item.id }).then(function (res) {
          if (!res.ok) {
            setStatus(res.message || "Gagal menghapus Callout.", "error");
            return;
          }
          applyAppStateSnapshot(res);
          setStatus(res.message, "idle");
        });
      });

      topRow.appendChild(delBtn);
      row.appendChild(topRow);

      // Inline icon-only connector style switcher
      var styleBar = document.createElement("div");
      styleBar.className = "callout-item-styles";
      styleBar.setAttribute("role", "radiogroup");
      styleBar.setAttribute("aria-label", "Gaya Konektor Callout #" + item.id);

      STYLE_OPTS.forEach(function (opt) {
        var sBtn = document.createElement("button");
        sBtn.type = "button";
        sBtn.className = "callout-style-mini" + (currentStyleKey === opt.key ? " active" : "");
        sBtn.title = "Ubah ke " + opt.title;
        sBtn.setAttribute("aria-label", "Ubah Callout #" + item.id + " ke " + opt.title);
        sBtn.setAttribute("data-style", opt.key);
        sBtn.innerHTML =
          '<svg width="13" height="10" viewBox="0 0 16 12" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="' + opt.path + '" />' +
          "</svg>";

        sBtn.addEventListener("click", function (e) {
          e.stopPropagation();
          if (state.busy || currentStyleKey === opt.key) return;
          setStatus("Mengubah gaya Callout #" + item.id + " ke " + opt.title + "...", "working");
          callHost("updateCalloutStyle", {
            id: item.id,
            style: opt.key,
            csvPath: state.csvPath,
            csvContent: state.csvPath ? "" : state.csvContent,
            valueColIndex: state.valueColIndex,
            maxRows: state.maxRows,
            maxXLabels: state.maxXLabels
          }).then(function (res) {
            if (!res.ok) {
              setStatus(res.message || "Gagal mengubah gaya Callout.", "error");
              return;
            }
            applyAppStateSnapshot(res);
            setStatus(res.message, "idle");
          });
        });

        styleBar.appendChild(sBtn);
      });

      row.appendChild(styleBar);

      row.addEventListener("click", function () {
        if (state.busy) return;
        callHost("selectCallout", { id: item.id }).then(function (res) {
          if (res.ok && res.message) setStatus(res.message, "idle");
        });
      });

      els.calloutList.appendChild(row);
    });
  }

  // ── Core State Sync (Triggered ONLY by Mouse Enter / Panel Focus — No Polling) ──
  function applyAppStateSnapshot(res) {
    var prevCompName = state.activeCompName;
    state.activeCompName = res.activeCompName || "";
    if (prevCompName !== state.activeCompName) {
      lastCommittedValues = {};
    }
    state.targetSource = res.targetSource || (res.isPluginComp ? "comp" : "none");
    state.multiSelected = !!res.multiSelected;
    state.activeCompWidth = res.activeCompWidth || 1920;
    state.activeCompHeight = res.activeCompHeight || 1080;
    state.isPluginComp = !!res.isPluginComp;
    state.hasIndicator = !!(res.isPluginComp && res.controls && res.controls.hasIndicator);

    if (res.selectedTextFont && res.selectedTextFont.font) {
      var detSig = (res.selectedTextFont.layerName || "") + "|" + res.selectedTextFont.font;
      if (detSig !== state.lastDetectedFontSig) {
        state.lastDetectedFontSig = detSig;
        state.sampledFont = res.selectedTextFont;
        state.fontLiveDetected = true;
        recordFontToHistory(res.selectedTextFont);
      } else {
        state.fontLiveDetected = !!(state.sampledFont && state.sampledFont.font === res.selectedTextFont.font);
      }
    } else {
      state.lastDetectedFontSig = "";
      state.fontLiveDetected = false;
    }

    state.calloutState = res.callout || { ready: false, count: 0, calloutCount: 0, viaLayer: false };

    updateTrackingUI(res.trackingActive);
    applyControlValuesToUI(res.controls);
    updateVisibilityUI(res.visibility);
    updateCalloutCardUI();
    updateFontCardUI();
    renderCompsList(res.comps);
    updateUpdateButtonState();
    updateIndicatorActionButton();
  }

  var syncInFlight = false;
  var focusSyncTimer = null;
  var pointerActive = false;

  function cancelPendingFocusSync() {
    if (focusSyncTimer) {
      clearTimeout(focusSyncTimer);
      focusSyncTimer = null;
    }
  }

  async function syncOnPanelFocus() {
    if (
      state.busy ||
      state.isAdjustingControl ||
      state.pendingDeleteComp ||
      pointerActive ||
      (cpState && cpState.sampling) ||
      syncInFlight
    ) {
      return;
    }
    var now = Date.now();
    if (now - state.lastSyncTs < 350) return;
    state.lastSyncTs = now;
    syncInFlight = true;
    try {
      var res = await callHost("getAppState");
      if (res && res.ok) {
        applyAppStateSnapshot(res);
      }
    } finally {
      syncInFlight = false;
    }
  }

  function scheduleFocusSync(delayMs) {
    cancelPendingFocusSync();
    focusSyncTimer = setTimeout(function () {
      focusSyncTimer = null;
      if (pointerActive || state.pendingDeleteComp) return;
      if (typeof document.hasFocus === "function" && !document.hasFocus()) return;
      syncOnPanelFocus();
    }, delayMs || 100);
  }

  // ── Actions ──
  async function browseCSV() {
    if (state.busy) return;
    state.busy = true;
    setStatus("Membuka dialog file CSV...", "working");
    var res;
    try {
      res = await callHost("browseCSV", { maxRows: state.maxRows, maxXLabels: state.maxXLabels });
    } finally {
      state.busy = false;
    }
    if (!res || res.cancelled) {
      setStatus("Pemilihan file dibatalkan.", "idle");
      return;
    }
    if (!res.ok) {
      setStatus(res.message || "Gagal memuat file CSV.", "error");
      return;
    }
    state.csvContent = "";
    applyLoadedCSV(res, false, true);
  }

  async function reinspectCurrentCSV() {
    if (state.csvPath && csInterface.isInCEP()) {
      var res = await callHost("inspectCSV", {
        path: state.csvPath,
        valueColIndex: state.valueColIndex,
        valueColIndices: state.valueColIndices,
        maxRows: state.maxRows,
        maxXLabels: state.maxXLabels
      });
      if (res.ok) {
        applyLoadedCSV(res, false);
        return;
      }
    }

    if (state.csvContent) {
      var parsed = parseCSVClient(
        state.csvContent,
        state.valueColIndices,
        state.maxRows,
        state.maxXLabels
      );
      applyLoadedCSV(
        {
          path: state.csvPath,
          content: state.csvContent,
          fileName: state.csvFileName,
          headers: parsed.headers,
          valueColIndex: parsed.valueColIndex,
          valueColIndices: parsed.valueColIndices,
          rowCount: parsed.data.length,
          totalRows: parsed.totalRows,
          truncated: parsed.truncated,
          autoSkipActive: parsed.autoSkipActive,
          xLabelCount: parsed.xLabelCount,
          min: parsed.globalMin !== null ? parsed.globalMin : 0,
          max: parsed.globalMax !== null ? parsed.globalMax : 0,
          lastValue: parsed.data.length ? parsed.data[parsed.data.length - 1].nilai : null,
          data: parsed.data,
          series: parsed.series
        },
        false
      );
    }
  }

  async function handleSeriesChipToggle(colIdx) {
    var list = state.valueColIndices.slice();
    var pos = list.indexOf(colIdx);
    if (pos !== -1) {
      if (list.length <= 1) {
        setStatus("Minimal 1 kolom nilai harus dipilih.", "idle");
        return;
      }
      list.splice(pos, 1);
    } else {
      if (list.length >= MAX_MULTI_SERIES) {
        setStatus("Maksimal " + MAX_MULTI_SERIES + " series dalam 1 grafik.", "error");
        return;
      }
      list.push(colIdx);
    }
    state.valueColIndices = list;
    state.valueColIndex = list[0];
    await reinspectCurrentCSV();
  }

  async function handleMaxRowsChange() {
    state.maxRows = parseInt(els.csvMaxRows.value, 10) || 0;
    await reinspectCurrentCSV();
  }

  async function handleMaxXLabelsChange() {
    state.maxXLabels = parseInt(els.csvMaxXLabels.value, 10) || 12;
    await reinspectCurrentCSV();
  }

  async function handleDroppedFile(file) {
    if (!file) return;
    if (!/\.csv$/i.test(file.name)) {
      setStatus("Format file harus .csv", "error");
      return;
    }

    if (file.path && csInterface.isInCEP()) {
      setStatus("Membaca " + file.name + "...", "working");
      var res = await callHost("inspectCSV", {
        path: file.path,
        valueColIndex: 1,
        maxRows: state.maxRows,
        maxXLabels: state.maxXLabels
      });
      if (res.ok) {
        state.csvContent = "";
        applyLoadedCSV(res, false, true);
        return;
      }
    }

    var reader = new FileReader();
    reader.onload = function (ev) {
      var rawText = String(ev.target.result || "");
      var parsed = parseCSVClient(rawText, [1], state.maxRows, state.maxXLabels);
      applyLoadedCSV(
        {
          path: file.path || "",
          content: rawText,
          fileName: file.name,
          headers: parsed.headers,
          valueColIndex: parsed.valueColIndex,
          valueColIndices: parsed.valueColIndices,
          rowCount: parsed.data.length,
          totalRows: parsed.totalRows,
          truncated: parsed.truncated,
          autoSkipActive: parsed.autoSkipActive,
          xLabelCount: parsed.xLabelCount,
          min: parsed.globalMin !== null ? parsed.globalMin : 0,
          max: parsed.globalMax !== null ? parsed.globalMax : 0,
          lastValue: parsed.data.length ? parsed.data[parsed.data.length - 1].nilai : null,
          data: parsed.data,
          series: parsed.series
        },
        false,
        true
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

    // Resolve any pending math expressions in Generator inputs before generating
    [els.minY, els.maxY, els.durAnim, els.durComp, els.fps, els.compWidth, els.compHeight].forEach(function (el) {
      resolveMathInput(el);
    });

    var modeLabel =
      state.mode === "line" ? "Line Chart" : (state.mode === "bar" ? "Bar Chart" : "Dot Moving");

    updateTimingSummary();
    setBusy(true, "Memproses...");
    showLoadingScreen(
      "Menggenerate " + modeLabel,
      "Mohon menunggu, sedang membangun layer di After Effects..."
    );
    setStatus("Menggenerate " + modeLabel + ", mohon menunggu...", "working");

    // Ensure loading screen is visibly rendered before AE starts building layers
    await waitForNextPaint();

    var payload = {
      csvPath: state.csvPath,
      csvContent: state.csvPath ? "" : state.csvContent,
      valueColIndex: state.valueColIndex,
      valueColIndices: state.valueColIndices,
      maxRows: state.maxRows,
      maxXLabels: state.maxXLabels,
      compName: els.compName.value.trim() || "Visualisasi_Data",
      chartTitle: els.chartTitle.value.trim() || "Estimasi Trafik Data Seluler Indonesia",
      minY: els.minY.value.trim(),
      maxY: els.maxY.value.trim(),
      durAnim: els.durAnim.value,
      durComp: els.durComp.value,
      gridIntroAnim: els.chkGridIntro ? !!els.chkGridIntro.checked : true,
      fps: els.fps.value,
      width: els.compWidth.value,
      height: els.compHeight.value,
      mode: state.mode
    };

    var res;
    try {
      res = await callHost("generate", payload);
    } finally {
      hideLoadingScreen();
      setBusy(false);
    }

    if (!res || !res.ok) {
      setStatus((res && res.message) || "Gagal membuat visualisasi.", "error");
      return;
    }

    els.btnValueIndikator.disabled = false;
    if (res.durComp) els.durComp.value = String(res.durComp);
    updateTimingSummary();

    applyAppStateSnapshot({
      activeCompName: res.compName,
      targetSource: res.targetSource,
      multiSelected: res.multiSelected,
      activeCompWidth: res.activeCompWidth,
      activeCompHeight: res.activeCompHeight,
      isPluginComp: res.isPluginComp,
      trackingActive: res.trackingActive,
      controls: res.controls,
      visibility: res.visibility,
      selectedTextFont: res.selectedTextFont,
      callout: res.callout,
      comps: res.comps
    });
    setStatus(res.message, "success");
  }

  async function handleUpdateComp() {
    [els.minY, els.maxY, els.durAnim, els.durComp, els.fps, els.compWidth, els.compHeight].forEach(function (el) {
      resolveMathInput(el);
    });

    var targetCompName = els.compName.value.trim() || state.activeCompName || "Visualisasi_Data";

    updateTimingSummary();
    setBusy(true, "Memperbarui...");
    showLoadingScreen(
      "Memperbarui " + targetCompName,
      "Mohon menunggu, sedang memperbarui semua mode & mempertahankan style..."
    );
    setStatus("Memperbarui komposisi '" + targetCompName + "', mohon menunggu...", "working");

    await waitForNextPaint();

    var payload = {
      csvPath: state.csvPath,
      csvContent: state.csvPath ? "" : state.csvContent,
      valueColIndex: state.valueColIndex,
      valueColIndices: state.valueColIndices,
      maxRows: state.maxRows,
      maxXLabels: state.maxXLabels,
      compName: targetCompName,
      chartTitle: els.chartTitle.value.trim() || "Estimasi Trafik Data Seluler Indonesia",
      minY: els.minY.value.trim(),
      maxY: els.maxY.value.trim(),
      durAnim: els.durAnim.value,
      durComp: els.durComp.value,
      gridIntroAnim: els.chkGridIntro ? !!els.chkGridIntro.checked : true,
      fps: els.fps.value,
      width: els.compWidth.value,
      height: els.compHeight.value,
      mode: state.mode,
      prefix: els.valPrefix.value,
      suffix: els.valSuffix.value,
      decimals: state.decimals
    };

    var res;
    try {
      res = await callHost("updateComp", payload);
    } finally {
      hideLoadingScreen();
      setBusy(false);
    }

    if (!res || !res.ok) {
      setStatus((res && res.message) || "Gagal memperbarui komposisi.", "error");
      return;
    }

    if (res.durComp) els.durComp.value = String(res.durComp);
    updateTimingSummary();
    applyAppStateSnapshot(res);
    setStatus(res.message, "success");
  }

  async function handleAddValueIndikator() {
    var isUpdate = state.isPluginComp && state.hasIndicator;
    if (!state.csvPath && !state.csvContent && !isUpdate) {
      setStatus("Pilih file CSV terlebih dahulu.", "error");
      return;
    }

    resolveMathInput(els.durAnim);

    setBusy(true, isUpdate ? "Memperbarui..." : "Menambahkan...");
    showLoadingScreen(
      isUpdate ? "Memperbarui Value Indikator" : "Menambahkan Value Indikator",
      "Mohon menunggu, sedang memperbarui indikator nilai tanpa menyentuh grafik..."
    );
    setStatus(
      (isUpdate ? "Memperbarui" : "Menambahkan") + " Value Indikator, mohon menunggu...",
      "working"
    );

    await waitForNextPaint();

    var payload = {
      csvPath: state.csvPath,
      csvContent: state.csvPath ? "" : state.csvContent,
      valueColIndex: state.valueColIndex,
      valueColIndices: state.valueColIndices,
      maxRows: state.maxRows,
      maxXLabels: state.maxXLabels,
      compName: els.compName.value.trim() || state.activeCompName || "Visualisasi_Data",
      durAnim: els.durAnim.value,
      prefix: els.valPrefix.value,
      suffix: els.valSuffix.value,
      decimals: state.decimals,
      font: (state.sampledFont && state.sampledFont.font) ? state.sampledFont.font : ""
    };

    var res;
    try {
      res = await callHost("addValueIndikator", payload);
    } finally {
      hideLoadingScreen();
      setBusy(false);
    }

    if (!res || !res.ok) {
      setStatus((res && res.message) || "Gagal menambahkan Value Indikator.", "error");
      return;
    }

    applyAppStateSnapshot(res);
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
    if (res.controls) applyControlValuesToUI(res.controls);
    renderCompsList();
    setStatus(res.message, "success");
  }

  async function handleOpenComp(target) {
    if (!target) return;
    state.pendingDeleteComp = "";
    var res = await callHost("openComp", { compName: target });
    if (!res.ok) {
      if (res.comps) renderCompsList(res.comps);
      setStatus(res.message || "Gagal membuka komposisi.", "error");
      return;
    }
    els.compName.value = res.activeCompName;
    applyAppStateSnapshot(res);
    setStatus(res.message, "success");
  }

  async function handleConfirmDelete(target) {
    if (!target || state.busy) return;
    cancelPendingFocusSync();
    state.pendingDeleteComp = "";
    state.lastSyncTs = Date.now();

    // Optimistic UI update so clicking Hapus responds instantly (0ms)
    var prevComps = state.comps.slice();
    var optimisticComps = prevComps.filter(function (c) { return c !== target; });
    renderCompsList(optimisticComps);
    setStatus("Menghapus komposisi '" + target + "'...", "working");

    state.busy = true;
    var res;
    try {
      res = await callHost("deleteComp", { compName: target });
    } finally {
      state.busy = false;
    }

    if (!res || !res.ok) {
      renderCompsList((res && res.comps) ? res.comps : prevComps);
      setStatus((res && res.message) || "Gagal menghapus komposisi.", "error");
      return;
    }
    applyAppStateSnapshot(res);
    setStatus(res.message, "success");
  }

  async function handleUndo() {
    if (state.busy) return;
    var res = await callHost("undo");
    if (!res.ok) {
      setStatus(res.message || "Undo gagal.", "error");
      return;
    }
    applyAppStateSnapshot(res);
    setStatus(res.message || "Undo berhasil.", "idle");
  }

  async function handleRedo() {
    if (state.busy) return;
    var res = await callHost("redo");
    if (!res.ok) {
      setStatus(res.message || "Redo gagal.", "error");
      return;
    }
    applyAppStateSnapshot(res);
    setStatus(res.message || "Redo berhasil.", "idle");
  }

  // ── Bind Live Control Sliders & Colors (Commit on Release / Enter / Blur) ──
  function bindLiveControls() {
    SLIDER_MAP.forEach(function (item) {
      var rng = document.getElementById(item.rng);
      var num = document.getElementById(item.num);
      if (!rng || !num) return;

      updateSliderVisualFill(rng);
      if (!rng.title) rng.title = "Ctrl+Click untuk reset ke default";

      var ctrlResetActive = false;
      var ctrlResetTimer = null;

      function resetSliderToDefault(e) {
        if (rng.disabled || num.disabled) return;
        e.preventDefault();
        e.stopPropagation();
        ctrlResetActive = true;
        if (ctrlResetTimer) clearTimeout(ctrlResetTimer);
        state.isAdjustingControl = false;

        var defVal = getSliderDefaultValue(item);
        var minAttr = parseFloat(rng.min);
        var maxAttr = parseFloat(rng.max);
        if (!isNaN(minAttr) && defVal < minAttr) defVal = minAttr;
        if (!isNaN(maxAttr) && defVal > maxAttr) defVal = maxAttr;

        rng.value = String(defVal);
        num.value = String(defVal);
        num.dataset.lastValid = String(defVal);
        updateSliderVisualFill(rng);
        commitControlValue(item.effect, "slider", defVal);
        setStatus("Reset " + item.effect + " ke default (" + defVal + ").", "idle");

        ctrlResetTimer = setTimeout(function () {
          ctrlResetActive = false;
          ctrlResetTimer = null;
        }, 400);
      }

      // Slider: Ctrl+Click resets to default; normal drag is UI-only and commits on release / Enter / blur
      rng.addEventListener("pointerdown", function (e) {
        if (e.ctrlKey || e.metaKey) {
          resetSliderToDefault(e);
          return;
        }
        ctrlResetActive = false;
        state.isAdjustingControl = true;
      });

      rng.addEventListener("mousedown", function (e) {
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
        }
      });

      rng.addEventListener("input", function () {
        if (ctrlResetActive) return;
        num.value = rng.value;
        updateSliderVisualFill(rng);
      });

      rng.addEventListener("pointerup", function () {
        if (ctrlResetActive) {
          ctrlResetActive = false;
          return;
        }
        state.isAdjustingControl = false;
        commitControlValue(item.effect, "slider", parseFloat(rng.value));
      });

      rng.addEventListener("change", function () {
        if (ctrlResetActive) return;
        state.isAdjustingControl = false;
        num.value = rng.value;
        updateSliderVisualFill(rng);
        commitControlValue(item.effect, "slider", parseFloat(rng.value));
      });

      rng.addEventListener("keydown", function (e) {
        if (e.key === "Enter") {
          e.preventDefault();
          state.isAdjustingControl = false;
          commitControlValue(item.effect, "slider", parseFloat(rng.value));
          rng.blur();
        }
      });

      rng.addEventListener("blur", function () {
        if (ctrlResetActive) return;
        state.isAdjustingControl = false;
        commitControlValue(item.effect, "slider", parseFloat(rng.value));
      });

      // Numeric input: Ctrl+Click resets to default; supports AE math expressions (e.g. 100/2, 16+4), commits on Enter or blur
      num.dataset.lastValid = num.value;

      num.addEventListener("pointerdown", function (e) {
        if (e.ctrlKey || e.metaKey) {
          resetSliderToDefault(e);
        }
      });

      num.addEventListener("mousedown", function (e) {
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
        }
      });

      num.addEventListener("focus", function () {
        state.isAdjustingControl = true;
        num.dataset.lastValid = num.value;
      });

      num.addEventListener("input", function () {
        var val = evaluateMathExpr(num.value);
        if (isNaN(val)) return;
        rng.value = String(val);
        updateSliderVisualFill(rng);
      });

      function commitSliderMathInput() {
        var val = resolveMathInput(num);
        if (isNaN(val)) return;
        rng.value = String(val);
        updateSliderVisualFill(rng);
        commitControlValue(item.effect, "slider", val);
      }

      num.addEventListener("keydown", function (e) {
        if (e.key === "Enter") {
          e.preventDefault();
          state.isAdjustingControl = false;
          commitSliderMathInput();
          num.blur();
        }
      });

      num.addEventListener("blur", function () {
        state.isAdjustingControl = false;
        commitSliderMathInput();
      });

      num.addEventListener("change", function () {
        commitSliderMathInput();
      });
    });

    // Custom AE-Style Pro Color Picker wiring for ALL 10 color controls
    bindProColorPicker();

    COLOR_MAP.forEach(function (item) {
      var inp = document.getElementById(item.input);
      var swatch = document.getElementById(item.swatch);
      var hexEl = document.getElementById(item.hex);
      if (!inp) return;

      if (swatch) swatch.style.backgroundColor = inp.value;

      function handleOpenColorTile(e) {
        e.preventDefault();
        e.stopPropagation();
        if (inp.disabled || !state.isPluginComp) return;
        var tile = inp.closest ? inp.closest(".color-tile") : inp.parentNode;
        var nameEl = tile ? tile.querySelector(".color-name") : null;
        var label = nameEl ? nameEl.textContent : item.effect;
        openProColorPicker(item, label, inp.value);
      }

      inp.addEventListener("click", handleOpenColorTile);
      inp.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") {
          handleOpenColorTile(e);
        }
      });
    });

    // Clicking any empty area inside the panel blurs active control input so it commits immediately
    document.addEventListener("pointerdown", function (e) {
      var active = document.activeElement;
      if (!active || active === document.body) return;
      var tag = active.tagName ? active.tagName.toLowerCase() : "";
      if (tag !== "input" && tag !== "select" && tag !== "textarea") return;
      if (e.target && (e.target === active || active.contains(e.target))) return;
      var targetTag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : "";
      if (targetTag !== "input" && targetTag !== "select" && targetTag !== "textarea" && targetTag !== "button" && targetTag !== "label") {
        active.blur();
      }
    });

    // Quick Track X alignment presets
    Array.prototype.forEach.call(els.trackXPresetBtns, function (btn) {
      btn.addEventListener("click", function () {
        if (!state.trackingActive || !state.isPluginComp) return;
        var pct = parseFloat(btn.getAttribute("data-track-pct")) || 0.45;
        var targetX = Math.round(state.activeCompWidth * pct);
        var rng = document.getElementById("rngYTrackX");
        var num = document.getElementById("numYTrackX");
        if (rng) {
          rng.value = String(targetX);
          updateSliderVisualFill(rng);
        }
        if (num) num.value = String(targetX);
        commitControlValue("Y Label Track X", "slider", targetX);
      });
    });

    // Reset Layout Margins button
    if (els.btnResetMargins) {
      els.btnResetMargins.addEventListener("click", function () {
        if (!state.isPluginComp) return;
        callHost("resetMargins").then(function (res) {
          if (!res.ok) {
            setStatus(res.message || "Gagal mereset margin.", "error");
            return;
          }
          applyAppStateSnapshot(res);
          setStatus(res.message, "success");
        });
      });
    }

    // Horizontal Tracking Guide Line toggle
    if (els.chkTrackingHLine) {
      els.chkTrackingHLine.addEventListener("change", function () {
        if (!state.isPluginComp) return;
        var enabled = !!els.chkTrackingHLine.checked;
        updateHLineStyleEnabled(enabled);
        callHost("setTrackingHLine", { enabled: enabled }).then(function (res) {
          if (!res.ok) {
            els.chkTrackingHLine.checked = !enabled;
            updateHLineStyleEnabled(!enabled);
            setStatus(res.message || "Gagal mengubah garis horizontal.", "error");
            return;
          }
          if (res.controls) applyControlValuesToUI(res.controls);
          setStatus(res.message, "success");
        });
      });
    }

    // Mode Visibility toggles (Line Draw, Bar Chart, Dot Moving)
    Array.prototype.forEach.call(els.visButtons, function (btn) {
      btn.addEventListener("click", function () {
        if (btn.disabled || !state.isPluginComp) return;
        var mode = btn.getAttribute("data-vis-mode");
        callHost("toggleModeVisibility", { mode: mode }).then(function (res) {
          if (!res.ok) {
            setStatus(res.message || "Gagal mengubah visibilitas mode.", "error");
            return;
          }
          applyAppStateSnapshot(res);
          setStatus(res.message, "idle");
        });
      });
    });

    // Font History dropdown selector
    if (els.fontHistorySelect) {
      els.fontHistorySelect.addEventListener("change", function () {
        var chosenFont = els.fontHistorySelect.value;
        if (!chosenFont) return;
        for (var i = 0; i < state.fontHistory.length; i++) {
          if (state.fontHistory[i].font === chosenFont) {
            state.sampledFont = state.fontHistory[i];
            state.fontLiveDetected = false;
            updateFontCardUI();
            setStatus("Font aktif: " + formatFontDisplayLabel(state.sampledFont), "idle");
            break;
          }
        }
      });
    }

    // Font target chips & Apply Font button
    Array.prototype.forEach.call(els.fontTargetChips, function (chip) {
      chip.addEventListener("click", function () {
        var key = chip.getAttribute("data-font-target");
        if (!key) return;
        state.fontTargets[key] = !state.fontTargets[key];
        chip.classList.toggle("active", !!state.fontTargets[key]);
        updateFontCardUI();
      });
    });

    if (els.btnApplyFont) {
      els.btnApplyFont.addEventListener("click", function () {
        if (!state.isPluginComp || !state.sampledFont || !state.sampledFont.font) return;
        setStatus("Menerapkan font " + state.sampledFont.font + "...", "working");
        callHost("applyFont", {
          font: state.sampledFont.font,
          targets: state.fontTargets
        }).then(function (res) {
          if (!res.ok) {
            setStatus(res.message || "Gagal menerapkan font.", "error");
            return;
          }
          applyAppStateSnapshot(res);
          setStatus(res.message, "success");
        });
      });
    }

    // Value Indikator visibility, alignment, and Fixed BG toggle
    if (els.chkIndVisible) {
      els.chkIndVisible.addEventListener("change", function () {
        if (!state.isPluginComp) return;
        var enabled = !!els.chkIndVisible.checked;
        callHost("toggleIndicatorVisibility", { enabled: enabled }).then(function (res) {
          if (!res.ok) {
            els.chkIndVisible.checked = !enabled;
            setStatus(res.message || "Gagal mengubah visibilitas Value Indikator.", "error");
            return;
          }
          applyAppStateSnapshot(res);
          setStatus(res.message, "idle");
        });
      });
    }

    Array.prototype.forEach.call(els.indAlignButtons, function (btn) {
      btn.addEventListener("click", function () {
        if (btn.disabled || !state.isPluginComp) return;
        var align = parseInt(btn.getAttribute("data-align"), 10);
        callHost("setIndicatorAlign", { align: align }).then(function (res) {
          if (!res.ok) {
            setStatus(res.message || "Gagal mengubah alignment.", "error");
            return;
          }
          applyAppStateSnapshot(res);
          setStatus(res.message, "idle");
        });
      });
    });

    if (els.chkIndFixedBg) {
      els.chkIndFixedBg.addEventListener("change", function () {
        if (!state.isPluginComp) return;
        commitControlValue("Indicator Fixed BG", "checkbox", !!els.chkIndFixedBg.checked);
      });
    }

    if (els.chkIndFollowLine) {
      els.chkIndFollowLine.addEventListener("change", function () {
        if (!state.isPluginComp) return;
        var enabled = !!els.chkIndFollowLine.checked;
        callHost("setIndicatorFollowLine", { enabled: enabled }).then(function (res) {
          if (!res.ok) {
            els.chkIndFollowLine.checked = !enabled;
            setStatus(res.message || "Gagal mengubah mode Ikut Line Chart.", "error");
            return;
          }
          applyAppStateSnapshot(res);
          setStatus(res.message, "success");
        });
      });
    }

    // Live Grid & Label X/Y Intro animation toggle
    if (els.chkLiveGridIntro) {
      els.chkLiveGridIntro.addEventListener("change", function () {
        if (!state.isPluginComp) return;
        var enabled = !!els.chkLiveGridIntro.checked;
        callHost("setGridIntroAnim", { enabled: enabled }).then(function (res) {
          if (!res.ok) {
            els.chkLiveGridIntro.checked = !enabled;
            setStatus(res.message || "Gagal mengubah Animasi Intro Grid & Label.", "error");
            return;
          }
          if (els.chkGridIntro) els.chkGridIntro.checked = enabled;
          if (res.durComp && els.durComp) els.durComp.value = String(res.durComp);
          updateTimingSummary();
          applyAppStateSnapshot(res);
          setStatus(res.message, "success");
        });
      });
    }

    // Fill Gradasi Line visibility toggle
    if (els.chkLineFill) {
      els.chkLineFill.addEventListener("change", function () {
        if (!state.isPluginComp) return;
        var enabled = !!els.chkLineFill.checked;
        callHost("setLineFill", { enabled: enabled }).then(function (res) {
          if (!res.ok) {
            els.chkLineFill.checked = !enabled;
            setStatus(res.message || "Gagal mengubah Fill Gradasi Line.", "error");
            return;
          }
          applyAppStateSnapshot(res);
          setStatus(res.message, "idle");
        });
      });
    }

    // High / Low Lines visibility & Dash toggle
    if (els.chkHighLow) {
      els.chkHighLow.addEventListener("change", function () {
        if (!state.isPluginComp) return;
        var enabled = !!els.chkHighLow.checked;
        callHost("setHighLowLines", { enabled: enabled }).then(function (res) {
          if (!res.ok) {
            els.chkHighLow.checked = !enabled;
            setStatus(res.message || "Gagal mengubah High/Low Lines.", "error");
            return;
          }
          applyAppStateSnapshot(res);
          setStatus(res.message, "idle");
        });
      });
    }

    if (els.chkHLDash) {
      els.chkHLDash.addEventListener("change", function () {
        if (!state.isPluginComp) return;
        commitControlValue("High-Low Dash", "checkbox", !!els.chkHLDash.checked);
      });
    }

    // Horizontal Tracking Guide Line Dash toggle
    if (els.chkHLineDash) {
      els.chkHLineDash.addEventListener("change", function () {
        if (!state.isPluginComp) return;
        commitControlValue("Tracking H-Line Dash", "checkbox", !!els.chkHLineDash.checked);
      });
    }

    // Callout Selisih: Style selector (U-Bracket / L-Shape), Format selector, Create & Clear buttons
    Array.prototype.forEach.call(els.calloutStyleButtons, function (btn) {
      btn.addEventListener("click", function () {
        Array.prototype.forEach.call(els.calloutStyleButtons, function (b) {
          b.classList.remove("active");
        });
        btn.classList.add("active");
        state.calloutStyle = btn.getAttribute("data-style") || "u-top";
      });
    });

    Array.prototype.forEach.call(els.calloutFormatButtons, function (btn) {
      btn.addEventListener("click", function () {
        Array.prototype.forEach.call(els.calloutFormatButtons, function (b) {
          b.classList.remove("active");
        });
        btn.classList.add("active");
        state.calloutFormat = btn.getAttribute("data-format") || "both";
        updateCalloutCardUI();
      });
    });

    if (els.btnCreateCallout) {
      els.btnCreateCallout.addEventListener("click", function () {
        if (!state.isPluginComp || !state.calloutState || !state.calloutState.ready || state.busy) return;
        setStatus("Membuat Callout Selisih...", "working");
        callHost("createCallout", {
          idxA: state.calloutState.idxA,
          idxB: state.calloutState.idxB,
          style: state.calloutStyle,
          format: state.calloutFormat,
          csvPath: state.csvPath,
          csvContent: state.csvPath ? "" : state.csvContent,
          valueColIndex: state.valueColIndex,
          maxRows: state.maxRows,
          maxXLabels: state.maxXLabels,
          prefix: els.valPrefix ? els.valPrefix.value : "",
          suffix: els.valSuffix ? els.valSuffix.value : "",
          decimals: state.decimals
        }).then(function (res) {
          if (!res.ok) {
            setStatus(res.message || "Gagal membuat Callout.", "error");
            return;
          }
          applyAppStateSnapshot(res);
          setStatus(res.message, "success");
        });
      });
    }

    if (els.btnClearCallouts) {
      els.btnClearCallouts.addEventListener("click", function () {
        if (!state.isPluginComp || state.busy) return;
        setStatus("Menghapus semua Callout...", "working");
        callHost("clearCallouts").then(function (res) {
          if (!res.ok) {
            setStatus(res.message || "Gagal menghapus Callout.", "error");
            return;
          }
          applyAppStateSnapshot(res);
          setStatus(res.message, "idle");
        });
      });
    }
  }

  // ── Event Bindings ──
  function bindEvents() {
    // Tab switching
    Array.prototype.forEach.call(els.tabButtons, function (btn) {
      btn.addEventListener("click", function () {
        var nextTab = btn.getAttribute("data-tab");
        switchTab(nextTab);
        if (nextTab === "control") {
          state.lastSyncTs = 0;
          syncOnPanelFocus();
        }
      });
    });

    if (els.chkGridIntro) {
      els.chkGridIntro.addEventListener("change", function () {
        updateTimingSummary();
      });
    }

    // Dropzone click & keyboard
    els.csvDropzone.addEventListener("click", browseCSV);
    els.csvDropzone.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        browseCSV();
      }
    });
    els.btnChangeCsv.addEventListener("click", browseCSV);
    if (els.csvMaxRows) {
      els.csvMaxRows.addEventListener("change", handleMaxRowsChange);
    }
    if (els.csvMaxXLabels) {
      els.csvMaxXLabels.addEventListener("change", handleMaxXLabelsChange);
    }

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

    // Aspect ratio presets (also updates locked aspectRatio)
    Array.prototype.forEach.call(els.presetButtons, function (btn) {
      btn.addEventListener("click", function () {
        var pw = parseInt(btn.getAttribute("data-w"), 10) || 1920;
        var ph = parseInt(btn.getAttribute("data-h"), 10) || 1080;
        els.compWidth.value = String(pw);
        els.compWidth.dataset.lastValid = String(pw);
        els.compHeight.value = String(ph);
        els.compHeight.dataset.lastValid = String(ph);
        state.aspectRatio = pw / ph;
        updateTimingSummary();
      });
    });

    // Chain Ratio Lock toggle
    if (els.btnLockRatio) {
      els.btnLockRatio.addEventListener("click", function () {
        state.lockRatio = !state.lockRatio;
        if (state.lockRatio) {
          var cw = resolveMathInput(els.compWidth);
          var ch = resolveMathInput(els.compHeight);
          if (!isNaN(cw) && !isNaN(ch) && ch > 0) {
            state.aspectRatio = cw / ch;
          }
        }
        updateRatioLockUI();
      });
    }

    // Bind AE-style math evaluation on Generator numeric fields (Enter / blur)
    [els.minY, els.maxY, els.durAnim, els.durComp, els.fps, els.compWidth, els.compHeight].forEach(function (input) {
      input.dataset.lastValid = input.value;

      function applyGenMath() {
        resolveMathInput(input);
        if (input === els.compWidth) {
          applyAspectRatioFrom("width");
          if (!state.lockRatio) {
            var w1 = evaluateMathExpr(els.compWidth.value);
            var h1 = evaluateMathExpr(els.compHeight.value);
            if (!isNaN(w1) && !isNaN(h1) && h1 > 0) state.aspectRatio = w1 / h1;
          }
        } else if (input === els.compHeight) {
          applyAspectRatioFrom("height");
          if (!state.lockRatio) {
            var w2 = evaluateMathExpr(els.compWidth.value);
            var h2 = evaluateMathExpr(els.compHeight.value);
            if (!isNaN(w2) && !isNaN(h2) && h2 > 0) state.aspectRatio = w2 / h2;
          }
        }
        updateTimingSummary();
      }

      input.addEventListener("focus", function () {
        input.dataset.lastValid = input.value;
      });
      input.addEventListener("keydown", function (e) {
        if (e.key === "Enter") {
          e.preventDefault();
          applyGenMath();
          input.blur();
        }
      });
      input.addEventListener("blur", applyGenMath);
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
    if (els.btnUpdateComp) {
      els.btnUpdateComp.addEventListener("click", handleUpdateComp);
    }
    els.compName.addEventListener("input", updateUpdateButtonState);
    els.btnValueIndikator.addEventListener("click", handleAddValueIndikator);
    Array.prototype.forEach.call(els.trackToggleButtons, function (btn) {
      btn.addEventListener("click", handleToggleTracking);
    });

    // Docked Daftar Komposisi Vertical Resizer
    bindDockResizer();

    // Live Controls (sliders, colors, Track X presets)
    bindLiveControls();

    // Undo / Redo buttons + keyboard shortcuts (Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, Ctrl/Cmd+Y)
    els.btnUndo.addEventListener("click", handleUndo);
    els.btnRedo.addEventListener("click", handleRedo);

    window.addEventListener("keydown", function (e) {
      var mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      var tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : "";
      var type = (e.target && e.target.type) ? e.target.type.toLowerCase() : "";
      // Let native text editing undo work when actively typing in text/number fields
      if (tag === "textarea" || (tag === "input" && (type === "text" || type === "number"))) {
        return;
      }

      var key = (e.key || "").toLowerCase();
      if (key === "z" && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if ((key === "z" && e.shiftKey) || key === "y") {
        e.preventDefault();
        handleRedo();
      }
    });

    // Theme changes from After Effects
    csInterface.addEventListener(CSInterface.THEME_COLOR_CHANGED_EVENT, syncHostTheme);

    // Active Comp detection ONLY when panel actually receives OS focus or click on non-interactive surface
    // (never fires while an AE modal dialog is waiting, and never wipes buttons mid-click!)
    window.addEventListener("focus", function () {
      scheduleFocusSync(160);
    });
    document.addEventListener("pointerdown", function (e) {
      pointerActive = true;
      var targetEl = e.target;
      var isInteractive =
        targetEl &&
        typeof targetEl.closest === "function" &&
        !!targetEl.closest("button, input, select, textarea, label, a, .comp-item, .callout-item");
      if (isInteractive) {
        cancelPendingFocusSync();
      } else {
        scheduleFocusSync(80);
      }
    }, true);
    window.addEventListener("pointerup", function () { pointerActive = false; }, true);
    window.addEventListener("pointercancel", function () { pointerActive = false; }, true);
  }

  // ── Vertical Resizer for Docked Daftar Komposisi Panel ──
  function bindDockResizer() {
    var DOCK_STORAGE_KEY = "csvtv_comp_dock_height";
    var DEFAULT_HEIGHT = 132;
    var MIN_HEIGHT = 76;

    function getMaxHeight() {
      var dockReserve = state.activeTab === "generator" ? 260 : 190;
      return Math.max(120, Math.min(Math.floor(window.innerHeight * 0.55), window.innerHeight - dockReserve));
    }

    function applyDockHeight(h, persist) {
      var clamped = Math.max(MIN_HEIGHT, Math.min(getMaxHeight(), Math.round(h)));
      els.compDock.style.height = clamped + "px";
      if (persist) {
        try { localStorage.setItem(DOCK_STORAGE_KEY, String(clamped)); } catch (e) {}
      }
    }

    // Restore saved height
    try {
      var saved = parseInt(localStorage.getItem(DOCK_STORAGE_KEY), 10);
      if (!isNaN(saved) && saved >= MIN_HEIGHT) {
        applyDockHeight(saved, false);
      }
    } catch (e) {}

    var resizing = false;
    var startY = 0;
    var startH = DEFAULT_HEIGHT;

    els.compDockResizer.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      resizing = true;
      startY = e.clientY;
      startH = els.compDock.getBoundingClientRect().height;
      els.compDockResizer.classList.add("is-resizing");
      document.body.style.cursor = "ns-resize";
      if (els.compDockResizer.setPointerCapture) {
        try { els.compDockResizer.setPointerCapture(e.pointerId); } catch (err) {}
      }
    });

    window.addEventListener("pointermove", function (e) {
      if (!resizing) return;
      var delta = startY - e.clientY;
      applyDockHeight(startH + delta, false);
    });

    function stopResize() {
      if (!resizing) return;
      resizing = false;
      els.compDockResizer.classList.remove("is-resizing");
      document.body.style.cursor = "";
      applyDockHeight(els.compDock.getBoundingClientRect().height, true);
    }

    window.addEventListener("pointerup", stopResize);
    window.addEventListener("pointercancel", stopResize);

    els.compDockResizer.addEventListener("dblclick", function () {
      applyDockHeight(DEFAULT_HEIGHT, true);
    });

    window.addEventListener("resize", function () {
      applyDockHeight(els.compDock.getBoundingClientRect().height, false);
    });
  }

  // ============================================================
  // CUSTOM AE-STYLE PRO COLOR PICKER (HSB, RGB, Eyedropper, HEX)
  // ============================================================
  var cpState = {
    open: false,
    item: null,
    initialHex: "#40c4ff",
    preSampleHex: null,
    h: 199,
    s: 75,
    b: 100,
    sampling: false,
    eyedropperProc: null
  };

  function clampNum(v, lo, hi) {
    if (isNaN(v)) return lo;
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function hexToRgbObj(hexStr) {
    var clean = String(hexStr || "").replace(/[^0-9a-fA-F]/g, "");
    if (clean.length === 3) {
      clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
    }
    if (clean.length < 6) return { r: 64, g: 196, b: 255 };
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16)
    };
  }

  function rgbObjToHex(r, g, b) {
    function to2(n) {
      var s = clampNum(Math.round(n), 0, 255).toString(16);
      return s.length < 2 ? "0" + s : s;
    }
    return "#" + to2(r) + to2(g) + to2(b);
  }

  function hsbToRgbObj(h, s, b) {
    var hh = ((h % 360) + 360) % 360;
    var ss = clampNum(s, 0, 100) / 100;
    var vv = clampNum(b, 0, 100) / 100;
    var c = vv * ss;
    var x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
    var m = vv - c;
    var r1 = 0, g1 = 0, b1 = 0;
    if (hh < 60) { r1 = c; g1 = x; b1 = 0; }
    else if (hh < 120) { r1 = x; g1 = c; b1 = 0; }
    else if (hh < 180) { r1 = 0; g1 = c; b1 = x; }
    else if (hh < 240) { r1 = 0; g1 = x; b1 = c; }
    else if (hh < 300) { r1 = x; g1 = 0; b1 = c; }
    else { r1 = c; g1 = 0; b1 = x; }
    return {
      r: Math.round((r1 + m) * 255),
      g: Math.round((g1 + m) * 255),
      b: Math.round((b1 + m) * 255)
    };
  }

  function rgbObjToHsb(r, g, b, fallbackH) {
    var rr = clampNum(r, 0, 255) / 255;
    var gg = clampNum(g, 0, 255) / 255;
    var bb = clampNum(b, 0, 255) / 255;
    var max = Math.max(rr, gg, bb);
    var min = Math.min(rr, gg, bb);
    var d = max - min;

    var h = fallbackH !== undefined ? fallbackH : 0;
    if (d > 1e-6) {
      if (max === rr) h = 60 * (((gg - bb) / d) % 6);
      else if (max === gg) h = 60 * (((bb - rr) / d) + 2);
      else h = 60 * (((rr - gg) / d) + 4);
      if (h < 0) h += 360;
    }
    var s = max === 0 ? 0 : (d / max) * 100;
    var v = max * 100;
    return { h: h, s: s, b: v };
  }

  // Parses clipboard or typed color string, automatically stripping '#' and whitespace.
  // Supports: #40C4FF, ##40c4ff, 40c4ff, 0x40c4ff, #4cf, #40c4ffff, rgb(64, 196, 255)
  function parseColorClipboardText(raw) {
    if (raw === null || raw === undefined) return { ok: false };
    var str = String(raw).trim();
    if (!str) return { ok: false };

    // Support rgb(r, g, b) or rgba(r, g, b, a)
    var rgbMatch = /^rgba?\s*\(\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})/i.exec(str);
    if (rgbMatch) {
      var hexFromRgb = rgbObjToHex(
        parseInt(rgbMatch[1], 10),
        parseInt(rgbMatch[2], 10),
        parseInt(rgbMatch[3], 10)
      );
      return {
        ok: true,
        hex: hexFromRgb,
        cleanHex: hexFromRgb.slice(1).toUpperCase(),
        strippedHash: false
      };
    }

    var hadHash = str.indexOf("#") !== -1;
    var cleaned = str
      .replace(/#/g, "")
      .replace(/^0x/i, "")
      .replace(/\s+/g, "");

    if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
      cleaned = cleaned[0] + cleaned[0] + cleaned[1] + cleaned[1] + cleaned[2] + cleaned[2];
    } else if (/^[0-9a-fA-F]{8}$/.test(cleaned)) {
      cleaned = cleaned.slice(0, 6);
    }

    if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) {
      return { ok: false, cleaned: cleaned, strippedHash: hadHash };
    }

    return {
      ok: true,
      hex: "#" + cleaned.toLowerCase(),
      cleanHex: cleaned.toUpperCase(),
      strippedHash: hadHash
    };
  }

  function setCpHint(msg, mode) {
    if (!els.cpHint) return;
    els.cpHint.textContent = msg || "Paste dengan atau tanpa # (otomatis dibersihkan)";
    els.cpHint.classList.toggle("is-ok", mode === "ok");
    els.cpHint.classList.toggle("is-err", mode === "err");
  }

  function renderProColorPicker(skipField) {
    var rgb = hsbToRgbObj(cpState.h, cpState.s, cpState.b);
    var hex = rgbObjToHex(rgb.r, rgb.g, rgb.b);
    var pureHueRgb = hsbToRgbObj(cpState.h, 100, 100);
    var pureHueHex = rgbObjToHex(pureHueRgb.r, pureHueRgb.g, pureHueRgb.b);

    if (els.cpSvArea) els.cpSvArea.style.backgroundColor = pureHueHex;
    if (els.cpSvThumb) {
      els.cpSvThumb.style.left = clampNum(cpState.s, 0, 100) + "%";
      els.cpSvThumb.style.top = (100 - clampNum(cpState.b, 0, 100)) + "%";
    }
    if (els.cpHueThumb) {
      els.cpHueThumb.style.top = (clampNum(cpState.h, 0, 360) / 360) * 100 + "%";
    }
    if (els.cpSwatchNew) {
      els.cpSwatchNew.style.backgroundColor = hex;
    }

    if (skipField !== "hsb") {
      if (els.cpH) els.cpH.value = String(Math.round(cpState.h) % 360);
      if (els.cpS) els.cpS.value = String(Math.round(cpState.s));
      if (els.cpB) els.cpB.value = String(Math.round(cpState.b));
    }
    if (skipField !== "rgb") {
      if (els.cpR) els.cpR.value = String(rgb.r);
      if (els.cpG) els.cpG.value = String(rgb.g);
      if (els.cpBlue) els.cpBlue.value = String(rgb.b);
    }
    if (skipField !== "hex" && els.cpHex) {
      els.cpHex.value = hex.slice(1).toUpperCase();
    }

    // Live swatch preview on the underlying Live Control tile (does NOT commit to AE until OK)
    if (cpState.item) {
      var swatch = document.getElementById(cpState.item.swatch);
      var hexEl = document.getElementById(cpState.item.hex);
      if (swatch) swatch.style.backgroundColor = hex;
      if (hexEl) hexEl.textContent = hex.toUpperCase();
    }
  }

  function setProColorFromHex(hexStr, skipField) {
    var rgb = hexToRgbObj(hexStr);
    var hsb = rgbObjToHsb(rgb.r, rgb.g, rgb.b, cpState.h);
    cpState.h = hsb.h;
    cpState.s = hsb.s;
    cpState.b = hsb.b;
    renderProColorPicker(skipField);
  }

  function stopWindowsEyedropper(restorePrev) {
    var prevHex = cpState.preSampleHex;
    cpState.preSampleHex = null;
    if (cpState.eyedropperProc) {
      try { cpState.eyedropperProc.kill(); } catch (e) {}
      cpState.eyedropperProc = null;
    }
    cpState.sampling = false;
    if (els.cpEyedropperBtn) els.cpEyedropperBtn.classList.remove("is-sampling");
    if (els.cpEyedropperLabel) els.cpEyedropperLabel.textContent = "Pipet";
    if (restorePrev && prevHex && cpState.open) {
      setProColorFromHex(prevHex);
    }
  }

  function openProColorPicker(item, label, currentHex) {
    if (!els.cpOverlay) return;
    stopWindowsEyedropper();
    state.isAdjustingControl = true;
    cpState.open = true;
    cpState.item = item;
    cpState.initialHex = (currentHex || "#40c4ff").toLowerCase();

    if (els.cpTitle) els.cpTitle.textContent = "Warna · " + (label || item.effect);
    if (els.cpSwatchOld) els.cpSwatchOld.style.backgroundColor = cpState.initialHex;

    setProColorFromHex(cpState.initialHex);
    setCpHint("Paste dengan atau tanpa # (otomatis dibersihkan)", "");
    els.cpOverlay.classList.remove("hidden");
  }

  function closeProColorPicker(applyChange) {
    if (!cpState.open) return;
    stopWindowsEyedropper();

    var item = cpState.item;
    var rgb = hsbToRgbObj(cpState.h, cpState.s, cpState.b);
    var finalHex = applyChange ? rgbObjToHex(rgb.r, rgb.g, rgb.b) : cpState.initialHex;

    cpState.open = false;
    cpState.item = null;
    state.isAdjustingControl = false;
    if (els.cpOverlay) els.cpOverlay.classList.add("hidden");

    if (item) {
      var prevHex = cpState.initialHex;
      var inp = document.getElementById(item.input);
      var swatch = document.getElementById(item.swatch);
      var hexEl = document.getElementById(item.hex);
      if (inp) inp.value = finalHex;
      if (swatch) swatch.style.backgroundColor = finalHex;
      if (hexEl) hexEl.textContent = finalHex.toUpperCase();

      if (applyChange) {
        commitControlValue(item.effect, "color", finalHex, function () {
          if (inp) inp.value = prevHex;
          if (swatch) swatch.style.backgroundColor = prevHex;
          if (hexEl) hexEl.textContent = prevHex.toUpperCase();
        });
      }
    }
  }

  function readClipboardTextUniversal() {
    if (navigator.clipboard && typeof navigator.clipboard.readText === "function") {
      return navigator.clipboard.readText().catch(function () {
        return readClipboardViaNode();
      });
    }
    return Promise.resolve(readClipboardViaNode());
  }

  function readClipboardViaNode() {
    try {
      if (typeof require === "function") {
        var cp = require("child_process");
        var out = cp.execFileSync(
          "powershell.exe",
          ["-NoProfile", "-Command", "Get-Clipboard -Raw"],
          { encoding: "utf8", windowsHide: true, timeout: 2500 }
        );
        return String(out || "");
      }
    } catch (e) {}
    return "";
  }

  function writeClipboardTextUniversal(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      return navigator.clipboard.writeText(text).catch(function () {
        fallbackCopyText(text);
      });
    }
    fallbackCopyText(text);
    return Promise.resolve();
  }

  function fallbackCopyText(text) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    } catch (e) {}
  }

  function startScreenEyedropper() {
    if (cpState.sampling) {
      stopWindowsEyedropper(true);
      setCpHint("Pipet dibatalkan.", "");
      return;
    }

    var rgbBefore = hsbToRgbObj(cpState.h, cpState.s, cpState.b);
    var hexBefore = rgbObjToHex(rgbBefore.r, rgbBefore.g, rgbBefore.b);
    cpState.preSampleHex = hexBefore;

    // Tier 1: Native Chromium EyeDropper API (if available)
    if (typeof window.EyeDropper === "function") {
      cpState.sampling = true;
      if (els.cpEyedropperBtn) els.cpEyedropperBtn.classList.add("is-sampling");
      if (els.cpEyedropperLabel) els.cpEyedropperLabel.textContent = "Pilih...";
      setCpHint("Klik warna di mana saja di layar / Viewer AE (Esc batal)", "");

      var dropper = new window.EyeDropper();
      dropper
        .open()
        .then(function (result) {
          stopWindowsEyedropper();
          if (result && result.sRGBHex) {
            setProColorFromHex(result.sRGBHex);
            setCpHint("Warna diambil: " + result.sRGBHex.toUpperCase(), "ok");
          }
        })
        .catch(function () {
          stopWindowsEyedropper();
          setCpHint("Pipet dibatalkan.", "");
        });
      return;
    }

    // Tier 2: Windows Native DPI-Aware Win32 Screen Pixel Picker via Node.js
    if (typeof require === "function") {
      try {
        var childProc = require("child_process");
        cpState.sampling = true;
        if (els.cpEyedropperBtn) els.cpEyedropperBtn.classList.add("is-sampling");
        if (els.cpEyedropperLabel) els.cpEyedropperLabel.textContent = "Klik Layar";
        setCpHint("Arahkan ke Viewer AE / layar lalu klik kiri (Esc batal)", "");

        var psScript = [
          "Add-Type @'",
          "using System;",
          "using System.Runtime.InteropServices;",
          "public class AEPixelPick {",
          "  [StructLayout(LayoutKind.Sequential)] public struct PT { public int X; public int Y; }",
          "  [DllImport(\"user32.dll\")] public static extern bool SetProcessDPIAware();",
          "  [DllImport(\"user32.dll\")] public static extern bool GetCursorPos(out PT pt);",
          "  [DllImport(\"user32.dll\")] public static extern short GetAsyncKeyState(int vKey);",
          "  [DllImport(\"user32.dll\")] public static extern IntPtr GetDC(IntPtr hWnd);",
          "  [DllImport(\"user32.dll\")] public static extern int ReleaseDC(IntPtr hWnd, IntPtr hDC);",
          "  [DllImport(\"gdi32.dll\")] public static extern uint GetPixel(IntPtr hdc, int x, int y);",
          "}",
          "'@",
          "[void][AEPixelPick]::SetProcessDPIAware()",
          "while (([AEPixelPick]::GetAsyncKeyState(0x01) -band 0x8000) -ne 0) { Start-Sleep -Milliseconds 15 }",
          "$lastHex = ''",
          "for ($t = 0; $t -lt 1800; $t++) {",
          "  if (([AEPixelPick]::GetAsyncKeyState(0x1B) -band 0x8000) -ne 0) { [Console]::WriteLine('CANCEL'); break }",
          "  $pt = New-Object AEPixelPick+PT",
          "  [void][AEPixelPick]::GetCursorPos([ref]$pt)",
          "  $dc = [AEPixelPick]::GetDC([IntPtr]::Zero)",
          "  $px = [AEPixelPick]::GetPixel($dc, $pt.X, $pt.Y)",
          "  [void][AEPixelPick]::ReleaseDC([IntPtr]::Zero, $dc)",
          "  $r = $px -band 0xFF; $g = ($px -shr 8) -band 0xFF; $b = ($px -shr 16) -band 0xFF",
          "  $hx = ('#{0:X2}{1:X2}{2:X2}' -f $r, $g, $b)",
          "  if (([AEPixelPick]::GetAsyncKeyState(0x01) -band 0x8000) -ne 0) { [Console]::WriteLine('PICK:' + $hx); break }",
          "  if ($hx -ne $lastHex) { $lastHex = $hx; [Console]::WriteLine('LIVE:' + $hx) }",
          "  Start-Sleep -Milliseconds 25",
          "}"
        ].join("\n");

        var encodedPs = Buffer.from(psScript, "utf16le").toString("base64");
        var proc = childProc.spawn(
          "powershell.exe",
          ["-NoProfile", "-STA", "-EncodedCommand", encodedPs],
          { windowsHide: true }
        );
        cpState.eyedropperProc = proc;

        var buf = "";
        var picked = false;
        proc.stdout.on("data", function (chunk) {
          buf += String(chunk || "");
          var lines = buf.split(/\r?\n/);
          buf = lines.pop() || "";
          lines.forEach(function (line) {
            var s = line.trim();
            if (s.indexOf("LIVE:#") === 0) {
              setProColorFromHex(s.slice(5));
            } else if (s.indexOf("PICK:#") === 0) {
              picked = true;
              var chosen = s.slice(5);
              stopWindowsEyedropper();
              setProColorFromHex(chosen);
              setCpHint("Warna diambil: " + chosen.toUpperCase(), "ok");
            } else if (s === "CANCEL") {
              stopWindowsEyedropper(true);
              setCpHint("Pipet dibatalkan.", "");
            }
          });
        });

        proc.on("close", function () {
          if (cpState.eyedropperProc === proc) {
            stopWindowsEyedropper(!picked);
          }
        });
        return;
      } catch (eNode) {
        stopWindowsEyedropper();
      }
    }

    setCpHint("Eyedropper tidak tersedia di mode preview browser.", "err");
  }

  function bindProColorPicker() {
    if (!els.cpOverlay) return;

    // 2D Saturation / Brightness Drag
    function updateSvFromEvent(e) {
      var rect = els.cpSvArea.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      var x = clampNum((e.clientX - rect.left) / rect.width, 0, 1);
      var y = clampNum((e.clientY - rect.top) / rect.height, 0, 1);
      cpState.s = x * 100;
      cpState.b = (1 - y) * 100;
      renderProColorPicker();
    }

    var draggingSv = false;
    els.cpSvArea.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      draggingSv = true;
      if (els.cpSvArea.setPointerCapture) {
        try { els.cpSvArea.setPointerCapture(e.pointerId); } catch (err) {}
      }
      updateSvFromEvent(e);
    });
    els.cpSvArea.addEventListener("pointermove", function (e) {
      if (!draggingSv) return;
      updateSvFromEvent(e);
    });
    function stopSvDrag() { draggingSv = false; }
    els.cpSvArea.addEventListener("pointerup", stopSvDrag);
    els.cpSvArea.addEventListener("pointercancel", stopSvDrag);

    // Vertical Hue Bar Drag
    function updateHueFromEvent(e) {
      var rect = els.cpHueBar.getBoundingClientRect();
      if (!rect.height) return;
      var y = clampNum((e.clientY - rect.top) / rect.height, 0, 1);
      cpState.h = y * 360;
      if (cpState.h >= 360) cpState.h = 359.99;
      renderProColorPicker();
    }

    var draggingHue = false;
    els.cpHueBar.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      draggingHue = true;
      if (els.cpHueBar.setPointerCapture) {
        try { els.cpHueBar.setPointerCapture(e.pointerId); } catch (err) {}
      }
      updateHueFromEvent(e);
    });
    els.cpHueBar.addEventListener("pointermove", function (e) {
      if (!draggingHue) return;
      updateHueFromEvent(e);
    });
    function stopHueDrag() { draggingHue = false; }
    els.cpHueBar.addEventListener("pointerup", stopHueDrag);
    els.cpHueBar.addEventListener("pointercancel", stopHueDrag);

    // Click "Asal" swatch to revert to original color
    if (els.cpSwatchOld) {
      els.cpSwatchOld.addEventListener("click", function () {
        setProColorFromHex(cpState.initialHex);
        setCpHint("Dikembalikan ke warna asal.", "");
      });
    }

    // Eyedropper button
    if (els.cpEyedropperBtn) {
      els.cpEyedropperBtn.addEventListener("click", startScreenEyedropper);
    }

    // HSB numeric inputs (with ArrowUp/ArrowDown nudging + AE math)
    function syncFromHsbInputs(commitFormat) {
      var hv = evaluateMathExpr(els.cpH.value);
      var sv = evaluateMathExpr(els.cpS.value);
      var bv = evaluateMathExpr(els.cpB.value);
      if (!isNaN(hv)) cpState.h = ((hv % 360) + 360) % 360;
      if (!isNaN(sv)) cpState.s = clampNum(sv, 0, 100);
      if (!isNaN(bv)) cpState.b = clampNum(bv, 0, 100);
      renderProColorPicker(commitFormat ? "" : "hsb");
    }

    [
      { el: els.cpH, min: 0, max: 359, wrap: true },
      { el: els.cpS, min: 0, max: 100, wrap: false },
      { el: els.cpB, min: 0, max: 100, wrap: false }
    ].forEach(function (cfg) {
      if (!cfg.el) return;
      cfg.el.addEventListener("input", function () { syncFromHsbInputs(false); });
      cfg.el.addEventListener("blur", function () { syncFromHsbInputs(true); });
      cfg.el.addEventListener("keydown", function (e) {
        if (e.key === "ArrowUp" || e.key === "ArrowDown") {
          e.preventDefault();
          var step = e.shiftKey ? 10 : 1;
          var cur = parseFloat(cfg.el.value) || 0;
          var next = cur + (e.key === "ArrowUp" ? step : -step);
          next = cfg.wrap ? ((next % 360) + 360) % 360 : clampNum(next, cfg.min, cfg.max);
          cfg.el.value = String(Math.round(next));
          syncFromHsbInputs(true);
        } else if (e.key === "Enter") {
          e.preventDefault();
          syncFromHsbInputs(true);
        }
      });
    });

    // RGB numeric inputs (with ArrowUp/ArrowDown nudging + AE math)
    function syncFromRgbInputs(commitFormat) {
      var rv = evaluateMathExpr(els.cpR.value);
      var gv = evaluateMathExpr(els.cpG.value);
      var bv = evaluateMathExpr(els.cpBlue.value);
      var curRgb = hsbToRgbObj(cpState.h, cpState.s, cpState.b);
      var nr = !isNaN(rv) ? clampNum(Math.round(rv), 0, 255) : curRgb.r;
      var ng = !isNaN(gv) ? clampNum(Math.round(gv), 0, 255) : curRgb.g;
      var nb = !isNaN(bv) ? clampNum(Math.round(bv), 0, 255) : curRgb.b;
      var hsb = rgbObjToHsb(nr, ng, nb, cpState.h);
      cpState.h = hsb.h;
      cpState.s = hsb.s;
      cpState.b = hsb.b;
      renderProColorPicker(commitFormat ? "" : "rgb");
    }

    [els.cpR, els.cpG, els.cpBlue].forEach(function (inp) {
      if (!inp) return;
      inp.addEventListener("input", function () { syncFromRgbInputs(false); });
      inp.addEventListener("blur", function () { syncFromRgbInputs(true); });
      inp.addEventListener("keydown", function (e) {
        if (e.key === "ArrowUp" || e.key === "ArrowDown") {
          e.preventDefault();
          var step = e.shiftKey ? 10 : 1;
          var cur = parseFloat(inp.value) || 0;
          inp.value = String(clampNum(Math.round(cur + (e.key === "ArrowUp" ? step : -step)), 0, 255));
          syncFromRgbInputs(true);
        } else if (e.key === "Enter") {
          e.preventDefault();
          syncFromRgbInputs(true);
        }
      });
    });

    // HEX input box with automatic '#' elimination on BOTH paste and typing
    if (els.cpHex) {
      els.cpHex.addEventListener("paste", function (e) {
        var rawClip = e.clipboardData ? e.clipboardData.getData("text") : "";
        if (!rawClip) return;
        e.preventDefault();
        var parsed = parseColorClipboardText(rawClip);
        if (parsed.ok) {
          els.cpHex.value = parsed.cleanHex;
          setProColorFromHex(parsed.hex, "hex");
          setCpHint(
            parsed.strippedHash
              ? "Kode ditempel: " + parsed.cleanHex + " (simbol # otomatis dihapus)"
              : "Kode ditempel: " + parsed.cleanHex,
            "ok"
          );
        } else {
          var cleanOnly = String(rawClip).replace(/#/g, "").replace(/\s+/g, "").toUpperCase().slice(0, 6);
          els.cpHex.value = cleanOnly;
          setCpHint("Format kode warna tidak valid.", "err");
        }
      });

      els.cpHex.addEventListener("input", function () {
        var raw = els.cpHex.value;
        var hadHash = raw.indexOf("#") !== -1;
        if (hadHash) {
          els.cpHex.value = raw.replace(/#/g, "");
        }
        var parsed = parseColorClipboardText(els.cpHex.value);
        if (parsed.ok) {
          if (els.cpHex.value.length >= 6) {
            els.cpHex.value = parsed.cleanHex;
          }
          setProColorFromHex(parsed.hex, "hex");
          setCpHint(
            hadHash ? "Simbol # otomatis dihapus (" + parsed.cleanHex + ")" : "HEX valid: #" + parsed.cleanHex,
            "ok"
          );
        }
      });

      els.cpHex.addEventListener("blur", function () {
        var parsed = parseColorClipboardText(els.cpHex.value);
        if (parsed.ok) {
          els.cpHex.value = parsed.cleanHex;
          setProColorFromHex(parsed.hex);
        } else {
          renderProColorPicker();
        }
      });

      els.cpHex.addEventListener("keydown", function (e) {
        if (e.key === "Enter") {
          e.preventDefault();
          var parsed = parseColorClipboardText(els.cpHex.value);
          if (parsed.ok) {
            els.cpHex.value = parsed.cleanHex;
            setProColorFromHex(parsed.hex);
            closeProColorPicker(true);
          } else {
            setCpHint("Masukkan 6 digit kode HEX yang valid.", "err");
          }
        }
      });
    }

    // Dedicated Paste Clipboard Button (auto-eliminates '#')
    if (els.cpPasteBtn) {
      els.cpPasteBtn.addEventListener("click", function () {
        readClipboardTextUniversal().then(function (clipText) {
          var parsed = parseColorClipboardText(clipText);
          if (!parsed.ok) {
            setCpHint("Clipboard tidak berisi kode warna HEX / RGB valid.", "err");
            return;
          }
          if (els.cpHex) els.cpHex.value = parsed.cleanHex;
          setProColorFromHex(parsed.hex);
          setCpHint(
            parsed.strippedHash
              ? "Ditempel: " + parsed.cleanHex + " (simbol # otomatis dihapus)"
              : "Ditempel dari clipboard: " + parsed.cleanHex,
            "ok"
          );
        });
      });
    }

    // Copy HEX Button
    if (els.cpCopyBtn) {
      els.cpCopyBtn.addEventListener("click", function () {
        var rgb = hsbToRgbObj(cpState.h, cpState.s, cpState.b);
        var clean = rgbObjToHex(rgb.r, rgb.g, rgb.b).slice(1).toUpperCase();
        writeClipboardTextUniversal(clean).then(function () {
          setCpHint("Disalin ke clipboard: " + clean, "ok");
        });
      });
    }

    // Footer & Backdrop Close Actions
    if (els.cpOkBtn) {
      els.cpOkBtn.addEventListener("click", function () {
        closeProColorPicker(true);
      });
    }
    if (els.cpCancelBtn) {
      els.cpCancelBtn.addEventListener("click", function () {
        closeProColorPicker(false);
      });
    }
    if (els.cpCloseBtn) {
      els.cpCloseBtn.addEventListener("click", function () {
        closeProColorPicker(false);
      });
    }
    els.cpOverlay.addEventListener("pointerdown", function (e) {
      if (e.target === els.cpOverlay) {
        closeProColorPicker(false);
      }
    });

    window.addEventListener("keydown", function (e) {
      if (!cpState.open) return;
      if (e.key === "Escape") {
        e.preventDefault();
        if (cpState.sampling) {
          stopWindowsEyedropper(true);
          setCpHint("Pipet dibatalkan.", "");
        } else {
          closeProColorPicker(false);
        }
      }
    });
  }

  // ── Init ──
  function init() {
    syncHostTheme();
    loadFontHistory();
    updateFontCardUI();
    updateRatioLockUI();
    updateTimingSummary();
    updateIndicatorPreview();
    updateTrackingUI(false);
    bindEvents();
    scheduleFocusSync(450);
  }

  init();
})();
