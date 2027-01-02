// ============================================================
// CSVTableVisualizer — After Effects CEP Host Engine (ExtendScript ES3)
// Precision Edition: Sub-pixel X-mapped sync, real BG ShapeLayer,
// multi-column CSV support, adaptive Y-axis precision & dynamic rebuild.
// ============================================================

$.global.CSVTableVisualizer = (function () {
  var ROOT_FOLDER_NAME = "CSV Visualizer";
  var HARD_MAX_ROWS = 1000;
  var AUTO_SKIP_THRESHOLD = 24;
  var MAX_AUTO_X_LABELS = 12;
  var MAX_MULTI_SERIES = 6;
  var CHART_INTRO_DUR = 0.8;
  var SERIES_PALETTE = [
    [64, 196, 255],   // Series 1: Cyan (#40C4FF)
    [255, 138, 76],   // Series 2: Coral Orange (#FF8A4C)
    [167, 139, 250],  // Series 3: Violet (#A78BFA)
    [52, 211, 153],   // Series 4: Emerald (#34D399)
    [244, 114, 182],  // Series 5: Rose (#F472B6)
    [251, 191, 36]    // Series 6: Amber (#FBBF24)
  ];
  var SERIES_PALETTE_HEX = ["#40c4ff", "#ff8a4c", "#a78bfa", "#34d399", "#f472b6", "#fbbf24"];
  var DEFAULT_FONT = "RobotoMono-Regular";

  function applyDefaultFontSafe(textDoc, preferredFont) {
    if (!textDoc) return;
    var targetFont = trimStr(preferredFont) || DEFAULT_FONT;
    if (!targetFont) return;
    try { textDoc.font = targetFont; } catch (e) {}
  }

  // ── ES3 STRING & JSON UTILITIES ──
  function trimStr(str) {
    if (str === null || str === undefined) return "";
    return String(str).replace(/^\s+|\s+$/g, "");
  }

  function escapeJSONString(str) {
    var s = String(str);
    var out = "";
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i);
      var code = s.charCodeAt(i);
      if (ch === '"') out += '\\"';
      else if (ch === "\\") out += "\\\\";
      else if (ch === "\b") out += "\\b";
      else if (ch === "\f") out += "\\f";
      else if (ch === "\n") out += "\\n";
      else if (ch === "\r") out += "\\r";
      else if (ch === "\t") out += "\\t";
      else if (code < 32) {
        var hexCode = code.toString(16);
        while (hexCode.length < 4) hexCode = "0" + hexCode;
        out += "\\u" + hexCode;
      } else {
        out += ch;
      }
    }
    return '"' + out + '"';
  }

  function stringifyJSON(val) {
    if (val === null || val === undefined) return "null";
    var t = typeof val;
    if (t === "boolean") return val ? "true" : "false";
    if (t === "number") return (isNaN(val) || !isFinite(val)) ? "null" : String(val);
    if (t === "string") return escapeJSONString(val);
    if (val instanceof Array) {
      var arrParts = [];
      for (var i = 0; i < val.length; i++) {
        arrParts.push(stringifyJSON(val[i]));
      }
      return "[" + arrParts.join(",") + "]";
    }
    if (t === "object") {
      var objParts = [];
      for (var k in val) {
        if (val.hasOwnProperty(k) && typeof val[k] !== "function" && val[k] !== undefined) {
          objParts.push(escapeJSONString(k) + ":" + stringifyJSON(val[k]));
        }
      }
      return "{" + objParts.join(",") + "}";
    }
    return "null";
  }

  function parseJSON(text) {
    var src = String(text);
    var idx = 0;
    var len = src.length;

    function skipWS() {
      while (idx < len) {
        var c = src.charAt(idx);
        if (c === " " || c === "\t" || c === "\n" || c === "\r") idx++;
        else break;
      }
    }

    function parseValue() {
      skipWS();
      if (idx >= len) throw new Error("Unexpected end of JSON");
      var c = src.charAt(idx);
      if (c === "{") return parseObject();
      if (c === "[") return parseArray();
      if (c === '"') return parseString();
      if (c === "t") { idx += 4; return true; }
      if (c === "f") { idx += 5; return false; }
      if (c === "n") { idx += 4; return null; }
      return parseNumber();
    }

    function parseObject() {
      var obj = {};
      idx++;
      skipWS();
      if (src.charAt(idx) === "}") { idx++; return obj; }
      while (idx < len) {
        skipWS();
        var key = parseString();
        skipWS();
        if (src.charAt(idx) !== ":") throw new Error("Expected ':' in JSON");
        idx++;
        obj[key] = parseValue();
        skipWS();
        var ch = src.charAt(idx);
        if (ch === "}") { idx++; return obj; }
        if (ch === ",") { idx++; continue; }
        throw new Error("Expected ',' or '}' in JSON");
      }
      throw new Error("Unterminated JSON object");
    }

    function parseArray() {
      var arr = [];
      idx++;
      skipWS();
      if (src.charAt(idx) === "]") { idx++; return arr; }
      while (idx < len) {
        arr.push(parseValue());
        skipWS();
        var ch = src.charAt(idx);
        if (ch === "]") { idx++; return arr; }
        if (ch === ",") { idx++; continue; }
        throw new Error("Expected ',' or ']' in JSON");
      }
      throw new Error("Unterminated JSON array");
    }

    function parseString() {
      idx++;
      var out = "";
      while (idx < len) {
        var ch = src.charAt(idx++);
        if (ch === '"') return out;
        if (ch === "\\") {
          var esc = src.charAt(idx++);
          if (esc === '"') out += '"';
          else if (esc === "\\") out += "\\";
          else if (esc === "/") out += "/";
          else if (esc === "b") out += "\b";
          else if (esc === "f") out += "\f";
          else if (esc === "n") out += "\n";
          else if (esc === "r") out += "\r";
          else if (esc === "t") out += "\t";
          else if (esc === "u") {
            var hexDigits = src.substr(idx, 4);
            idx += 4;
            out += String.fromCharCode(parseInt(hexDigits, 16));
          } else {
            out += esc;
          }
        } else {
          out += ch;
        }
      }
      throw new Error("Unterminated JSON string");
    }

    function parseNumber() {
      var start = idx;
      while (idx < len) {
        var c = src.charAt(idx);
        if ("0123456789+-eE.".indexOf(c) !== -1) idx++;
        else break;
      }
      var num = parseFloat(src.slice(start, idx));
      if (isNaN(num)) throw new Error("Invalid number in JSON");
      return num;
    }

    return parseValue();
  }

  function decodePayload(encoded) {
    if (!encoded) return {};
    return parseJSON(decodeURIComponent(encoded));
  }

  // ── SINGLE SOURCE OF TRUTH: CHART LAYOUT METRICS ──
  function getLayoutMetrics(comp) {
    var w = comp.width;
    var h = comp.height;
    var padX = Math.min(120, Math.max(64, Math.round(w * 0.115)));
    var padY = Math.min(120, Math.max(72, Math.round(h * 0.115)));
    var chartMarginX = Math.min(40, Math.max(16, Math.round((w - padX * 2) * 0.04)));
    var gridW = w - padX * 2;
    var chartW = Math.max(20, gridW - chartMarginX * 2);
    var chartH = Math.max(20, h - padY * 2);
    var anchorX = w / 2;
    var anchorY = h / 2;
    var xStartAbs = padX + chartMarginX;
    var xEndAbs = xStartAbs + chartW;

    return {
      w: w,
      h: h,
      padX: padX,
      padY: padY,
      chartMarginX: chartMarginX,
      gridW: gridW,
      chartW: chartW,
      chartH: chartH,
      anchorX: anchorX,
      anchorY: anchorY,
      xStartAbs: xStartAbs,
      xEndAbs: xEndAbs,
      xStartLocal: xStartAbs - anchorX,
      xEndLocal: xEndAbs - anchorX,
      yBaseAbs: h - padY,
      yLabelX: Math.max(40, padX - 24)
    };
  }

  // ── UTILITAS FOLDER ──
  function getOrCreateFolder(folderName, parentFolder) {
    if (!parentFolder) parentFolder = app.project.rootFolder;
    for (var i = 1; i <= parentFolder.numItems; i++) {
      if (parentFolder.item(i) instanceof FolderItem && parentFolder.item(i).name === folderName) {
        return parentFolder.item(i);
      }
    }
    return parentFolder.items.addFolder(folderName);
  }

  // ── UTILITAS CSV PARSER (MULTI-COLUMN AWARE) ──
  function splitCSVLine(line, delimiter) {
    var cols = [];
    var current = "";
    var inQuotes = false;
    for (var c = 0; c < line.length; c++) {
      var charStr = line.charAt(c);
      if (charStr === '"') {
        if (inQuotes && c + 1 < line.length && line.charAt(c + 1) === '"') {
          current += '"';
          c++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (charStr === delimiter && !inQuotes) {
        cols.push(current);
        current = "";
      } else {
        current += charStr;
      }
    }
    cols.push(current);
    return cols;
  }

  function parseNumericString(raw) {
    if (raw === null || raw === undefined) return NaN;
    var rawNilai = trimStr(raw).replace(/[^0-9.,\-+]/g, "");
    if (!rawNilai) return NaN;

    var lastDot = rawNilai.lastIndexOf(".");
    var lastComma = rawNilai.lastIndexOf(",");

    if (lastComma !== -1 && lastDot !== -1) {
      if (lastComma > lastDot) {
        rawNilai = rawNilai.replace(/\./g, "").replace(/,/g, ".");
      } else {
        rawNilai = rawNilai.replace(/,/g, "");
      }
    } else if (lastComma !== -1) {
      if (rawNilai.indexOf(",") !== lastComma) {
        rawNilai = rawNilai.replace(/,/g, "");
      } else {
        var cParts = rawNilai.split(",");
        if (cParts[cParts.length - 1].length === 3 && cParts[0].replace(/[^0-9]/g, "").length >= 1) {
          // Ambiguous US thousand separator vs 3-decimal comma:
          // Keep comma-as-decimal unless integer part has no leading zero and <= 3 digits?
          // Preserve v30 behavior: single comma -> decimal unless clearly grouped (e.g. 15,780)
          // Wait: in Indonesia single comma is decimal (12,500 or 12,5). Keep consistent with v30:
          rawNilai = rawNilai.replace(/,/g, ".");
        } else {
          rawNilai = rawNilai.replace(/,/g, ".");
        }
      }
    } else if (lastDot !== -1) {
      if (rawNilai.indexOf(".") !== lastDot) {
        rawNilai = rawNilai.replace(/\./g, "");
      } else {
        var dParts = rawNilai.split(".");
        if (dParts[dParts.length - 1].length === 3 && dParts[0].replace(/[^0-9]/g, "") !== "0") {
          rawNilai = rawNilai.replace(/\./g, "");
        }
      }
    }

    return parseFloat(rawNilai);
  }

  // Compute evenly spaced indices with first & last always included and end-collision guard
  function computeSampleIndices(totalCount, maxItems) {
    var indices = [];
    if (totalCount <= 0) return indices;
    if (totalCount <= maxItems) {
      for (var i = 0; i < totalCount; i++) indices.push(i);
      return indices;
    }

    var step = Math.ceil((totalCount - 1) / Math.max(1, maxItems - 1));
    for (var idx = 0; idx < totalCount - 1; idx += step) {
      indices.push(idx);
    }

    var lastIdx = totalCount - 1;
    if (indices.length > 0) {
      var prev = indices[indices.length - 1];
      // Prevent crowding right before the final label
      if (lastIdx - prev < step * 0.55) {
        indices[indices.length - 1] = lastIdx;
      } else {
        indices.push(lastIdx);
      }
    } else {
      indices.push(lastIdx);
    }
    return indices;
  }

  function resolveEffectiveMaxRows(requestedMax) {
    if (requestedMax === undefined || requestedMax === null || requestedMax === "") {
      return HARD_MAX_ROWS;
    }
    var n = parseInt(requestedMax, 10);
    if (isNaN(n) || n <= 0) return HARD_MAX_ROWS;
    return Math.max(2, Math.min(HARD_MAX_ROWS, n));
  }

  function resolveMaxXLabels(requested) {
    var n = parseInt(requested, 10);
    if (isNaN(n) || n < 2) return MAX_AUTO_X_LABELS;
    return Math.max(2, Math.min(48, n));
  }

  function getXAxisIndices(totalCount, maxXLabels) {
    var effectiveMaxX = resolveMaxXLabels(maxXLabels);
    return totalCount > AUTO_SKIP_THRESHOLD
      ? computeSampleIndices(totalCount, effectiveMaxX)
      : computeSampleIndices(totalCount, totalCount);
  }

  function normalizeColIndices(requestedColIndices, fallbackColIdx, headerCount) {
    var raw = [];
    if (requestedColIndices && typeof requestedColIndices === "object" && requestedColIndices.length > 0) {
      for (var i = 0; i < requestedColIndices.length; i++) raw.push(requestedColIndices[i]);
    } else if (typeof requestedColIndices === "string" && trimStr(requestedColIndices)) {
      var parts = requestedColIndices.split(",");
      for (var j = 0; j < parts.length; j++) raw.push(parts[j]);
    } else if (fallbackColIdx !== undefined && fallbackColIdx !== null) {
      raw.push(fallbackColIdx);
    }

    var out = [];
    var seen = {};
    var maxCol = headerCount > 1 ? (headerCount - 1) : 1;
    for (var k = 0; k < raw.length; k++) {
      var n = parseInt(raw[k], 10);
      if (isNaN(n) || n < 1) continue;
      if (n > maxCol) continue;
      if (!seen[String(n)]) {
        seen[String(n)] = true;
        out.push(n);
        if (out.length >= MAX_MULTI_SERIES) break;
      }
    }
    if (out.length === 0) out.push(1);
    return out;
  }

  function parseCSVMulti(text, requestedColIndices, requestedMaxRows, requestedMaxXLabels) {
    if (!text) {
      return {
        data: [], series: [], headers: [], valueColIndex: 1, valueColIndices: [1],
        totalRows: 0, maxRows: HARD_MAX_ROWS, truncated: false,
        autoSkipActive: false, xLabelCount: 0, maxXLabels: MAX_AUTO_X_LABELS,
        globalMin: null, globalMax: null
      };
    }

    text = String(text).replace(/^\uFEFF/, "");
    var lines = text.split(/\r?\n/);

    var headerIdx = -1;
    for (var h = 0; h < lines.length; h++) {
      if (trimStr(lines[h])) {
        headerIdx = h;
        break;
      }
    }
    if (headerIdx === -1) {
      return {
        data: [], series: [], headers: [], valueColIndex: 1, valueColIndices: [1],
        totalRows: 0, maxRows: HARD_MAX_ROWS, truncated: false,
        autoSkipActive: false, xLabelCount: 0, maxXLabels: MAX_AUTO_X_LABELS,
        globalMin: null, globalMax: null
      };
    }

    var headerLine = trimStr(lines[headerIdx]);
    var delimiter = headerLine.indexOf(";") !== -1 ? ";" : ",";
    var rawHeaders = splitCSVLine(headerLine, delimiter);
    var headers = [];
    for (var hi = 0; hi < rawHeaders.length; hi++) {
      headers.push(trimStr(rawHeaders[hi]) || ("Kolom " + (hi + 1)));
    }

    var headerCount = headers.length;
    var colIndices = normalizeColIndices(requestedColIndices, 1, headerCount);
    var effectiveMax = resolveEffectiveMaxRows(requestedMaxRows);
    var effectiveMaxX = resolveMaxXLabels(requestedMaxXLabels);

    var seriesList = [];
    for (var s = 0; s < colIndices.length; s++) {
      var ci = colIndices[s];
      seriesList.push({
        colIndex: ci,
        name: headers[ci] || ("Series " + (s + 1)),
        data: []
      });
    }

    var totalValid = 0;
    var globalMin = null;
    var globalMax = null;

    for (var i = headerIdx + 1; i < lines.length; i++) {
      var line = trimStr(lines[i]);
      if (!line) continue;

      var cols = splitCSVLine(line, delimiter);
      if (cols.length < 2) continue;

      var tanggal = trimStr(cols[0]);
      var rowVals = [];
      var allValid = true;

      for (var si = 0; si < colIndices.length; si++) {
        var colIdx = colIndices[si];
        var rawValStr = "";
        if (headerCount <= 2 && cols.length > 2 && colIndices.length === 1) {
          rawValStr = cols.slice(1).join(delimiter);
        } else {
          rawValStr = colIdx < cols.length ? cols[colIdx] : "";
        }
        var num = parseNumericString(rawValStr);
        if (isNaN(num)) {
          allValid = false;
          break;
        }
        rowVals.push(num);
      }

      if (allValid) {
        totalValid++;
        if (seriesList[0].data.length < effectiveMax) {
          for (var sj = 0; sj < seriesList.length; sj++) {
            var v = rowVals[sj];
            seriesList[sj].data.push({ tanggal: tanggal, nilai: v });
            if (globalMin === null || v < globalMin) globalMin = v;
            if (globalMax === null || v > globalMax) globalMax = v;
          }
        }
      }
    }

    var primaryData = seriesList[0].data;
    var xIndices = getXAxisIndices(primaryData.length, effectiveMaxX);

    return {
      data: primaryData,
      series: seriesList,
      headers: headers,
      valueColIndex: colIndices[0],
      valueColIndices: colIndices,
      totalRows: totalValid,
      maxRows: effectiveMax,
      maxXLabels: effectiveMaxX,
      truncated: totalValid > primaryData.length,
      autoSkipActive: primaryData.length > AUTO_SKIP_THRESHOLD,
      xLabelCount: xIndices.length,
      globalMin: globalMin,
      globalMax: globalMax
    };
  }

  function parseCSV(text, requestedColIdx, requestedMaxRows, requestedMaxXLabels) {
    if (!text) {
      return {
        data: [], headers: [], valueColIndex: 1,
        totalRows: 0, maxRows: HARD_MAX_ROWS, truncated: false,
        autoSkipActive: false, xLabelCount: 0, maxXLabels: MAX_AUTO_X_LABELS
      };
    }

    text = String(text).replace(/^\uFEFF/, "");
    var lines = text.split(/\r?\n/);

    // Find first non-empty line as header
    var headerIdx = -1;
    for (var h = 0; h < lines.length; h++) {
      if (trimStr(lines[h])) {
        headerIdx = h;
        break;
      }
    }
    if (headerIdx === -1) {
      return {
        data: [], headers: [], valueColIndex: 1,
        totalRows: 0, maxRows: HARD_MAX_ROWS, truncated: false,
        autoSkipActive: false, xLabelCount: 0, maxXLabels: MAX_AUTO_X_LABELS
      };
    }

    var headerLine = trimStr(lines[headerIdx]);
    var delimiter = headerLine.indexOf(";") !== -1 ? ";" : ",";
    var rawHeaders = splitCSVLine(headerLine, delimiter);
    var headers = [];
    for (var hi = 0; hi < rawHeaders.length; hi++) {
      headers.push(trimStr(rawHeaders[hi]) || ("Kolom " + (hi + 1)));
    }

    var headerCount = headers.length;
    var valCol = parseInt(requestedColIdx, 10);
    if (isNaN(valCol) || valCol < 1) valCol = 1;
    if (headerCount > 1 && valCol >= headerCount) valCol = 1;

    var effectiveMax = resolveEffectiveMaxRows(requestedMaxRows);
    var effectiveMaxX = resolveMaxXLabels(requestedMaxXLabels);
    var data = [];
    var totalValid = 0;

    for (var i = headerIdx + 1; i < lines.length; i++) {
      var line = trimStr(lines[i]);
      if (!line) continue;

      var cols = splitCSVLine(line, delimiter);
      if (cols.length < 2) continue;

      var tanggal = trimStr(cols[0]);
      var rawValStr = "";

      if (headerCount <= 2 && cols.length > 2) {
        rawValStr = cols.slice(1).join(delimiter);
      } else {
        rawValStr = valCol < cols.length ? cols[valCol] : cols[1];
      }

      var nilai = parseNumericString(rawValStr);
      if (!isNaN(nilai)) {
        totalValid++;
        if (data.length < effectiveMax) {
          data.push({ tanggal: tanggal, nilai: nilai });
        }
      }
    }

    var xIndices = getXAxisIndices(data.length, effectiveMaxX);

    return {
      data: data,
      headers: headers,
      valueColIndex: valCol,
      totalRows: totalValid,
      maxRows: effectiveMax,
      maxXLabels: effectiveMaxX,
      truncated: totalValid > data.length,
      autoSkipActive: data.length > AUTO_SKIP_THRESHOLD,
      xLabelCount: xIndices.length
    };
  }

  function readCSVText(csvPath, fallbackContent) {
    if (csvPath) {
      var csvFile = new File(csvPath);
      if (csvFile.exists) {
        csvFile.encoding = "UTF-8";
        csvFile.open("r");
        var content = csvFile.read();
        csvFile.close();
        return content;
      }
    }
    if (fallbackContent && String(fallbackContent).length > 0) {
      return String(fallbackContent);
    }
    return null;
  }

  function hex(r, g, b) {
    return [r / 255, g / 255, b / 255, 1];
  }

  function clamp01(v) {
    if (isNaN(v)) return 0;
    return v < 0 ? 0 : (v > 1 ? 1 : v);
  }

  function rgbaToHex(rgba) {
    if (!rgba || rgba.length < 3) return "#ffffff";
    function toByteHex(f) {
      var n = Math.round(clamp01(f) * 255);
      var s = n.toString(16);
      return s.length < 2 ? "0" + s : s;
    }
    return "#" + toByteHex(rgba[0]) + toByteHex(rgba[1]) + toByteHex(rgba[2]);
  }

  function hexToRgba(hexStr) {
    var s = trimStr(hexStr).replace(/^#/, "");
    if (s.length === 3) {
      s = s.charAt(0) + s.charAt(0) + s.charAt(1) + s.charAt(1) + s.charAt(2) + s.charAt(2);
    }
    if (s.length !== 6) return [1, 1, 1, 1];
    var r = parseInt(s.substr(0, 2), 16) / 255;
    var g = parseInt(s.substr(2, 2), 16) / 255;
    var b = parseInt(s.substr(4, 2), 16) / 255;
    return [clamp01(r), clamp01(g), clamp01(b), 1];
  }

  var PLUGIN_EXACT_LAYERS = {
    Control: true,
    Background: true,
    Chart_Title: true,
    Grid_Lines: true,
    Baseline: true,
    Tracking_HLine: true,
    Tracking_Guide_9x16: true,
    Chart_Mover: true,
    High_Line: true,
    Low_Line: true,
    High_Label: true,
    Low_Label: true,
    Value_Indikator: true,
    Value_Indikator_BG: true,
    Chart_Legend_Swatches: true,
    XLabel_Group_Marker: true
  };

  var PLUGIN_LAYER_PREFIXES = [
    "Line_Chart",
    "Line_Fill",
    "Bar_",
    "Dot_Cursor",
    "Trail_",
    "XLabel_",
    "YLabel_",
    "Legend_Label_",
    "Callout_",
    "Grid_Line_",
    "Grid_VLine_"
  ];

  function isPluginManagedLayerName(name) {
    if (!name) return false;
    if (PLUGIN_EXACT_LAYERS.hasOwnProperty(name)) return true;
    for (var i = 0; i < PLUGIN_LAYER_PREFIXES.length; i++) {
      if (name.indexOf(PLUGIN_LAYER_PREFIXES[i]) === 0) return true;
    }
    return false;
  }

  function syncLayerDurationsToComp(comp, targetDur, prevDur) {
    if (!comp) return;
    var dur = (typeof targetDur === "number" && !isNaN(targetDur) && targetDur > 0) ? targetDur : comp.duration;
    if (isNaN(dur) || dur <= 0) return;

    for (var i = 1; i <= comp.numLayers; i++) {
      var lyr = comp.layer(i);
      if (!lyr || !isPluginManagedLayerName(lyr.name)) continue;
      var wasLocked = false;
      try {
        wasLocked = !!lyr.locked;
        if (wasLocked) lyr.locked = false;
      } catch (eU) {}
      try {
        if (typeof lyr.inPoint === "number" && lyr.inPoint > 0) {
          lyr.inPoint = 0;
        }
        lyr.outPoint = dur;
      } catch (eDur) {}
      if (wasLocked) {
        try { lyr.locked = true; } catch (eR) {}
      }
    }

    try {
      if (
        typeof comp.workAreaStart === "number" &&
        typeof comp.workAreaDuration === "number" &&
        comp.workAreaStart <= 0.001 &&
        ((typeof prevDur === "number" && !isNaN(prevDur) && Math.abs(comp.workAreaDuration - prevDur) <= 0.05) ||
          comp.workAreaDuration > dur)
      ) {
        comp.workAreaDuration = dur;
      }
    } catch (eWA) {}
  }

  function getOrCreateComp(name, w, h, dur, fps) {
    var proj = app.project;
    for (var i = 1; i <= proj.numItems; i++) {
      if (proj.item(i) instanceof CompItem && proj.item(i).name === name) {
        var existing = proj.item(i);
        var prevDur = existing.duration;
        existing.width = w;
        existing.height = h;
        existing.duration = dur;
        existing.frameRate = fps;
        syncLayerDurationsToComp(existing, dur, prevDur);
        return existing;
      }
    }
    return proj.items.addComp(name, w, h, 1, dur, fps);
  }

  function findCompByName(name) {
    var proj = app.project;
    if (!proj) return null;
    for (var i = 1; i <= proj.numItems; i++) {
      if (proj.item(i) instanceof CompItem && proj.item(i).name === name) {
        return proj.item(i);
      }
    }
    return null;
  }

  function layerExists(comp, name) {
    for (var i = 1; i <= comp.numLayers; i++) {
      if (comp.layer(i).name === name) return true;
    }
    return false;
  }

  function hasLayerWithPrefix(comp, prefix) {
    for (var i = 1; i <= comp.numLayers; i++) {
      if (comp.layer(i).name.indexOf(prefix) === 0) return true;
    }
    return false;
  }

  function readBuildMeta(ctrlLayer) {
    try {
      if (ctrlLayer && ctrlLayer.comment && ctrlLayer.comment.indexOf("{") === 0) {
        var parsed = parseJSON(ctrlLayer.comment);
        if (parsed && typeof parsed === "object") return parsed;
      }
    } catch (e) {}
    return {};
  }

  function writeBuildMeta(ctrlLayer, meta) {
    try {
      if (ctrlLayer) ctrlLayer.comment = stringifyJSON(meta);
    } catch (e) {}
  }

  // Resolve target plugin composition:
  // 1) Active comp directly if it contains a Control layer
  // 2) Selected precomp layer's source CompItem if EXACTLY ONE plugin precomp layer is selected
  // 3) Disconnected (null) if 0 or 2+ plugin precomp layers are selected
  function resolveTargetComp() {
    var actC = app.project ? app.project.activeItem : null;
    if (!actC || !(actC instanceof CompItem)) {
      return { comp: null, source: "none", activeCompName: "", multiSelected: false };
    }

    if (layerExists(actC, "Control")) {
      return {
        comp: actC,
        source: "comp",
        activeCompName: actC.name,
        multiSelected: false
      };
    }

    var matched = [];
    var selLayers = actC.selectedLayers;
    if (selLayers && selLayers.length > 0) {
      for (var i = 0; i < selLayers.length; i++) {
        var lyr = selLayers[i];
        try {
          if (lyr && lyr.source && lyr.source instanceof CompItem && layerExists(lyr.source, "Control")) {
            matched.push(lyr.source);
          }
        } catch (e) {}
      }
    }

    if (matched.length === 1) {
      return {
        comp: matched[0],
        source: "layer",
        activeCompName: matched[0].name,
        multiSelected: false
      };
    }

    return {
      comp: null,
      source: matched.length > 1 ? "multi" : "none",
      activeCompName: actC.name,
      multiSelected: matched.length > 1
    };
  }

  function detectSelectedTextFont() {
    try {
      var actC = app.project ? app.project.activeItem : null;
      if (!actC || !(actC instanceof CompItem)) return null;
      var selLayers = actC.selectedLayers;
      if (!selLayers || selLayers.length === 0) return null;

      for (var i = 0; i < selLayers.length; i++) {
        var lyr = selLayers[i];
        try {
          var srcText = lyr.property("Source Text");
          if (srcText) {
            var td = srcText.value;
            if (td && td.font) {
              return {
                layerName: lyr.name,
                font: String(td.font),
                fontFamily: td.fontFamily ? String(td.fontFamily) : String(td.font),
                fontStyle: td.fontStyle ? String(td.fontStyle) : ""
              };
            }
          }
        } catch (e) {}
      }
    } catch (err) {}
    return null;
  }

  function readChartVisibility(comp) {
    if (!comp) {
      return {
        hasLine: false, lineVisible: false,
        hasBar: false, barVisible: false,
        hasDot: false, dotVisible: false
      };
    }

    var hasLine = false, lineVisible = false;
    var hasBar = false, barVisible = false;
    var hasDot = false, dotVisible = false;

    for (var i = 1; i <= comp.numLayers; i++) {
      var lyr = comp.layer(i);
      var n = lyr.name;
      if (n.indexOf("Line_Chart") === 0) {
        hasLine = true;
        if (lyr.enabled) lineVisible = true;
      } else if (n.indexOf("Bar_") === 0) {
        hasBar = true;
        if (lyr.enabled) barVisible = true;
      } else if (n.indexOf("Dot_Cursor") === 0 || n.indexOf("Trail_") === 0) {
        hasDot = true;
        if (lyr.enabled) dotVisible = true;
      }
    }

    return {
      hasLine: hasLine, lineVisible: lineVisible,
      hasBar: hasBar, barVisible: barVisible,
      hasDot: hasDot, dotVisible: dotVisible
    };
  }

  function getChartStartTime(comp, meta) {
    if (meta && typeof meta.chartStart === "number" && !isNaN(meta.chartStart) && meta.chartStart >= 0) {
      return meta.chartStart;
    }
    try {
      if (comp && layerExists(comp, "Line_Chart")) {
        var endProp = comp
          .layer("Line_Chart")
          .property("Contents")
          .property("Line")
          .property("Contents")
          .property("ADBE Vector Filter - Trim")
          .property("End");
        if (endProp && endProp.numKeys >= 2) {
          var t1 = endProp.keyTime(1);
          if (typeof t1 === "number" && !isNaN(t1) && t1 >= 0) return t1;
        }
      }
    } catch (e) {}
    return 0;
  }

  function getChartAnimDuration(comp, meta) {
    if (meta && typeof meta.durAnim === "number" && !isNaN(meta.durAnim) && meta.durAnim > 0) {
      return meta.durAnim;
    }
    try {
      if (comp && layerExists(comp, "Line_Chart")) {
        var endProp = comp
          .layer("Line_Chart")
          .property("Contents")
          .property("Line")
          .property("Contents")
          .property("ADBE Vector Filter - Trim")
          .property("End");
        if (endProp && endProp.numKeys >= 2) {
          var t1 = endProp.keyTime(1);
          var t2 = endProp.keyTime(2);
          var diff = t2 - ((typeof t1 === "number" && !isNaN(t1) && t1 >= 0) ? t1 : 0);
          if (typeof diff === "number" && !isNaN(diff) && diff > 0) return diff;
        }
      }
    } catch (e) {}
    return 4;
  }

  function getChartEndTime(comp, meta) {
    return getChartStartTime(comp, meta) + getChartAnimDuration(comp, meta);
  }

  function listCallouts(comp) {
    var items = [];
    if (!comp) return items;
    for (var i = 1; i <= comp.numLayers; i++) {
      var lyr = comp.layer(i);
      var m = /^Callout_(\d+)_Line$/.exec(lyr.name);
      if (!m) continue;
      var idNum = parseInt(m[1], 10);
      var meta = {};
      try {
        if (lyr.comment && lyr.comment.indexOf("{") === 0) {
          meta = parseJSON(lyr.comment) || {};
        }
      } catch (e) {}

      var txt = meta.text || "";
      if (!txt && layerExists(comp, "Callout_" + idNum + "_Text")) {
        try {
          txt = String(comp.layer("Callout_" + idNum + "_Text").property("Source Text").value.text || "");
        } catch (e2) {}
      }
      var idxA = meta.idxA !== undefined ? meta.idxA : 0;
      var idxB = meta.idxB !== undefined ? meta.idxB : 0;

      items.push({
        id: idNum,
        idxA: idxA,
        idxB: idxB,
        labelA: meta.labelA || ("Dot #" + idxA),
        labelB: meta.labelB || ("Dot #" + idxB),
        text: txt || ("Callout #" + idNum),
        style: meta.style === "l" ? "l" : "u",
        isPositive: meta.isPositive !== undefined ? !!meta.isPositive : (txt.indexOf("-") !== 0),
        side: meta.side || "above"
      });
    }
    items.sort(function (a, b) { return a.id - b.id; });
    return items;
  }

  function inferCompDataLength(comp, csvData) {
    if (csvData && csvData.length > 0) return csvData.length;
    if (!comp) return 0;
    try {
      if (layerExists(comp, "Line_Chart")) {
        var lineLyr = comp.layer("Line_Chart");
        var pathShape = lineLyr.property("Contents").property("Line").property("Contents").property("Path 1").property("Path").value;
        if (pathShape && pathShape.vertices && pathShape.vertices.length > 0) {
          return pathShape.vertices.length;
        }
      }
    } catch (e1) {}
    var maxIdx = -1;
    for (var i = 1; i <= comp.numLayers; i++) {
      var m = /^Trail_(\d+)$/.exec(comp.layer(i).name);
      if (m) {
        var n = parseInt(m[1], 10);
        if (n > maxIdx) maxIdx = n;
      }
    }
    return maxIdx >= 0 ? (maxIdx + 1) : 0;
  }

  function resolveDotCursorIndex(comp, dataLen, meta) {
    if (!comp || dataLen < 2) return -1;
    var tChartStart = getChartStartTime(comp, meta || {});
    var durAnim = getChartAnimDuration(comp, meta || {});
    var tChartEnd = tChartStart + durAnim;
    var t = (typeof comp.time === "number" && !isNaN(comp.time)) ? comp.time : tChartEnd;
    if (t >= tChartEnd - 1e-4) return dataLen - 1;
    if (t <= tChartStart + 1e-4) return 0;

    var frac = NaN;
    try {
      if (layerExists(comp, "Dot_Cursor")) {
        var dotLyr = comp.layer("Dot_Cursor");
        var posProp = dotLyr.property("Transform").property("Position");
        var dotPos = null;
        try {
          dotPos = posProp.valueAtTime(t, false);
        } catch (eV) {
          dotPos = posProp.value;
        }
        if (dotPos && dotPos.length >= 2 && !isNaN(dotPos[0])) {
          var dx = 0;
          if (layerExists(comp, "Line_Chart") && layerExists(comp, "Chart_Mover")) {
            try {
              var mPos = comp.layer("Chart_Mover").property("Transform").property("Position").valueAtTime(t, false);
              if (mPos && !isNaN(mPos[0])) dx = mPos[0];
            } catch (eM) {}
          }
          var ctrlVals = readControlValues(comp);
          var lm = getLayoutMetrics(comp);
          var mL = ctrlVals ? Math.max(0, ctrlVals.marginLeft) : lm.padX;
          var mR = ctrlVals ? Math.max(0, ctrlVals.marginRight) : lm.padX;
          var x0 = mL;
          var x1 = Math.max(mL + 40, comp.width - mR);
          var cPad = Math.min(40, (x1 - x0) * 0.04);
          var cStart = x0 + cPad;
          var cEnd = Math.max(cStart + 10, x1 - cPad);
          var cW = cEnd - cStart;
          if (cW > 0) {
            frac = ((dotPos[0] - dx) - cStart) / cW;
          }
        }
      }
    } catch (eDot) {}

    if (isNaN(frac)) {
      var tNorm = Math.min(1, Math.max(0, durAnim > 0 ? ((t - tChartStart) / durAnim) : 1));
      frac = tNorm * tNorm * (3 - 2 * tNorm);
    }

    if (frac < 0) frac = 0;
    if (frac > 1) frac = 1;
    return Math.round(frac * (dataLen - 1));
  }

  function detectSelectedTrailDots(comp, targetSource) {
    var items = listCallouts(comp);
    var calloutCount = items.length;
    if (!comp) {
      return { ready: false, count: 0, calloutCount: 0, items: [], viaLayer: false };
    }
    if (targetSource === "layer") {
      return { ready: false, count: 0, calloutCount: calloutCount, items: items, viaLayer: true };
    }

    // Fast path: inspect selected layers FIRST so we never touch disk CSV unless 2 dots are selected
    var rawSel = [];
    var hasCursorSel = false;
    try {
      var sel = comp.selectedLayers;
      if (sel && sel.length > 0) {
        for (var i = 0; i < sel.length; i++) {
          var lyr = sel[i];
          var m = /^Trail_(\d+)$/.exec(lyr.name);
          if (m) {
            rawSel.push({ idx: parseInt(m[1], 10), name: lyr.name, isCursor: false });
          } else if (lyr.name === "Dot_Cursor") {
            hasCursorSel = true;
            rawSel.push({ idx: -1, name: "Dot_Cursor", isCursor: true });
          }
        }
      }
    } catch (e) {}

    if (rawSel.length !== 2) {
      return {
        ready: false,
        count: rawSel.length,
        calloutCount: calloutCount,
        items: items,
        viaLayer: false
      };
    }

    var ctrl = layerExists(comp, "Control") ? comp.layer("Control") : null;
    var meta = readBuildMeta(ctrl);
    var csvData = null;
    try {
      if (meta.csvPath) {
        var rawText = readCSVText(meta.csvPath, "");
        if (rawText !== null) {
          var parsedPre = parseCSV(rawText, meta.valueColIndex, meta.maxRows, meta.maxXLabels);
          csvData = parsedPre.data;
        }
      }
    } catch (ePre) {}

    var matched = [];
    var dataLen = hasCursorSel ? inferCompDataLength(comp, csvData) : 0;
    for (var si = 0; si < rawSel.length; si++) {
      var itemSel = rawSel[si];
      if (itemSel.isCursor) {
        var cIdx = resolveDotCursorIndex(comp, dataLen, meta);
        if (cIdx >= 0) {
          matched.push({ idx: cIdx, name: "Dot_Cursor", isCursor: true });
        }
      } else {
        matched.push(itemSel);
      }
    }

    if (matched.length !== 2) {
      return {
        ready: false,
        count: matched.length,
        calloutCount: calloutCount,
        items: items,
        viaLayer: false
      };
    }

    if (matched[0].idx === matched[1].idx) {
      return {
        ready: false,
        count: 2,
        samePoint: true,
        sameIdx: matched[0].idx,
        calloutCount: calloutCount,
        items: items,
        viaLayer: false
      };
    }

    if (matched[0].idx > matched[1].idx) {
      var tmp = matched[0];
      matched[0] = matched[1];
      matched[1] = tmp;
    }

    var idxA = matched[0].idx;
    var idxB = matched[1].idx;
    var res = {
      ready: true,
      count: 2,
      idxA: idxA,
      idxB: idxB,
      layerA: matched[0].name,
      layerB: matched[1].name,
      usedCursor: !!(matched[0].isCursor || matched[1].isCursor),
      hasValues: false,
      calloutCount: calloutCount,
      items: items,
      viaLayer: false
    };

    try {
      if (csvData && idxA < csvData.length && idxB < csvData.length) {
        var valA = csvData[idxA].nilai;
        var valB = csvData[idxB].nilai;
        var diff = valB - valA;
        var pct = valA !== 0 ? (diff / Math.abs(valA)) * 100 : null;
        var dec = meta.indDecimals !== undefined ? parseInt(meta.indDecimals, 10) : NaN;
        if (isNaN(dec)) {
          var bothInt = Math.abs(valA - Math.round(valA)) < 1e-6 && Math.abs(valB - Math.round(valB)) < 1e-6;
          dec = bothInt ? 0 : 2;
        }
        res.hasValues = true;
        res.labelA = csvData[idxA].tanggal;
        res.labelB = csvData[idxB].tanggal;
        res.valA = valA;
        res.valB = valB;
        res.diff = diff;
        res.pct = pct;
        res.isPositive = diff >= 0;
        res.prefix = meta.indPrefix !== undefined ? String(meta.indPrefix) : "";
        res.suffix = meta.indSuffix !== undefined ? String(meta.indSuffix) : "";
        res.decimals = Math.max(0, Math.min(4, dec));
      }
    } catch (e2) {}

    return res;
  }

  function formatCalloutDiffText(diff, pct, format, prefix, suffix, decimals) {
    var d = Math.max(0, Math.min(4, parseInt(decimals, 10) || 0));
    var sign = diff > 0 ? "+" : (diff < 0 ? "-" : "");
    var pref = String(prefix || "");
    var suff = String(suffix || "");
    var valPart = sign + pref + formatCurrency(Math.abs(diff), d) + suff;
    var pctPart = pct !== null && pct !== undefined && !isNaN(pct)
      ? sign + formatCurrency(Math.abs(pct), 2) + "%"
      : "N/A";

    if (format === "value") return valPart;
    if (format === "percent") return pctPart;
    return pct !== null && pct !== undefined && !isNaN(pct)
      ? valPart + " (" + pctPart + ")"
      : valPart;
  }

  function computeSmartCalloutPlacement(comp, data, bounds, idxA, idxB, forcedSide, excludeCalloutId, fallbackRatios) {
    var ctrlVals = readControlValues(comp);
    var m = getLayoutMetrics(comp);
    var mT = ctrlVals ? ctrlVals.marginTop : m.padY;
    var mB = ctrlVals ? ctrlVals.marginBottom : m.padY;

    var yTop = mT;
    var yBot = Math.max(mT + 40, comp.height - mB);
    var yH = yBot - yTop;

    // Scan ALL curve points between idxA..idxB (including intermediate points between snapped dots)
    var maxRatio = -999999;
    var minRatio = 999999;
    if (data && bounds && bounds.range > 0 && idxA >= 0 && idxB < data.length) {
      for (var i = idxA; i <= idxB; i++) {
        var yr = (data[i].nilai - bounds.min) / bounds.range;
        if (yr > maxRatio) maxRatio = yr;
        if (yr < minRatio) minRatio = yr;
      }
    } else if (fallbackRatios && typeof fallbackRatios.maxRatio === "number" && typeof fallbackRatios.minRatio === "number") {
      maxRatio = fallbackRatios.maxRatio;
      minRatio = fallbackRatios.minRatio;
    } else {
      maxRatio = 0.65;
      minRatio = 0.35;
    }

    var minYCurve = yBot - maxRatio * yH; // Visual highest peak (smallest pixel Y)
    var maxYCurve = yBot - minRatio * yH; // Visual lowest valley (largest pixel Y)

    // Leave clearance below Chart_Title at top (~112px)
    var safeTopLimit = Math.max(yTop, 112);
    var spaceAbove = minYCurve - safeTopLimit;
    var spaceBelow = yBot - maxYCurve;

    var side =
      forcedSide === "above" || forcedSide === "below"
        ? forcedSide
        : (spaceAbove >= spaceBelow ? "above" : "below");

    // Avoid colliding with existing Callout_*_Line ranges on the same side by incrementing tier
    var usedTiers = {};
    var spanPad = Math.max(1, Math.round((idxB - idxA) * 0.12));
    for (var li = 1; li <= comp.numLayers; li++) {
      var lyr = comp.layer(li);
      var ln = lyr.name;
      if (ln.indexOf("Callout_") === 0 && ln.indexOf("_Line") === ln.length - 5) {
        try {
          if (lyr.comment && lyr.comment.indexOf("{") === 0) {
            var cm = parseJSON(lyr.comment);
            if (cm && excludeCalloutId !== undefined && excludeCalloutId !== null && cm.id === excludeCalloutId) {
              continue;
            }
            if (cm && cm.side === side) {
              var overlaps = !(idxB + spanPad < cm.idxA || idxA - spanPad > cm.idxB);
              if (overlaps) {
                usedTiers[String(cm.tier || 0)] = true;
              }
            }
          }
        } catch (eC) {}
      }
    }

    var tier = 0;
    while (usedTiers[String(tier)]) {
      tier++;
    }

    var clearance = 44 + tier * 48;
    var refRatio = side === "above" ? maxRatio : minRatio;
    var bracketOffset = side === "above" ? -clearance : clearance;

    return {
      side: side,
      tier: tier,
      refRatio: refRatio,
      bracketOffset: bracketOffset,
      maxRatio: maxRatio,
      minRatio: minRatio
    };
  }

  function getNextCalloutId(comp) {
    var maxId = 0;
    for (var i = 1; i <= comp.numLayers; i++) {
      var m = /^Callout_(\d+)_/.exec(comp.layer(i).name);
      if (m) {
        var idNum = parseInt(m[1], 10);
        if (idNum > maxId) maxId = idNum;
      }
    }
    return maxId + 1;
  }

  function collapseShapeLayer(lyr, targetName, commentStr, parentLyr) {
    var outLyr = lyr;
    try {
      if (typeof lyr.duplicate === "function") {
        var dup = lyr.duplicate();
        lyr.remove();
        dup.name = targetName;
        if (commentStr !== undefined && commentStr !== null) dup.comment = commentStr;
        if (parentLyr) dup.parent = parentLyr;
        dup.selected = false;
        outLyr = dup;
      } else {
        lyr.selected = false;
      }
    } catch (e) {
      try { lyr.selected = false; } catch (e2) {}
    }
    return outLyr;
  }

  function buildCalloutAnchorSnippet(varName, hasTrail, trailName, fracVal, yRatioVal) {
    if (hasTrail) {
      return "var " + varName + " = thisComp.layer('" + trailName + "').toComp([0, 0]);\n";
    }
    return (
      "var " + varName + "_dx = 0; var " + varName + "_dy = 0;\n" +
      "try { var " + varName + "_cm = thisComp.layer('Chart_Mover').transform.position; " + varName + "_dx = " + varName + "_cm[0]; " + varName + "_dy = " + varName + "_cm[1]; } catch(eCm) {}\n" +
      "var " + varName + " = [_cStart + (" + Number(fracVal).toFixed(6) + ") * _cW + " + varName + "_dx, _yBot - (" + Number(yRatioVal).toFixed(6) + ") * _yH + " + varName + "_dy];\n"
    );
  }

  function buildCalloutLinePathExpr(useStyle, anchorASnippet, anchorBSnippet, refRatioStr) {
    if (useStyle === "l") {
      return (
        "try {\n" +
        MARGIN_EXPR_HEADER +
        anchorASnippet +
        anchorBSnippet +
        "var _off = effect('Bracket Offset')('Slider');\n" +
        "var _useTop = (_off < 0);\n" +
        "var _corner = _useTop\n" +
        "    ? ((_pA[1] >= _pB[1]) ? [_pA[0], _pB[1]] : [_pB[0], _pA[1]])\n" +
        "    : ((_pA[1] >= _pB[1]) ? [_pB[0], _pA[1]] : [_pA[0], _pB[1]]);\n" +
        "createPath([\n" +
        "    [_pA[0] - _ax, _pA[1] - _ay],\n" +
        "    [_corner[0] - _ax, _corner[1] - _ay],\n" +
        "    [_pB[0] - _ax, _pB[1] - _ay]\n" +
        "], [], [], false);\n" +
        "} catch(e) { value; }"
      );
    }
    return (
      "try {\n" +
      MARGIN_EXPR_HEADER +
      anchorASnippet +
      anchorBSnippet +
      "var _off = effect('Bracket Offset')('Slider');\n" +
      "var _yRef = _yBot - (" + refRatioStr + ") * _yH;\n" +
      "var _yBrk = Math.max(44, Math.min(thisComp.height - 44, _yRef + _off));\n" +
      "if (_off < 0) _yBrk = Math.min(_yBrk, Math.min(_pA[1], _pB[1]) - 18);\n" +
      "else _yBrk = Math.max(_yBrk, Math.max(_pA[1], _pB[1]) + 18);\n" +
      "createPath([\n" +
      "    [_pA[0] - _ax, _pA[1] - _ay],\n" +
      "    [_pA[0] - _ax, _yBrk - _ay],\n" +
      "    [_pB[0] - _ax, _yBrk - _ay],\n" +
      "    [_pB[0] - _ax, _pB[1] - _ay]\n" +
      "], [], [], false);\n" +
      "} catch(e) { value; }"
    );
  }

  function buildCalloutTextPosExpr(useStyle, lineName, anchorASnippet, anchorBSnippet, refRatioStr, tLblStart, tLblEnd) {
    if (useStyle === "l") {
      return (
        "try {\n" +
        MARGIN_EXPR_HEADER +
        "var _line = thisComp.layer('" + lineName + "');\n" +
        anchorASnippet +
        anchorBSnippet +
        "var _off = _line.effect('Bracket Offset')('Slider');\n" +
        "var _useTop = (_off < 0);\n" +
        "var _yHLine = _useTop ? Math.min(_pA[1], _pB[1]) : Math.max(_pA[1], _pB[1]);\n" +
        "var _sc = 1;\n" +
        "try { _sc = Math.max(0.1, _ctrl.effect('Callout Label Size')('Slider') / 100); } catch(eSc) {}\n" +
        "var _sr = sourceRectAtTime(time, false);\n" +
        "var _halfW = ((_sr.width / 2) + 20) * _sc;\n" +
        "var _midX = (_pA[0] + _pB[0]) / 2;\n" +
        "var _clampedX = Math.max(_x0 + _halfW, Math.min(_x1 - _halfW, _midX));\n" +
        "var _slideDir = _useTop ? 14 : -14;\n" +
        "var _slide = easeOut(time, " + tLblStart.toFixed(3) + ", " + tLblEnd.toFixed(3) + ", _slideDir, 0);\n" +
        "[_clampedX, Math.max(24, Math.min(thisComp.height - 24, _yHLine + _off + _slide))];\n" +
        "} catch(e) { value; }"
      );
    }
    return (
      "try {\n" +
      MARGIN_EXPR_HEADER +
      "var _line = thisComp.layer('" + lineName + "');\n" +
      anchorASnippet +
      anchorBSnippet +
      "var _off = _line.effect('Bracket Offset')('Slider');\n" +
      "var _yRef = _yBot - (" + refRatioStr + ") * _yH;\n" +
      "var _yBrk = Math.max(44, Math.min(thisComp.height - 44, _yRef + _off));\n" +
      "if (_off < 0) _yBrk = Math.min(_yBrk, Math.min(_pA[1], _pB[1]) - 18);\n" +
      "else _yBrk = Math.max(_yBrk, Math.max(_pA[1], _pB[1]) + 18);\n" +
      "var _sc = 1;\n" +
      "try { _sc = Math.max(0.1, _ctrl.effect('Callout Label Size')('Slider') / 100); } catch(eSc) {}\n" +
      "var _sr = sourceRectAtTime(time, false);\n" +
      "var _halfW = ((_sr.width / 2) + 20) * _sc;\n" +
      "var _midX = (_pA[0] + _pB[0]) / 2;\n" +
      "var _clampedX = Math.max(_x0 + _halfW, Math.min(_x1 - _halfW, _midX));\n" +
      "var _badgeGap = ((_off < 0) ? -22 : 22) * Math.max(0.8, _sc);\n" +
      "var _slideDir = (_off < 0) ? 14 : -14;\n" +
      "var _slide = easeOut(time, " + tLblStart.toFixed(3) + ", " + tLblEnd.toFixed(3) + ", _slideDir, 0);\n" +
      "[_clampedX, Math.max(24, Math.min(thisComp.height - 24, _yBrk + _badgeGap + _slide))];\n" +
      "} catch(e) { value; }"
    );
  }

  function buildCalloutLayers(comp, data, bounds, idxA, idxB, calloutText, isPositive, duration, style, format) {
    var rawStyle = String(style || "u");
    var useStyle = (rawStyle === "l" || rawStyle === "l-top" || rawStyle === "l-bottom") ? "l" : "u";
    var forcedSide = null;
    if (rawStyle === "u-top" || rawStyle === "l-top") forcedSide = "above";
    else if (rawStyle === "u-bottom" || rawStyle === "l-bottom") forcedSide = "below";
    var placement = computeSmartCalloutPlacement(comp, data, bounds, idxA, idxB, forcedSide);
    var calloutId = getNextCalloutId(comp);
    var baseName = "Callout_" + calloutId;
    var trailAName = "Trail_" + idxA;
    var trailBName = "Trail_" + idxB;
    var hasTrailA = layerExists(comp, trailAName);
    var hasTrailB = layerExists(comp, trailBName);

    var fracAVal = idxA / Math.max(1, data.length - 1);
    var yRatioAVal = (data[idxA].nilai - bounds.min) / bounds.range;
    var fracBVal = idxB / Math.max(1, data.length - 1);
    var yRatioBVal = (data[idxB].nilai - bounds.min) / bounds.range;

    var anchorASnippet = buildCalloutAnchorSnippet("_pA", hasTrailA, trailAName, fracAVal, yRatioAVal);
    var anchorBSnippet = buildCalloutAnchorSnippet("_pB", hasTrailB, trailBName, fracBVal, yRatioBVal);

    var accentRgba = isPositive ? hex(52, 211, 153) : hex(248, 113, 113);
    var accentRgb = [accentRgba[0], accentRgba[1], accentRgba[2]];
    var badgeBgRgba = isPositive ? hex(11, 34, 28) : hex(38, 16, 20);

    var tStart = (typeof duration === "number" && !isNaN(duration) && duration >= 0) ? duration : 4;
    var tRingEnd = tStart + 0.35;
    var tLineEnd = tStart + 0.65;
    var tLblStart = tStart + 0.25;
    var tLblEnd = tStart + 0.70;
    var refRatioStr = placement.refRatio.toFixed(6);

    // For L-Shape, Bracket Offset controls both corner side (<0 top, >=0 bottom) and badge vertical gap
    var effectiveOffset =
      useStyle === "l"
        ? (placement.side === "above" ? -(22 + placement.tier * 36) : (22 + placement.tier * 36))
        : placement.bracketOffset;

    // 1. Highlight Rings locked dynamically to Trail_* (via toComp) or exact margin/tracking data vertex
    function createRing(ringName, hasTrail, trailName, fracVal, yRatioVal) {
      var rLyr = comp.layers.addShape();
      rLyr.name = ringName;

      var rc = rLyr.property("Contents");
      var rg = rc.addProperty("ADBE Vector Group");
      rg.name = "Ring_Group";
      var rgc = rg.property("Contents");

      var ell = rgc.addProperty("ADBE Vector Shape - Ellipse");
      ell.property("Size").setValue([16, 16]);
      ell.property("Size").expression =
        "try { var s = thisComp.layer('Control').effect('Dot trail size')('Slider') + 10; [s, s]; } catch(e) { [16, 16]; }";

      var st = rgc.addProperty("ADBE Vector Graphic - Stroke");
      st.property("Color").setValue(accentRgba);
      st.property("Stroke Width").setValue(2);

      if (hasTrail) {
        rLyr.property("Transform").property("Position").expression =
          "try { thisComp.layer('" + trailName + "').toComp([0, 0]); } catch(e) { value; }";
      } else {
        rLyr.property("Transform").property("Position").expression =
          "try {\n" +
          MARGIN_EXPR_HEADER +
          buildCalloutAnchorSnippet("_pR", false, trailName, fracVal, yRatioVal) +
          "_pR;\n" +
          "} catch(e) { value; }";
      }
      rLyr.property("Transform").property("Scale").expression =
        "var _s = easeOut(time, " + tStart.toFixed(3) + ", " + tRingEnd.toFixed(3) + ", 0, 100); [_s, _s];";
      rLyr.property("Transform").property("Opacity").expression =
        "easeOut(time, " + tStart.toFixed(3) + ", " + (tStart + 0.25).toFixed(3) + ", 0, 100);";

      return collapseShapeLayer(rLyr, ringName, null, null);
    }

    createRing(baseName + "_RingA", hasTrailA, trailAName, fracAVal, yRatioAVal);
    createRing(baseName + "_RingB", hasTrailB, trailBName, fracBVal, yRatioBVal);

    // 2. Orthogonal Connector Line (U-Bracket or L-Shape) with Trim Paths IN & Bracket Offset slider
    var lineName = baseName + "_Line";
    var lineMetaStr = stringifyJSON({
      id: calloutId,
      idxA: idxA,
      idxB: idxB,
      needTrailA: hasTrailA,
      needTrailB: hasTrailB,
      fracA: Number(fracAVal.toFixed(6)),
      yRatioA: Number(yRatioAVal.toFixed(6)),
      fracB: Number(fracBVal.toFixed(6)),
      yRatioB: Number(yRatioBVal.toFixed(6)),
      maxRatio: Number(placement.maxRatio.toFixed(6)),
      minRatio: Number(placement.minRatio.toFixed(6)),
      durAnim: Number(tStart.toFixed(4)),
      labelA: data[idxA].tanggal,
      labelB: data[idxB].tanggal,
      text: calloutText,
      format: format || "both",
      style: useStyle,
      isPositive: isPositive,
      side: placement.side,
      tier: placement.tier
    });

    var lineLyr = comp.layers.addShape();
    lineLyr.name = lineName;
    lineLyr.comment = lineMetaStr;
    lineLyr.property("Transform").property("Position").setValue([comp.width / 2, comp.height / 2]);

    var fxOff = lineLyr.property("Effects").addProperty("ADBE Slider Control");
    fxOff.name = "Bracket Offset";
    fxOff.property("Slider").setValue(effectiveOffset);

    var lc = lineLyr.property("Contents");
    var lg = lc.addProperty("ADBE Vector Group");
    lg.name = "Callout_Bracket";
    var lgc = lg.property("Contents");

    var lp = lgc.addProperty("ADBE Vector Shape - Group");
    var initShape = new Shape();
    if (useStyle === "l") {
      initShape.vertices = [[-50, 20], [-50, -20], [50, -20]];
      initShape.inTangents = [[0, 0], [0, 0], [0, 0]];
      initShape.outTangents = [[0, 0], [0, 0], [0, 0]];
    } else {
      initShape.vertices = [[-50, 0], [-50, -40], [50, -40], [50, 0]];
      initShape.inTangents = [[0, 0], [0, 0], [0, 0], [0, 0]];
      initShape.outTangents = [[0, 0], [0, 0], [0, 0], [0, 0]];
    }
    initShape.closed = false;
    lp.property("Path").setValue(initShape);

    lp.property("Path").expression = buildCalloutLinePathExpr(useStyle, anchorASnippet, anchorBSnippet, refRatioStr);

    var lrc = lgc.addProperty("ADBE Vector Filter - RC");
    lrc.property("Radius").setValue(6);

    var lst = lgc.addProperty("ADBE Vector Graphic - Stroke");
    lst.property("Color").setValue(accentRgba);
    lst.property("Stroke Width").setValue(2);
    lst.property("Line Cap").setValue(2);

    var ltrim = lgc.addProperty("ADBE Vector Filter - Trim");
    ltrim.property("Start").setValue(0);
    ltrim.property("End").setValue(0);
    ltrim.property("End").setValueAtTime(tStart, 0);
    ltrim.property("End").setValueAtTime(tLineEnd, 100);
    for (var k = 1; k <= ltrim.property("End").numKeys; k++) {
      ltrim.property("End").setTemporalEaseAtKey(
        k,
        [new KeyframeEase(0, 75)],
        [new KeyframeEase(0, 33)]
      );
    }

    collapseShapeLayer(lineLyr, lineName, lineMetaStr, null);

    // 3. Difference Badge Text with Horizontal Edge Clamp + Slide-Up & Fade-In
    var textName = baseName + "_Text";
    var txtLyr = comp.layers.addText(calloutText);
    txtLyr.name = textName;

    var tp = txtLyr.property("Source Text").value;
    tp.resetCharStyle();
    tp.fontSize = 15;
    tp.fillColor = accentRgb;
    tp.justification = ParagraphJustification.CENTER_JUSTIFY;

    // Inherit custom font from Value_Indikator or YLabel if present
    try {
      var refFont = "";
      if (layerExists(comp, "Value_Indikator")) {
        refFont = comp.layer("Value_Indikator").property("Source Text").value.font;
      } else {
        for (var fi = 1; fi <= comp.numLayers; fi++) {
          if (comp.layer(fi).name.indexOf("YLabel_") === 0) {
            refFont = comp.layer(fi).property("Source Text").value.font;
            break;
          }
        }
      }
      if (refFont) applyDefaultFontSafe(tp, refFont);
      else applyDefaultFontSafe(tp);
    } catch (eFont) {}

    txtLyr.property("Source Text").setValue(tp);

    var tRect = txtLyr.sourceRectAtTime(0, false);
    txtLyr.property("Transform").property("Anchor Point").setValue([
      tRect.left + tRect.width / 2,
      tRect.top + tRect.height / 2
    ]);

    txtLyr.property("Transform").property("Scale").expression =
      "try { var _s = thisComp.layer('Control').effect('Callout Label Size')('Slider'); [_s, _s]; } catch(e) { [120, 120]; }";

    txtLyr.property("Transform").property("Position").expression =
      buildCalloutTextPosExpr(useStyle, lineName, anchorASnippet, anchorBSnippet, refRatioStr, tLblStart, tLblEnd);

    txtLyr.property("Transform").property("Opacity").expression =
      "easeOut(time, " + tLblStart.toFixed(3) + ", " + tLblEnd.toFixed(3) + ", 0, 100);";
    try { txtLyr.selected = false; } catch (eS1) {}

    // 4. Auto-sized Badge Background Pill parented to Callout Text
    var bgName = baseName + "_BG";
    var bgLyr = comp.layers.addShape();
    bgLyr.name = bgName;
    bgLyr.parent = txtLyr;
    bgLyr.property("Transform").property("Anchor Point").setValue([0, 0]);
    bgLyr.property("Transform").property("Position").setValue([0, 0]);
    bgLyr.property("Transform").property("Scale").setValue([100, 100]);
    bgLyr.property("Transform").property("Rotation").setValue(0);

    var bgc = bgLyr.property("Contents");
    var bgg = bgc.addProperty("ADBE Vector Group");
    bgg.name = "Badge_Box";
    var bggc = bgg.property("Contents");

    var bgRect = bggc.addProperty("ADBE Vector Shape - Rect");
    bgRect.property("Size").expression =
      "try { var s = thisComp.layer('" + textName + "').sourceRectAtTime(time, false); [s.width + 22, s.height + 12]; } catch(e) { [100, 28]; }";
    bgRect.property("Position").expression =
      "try { var s = thisComp.layer('" + textName + "').sourceRectAtTime(time, false); [s.left + s.width / 2, s.top + s.height / 2]; } catch(e) { [0, 0]; }";

    var bgRc = bggc.addProperty("ADBE Vector Filter - RC");
    bgRc.property("Radius").setValue(6);

    var bgFill = bggc.addProperty("ADBE Vector Graphic - Fill");
    bgFill.property("Color").setValue(badgeBgRgba);
    bgFill.property("Opacity").setValue(92);

    var bgStroke = bggc.addProperty("ADBE Vector Graphic - Stroke");
    bgStroke.property("Color").setValue(accentRgba);
    bgStroke.property("Stroke Width").setValue(1);
    bgStroke.property("Opacity").setValue(65);

    bgLyr.property("Transform").property("Opacity").expression =
      "try { thisComp.layer('" + textName + "').transform.opacity; } catch(e) { 100; }";

    collapseShapeLayer(bgLyr, bgName, null, txtLyr);

    return {
      calloutId: calloutId,
      baseName: baseName,
      style: useStyle,
      side: placement.side,
      tier: placement.tier
    };
  }

  function buildStateSnapshot(extra) {
    var target = resolveTargetComp();
    var comp = target.comp;
    var snap = {
      ok: true,
      activeCompName: comp ? comp.name : target.activeCompName,
      targetSource: target.source,
      multiSelected: target.multiSelected,
      activeCompWidth: comp ? comp.width : 1920,
      activeCompHeight: comp ? comp.height : 1080,
      isPluginComp: !!comp,
      trackingActive: comp ? layerExists(comp, "Chart_Mover") : false,
      hasLineChart: comp ? layerExists(comp, "Line_Chart") : false,
      controls: comp ? readControlValues(comp) : null,
      visibility: comp ? readChartVisibility(comp) : null,
      selectedTextFont: detectSelectedTextFont(),
      callout: detectSelectedTrailDots(comp, target.source),
      comps: getVisualizerComps()
    };
    if (extra) {
      for (var k in extra) {
        if (extra.hasOwnProperty(k)) snap[k] = extra[k];
      }
    }
    return snap;
  }

  function removeLayersWithPrefix(comp, prefix) {
    for (var i = comp.numLayers; i >= 1; i--) {
      var lyr = comp.layer(i);
      if (lyr.name.indexOf(prefix) === 0) {
        try { if (lyr.locked) lyr.locked = false; } catch (eL) {}
        lyr.remove();
      }
    }
  }

  // ── FUNGSI PENGURUTAN LAYER MUTLAK ──
  function organizeLayers(comp) {
    function movePrefixToTop(prefix) {
      var arr = [];
      for (var i = 1; i <= comp.numLayers; i++) {
        if (comp.layer(i).name.indexOf(prefix) === 0) {
          arr.push(comp.layer(i));
        }
      }
      for (var j = arr.length - 1; j >= 0; j--) {
        arr[j].moveToBeginning();
      }
    }

    function moveLayerToTop(name) {
      if (layerExists(comp, name)) {
        var lyr = comp.layer(name);
        var wasLocked = false;
        try {
          wasLocked = !!lyr.locked;
          if (wasLocked) lyr.locked = false;
        } catch (eU) {}
        lyr.moveToBeginning();
        if (wasLocked) {
          try { lyr.locked = true; } catch (eR) {}
        }
      }
    }

    function moveCalloutSuffixToTop(suffix) {
      var arr = [];
      for (var i = 1; i <= comp.numLayers; i++) {
        var n = comp.layer(i).name;
        if (n.indexOf("Callout_") === 0 && n.indexOf(suffix) === n.length - suffix.length) {
          arr.push(comp.layer(i));
        }
      }
      for (var j = arr.length - 1; j >= 0; j--) {
        arr[j].moveToBeginning();
      }
    }

    movePrefixToTop("Bar_");
    moveLayerToTop("Low_Line");
    moveLayerToTop("High_Line");
    moveLayerToTop("Tracking_HLine");
    movePrefixToTop("Line_Fill");
    movePrefixToTop("Line_Chart");
    moveLayerToTop("Low_Label");
    moveLayerToTop("High_Label");
    movePrefixToTop("Trail_");
    movePrefixToTop("Dot_Cursor");
    moveCalloutSuffixToTop("_Line");
    moveCalloutSuffixToTop("_RingA");
    moveCalloutSuffixToTop("_RingB");
    moveCalloutSuffixToTop("_BG");
    moveCalloutSuffixToTop("_Text");
    moveLayerToTop("Value_Indikator_BG");
    moveLayerToTop("Value_Indikator");
    moveLayerToTop("Chart_Legend_Swatches");
    movePrefixToTop("Legend_Label_");
    moveLayerToTop("Chart_Title");
    moveLayerToTop("Tracking_Guide_9x16");
    moveLayerToTop("Chart_Mover");
    moveLayerToTop("Control");

    if (layerExists(comp, "Background")) {
      comp.layer("Background").moveToEnd();
      if (layerExists(comp, "Grid_Lines")) {
        comp.layer("Grid_Lines").moveBefore(comp.layer("Background"));
      }
    } else if (layerExists(comp, "Grid_Lines")) {
      comp.layer("Grid_Lines").moveToEnd();
    }
  }

  function shouldLayerBeShy(name) {
    if (!name) return false;
    if (
      name === "Grid_Lines" ||
      name === "Baseline" ||
      name === "High_Line" ||
      name === "Low_Line" ||
      name === "High_Label" ||
      name === "Low_Label" ||
      name === "Tracking_HLine" ||
      name === "Background" ||
      name === "XLabel_Group_Marker"
    ) {
      return true;
    }
    if (
      name.indexOf("Grid_Line_") === 0 ||
      name.indexOf("Grid_VLine_") === 0 ||
      name.indexOf("YLabel_") === 0 ||
      name.indexOf("XLabel_") === 0 ||
      name.indexOf("Line_Fill") === 0
    ) {
      return true;
    }
    return false;
  }

  function applyDefaultShyLayers(comp) {
    if (!comp) return;
    for (var i = 1; i <= comp.numLayers; i++) {
      var lyr = comp.layer(i);
      if (!lyr || !shouldLayerBeShy(lyr.name)) continue;
      var wasLocked = false;
      try {
        wasLocked = !!lyr.locked;
        if (wasLocked) lyr.locked = false;
      } catch (eU) {}
      try { lyr.shy = true; } catch (eShy) {}
      if (wasLocked) {
        try { lyr.locked = true; } catch (eR) {}
      }
    }
    try { comp.hideShyLayers = true; } catch (eHide) {}
  }

  // True rounding + negative number support + Indonesian thousand/decimal separators
  function formatCurrency(num, numDecimals) {
    var d = Math.max(0, Math.min(4, parseInt(numDecimals, 10) || 0));
    var isNeg = num < 0;
    var absNum = Math.abs(num);
    var fixedStr = absNum.toFixed(d);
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

  function getYLabelDecimals(bounds) {
    var step = bounds.range / Math.max(1, bounds.gridRows);
    if (step >= 10) return 0;
    if (step >= 1) {
      return Math.abs(step - Math.round(step)) < 1e-6 ? 0 : 1;
    }
    if (step >= 0.1) {
      return Math.abs(step * 10 - Math.round(step * 10)) < 1e-5 ? 1 : 2;
    }
    return 2;
  }

  function getChartBoundsMulti(seriesList, manualMin, manualMax) {
    var combined = [];
    for (var s = 0; s < seriesList.length; s++) {
      var arr = seriesList[s].data;
      for (var i = 0; i < arr.length; i++) {
        combined.push(arr[i]);
      }
    }
    return getChartBounds(combined, manualMin, manualMax);
  }

  // ── LOGIKA BOUNDS ──
  function getChartBounds(data, manualMin, manualMax) {
    var vals = [];
    for (var i = 0; i < data.length; i++) vals.push(data[i].nilai);
    var minV = Math.min.apply(null, vals);
    var maxV = Math.max.apply(null, vals);

    var isManualMin = !isNaN(manualMin);
    var isManualMax = !isNaN(manualMax);

    if (isManualMin && isManualMax) {
      var mMin = manualMin;
      var mMax = manualMax;
      if (mMin > mMax) {
        var tmp = mMin;
        mMin = mMax;
        mMax = tmp;
      }
      if (Math.abs(mMax - mMin) < 1e-9) {
        var padEq = Math.max(1, Math.abs(mMin) * 0.1);
        mMin -= padEq;
        mMax += padEq;
      }
      return { min: mMin, max: mMax, range: mMax - mMin, gridRows: 4 };
    }

    var gridRows = 4;
    var rawRange = maxV - minV;
    if (rawRange === 0) rawRange = Math.max(1, Math.abs(maxV) * 0.1);

    var rawStep = rawRange / gridRows;
    var mag = Math.pow(10, Math.floor(Math.log(rawStep + 1e-10) / Math.LN10));
    var relStep = rawStep / mag;

    var niceRel = (relStep <= 1) ? 1 : (relStep <= 2 ? 2 : (relStep <= 5 ? 5 : 10));
    var niceStep = niceRel * mag;

    if (mag >= 1) niceStep = Math.round(niceStep);
    if (niceStep <= 0) niceStep = 1;

    var autoMin = Math.floor(minV / niceStep) * niceStep;
    var autoMax = autoMin + (gridRows * niceStep);

    while (autoMax < maxV - 1e-9) {
      gridRows++;
      autoMax = autoMin + (gridRows * niceStep);
    }

    var finalMin = isManualMin ? manualMin : autoMin;
    var finalMax = isManualMax ? manualMax : autoMax;

    // Guard single-sided manual bound exceeding opposite auto bound
    if (finalMin >= finalMax) {
      if (isManualMin && !isManualMax) {
        finalMax = finalMin + niceStep * 4;
      } else if (isManualMax && !isManualMin) {
        finalMin = finalMax - niceStep * 4;
      } else {
        finalMax = finalMin + 1;
      }
    }

    return {
      min: finalMin,
      max: finalMax,
      range: finalMax - finalMin,
      gridRows: (isManualMin || isManualMax) ? 4 : gridRows
    };
  }

  // ── LOGIKA LAYER CONTROL ──
  function getEffectSafe(ctrlLayer, effectName) {
    try {
      return ctrlLayer.property("Effects").property(effectName);
    } catch (e) {
      return null;
    }
  }

  function ensureTrackXSlider(ctrlLayer, comp) {
    var fx = getEffectSafe(ctrlLayer, "Y Label Track X");
    if (!fx) {
      fx = ctrlLayer.property("Effects").addProperty("ADBE Slider Control");
      fx.name = "Y Label Track X";
      fx.property("Slider").setValue(Math.round(comp.width * 0.45));
    }
    return fx;
  }

  function ensureTrackingHLineCheckbox(ctrlLayer) {
    var fx = getEffectSafe(ctrlLayer, "Tracking H-Line");
    if (!fx) {
      fx = ctrlLayer.property("Effects").addProperty("ADBE Checkbox Control");
      fx.name = "Tracking H-Line";
      fx.property("Checkbox").setValue(1);
    }
    return fx;
  }

  function ensureTrackingHLineSize(ctrlLayer) {
    var fx = getEffectSafe(ctrlLayer, "Tracking H-Line Size");
    if (!fx) {
      fx = ctrlLayer.property("Effects").addProperty("ADBE Slider Control");
      fx.name = "Tracking H-Line Size";
      fx.property("Slider").setValue(1.5);
    }
    return fx;
  }

  function ensureTrackingHLineColor(ctrlLayer) {
    var fx = getEffectSafe(ctrlLayer, "Tracking H-Line Color");
    if (!fx) {
      fx = ctrlLayer.property("Effects").addProperty("ADBE Color Control");
      fx.name = "Tracking H-Line Color";
      try {
        fx.property("Color").setValue(hex(64, 196, 255));
      } catch (e) {}
    }
    return fx;
  }

  function ensureTrackingHLineDash(ctrlLayer) {
    var fx = getEffectSafe(ctrlLayer, "Tracking H-Line Dash");
    if (!fx) {
      fx = ctrlLayer.property("Effects").addProperty("ADBE Checkbox Control");
      fx.name = "Tracking H-Line Dash";
      fx.property("Checkbox").setValue(1);
    }
    return fx;
  }

  function ensureAllTrackingHLineEffects(ctrlLayer) {
    ensureTrackingHLineCheckbox(ctrlLayer);
    ensureTrackingHLineSize(ctrlLayer);
    ensureTrackingHLineColor(ctrlLayer);
    ensureTrackingHLineDash(ctrlLayer);
  }

  function ensureHighLowEffects(ctrlLayer) {
    var fxVis = getEffectSafe(ctrlLayer, "High-Low Lines");
    if (!fxVis) {
      fxVis = ctrlLayer.property("Effects").addProperty("ADBE Checkbox Control");
      fxVis.name = "High-Low Lines";
      fxVis.property("Checkbox").setValue(0); // Hidden by default!
    }

    var fxSize = getEffectSafe(ctrlLayer, "High-Low Size");
    if (!fxSize) {
      fxSize = ctrlLayer.property("Effects").addProperty("ADBE Slider Control");
      fxSize.name = "High-Low Size";
      fxSize.property("Slider").setValue(1.5);
    }

    var fxDash = getEffectSafe(ctrlLayer, "High-Low Dash");
    if (!fxDash) {
      fxDash = ctrlLayer.property("Effects").addProperty("ADBE Checkbox Control");
      fxDash.name = "High-Low Dash";
      fxDash.property("Checkbox").setValue(1);
    }

    var fxHighCol = getEffectSafe(ctrlLayer, "High Color");
    if (!fxHighCol) {
      fxHighCol = ctrlLayer.property("Effects").addProperty("ADBE Color Control");
      fxHighCol.name = "High Color";
      try { fxHighCol.property("Color").setValue(hex(52, 211, 153)); } catch (e) {}
    }

    var fxLowCol = getEffectSafe(ctrlLayer, "Low Color");
    if (!fxLowCol) {
      fxLowCol = ctrlLayer.property("Effects").addProperty("ADBE Color Control");
      fxLowCol.name = "Low Color";
      try { fxLowCol.property("Color").setValue(hex(248, 113, 113)); } catch (e) {}
    }
  }

  function ensureLineFillEffects(ctrlLayer) {
    var fxVis = getEffectSafe(ctrlLayer, "Line Fill");
    if (!fxVis) {
      fxVis = ctrlLayer.property("Effects").addProperty("ADBE Checkbox Control");
      fxVis.name = "Line Fill";
      fxVis.property("Checkbox").setValue(1); // Visible by default
    }

    var fxOp = getEffectSafe(ctrlLayer, "Line Fill Opacity");
    if (!fxOp) {
      fxOp = ctrlLayer.property("Effects").addProperty("ADBE Slider Control");
      fxOp.name = "Line Fill Opacity";
      fxOp.property("Slider").setValue(22);
    }

    var fxCol = getEffectSafe(ctrlLayer, "Line Fill Color");
    if (!fxCol) {
      fxCol = ctrlLayer.property("Effects").addProperty("ADBE Color Control");
      fxCol.name = "Line Fill Color";
      try { fxCol.property("Color").setValue(hex(64, 196, 255)); } catch (e) {}
    }
  }

  function ensureCalloutEffects(ctrlLayer) {
    var fxSize = getEffectSafe(ctrlLayer, "Callout Label Size");
    if (!fxSize) {
      fxSize = ctrlLayer.property("Effects").addProperty("ADBE Slider Control");
      fxSize.name = "Callout Label Size";
      fxSize.property("Slider").setValue(120);
    }
    return fxSize;
  }

  function ensureSeriesColorEffects(ctrlLayer, seriesCount) {
    var count = Math.min(MAX_MULTI_SERIES, Math.max(1, parseInt(seriesCount, 10) || 1));
    for (var s = 2; s <= count; s++) {
      var fxName = "Series " + s + " Color";
      var fx = getEffectSafe(ctrlLayer, fxName);
      if (!fx) {
        fx = ctrlLayer.property("Effects").addProperty("ADBE Color Control");
        fx.name = fxName;
        var rgb = SERIES_PALETTE[s - 1] || [255, 138, 76];
        try { fx.property("Color").setValue(hex(rgb[0], rgb[1], rgb[2])); } catch (e) {}
      }
    }
  }

  function ensureTextColorEffect(ctrlLayer) {
    var fxCol = getEffectSafe(ctrlLayer, "Text color");
    if (!fxCol) {
      fxCol = ctrlLayer.property("Effects").addProperty("ADBE Color Control");
      fxCol.name = "Text color";
      try { fxCol.property("Color").setValue(hex(255, 255, 255)); } catch (e) {}
    }
    return fxCol;
  }

  function applyTextColorEffect(txtLayer) {
    if (!txtLayer) return;
    try {
      var fx = getEffectSafe(txtLayer, "Text Color Fill");
      if (!fx) {
        fx = txtLayer.property("Effects").addProperty("ADBE Fill");
        fx.name = "Text Color Fill";
      }
      fx.property("Color").expression =
        "try { thisComp.layer('Control').effect('Text color')('Color'); } catch(e) { [1, 1, 1, 1]; }";
    } catch (e) {}
  }

  function ensureTextColorLinked(comp) {
    if (!comp) return;
    for (var i = 1; i <= comp.numLayers; i++) {
      var lyr = comp.layer(i);
      var n = lyr.name;
      if (
        n === "Chart_Title" ||
        (n.indexOf("XLabel_") === 0 && n !== "XLabel_Group_Marker") ||
        n.indexOf("YLabel_") === 0 ||
        n.indexOf("Legend_Label_") === 0
      ) {
        applyTextColorEffect(lyr);
      }
    }
  }

  function ensureGridStyleEffects(ctrlLayer) {
    var fxCol = getEffectSafe(ctrlLayer, "Grid Color");
    if (!fxCol) {
      fxCol = ctrlLayer.property("Effects").addProperty("ADBE Color Control");
      fxCol.name = "Grid Color";
      try { fxCol.property("Color").setValue(hex(128, 128, 128)); } catch (e) {}
    }

    var fxStroke = getEffectSafe(ctrlLayer, "Grid Stroke Width");
    if (!fxStroke) {
      fxStroke = ctrlLayer.property("Effects").addProperty("ADBE Slider Control");
      fxStroke.name = "Grid Stroke Width";
      fxStroke.property("Slider").setValue(1);
    }

    var fxOp = getEffectSafe(ctrlLayer, "Grid Opacity");
    if (!fxOp) {
      fxOp = ctrlLayer.property("Effects").addProperty("ADBE Slider Control");
      fxOp.name = "Grid Opacity";
      fxOp.property("Slider").setValue(20);
    }

    var fxIntro = getEffectSafe(ctrlLayer, "Grid Intro Anim");
    if (!fxIntro) {
      fxIntro = ctrlLayer.property("Effects").addProperty("ADBE Checkbox Control");
      fxIntro.name = "Grid Intro Anim";
      fxIntro.property("Checkbox").setValue(1);
    }
  }

  function applyGridStrokeExpressions(strokeProp, isBaseline) {
    if (!strokeProp) return;
    try {
      strokeProp.property("Color").expression =
        "try { thisComp.layer('Control').effect('Grid Color')('Color'); } catch(e) { " +
        (isBaseline ? "[0.4, 0.4, 0.4, 1]" : "[0.5, 0.5, 0.5, 1]") +
        "; }";
      strokeProp.property("Stroke Width").expression =
        "try { Math.max(0, thisComp.layer('Control').effect('Grid Stroke Width')('Slider')); } catch(e) { 1; }";
      strokeProp.property("Opacity").expression = isBaseline
        ? "try { var _op = Math.min(100, Math.max(0, thisComp.layer('Control').effect('Grid Opacity')('Slider'))); Math.min(100, _op * 5); } catch(e) { 100; }"
        : "try { Math.min(100, Math.max(0, thisComp.layer('Control').effect('Grid Opacity')('Slider'))); } catch(e) { 20; }";
    } catch (e) {}
  }

  function findStrokeInContents(contents) {
    if (!contents) return null;
    try {
      var direct = contents.property("ADBE Vector Graphic - Stroke");
      if (direct) return direct;
    } catch (e1) {}
    try {
      for (var i = 1; i <= contents.numProperties; i++) {
        var p = contents.property(i);
        if (p && p.matchName === "ADBE Vector Graphic - Stroke") return p;
      }
    } catch (e2) {}
    return null;
  }

  function ensureGridStyleLinked(comp) {
    if (!comp) return;
    if (layerExists(comp, "Grid_Lines")) {
      try {
        var gridLyr = comp.layer("Grid_Lines");
        var root = gridLyr.property("Contents");
        var groupDefs = [
          { name: "Baseline", isBase: true },
          { name: "Grid_Horizontal", isBase: false },
          { name: "Grid_Vertical", isBase: false }
        ];
        for (var g = 0; g < groupDefs.length; g++) {
          var grp = null;
          try { grp = root.property(groupDefs[g].name); } catch (eG) {}
          if (grp) {
            var st = findStrokeInContents(grp.property("Contents"));
            if (st) {
              var colExpr = "";
              try { colExpr = st.property("Color").expression || ""; } catch (eC) {}
              if (colExpr.indexOf("Grid Color") === -1) {
                applyGridStrokeExpressions(st, groupDefs[g].isBase);
              }
            }
          }
        }
      } catch (eGL) {}
      return;
    }
    // Legacy multi-layer grid fallback
    for (var i = 1; i <= comp.numLayers; i++) {
      var lyr = comp.layer(i);
      var isBaseLyr = lyr.name === "Baseline";
      var isGridLyr = lyr.name.indexOf("Grid_Line_") === 0 || lyr.name.indexOf("Grid_VLine_") === 0;
      if (!isBaseLyr && !isGridLyr) continue;
      try {
        var stLyr = findStrokeInContents(lyr.property("Contents"));
        if (stLyr) {
          var expr = "";
          try { expr = stLyr.property("Color").expression || ""; } catch (eLE) {}
          if (expr.indexOf("Grid Color") === -1) {
            applyGridStrokeExpressions(stLyr, isBaseLyr);
          }
        }
      } catch (eLeg) {}
    }
  }

  function ensureMarginSliders(ctrlLayer, comp) {
    var m = getLayoutMetrics(comp);
    var defs = [
      { name: "Margin Left", val: m.padX },
      { name: "Margin Right", val: m.padX },
      { name: "Margin Top", val: m.padY },
      { name: "Margin Bottom", val: m.padY }
    ];
    for (var i = 0; i < defs.length; i++) {
      var fx = getEffectSafe(ctrlLayer, defs[i].name);
      if (!fx) {
        fx = ctrlLayer.property("Effects").addProperty("ADBE Slider Control");
        fx.name = defs[i].name;
        fx.property("Slider").setValue(defs[i].val);
      }
    }
  }

  function ensureIndicatorEffects(ctrlLayer) {
    var sliders = [
      { name: "Indicator Size", val: 112 },
      { name: "Indicator Radius", val: 8 },
      { name: "Indicator BG Opacity", val: 90 },
      { name: "Indicator Align", val: 1 }, // 0 = left, 1 = center, 2 = right
      { name: "Indicator Follow Padding", val: 200 }
    ];
    for (var i = 0; i < sliders.length; i++) {
      var sfx = getEffectSafe(ctrlLayer, sliders[i].name);
      if (!sfx) {
        sfx = ctrlLayer.property("Effects").addProperty("ADBE Slider Control");
        sfx.name = sliders[i].name;
        sfx.property("Slider").setValue(sliders[i].val);
      }
    }

    var cbFx = getEffectSafe(ctrlLayer, "Indicator Fixed BG");
    if (!cbFx) {
      cbFx = ctrlLayer.property("Effects").addProperty("ADBE Checkbox Control");
      cbFx.name = "Indicator Fixed BG";
      cbFx.property("Checkbox").setValue(1);
    }

    var cbFollow = getEffectSafe(ctrlLayer, "Indicator Follow Line");
    if (!cbFollow) {
      cbFollow = ctrlLayer.property("Effects").addProperty("ADBE Checkbox Control");
      cbFollow.name = "Indicator Follow Line";
      cbFollow.property("Checkbox").setValue(0);
    }

    var txtCol = getEffectSafe(ctrlLayer, "Indicator Text Color");
    if (!txtCol) {
      txtCol = ctrlLayer.property("Effects").addProperty("ADBE Color Control");
      txtCol.name = "Indicator Text Color";
      try { txtCol.property("Color").setValue(hex(255, 255, 255)); } catch (e) {}
    }

    var bgCol = getEffectSafe(ctrlLayer, "Indicator BG Color");
    if (!bgCol) {
      bgCol = ctrlLayer.property("Effects").addProperty("ADBE Color Control");
      bgCol.name = "Indicator BG Color";
      try { bgCol.property("Color").setValue(hex(6, 76, 116)); } catch (e) {}
    }
  }

  // Reusable AE expression header for dynamic pixel margin layout calculation
  var MARGIN_EXPR_HEADER =
    "var _ctrl = thisComp.layer('Control');\n" +
    "var _mL = Math.max(0, _ctrl.effect('Margin Left')('Slider'));\n" +
    "var _mR = Math.max(0, _ctrl.effect('Margin Right')('Slider'));\n" +
    "var _mT = Math.max(0, _ctrl.effect('Margin Top')('Slider'));\n" +
    "var _mB = Math.max(0, _ctrl.effect('Margin Bottom')('Slider'));\n" +
    "var _ax = thisComp.width / 2;\n" +
    "var _ay = thisComp.height / 2;\n" +
    "var _x0 = _mL;\n" +
    "var _x1 = Math.max(_mL + 40, thisComp.width - _mR);\n" +
    "var _cPad = Math.min(40, (_x1 - _x0) * 0.04);\n" +
    "var _cStart = _x0 + _cPad;\n" +
    "var _cEnd = Math.max(_cStart + 10, _x1 - _cPad);\n" +
    "var _cW = _cEnd - _cStart;\n" +
    "var _yTop = _mT;\n" +
    "var _yBot = Math.max(_mT + 40, thisComp.height - _mB);\n" +
    "var _yH = _yBot - _yTop;\n";

  function readControlValues(comp) {
    if (!comp || !layerExists(comp, "Control")) return null;
    var ctrl = comp.layer("Control");
    var m = getLayoutMetrics(comp);
    var defaultTrackX = Math.round(comp.width * 0.45);

    function readSlider(name, fallback) {
      var fx = getEffectSafe(ctrl, name);
      if (!fx) return fallback;
      try {
        var v = fx.property("Slider").value;
        return isNaN(v) ? fallback : Math.round(v * 100) / 100;
      } catch (e) {
        return fallback;
      }
    }

    function readCheckbox(name, fallback) {
      var fx = getEffectSafe(ctrl, name);
      if (!fx) return fallback;
      try {
        return fx.property("Checkbox").value == 1;
      } catch (e) {
        return fallback;
      }
    }

    function readColor(name, fallbackHex) {
      var fx = getEffectSafe(ctrl, name);
      if (!fx) return fallbackHex;
      try {
        return rgbaToHex(fx.property("Color").value);
      } catch (e) {
        return fallbackHex;
      }
    }

    var metaRead = readBuildMeta(ctrl);
    var seriesNames = (metaRead && metaRead.seriesNames && metaRead.seriesNames.length > 0)
      ? metaRead.seriesNames
      : [];
    var seriesCount = seriesNames.length > 1 ? seriesNames.length : 1;
    var seriesColors = [];
    seriesColors.push(readColor("Line color", "#40c4ff"));
    for (var sc = 2; sc <= MAX_MULTI_SERIES; sc++) {
      seriesColors.push(readColor("Series " + sc + " Color", SERIES_PALETTE_HEX[sc - 1] || "#ff8a4c"));
    }

    return {
      seriesCount: seriesCount,
      seriesNames: seriesNames,
      seriesColors: seriesColors,
      series2Color: seriesColors[1],
      series3Color: seriesColors[2],
      series4Color: seriesColors[3],
      series5Color: seriesColors[4],
      series6Color: seriesColors[5],
      lineSize: readSlider("Line chart size", 3),
      dotCursorSize: readSlider("Dot cursor size", 20),
      dotTrailSize: readSlider("Dot trail size", 14),
      barSize: readSlider("Bar size", 24),
      xLabelSize: readSlider("X Label Size", 100),
      yLabelSize: readSlider("Y Label Size", 100),
      marginLeft: readSlider("Margin Left", m.padX),
      marginRight: readSlider("Margin Right", m.padX),
      marginTop: readSlider("Margin Top", m.padY),
      marginBottom: readSlider("Margin Bottom", m.padY),
      yLabelTrackX: readSlider("Y Label Track X", defaultTrackX),
      trackingHLine: readCheckbox("Tracking H-Line", true),
      trackingHLineSize: readSlider("Tracking H-Line Size", 1.5),
      trackingHLineColor: readColor("Tracking H-Line Color", readColor("Line color", "#40c4ff")),
      trackingHLineDash: readCheckbox("Tracking H-Line Dash", true),
      hasHighLow: layerExists(comp, "High_Line") || layerExists(comp, "Low_Line"),
      highLowVisible: readCheckbox("High-Low Lines", false),
      highLowSize: readSlider("High-Low Size", 1.5),
      highLowDash: readCheckbox("High-Low Dash", true),
      highColor: readColor("High Color", "#34d399"),
      lowColor: readColor("Low Color", "#f87171"),
      hasLineFill: layerExists(comp, "Line_Fill"),
      lineFillVisible: readCheckbox("Line Fill", true),
      lineFillOpacity: readSlider("Line Fill Opacity", 22),
      lineFillColor: readColor("Line Fill Color", readColor("Line color", "#40c4ff")),
      calloutLabelSize: readSlider("Callout Label Size", 120),
      gridColor: readColor("Grid Color", "#808080"),
      gridStrokeWidth: readSlider("Grid Stroke Width", 1),
      gridOpacity: readSlider("Grid Opacity", 20),
      gridIntroAnim: readCheckbox("Grid Intro Anim", getChartStartTime(comp, metaRead) > 0),
      hasIndicator: layerExists(comp, "Value_Indikator"),
      indicatorVisible: layerExists(comp, "Value_Indikator") ? !!comp.layer("Value_Indikator").enabled : false,
      indicatorAlign: Math.round(readSlider("Indicator Align", 1)),
      indicatorFixedBG: readCheckbox("Indicator Fixed BG", true),
      indicatorFollowLine: readCheckbox("Indicator Follow Line", false),
      indicatorFollowPadding: readSlider("Indicator Follow Padding", 200),
      indicatorSize: readSlider("Indicator Size", 112),
      indicatorRadius: readSlider("Indicator Radius", 8),
      indicatorBgOpacity: readSlider("Indicator BG Opacity", 90),
      indicatorTextColor: readColor("Indicator Text Color", "#ffffff"),
      indicatorBgColor: readColor("Indicator BG Color", "#064c74"),
      lineColor: readColor("Line color", "#40c4ff"),
      barColor: readColor("Bar color", "#64ff64"),
      dotColor: readColor("Dot color", "#ff6464"),
      bgColor: readColor("Background color", "#14141f"),
      textColor: readColor("Text color", "#ffffff")
    };
  }

  function getOrCreateControlLayer(comp, defaultBarW) {
    var ctrlLayer = null;
    if (layerExists(comp, "Control")) {
      ctrlLayer = comp.layer("Control");
      ctrlLayer.label = 11;
      ensureTrackXSlider(ctrlLayer, comp);
      ensureAllTrackingHLineEffects(ctrlLayer);
      ensureHighLowEffects(ctrlLayer);
      ensureLineFillEffects(ctrlLayer);
      ensureCalloutEffects(ctrlLayer);
      ensureGridStyleEffects(ctrlLayer);
      ensureTextColorEffect(ctrlLayer);
      ensureMarginSliders(ctrlLayer, comp);
      ensureIndicatorEffects(ctrlLayer);
    } else {
      ctrlLayer = comp.layers.addNull();
      ctrlLayer.name = "Control";
      ctrlLayer.label = 11;

      var fxLineSize = ctrlLayer.property("Effects").addProperty("ADBE Slider Control");
      fxLineSize.name = "Line chart size";
      fxLineSize.property("Slider").setValue(3);

      var fxDotCurSize = ctrlLayer.property("Effects").addProperty("ADBE Slider Control");
      fxDotCurSize.name = "Dot cursor size";
      fxDotCurSize.property("Slider").setValue(20);

      var fxDotTrailSize = ctrlLayer.property("Effects").addProperty("ADBE Slider Control");
      fxDotTrailSize.name = "Dot trail size";
      fxDotTrailSize.property("Slider").setValue(14);

      var fxBarSize = ctrlLayer.property("Effects").addProperty("ADBE Slider Control");
      fxBarSize.name = "Bar size";
      fxBarSize.property("Slider").setValue(defaultBarW);

      var fxXLabelSize = ctrlLayer.property("Effects").addProperty("ADBE Slider Control");
      fxXLabelSize.name = "X Label Size";
      fxXLabelSize.property("Slider").setValue(100);

      var fxYLabelSize = ctrlLayer.property("Effects").addProperty("ADBE Slider Control");
      fxYLabelSize.name = "Y Label Size";
      fxYLabelSize.property("Slider").setValue(100);

      ensureMarginSliders(ctrlLayer, comp);
      ensureIndicatorEffects(ctrlLayer);
      ensureHighLowEffects(ctrlLayer);
      ensureLineFillEffects(ctrlLayer);
      ensureCalloutEffects(ctrlLayer);
      ensureGridStyleEffects(ctrlLayer);
      ensureTextColorEffect(ctrlLayer);

      var fxYTrackX = ctrlLayer.property("Effects").addProperty("ADBE Slider Control");
      fxYTrackX.name = "Y Label Track X";
      fxYTrackX.property("Slider").setValue(Math.round(comp.width * 0.45));

      var fxHLine = ctrlLayer.property("Effects").addProperty("ADBE Checkbox Control");
      fxHLine.name = "Tracking H-Line";
      fxHLine.property("Checkbox").setValue(1);

      var fxHLineSize = ctrlLayer.property("Effects").addProperty("ADBE Slider Control");
      fxHLineSize.name = "Tracking H-Line Size";
      fxHLineSize.property("Slider").setValue(1.5);

      var fxHLineDash = ctrlLayer.property("Effects").addProperty("ADBE Checkbox Control");
      fxHLineDash.name = "Tracking H-Line Dash";
      fxHLineDash.property("Checkbox").setValue(1);

      ctrlLayer.property("Effects").addProperty("ADBE Color Control").name = "Line color";
      ctrlLayer.property("Effects").addProperty("ADBE Color Control").name = "Bar color";
      ctrlLayer.property("Effects").addProperty("ADBE Color Control").name = "Dot color";
      ctrlLayer.property("Effects").addProperty("ADBE Color Control").name = "Background color";
      ctrlLayer.property("Effects").addProperty("ADBE Color Control").name = "Tracking H-Line Color";

      try {
        ctrlLayer.effect("Line color")("Color").setValue(hex(64, 196, 255));
        ctrlLayer.effect("Bar color")("Color").setValue(hex(100, 255, 100));
        ctrlLayer.effect("Dot color")("Color").setValue(hex(255, 100, 100));
        ctrlLayer.effect("Background color")("Color").setValue(hex(20, 20, 31));
        ctrlLayer.effect("Tracking H-Line Color")("Color").setValue(hex(64, 196, 255));
      } catch (e) {}
    }
    return ctrlLayer;
  }

  function buildYAxisLabels(comp, bounds) {
    // Always rebuild so scale/data/resolution changes stay 100% synced
    removeLayersWithPrefix(comp, "YLabel_");

    var m = getLayoutMetrics(comp);
    var yDec = getYLabelDecimals(bounds);

    for (var g = 0; g <= bounds.gridRows; g++) {
      var ratio = g / bounds.gridRows;
      var currentVal = bounds.min + (ratio * bounds.range);
      var yAbs = m.yBaseAbs - (ratio * m.chartH);

      var labelStr = formatCurrency(currentVal, yDec);
      var txtLayer = comp.layers.addText(labelStr);
      txtLayer.name = "YLabel_" + g + "_" + labelStr;

      var tp = txtLayer.property("Source Text").value;
      tp.resetCharStyle();
      applyDefaultFontSafe(tp);
      tp.fontSize = 16;
      tp.fillColor = [0.6, 0.6, 0.6];
      tp.justification = ParagraphJustification.RIGHT_JUSTIFY;
      txtLayer.property("Source Text").setValue(tp);

      var rect = txtLayer.sourceRectAtTime(0, false);
      var newAnchor = [rect.left + rect.width, rect.top + rect.height / 2];
      txtLayer.property("Transform").property("Anchor Point").setValue(newAnchor);

      var yIntroStart = 0.15 + (g / Math.max(1, bounds.gridRows)) * 0.25;
      var yIntroEnd = yIntroStart + 0.32;

      txtLayer.property("Transform").property("Position").setValue([m.yLabelX, yAbs]);
      txtLayer.property("Transform").property("Position").expression =
        "try {\n" +
        MARGIN_EXPR_HEADER +
        "var _y = _yBot - (" + ratio.toFixed(6) + ") * _yH;\n" +
        "var _x = Math.max(20, _mL - 24);\n" +
        "try {\n" +
        "    thisComp.layer('Chart_Mover');\n" +
        "    _x = _ctrl.effect('Y Label Track X')('Slider');\n" +
        "} catch(eTrack) {}\n" +
        "var _introOn = 1;\n" +
        "try { _introOn = (_ctrl.effect('Grid Intro Anim')('Checkbox') == 1) ? 1 : 0; } catch(eIn) {}\n" +
        "var _slideX = _introOn ? easeOut(time, " + yIntroStart.toFixed(3) + ", " + yIntroEnd.toFixed(3) + ", -14, 0) : 0;\n" +
        "[_x + _slideX, _y];\n" +
        "} catch(e) { value; }";
      txtLayer.property("Transform").property("Opacity").expression =
        "try { (thisComp.layer('Control').effect('Grid Intro Anim')('Checkbox') == 1) ? easeOut(time, " + yIntroStart.toFixed(3) + ", " + yIntroEnd.toFixed(3) + ", 0, 100) : 100; } catch(e) { 100; }";
      txtLayer.property("Transform").property("Scale").expression =
        "var s = thisComp.layer('Control').effect('Y Label Size')('Slider');\n[s, s];";
      applyTextColorEffect(txtLayer);
    }
  }

  function buildXAxisLabels(comp, data, maxXLabels) {
    // Always rebuild when called; auto-skips X labels cleanly when data.length > 24
    removeLayersWithPrefix(comp, "XLabel_");
    removeLayersWithPrefix(comp, "XLabel_Group_Marker");

    var marker = comp.layers.addSolid([0, 0, 0], "XLabel_Group_Marker", 1, 1, 1);
    marker.enabled = false;

    var m = getLayoutMetrics(comp);
    var pickedIndices = getXAxisIndices(data.length, maxXLabels);

    var harusRotasi =
      pickedIndices.length > 12 ||
      (m.chartW / Math.max(1, pickedIndices.length - 1)) < 75;

    for (var p = 0; p < pickedIndices.length; p++) {
      var i = pickedIndices[p];
      var frac = i / Math.max(1, data.length - 1);
      var x = m.xStartAbs + frac * m.chartW;

      var txtLayer = comp.layers.addText(data[i].tanggal);
      txtLayer.name = "XLabel_" + i + "_" + data[i].tanggal;
      var tp = txtLayer.property("Source Text").value;
      tp.resetCharStyle();
      applyDefaultFontSafe(tp);
      tp.fontSize = 14;
      tp.fillColor = [0.7, 0.7, 0.7];

      if (harusRotasi) {
        tp.justification = ParagraphJustification.RIGHT_JUSTIFY;
        txtLayer.property("Source Text").setValue(tp);

        var rect = txtLayer.sourceRectAtTime(0, false);
        var newAnchor = [rect.left + rect.width, rect.top + rect.height / 2];
        txtLayer.property("Transform").property("Anchor Point").setValue(newAnchor);
        txtLayer.property("Transform").property("Rotation").setValue(-90);
        txtLayer.property("Transform").property("Position").setValue([x, m.yBaseAbs + 26]);
      } else {
        tp.justification = ParagraphJustification.CENTER_JUSTIFY;
        txtLayer.property("Source Text").setValue(tp);

        var rect2 = txtLayer.sourceRectAtTime(0, false);
        var newAnchor2 = [rect2.left + rect2.width / 2, rect2.top];
        txtLayer.property("Transform").property("Anchor Point").setValue(newAnchor2);
        txtLayer.property("Transform").property("Rotation").setValue(0);
        txtLayer.property("Transform").property("Position").setValue([x, m.yBaseAbs + 26]);
      }

      var xIntroStart = 0.18 + (p / Math.max(1, pickedIndices.length - 1)) * 0.30;
      var xIntroEnd = xIntroStart + 0.30;

      txtLayer.property("Transform").property("Position").expression =
        "try {\n" +
        MARGIN_EXPR_HEADER +
        "var _x = _cStart + (" + frac.toFixed(6) + ") * _cW;\n" +
        "var _introOn = 1;\n" +
        "try { _introOn = (_ctrl.effect('Grid Intro Anim')('Checkbox') == 1) ? 1 : 0; } catch(eIn) {}\n" +
        "var _slideY = _introOn ? easeOut(time, " + xIntroStart.toFixed(3) + ", " + xIntroEnd.toFixed(3) + ", 12, 0) : 0;\n" +
        "[_x, _yBot + 26 + _slideY];\n" +
        "} catch(e) { value; }";
      txtLayer.property("Transform").property("Opacity").expression =
        "try { (thisComp.layer('Control').effect('Grid Intro Anim')('Checkbox') == 1) ? easeOut(time, " + xIntroStart.toFixed(3) + ", " + xIntroEnd.toFixed(3) + ", 0, 100) : 100; } catch(e) { 100; }";
      txtLayer.property("Transform").property("Scale").expression =
        "var s = thisComp.layer('Control').effect('X Label Size')('Slider');\n[s, s];";
      applyTextColorEffect(txtLayer);
    }
  }

  // Unified single ShapeLayer containing Baseline + Grid_Horizontal + Grid_Vertical
  // Margin-aware & Tracking-aware (Grid_Vertical follows Chart_Mover X automatically; H-Grid & Baseline stay full-width HUD)
  function buildUnifiedGridLines(comp, data, bounds, maxXLabels) {
    removeLayersWithPrefix(comp, "Grid_Line_");
    removeLayersWithPrefix(comp, "Grid_VLine_");
    removeLayersWithPrefix(comp, "Baseline");
    removeLayersWithPrefix(comp, "Grid_Lines");

    var m = getLayoutMetrics(comp);
    var gridLayer = comp.layers.addShape();
    gridLayer.name = "Grid_Lines";
    gridLayer.property("Transform").property("Position").setValue([m.anchorX, m.anchorY]);

    var rootContents = gridLayer.property("Contents");

    // 1. Baseline group (on top inside Grid_Lines)
    var baseGrp = rootContents.addProperty("ADBE Vector Group");
    baseGrp.name = "Baseline";
    var baseContents = baseGrp.property("Contents");

    var bp = baseContents.addProperty("ADBE Vector Shape - Group");
    bp.name = "Baseline_Path";
    var bs = new Shape();
    bs.vertices = [[m.padX - m.anchorX, m.yBaseAbs - m.anchorY], [m.w - m.padX - m.anchorX, m.yBaseAbs - m.anchorY]];
    bs.inTangents = [[0, 0], [0, 0]];
    bs.outTangents = [[0, 0], [0, 0]];
    bs.closed = false;
    bp.property("Path").setValue(bs);
    bp.property("Path").expression =
      "try {\n" +
      MARGIN_EXPR_HEADER +
      "createPath([[_x0 - _ax, _yBot - _ay], [_x1 - _ax, _yBot - _ay]], [], [], false);\n" +
      "} catch(e) { value; }";

    var bStroke = baseContents.addProperty("ADBE Vector Graphic - Stroke");
    bStroke.property("Color").setValue([0.4, 0.4, 0.4, 1]);
    bStroke.property("Stroke Width").setValue(1);
    bStroke.property("Opacity").setValue(100);
    applyGridStrokeExpressions(bStroke, true);

    var gridIntroTrimExpr =
      "try { (thisComp.layer('Control').effect('Grid Intro Anim')('Checkbox') == 1) ? value : 100; } catch(e) { value; }";

    var bTrim = baseContents.addProperty("ADBE Vector Filter - Trim");
    bTrim.property("Start").setValue(0);
    bTrim.property("End").setValue(0);
    bTrim.property("End").setValueAtTime(0, 0);
    bTrim.property("End").setValueAtTime(0.45, 100);
    bTrim.property("End").expression = gridIntroTrimExpr;
    for (var bk = 1; bk <= bTrim.property("End").numKeys; bk++) {
      bTrim.property("End").setTemporalEaseAtKey(
        bk,
        [new KeyframeEase(0, 75)],
        [new KeyframeEase(0, 33)]
      );
    }

    // 2. Grid_Horizontal group (all horizontal Y grid lines sharing 1 clean Stroke)
    var hGrp = rootContents.addProperty("ADBE Vector Group");
    hGrp.name = "Grid_Horizontal";
    var hContents = hGrp.property("Contents");

    for (var g = 0; g <= bounds.gridRows; g++) {
      var ratio = g / bounds.gridRows;
      var yAbs = m.yBaseAbs - (ratio * m.chartH);

      var hp = hContents.addProperty("ADBE Vector Shape - Group");
      hp.name = "HLine_" + g;
      var hs = new Shape();
      hs.vertices = [[m.padX - m.anchorX, yAbs - m.anchorY], [m.w - m.padX - m.anchorX, yAbs - m.anchorY]];
      hs.inTangents = [[0, 0], [0, 0]];
      hs.outTangents = [[0, 0], [0, 0]];
      hs.closed = false;
      hp.property("Path").setValue(hs);
      hp.property("Path").expression =
        "try {\n" +
        MARGIN_EXPR_HEADER +
        "var _y = _yBot - (" + ratio.toFixed(6) + ") * _yH;\n" +
        "createPath([[_x0 - _ax, _y - _ay], [_x1 - _ax, _y - _ay]], [], [], false);\n" +
        "} catch(e) { value; }";
    }

    var hStroke = hContents.addProperty("ADBE Vector Graphic - Stroke");
    hStroke.property("Color").setValue([0.5, 0.5, 0.5, 1]);
    hStroke.property("Stroke Width").setValue(1);
    hStroke.property("Opacity").setValue(20);
    applyGridStrokeExpressions(hStroke, false);

    var hTrim = hContents.addProperty("ADBE Vector Filter - Trim");
    hTrim.property("Start").setValue(0);
    hTrim.property("End").setValue(0);
    hTrim.property("End").setValueAtTime(0.10, 0);
    hTrim.property("End").setValueAtTime(0.65, 100);
    hTrim.property("End").expression = gridIntroTrimExpr;
    for (var hk = 1; hk <= hTrim.property("End").numKeys; hk++) {
      hTrim.property("End").setTemporalEaseAtKey(
        hk,
        [new KeyframeEase(0, 75)],
        [new KeyframeEase(0, 33)]
      );
    }

    // 3. Grid_Vertical group (all vertical X grid lines sharing 1 clean Stroke, synced to Chart_Mover when Tracking is ON)
    var vGrp = rootContents.addProperty("ADBE Vector Group");
    vGrp.name = "Grid_Vertical";
    var vContents = vGrp.property("Contents");

    var pickedIndices = getXAxisIndices(data.length, maxXLabels);
    for (var p = 0; p < pickedIndices.length; p++) {
      var idx = pickedIndices[p];
      var frac = idx / Math.max(1, data.length - 1);
      var xAbs = m.xStartAbs + frac * m.chartW;

      var vp = vContents.addProperty("ADBE Vector Shape - Group");
      vp.name = "VLine_" + idx;
      var vs = new Shape();
      vs.vertices = [[xAbs - m.anchorX, m.yBaseAbs - m.anchorY], [xAbs - m.anchorX, m.padY - m.anchorY]];
      vs.inTangents = [[0, 0], [0, 0]];
      vs.outTangents = [[0, 0], [0, 0]];
      vs.closed = false;
      vp.property("Path").setValue(vs);
      vp.property("Path").expression =
        "try {\n" +
        MARGIN_EXPR_HEADER +
        "var _dx = 0;\n" +
        "try { _dx = thisComp.layer('Chart_Mover').transform.position[0]; } catch(eTrack) {}\n" +
        "var _x = _cStart + (" + frac.toFixed(6) + ") * _cW + _dx;\n" +
        "createPath([[_x - _ax, _yBot - _ay], [_x - _ax, _yTop - _ay]], [], [], false);\n" +
        "} catch(e) { value; }";
    }

    var vStroke = vContents.addProperty("ADBE Vector Graphic - Stroke");
    vStroke.property("Color").setValue([0.5, 0.5, 0.5, 1]);
    vStroke.property("Stroke Width").setValue(1);
    vStroke.property("Opacity").setValue(20);
    applyGridStrokeExpressions(vStroke, false);

    var vTrim = vContents.addProperty("ADBE Vector Filter - Trim");
    vTrim.property("Start").setValue(0);
    vTrim.property("End").setValue(0);
    vTrim.property("End").setValueAtTime(0.18, 0);
    vTrim.property("End").setValueAtTime(0.72, 100);
    vTrim.property("End").expression = gridIntroTrimExpr;
    for (var vk = 1; vk <= vTrim.property("End").numKeys; vk++) {
      vTrim.property("End").setTemporalEaseAtKey(
        vk,
        [new KeyframeEase(0, 75)],
        [new KeyframeEase(0, 33)]
      );
    }

    gridLayer = collapseShapeLayer(gridLayer, "Grid_Lines", null, null);

    if (layerExists(comp, "Background")) {
      gridLayer.moveBefore(comp.layer("Background"));
    } else {
      gridLayer.moveToEnd();
    }

    return gridLayer;
  }

  function buildTrackingHLine(comp, startTime) {
    removeLayersWithPrefix(comp, "Tracking_HLine");

    var tStart = (typeof startTime === "number" && !isNaN(startTime) && startTime >= 0) ? startTime : CHART_INTRO_DUR;
    var halfW = comp.width / 2;
    var hLayer = comp.layers.addShape();
    hLayer.name = "Tracking_HLine";

    var hc = hLayer.property("Contents");
    var hg = hc.addProperty("ADBE Vector Group");
    hg.name = "HLine_Group";
    var hgc = hg.property("Contents");

    var hp = hgc.addProperty("ADBE Vector Shape - Group");
    var hs = new Shape();
    hs.vertices = [[-halfW, 0], [halfW, 0]];
    hs.inTangents = [[0, 0], [0, 0]];
    hs.outTangents = [[0, 0], [0, 0]];
    hs.closed = false;
    hp.property("Path").setValue(hs);

    var hStroke = hgc.addProperty("ADBE Vector Graphic - Stroke");
    hStroke.property("Stroke Width").setValue(1.5);
    hStroke.property("Stroke Width").expression =
      "try {\n" +
      "    thisComp.layer('Control').effect('Tracking H-Line Size')('Slider');\n" +
      "} catch(e) {\n" +
      "    1.5;\n" +
      "}";
    hStroke.property("Color").expression =
      "try {\n" +
      "    thisComp.layer('Control').effect('Tracking H-Line Color')('Color');\n" +
      "} catch(e) {\n" +
      "    thisComp.layer('Control').effect('Line color')('Color');\n" +
      "}";

    try {
      var dashes = hStroke.property("Dashes");
      if (dashes) {
        var dashProp = dashes.addProperty("ADBE Vector Stroke Dash 1");
        var gapProp = dashes.addProperty("ADBE Vector Stroke Gap 1");
        dashProp.setValue(8);
        gapProp.setValue(6);
        dashProp.expression =
          "try {\n" +
          "    (thisComp.layer('Control').effect('Tracking H-Line Dash')('Checkbox') == 1) ? 8 : Math.max(thisComp.width, 2000);\n" +
          "} catch(e) {\n" +
          "    8;\n" +
          "}";
        gapProp.expression =
          "try {\n" +
          "    (thisComp.layer('Control').effect('Tracking H-Line Dash')('Checkbox') == 1) ? 6 : 0;\n" +
          "} catch(e) {\n" +
          "    6;\n" +
          "}";

        var offsetProp = null;
        try {
          offsetProp = dashes.addProperty("ADBE Vector Stroke Offset");
        } catch (eOff) {
          try { offsetProp = dashes.property("ADBE Vector Stroke Offset"); } catch (eOff2) {}
        }
        if (offsetProp) {
          offsetProp.setValue(0);
          offsetProp.expression =
            "try {\n" +
            "    (thisComp.layer('Control').effect('Tracking H-Line Dash')('Checkbox') == 1) ? (time * -20) : 0;\n" +
            "} catch(e) {\n" +
            "    time * -20;\n" +
            "}";
        }
      }
    } catch (dashErr) {}

    // Live Y position tracks the exact animated build tip of Line_Chart (or Dot_Cursor fallback)
    var posProp = hLayer.property("Transform").property("Position");
    posProp.setValue([halfW, comp.height / 2]);
    posProp.expression =
      "try {\n" +
      "    var targetLayer = thisComp.layer('Line_Chart');\n" +
      "    var trimEnd = targetLayer.content('Line').content('Trim Paths 1').end;\n" +
      "    var pathProp = targetLayer.content('Line').content('Path 1').path;\n" +
      "    var pt = pathProp.pointOnPath(trimEnd / 100);\n" +
      "    var compPt = targetLayer.toComp(pt);\n" +
      "    [thisComp.width / 2, compPt[1]];\n" +
      "} catch(err) {\n" +
      "    try {\n" +
      "        var dotPos = thisComp.layer('Dot_Cursor').transform.position;\n" +
      "        [thisComp.width / 2, dotPos[1]];\n" +
      "    } catch(e2) {\n" +
      "        [thisComp.width / 2, thisComp.height / 2];\n" +
      "    }\n" +
      "}";

    // Controlled by Control -> Tracking H-Line checkbox (fades in to 55% when chart build starts; 0% when OFF)
    hLayer.property("Transform").property("Opacity").expression =
      "try {\n" +
      "    var on = thisComp.layer('Control').effect('Tracking H-Line')('Checkbox');\n" +
      (tStart > 0
        ? "    (on == 1) ? easeOut(time, " + tStart.toFixed(3) + ", " + (tStart + 0.2).toFixed(3) + ", 0, 55) : 0;\n"
        : "    (on == 1) ? 55 : 0;\n") +
      "} catch(e) {\n" +
      "    0;\n" +
      "}";

    // Collapse (twirl closed) the Tracking_HLine layer cleanly in AE Timeline:
    // A freshly duplicated layer preserves all contents & expressions while starting 100% collapsed.
    try {
      if (typeof hLayer.duplicate === "function") {
        var collapsedLayer = hLayer.duplicate();
        hLayer.remove();
        collapsedLayer.name = "Tracking_HLine";
        collapsedLayer.selected = false;
        hLayer = collapsedLayer;
      } else {
        hLayer.selected = false;
      }
    } catch (dupErr) {
      try { hLayer.selected = false; } catch (selErr) {}
    }

    try { hLayer.shy = true; } catch (shyErr) {}
    return hLayer;
  }

  function hasTrackingHLineDashOffset(comp) {
    if (!comp || !layerExists(comp, "Tracking_HLine")) return false;
    try {
      var dashes = comp
        .layer("Tracking_HLine")
        .property("Contents")
        .property("HLine_Group")
        .property("Contents")
        .property("ADBE Vector Graphic - Stroke")
        .property("Dashes");
      if (!dashes) return false;
      var offProp = dashes.property("ADBE Vector Stroke Offset");
      return !!(offProp && offProp.expression && offProp.expression.indexOf("time * -20") !== -1);
    } catch (e) {
      return false;
    }
  }

  function buildHighLowLines(comp, data, bounds, duration) {
    removeLayersWithPrefix(comp, "High_Line");
    removeLayersWithPrefix(comp, "Low_Line");
    removeLayersWithPrefix(comp, "High_Label");
    removeLayersWithPrefix(comp, "Low_Label");

    if (!data || data.length === 0) return;

    var minVal = data[0].nilai;
    var maxVal = data[0].nilai;
    for (var i = 1; i < data.length; i++) {
      if (data[i].nilai < minVal) minVal = data[i].nilai;
      if (data[i].nilai > maxVal) maxVal = data[i].nilai;
    }

    var m = getLayoutMetrics(comp);
    var yDec = getYLabelDecimals(bounds);
    var maxRatio = (maxVal - bounds.min) / bounds.range;
    var minRatio = (minVal - bounds.min) / bounds.range;

    // Start animations right after chart build finishes
    var tLineStart = (typeof duration === "number" && !isNaN(duration) && duration >= 0) ? duration : 4;
    var tLineEnd = tLineStart + 0.6;
    var tLblStart = tLineStart + 0.15;
    var tLblEnd = tLineStart + 0.6;

    function createRefLineAndLabel(layerName, labelName, tagText, ratioVal, colorEffectName) {
      var yAbs = m.yBaseAbs - ratioVal * m.chartH;

      var lineLyr = comp.layers.addShape();
      lineLyr.name = layerName;
      lineLyr.property("Transform").property("Position").setValue([m.anchorX, m.anchorY]);

      var lc = lineLyr.property("Contents");
      var lg = lc.addProperty("ADBE Vector Group");
      lg.name = "HL_Group";
      var lgc = lg.property("Contents");

      var lp = lgc.addProperty("ADBE Vector Shape - Group");
      var ls = new Shape();
      ls.vertices = [[m.padX - m.anchorX, yAbs - m.anchorY], [m.w - m.padX - m.anchorX, yAbs - m.anchorY]];
      ls.inTangents = [[0, 0], [0, 0]];
      ls.outTangents = [[0, 0], [0, 0]];
      ls.closed = false;
      lp.property("Path").setValue(ls);
      lp.property("Path").expression =
        "try {\n" +
        MARGIN_EXPR_HEADER +
        "var _y = _yBot - (" + ratioVal.toFixed(6) + ") * _yH;\n" +
        "createPath([[_x0 - _ax, _y - _ay], [_x1 - _ax, _y - _ay]], [], [], false);\n" +
        "} catch(e) { value; }";

      var stroke = lgc.addProperty("ADBE Vector Graphic - Stroke");
      stroke.property("Stroke Width").setValue(1.5);
      stroke.property("Stroke Width").expression =
        "try { thisComp.layer('Control').effect('High-Low Size')('Slider'); } catch(e) { 1.5; }";
      stroke.property("Color").expression =
        "try { thisComp.layer('Control').effect('" + colorEffectName + "')('Color'); } catch(e) { [1, 1, 1, 1]; }";

      try {
        var dashes = stroke.property("Dashes");
        if (dashes) {
          var dProp = dashes.addProperty("ADBE Vector Stroke Dash 1");
          var gProp = dashes.addProperty("ADBE Vector Stroke Gap 1");
          dProp.setValue(8);
          gProp.setValue(6);
          dProp.expression =
            "try { (thisComp.layer('Control').effect('High-Low Dash')('Checkbox') == 1) ? 8 : Math.max(thisComp.width, 2000); } catch(e) { 8; }";
          gProp.expression =
            "try { (thisComp.layer('Control').effect('High-Low Dash')('Checkbox') == 1) ? 6 : 0; } catch(e) { 6; }";
        }
      } catch (dashErr) {}

      // Trim Paths IN animation from left (0% -> 100%) starting right after chart build finishes
      var trim = lgc.addProperty("ADBE Vector Filter - Trim");
      trim.property("Start").setValue(0);
      trim.property("End").setValue(0);
      trim.property("End").setValueAtTime(tLineStart, 0);
      trim.property("End").setValueAtTime(tLineEnd, 100);
      for (var k = 1; k <= trim.property("End").numKeys; k++) {
        trim.property("End").setTemporalEaseAtKey(
          k,
          [new KeyframeEase(0, 75)],
          [new KeyframeEase(0, 33)]
        );
      }

      lineLyr.property("Transform").property("Opacity").expression =
        "try { (thisComp.layer('Control').effect('High-Low Lines')('Checkbox') == 1) ? 75 : 0; } catch(e) { 0; }";

      // Collapse shape layer cleanly in AE Timeline (preserves Trim Paths keyframes & expressions)
      try {
        if (typeof lineLyr.duplicate === "function") {
          var dup = lineLyr.duplicate();
          lineLyr.remove();
          dup.name = layerName;
          dup.selected = false;
        } else {
          lineLyr.selected = false;
        }
      } catch (dupE) {
        try { lineLyr.selected = false; } catch (selE) {}
      }

      // Companion label with Slide-Up + Fade-In Opacity starting after chart build finishes
      var lblLyr = comp.layers.addText(tagText);
      lblLyr.name = labelName;
      var tp = lblLyr.property("Source Text").value;
      tp.resetCharStyle();
      applyDefaultFontSafe(tp);
      tp.fontSize = 13;
      tp.fillColor = [1, 1, 1];
      tp.justification = ParagraphJustification.RIGHT_JUSTIFY;
      lblLyr.property("Source Text").setValue(tp);

      var rect = lblLyr.sourceRectAtTime(0, false);
      lblLyr.property("Transform").property("Anchor Point").setValue([
        rect.left + rect.width,
        rect.top + rect.height
      ]);
      lblLyr.property("Transform").property("Position").setValue([m.w - m.padX, yAbs - 6]);
      lblLyr.property("Transform").property("Position").expression =
        "try {\n" +
        MARGIN_EXPR_HEADER +
        "var _y = _yBot - (" + ratioVal.toFixed(6) + ") * _yH;\n" +
        "var _slideY = easeOut(time, " + tLblStart.toFixed(3) + ", " + tLblEnd.toFixed(3) + ", 18, 0);\n" +
        "[_x1, _y - 6 + _slideY];\n" +
        "} catch(e) { value; }";
      lblLyr.property("Transform").property("Scale").expression =
        "try { var s = thisComp.layer('Control').effect('Y Label Size')('Slider'); [s, s]; } catch(e) { [100, 100]; }";
      lblLyr.property("Transform").property("Opacity").expression =
        "try {\n" +
        "    var _on = (thisComp.layer('Control').effect('High-Low Lines')('Checkbox') == 1);\n" +
        "    _on ? easeOut(time, " + tLblStart.toFixed(3) + ", " + tLblEnd.toFixed(3) + ", 0, 100) : 0;\n" +
        "} catch(e) { 0; }";

      try {
        var fillFx = lblLyr.property("Effects").addProperty("ADBE Fill");
        fillFx.name = "HL Label Fill";
        fillFx.property("Color").expression =
          "try { thisComp.layer('Control').effect('" + colorEffectName + "')('Color'); } catch(e) { [1, 1, 1, 1]; }";
      } catch (eF) {}

      try { lblLyr.selected = false; } catch (selE2) {}
    }

    createRefLineAndLabel("High_Line", "High_Label", "HIGH  " + formatCurrency(maxVal, yDec), maxRatio, "High Color");
    createRefLineAndLabel("Low_Line", "Low_Label", "LOW  " + formatCurrency(minVal, yDec), minRatio, "Low Color");
  }

  function buildLineChartSingleSeries(comp, data, duration, bounds, seriesIdx, startTime) {
    var isPrimary = !seriesIdx || seriesIdx === 0;
    var tStart = (typeof startTime === "number" && !isNaN(startTime) && startTime >= 0) ? startTime : CHART_INTRO_DUR;
    var lineName = isPrimary ? "Line_Chart" : ("Line_Chart_S" + (seriesIdx + 1));
    var fillName = isPrimary ? "Line_Fill" : ("Line_Fill_S" + (seriesIdx + 1));
    var strokeColorExpr = isPrimary
      ? "thisComp.layer('Control').effect('Line color')('Color');"
      : "try { thisComp.layer('Control').effect('Series " + (seriesIdx + 1) + " Color')('Color'); } catch(e) { [1, 0.54, 0.3, 1]; }";
    var fillColorExpr = isPrimary
      ? "try { thisComp.layer('Control').effect('Line Fill Color')('Color'); } catch(e) { thisComp.layer('Control').effect('Line color')('Color'); }"
      : "try { thisComp.layer('Control').effect('Series " + (seriesIdx + 1) + " Color')('Color'); } catch(e) { [1, 0.54, 0.3, 1]; }";

    var m = getLayoutMetrics(comp);
    var pts = [];
    var yRatios = [];
    for (var i = 0; i < data.length; i++) {
      var yr = (data[i].nilai - bounds.min) / bounds.range;
      yRatios.push(yr.toFixed(6));
      var x = (m.xStartAbs + (i / (data.length - 1)) * m.chartW) - m.anchorX;
      var y = (m.yBaseAbs - yr * m.chartH) - m.anchorY;
      pts.push([x, y]);
    }

    var shapeLayer = comp.layers.addShape();
    shapeLayer.name = lineName;
    shapeLayer.property("Transform").property("Position").setValue([m.anchorX, m.anchorY]);

    var contents = shapeLayer.property("Contents");
    var grp = contents.addProperty("ADBE Vector Group");
    grp.name = "Line";
    var grpContent = grp.property("Contents");

    var pathProp = grpContent.addProperty("ADBE Vector Shape - Group");
    var zeroTangents = [];
    for (var t = 0; t < pts.length; t++) zeroTangents.push([0, 0]);

    var shape = new Shape();
    shape.vertices = pts;
    shape.inTangents = zeroTangents;
    shape.outTangents = zeroTangents;
    shape.closed = false;
    pathProp.property("Path").setValue(shape);
    pathProp.property("Path").expression =
      "try {\n" +
      MARGIN_EXPR_HEADER +
      "var _ratios = [" + yRatios.join(",") + "];\n" +
      "var _n = _ratios.length;\n" +
      "var _pts = [];\n" +
      "for (var _i = 0; _i < _n; _i++) {\n" +
      "    var _px = _cStart + (_i / Math.max(1, _n - 1)) * _cW - _ax;\n" +
      "    var _py = (_yBot - _ratios[_i] * _yH) - _ay;\n" +
      "    _pts.push([_px, _py]);\n" +
      "}\n" +
      "createPath(_pts, [], [], false);\n" +
      "} catch(e) { value; }";

    var stroke = grpContent.addProperty("ADBE Vector Graphic - Stroke");
    stroke.property("Line Cap").setValue(2);
    stroke.property("Stroke Width").expression =
      "thisComp.layer('Control').effect('Line chart size')('Slider');";
    stroke.property("Color").expression = strokeColorExpr;

    var trim = grp.property("Contents").addProperty("ADBE Vector Filter - Trim");
    trim.property("Start").setValue(0);
    trim.property("End").setValue(0);
    trim.property("End").setValueAtTime(tStart, 0);
    trim.property("End").setValueAtTime(tStart + duration, 100);

    for (var k = 1; k <= trim.property("End").numKeys; k++) {
      trim.property("End").setTemporalEaseAtKey(
        k,
        [new KeyframeEase(0, 33)],
        [new KeyframeEase(0, 33)]
      );
    }

    // Hide round-capped 0-length stroke dot cleanly before chart build begins (when intro is active)
    if (tStart > 0) {
      shapeLayer.property("Transform").property("Opacity").expression =
        "try { (content('Line').content('Trim Paths 1').end <= 0.001) ? 0 : 100; } catch(e) { 100; }";
    }

    buildLineFillSingleSeries(comp, data, bounds, yRatios, pts, lineName, fillName, fillColorExpr);
  }

  function buildLineChart(comp, data, duration, bounds, startTime) {
    removeLayersWithPrefix(comp, "Line_Chart");
    removeLayersWithPrefix(comp, "Line_Fill");
    buildLineChartSingleSeries(comp, data, duration, bounds, 0, startTime);
  }

  function buildLineChartMulti(comp, seriesList, duration, bounds, startTime) {
    removeLayersWithPrefix(comp, "Line_Chart");
    removeLayersWithPrefix(comp, "Line_Fill");
    for (var s = 0; s < seriesList.length; s++) {
      buildLineChartSingleSeries(comp, seriesList[s].data, duration, bounds, s, startTime);
    }
  }

  // Area Gradient Fill directly beneath Line_Chart (or Line_Chart_Sk):
  // Closed orthogonal polygon (siku left, right, bottom) synced to Line Trim Paths tip,
  // with vertical fade reaching exact 0% opacity at the bottom baseline (_yBot).
  function buildLineFillSingleSeries(comp, data, bounds, yRatios, curvePts, lineName, fillName, fillColorExpr) {
    if (!data || data.length < 2) return;

    var m = getLayoutMetrics(comp);
    var fillPts = [];
    for (var i = 0; i < curvePts.length; i++) {
      fillPts.push(curvePts[i]);
    }
    var yBotLocal = m.yBaseAbs - m.anchorY;
    fillPts.push([m.xEndLocal, yBotLocal]);
    fillPts.push([m.xStartLocal, yBotLocal]);

    var zeroT = [];
    for (var z = 0; z < fillPts.length; z++) zeroT.push([0, 0]);

    var fillLayer = comp.layers.addShape();
    fillLayer.name = fillName;
    fillLayer.property("Transform").property("Position").setValue([m.anchorX, m.anchorY]);

    var fc = fillLayer.property("Contents");
    var fg = fc.addProperty("ADBE Vector Group");
    fg.name = "Area_Fill";
    var fgc = fg.property("Contents");

    var fp = fgc.addProperty("ADBE Vector Shape - Group");
    var fs = new Shape();
    fs.vertices = fillPts;
    fs.inTangents = zeroT;
    fs.outTangents = zeroT;
    fs.closed = true;
    fp.property("Path").setValue(fs);
    fp.property("Path").expression =
      "try {\n" +
      MARGIN_EXPR_HEADER +
      "var _line = thisComp.layer('" + lineName + "');\n" +
      "var _trimEnd = _line.content('Line').content('Trim Paths 1').end;\n" +
      "var _ratios = [" + yRatios.join(",") + "];\n" +
      "var _n = _ratios.length;\n" +
      "if (_trimEnd <= 0.001) {\n" +
      "    createPath([[_cStart - _ax, _yBot - _ay], [_cStart - _ax, _yBot - _ay]], [], [], true);\n" +
      "} else {\n" +
      "    var _pathProp = _line.content('Line').content('Path 1').path;\n" +
      "    var _tip = _pathProp.pointOnPath(_trimEnd / 100);\n" +
      "    var _tipX = _tip[0];\n" +
      "    var _tipY = _tip[1];\n" +
      "    var _pts = [];\n" +
      "    for (var _i = 0; _i < _n; _i++) {\n" +
      "        var _px = _cStart + (_i / Math.max(1, _n - 1)) * _cW - _ax;\n" +
      "        if (_px < _tipX) {\n" +
      "            var _py = (_yBot - _ratios[_i] * _yH) - _ay;\n" +
      "            _pts.push([_px, _py]);\n" +
      "        } else {\n" +
      "            break;\n" +
      "        }\n" +
      "    }\n" +
      "    _pts.push([_tipX, _tipY]);\n" +
      "    _pts.push([_tipX, _yBot - _ay]);\n" +
      "    _pts.push([_cStart - _ax, _yBot - _ay]);\n" +
      "    createPath(_pts, [], [], true);\n" +
      "}\n" +
      "} catch(e) { value; }";

    var fillProp = fgc.addProperty("ADBE Vector Graphic - Fill");
    fillProp.property("Color").setValue([1, 1, 1, 1]);

    try {
      var rampFx = fillLayer.property("Effects").addProperty("ADBE Ramp");
      rampFx.name = "Gradient Alpha Map";
      rampFx.property("Start Color").setValue([1, 1, 1, 1]);
      rampFx.property("End Color").setValue([0, 0, 0, 1]);
      rampFx.property("Start of Ramp").setValue([m.anchorX, m.padY]);
      rampFx.property("Start of Ramp").expression =
        "try {\n" +
        "var _ctrl = thisComp.layer('Control');\n" +
        "var _mT = Math.max(0, _ctrl.effect('Margin Top')('Slider'));\n" +
        "[thisComp.width / 2, _mT];\n" +
        "} catch(e) { [thisComp.width / 2, 120]; }";
      rampFx.property("End of Ramp").setValue([m.anchorX, m.yBaseAbs]);
      rampFx.property("End of Ramp").expression =
        "try {\n" +
        "var _ctrl = thisComp.layer('Control');\n" +
        "var _mT = Math.max(0, _ctrl.effect('Margin Top')('Slider'));\n" +
        "var _mB = Math.max(0, _ctrl.effect('Margin Bottom')('Slider'));\n" +
        "[thisComp.width / 2, Math.max(_mT + 40, thisComp.height - _mB)];\n" +
        "} catch(e) { [thisComp.width / 2, thisComp.height - 120]; }";

      var shiftFx = fillLayer.property("Effects").addProperty("ADBE Shift Channels");
      shiftFx.name = "Alpha From Gradient";
      shiftFx.property("Take Alpha From").setValue(5); // Luminance

      var matteFx = fillLayer.property("Effects").addProperty("ADBE Set Matte3");
      matteFx.name = "Mask To Shape";
      matteFx.property("Use For Matte").setValue(4); // Alpha Channel
      matteFx.property("Composite Matte with Original").setValue(1); // ON

      var colorFx = fillLayer.property("Effects").addProperty("ADBE Fill");
      colorFx.name = "Fill Color";
      colorFx.property("Color").expression = fillColorExpr;
    } catch (eGrad) {}

    fillLayer.property("Transform").property("Opacity").expression =
      "try {\n" +
      "    var _ctrl = thisComp.layer('Control');\n" +
      "    var _on = (_ctrl.effect('Line Fill')('Checkbox') == 1);\n" +
      "    _on ? Math.min(100, Math.max(0, _ctrl.effect('Line Fill Opacity')('Slider'))) : 0;\n" +
      "} catch(e) { 0; }";

    collapseShapeLayer(fillLayer, fillName, null, null);
  }

  function buildLineFill(comp, data, bounds, yRatios, curvePts) {
    removeLayersWithPrefix(comp, "Line_Fill");
    buildLineFillSingleSeries(
      comp,
      data,
      bounds,
      yRatios,
      curvePts,
      "Line_Chart",
      "Line_Fill",
      "try { thisComp.layer('Control').effect('Line Fill Color')('Color'); } catch(e) { thisComp.layer('Control').effect('Line color')('Color'); }"
    );
  }

  // Unified single ShapeLayer per series ("Bar_Chart", "Bar_Chart_S2", ...)
  // Automatically groups bars side-by-side when totalSeries >= 2
  function buildBarChartSingleSeries(comp, data, duration, bounds, seriesIdx, totalSeries, startTime) {
    var isPrimary = !seriesIdx || seriesIdx === 0;
    var tStart = (typeof startTime === "number" && !isNaN(startTime) && startTime >= 0) ? startTime : CHART_INTRO_DUR;
    var barName = isPrimary ? "Bar_Chart" : ("Bar_Chart_S" + (seriesIdx + 1));
    var colorExpr = isPrimary
      ? "thisComp.layer('Control').effect('Bar color')('Color');"
      : "try { thisComp.layer('Control').effect('Series " + (seriesIdx + 1) + " Color')('Color'); } catch(e) { [1, 0.54, 0.3, 1]; }";

    var nSer = Math.max(1, totalSeries || 1);
    var offsetMult = nSer > 1 ? (seriesIdx - (nSer - 1) / 2) : 0;

    var m = getLayoutMetrics(comp);
    var slotW = m.chartW / Math.max(1, data.length - 1);
    var barW = nSer > 1 ? Math.max(2, (slotW * 0.72) / nSer) : Math.max(2, slotW * 0.4);
    var growDuration = Math.min(0.5, duration * 0.2);
    var maxDelay = Math.max(0, duration - growDuration);

    var shapeLayer = comp.layers.addShape();
    shapeLayer.name = barName;
    shapeLayer.property("Transform").property("Position").setValue([m.anchorX, m.anchorY]);

    var contents = shapeLayer.property("Contents");

    for (var i = 0; i < data.length; i++) {
      try {
        var frac = i / Math.max(1, data.length - 1);
        var ratio = (data[i].nilai - bounds.min) / bounds.range;
        var clampedRatio = Math.max(0, Math.min(1, ratio));
        var barH = Math.max(4, clampedRatio * m.chartH);
        var xOffsetInit = offsetMult * (barW + 2);
        var xLocal = (m.xStartAbs + frac * m.chartW) - m.anchorX + xOffsetInit;
        var yLocal = m.yBaseAbs - m.anchorY;

        var grp = contents.addProperty("ADBE Vector Group");
        grp.name = "Bar_" + i + "_" + data[i].tanggal;
        var grpContent = grp.property("Contents");

        var rectProp = grpContent.addProperty("ADBE Vector Shape - Rect");
        rectProp.property("Size").setValue([barW, barH]);
        rectProp.property("Position").setValue([0, -(barH / 2)]);
        rectProp.property("Size").expression =
          "try {\n" +
          "    var _ctrl = thisComp.layer('Control');\n" +
          "    var _s = _ctrl.effect('Bar size')('Slider');\n" +
          "    var _mT = Math.max(0, _ctrl.effect('Margin Top')('Slider'));\n" +
          "    var _mB = Math.max(0, _ctrl.effect('Margin Bottom')('Slider'));\n" +
          "    var _yH = Math.max(40, thisComp.height - _mT - _mB);\n" +
          "    [_s, Math.max(4, (" + clampedRatio.toFixed(6) + ") * _yH)];\n" +
          "} catch(e) { var s = thisComp.layer('Control').effect('Bar size')('Slider'); [s, value[1]]; }";
        rectProp.property("Position").expression =
          "try {\n" +
          "    var _ctrl = thisComp.layer('Control');\n" +
          "    var _mT = Math.max(0, _ctrl.effect('Margin Top')('Slider'));\n" +
          "    var _mB = Math.max(0, _ctrl.effect('Margin Bottom')('Slider'));\n" +
          "    var _yH = Math.max(40, thisComp.height - _mT - _mB);\n" +
          "    var _bh = Math.max(4, (" + clampedRatio.toFixed(6) + ") * _yH);\n" +
          "    [0, -(_bh / 2)];\n" +
          "} catch(e) { value; }";

        var grpTransform = grp.property("Transform");
        grpTransform.property("Anchor Point").setValue([0, 0]);
        grpTransform.property("Position").setValue([xLocal, yLocal]);
        if (nSer > 1) {
          grpTransform.property("Position").expression =
            "try {\n" +
            MARGIN_EXPR_HEADER +
            "var _bs = _ctrl.effect('Bar size')('Slider');\n" +
            "var _dxG = (" + offsetMult.toFixed(4) + ") * (_bs + 2);\n" +
            "[_cStart + (" + frac.toFixed(6) + ") * _cW - _ax + _dxG, _yBot - _ay];\n" +
            "} catch(e) { value; }";
        } else {
          grpTransform.property("Position").expression =
            "try {\n" +
            MARGIN_EXPR_HEADER +
            "[_cStart + (" + frac.toFixed(6) + ") * _cW - _ax, _yBot - _ay];\n" +
            "} catch(e) { value; }";
        }

        var scProp = grpTransform.property("Scale");
        var delay = tStart + (i / Math.max(1, data.length - 1)) * maxDelay;
        var growEnd = delay + growDuration;

        scProp.setValueAtTime(delay, [100, 0]);
        scProp.setValueAtTime(growEnd, [100, 100]);

        if (scProp.numKeys > 0) {
          for (var k = 1; k <= scProp.numKeys; k++) {
            scProp.setTemporalEaseAtKey(
              k,
              [new KeyframeEase(0, 33)],
              [new KeyframeEase(0, 33)]
            );
          }
        }
      } catch (e) {}
    }

    // Single shared Fill paints all Bar_* groups above it cleanly
    var fill = contents.addProperty("ADBE Vector Graphic - Fill");
    fill.property("Color").expression = colorExpr;

    collapseShapeLayer(shapeLayer, barName, null, null);
  }

  function buildBarChart(comp, data, duration, bounds, startTime) {
    removeLayersWithPrefix(comp, "Bar_");
    buildBarChartSingleSeries(comp, data, duration, bounds, 0, 1, startTime);
  }

  function buildBarChartMulti(comp, seriesList, duration, bounds, startTime) {
    removeLayersWithPrefix(comp, "Bar_");
    for (var s = 0; s < seriesList.length; s++) {
      buildBarChartSingleSeries(comp, seriesList[s].data, duration, bounds, s, seriesList.length, startTime);
    }
  }

  function buildDotChartSingleSeries(comp, data, duration, bounds, maxXLabels, seriesIdx, startTime) {
    var isPrimary = !seriesIdx || seriesIdx === 0;
    var tStart = (typeof startTime === "number" && !isNaN(startTime) && startTime >= 0) ? startTime : CHART_INTRO_DUR;
    var dotName = isPrimary ? "Dot_Cursor" : ("Dot_Cursor_S" + (seriesIdx + 1));
    var trailPrefix = isPrimary ? "Trail_" : ("Trail_S" + (seriesIdx + 1) + "_");
    var lineTargetName = isPrimary ? "Line_Chart" : ("Line_Chart_S" + (seriesIdx + 1));
    var colorExpr = isPrimary
      ? "thisComp.layer('Control').effect('Dot color')('Color');"
      : "try { thisComp.layer('Control').effect('Series " + (seriesIdx + 1) + " Color')('Color'); } catch(e) { [1, 0.54, 0.3, 1]; }";

    var m = getLayoutMetrics(comp);

    var yRatios = [];
    for (var p = 0; p < data.length; p++) {
      yRatios.push(((data[p].nilai - bounds.min) / bounds.range).toFixed(6));
    }
    var yRatiosStr = "[" + yRatios.join(",") + "]";

    var dotLayer = comp.layers.addShape();
    dotLayer.name = dotName;
    var contents = dotLayer.property("Contents");
    var grp = contents.addProperty("ADBE Vector Group");
    grp.name = "Dot";
    var grpContent = grp.property("Contents");

    var ellipse = grpContent.addProperty("ADBE Vector Shape - Ellipse");
    ellipse.property("Size").expression =
      "var s = thisComp.layer('Control').effect('Dot cursor size')('Slider');\n[s, s];";

    var fill = grpContent.addProperty("ADBE Vector Graphic - Fill");
    fill.property("Color").expression = colorExpr;

    var posProp = dotLayer.property("Transform").property("Position");
    posProp.expression =
      "try {\n" +
      "    var targetLayer = thisComp.layer('" + lineTargetName + "');\n" +
      "    var trimEnd = targetLayer.content('Line').content('Trim Paths 1').end;\n" +
      "    var pathProp = targetLayer.content('Line').content('Path 1').path;\n" +
      "    var pt = pathProp.pointOnPath(trimEnd / 100);\n" +
      "    targetLayer.toComp(pt);\n" +
      "} catch(err) {\n" +
      MARGIN_EXPR_HEADER +
      "    var ratios = " + yRatiosStr + ";\n" +
      "    var tStart = " + tStart.toFixed(3) + ";\n" +
      "    var dur = " + duration + ";\n" +
      "    var tNorm = Math.min(1, Math.max(0, (time - tStart) / dur));\n" +
      "    var prog = tNorm * tNorm * (3 - 2 * tNorm);\n" +
      "    var idxF = prog * (ratios.length - 1);\n" +
      "    var i0 = Math.floor(idxF);\n" +
      "    var i1 = Math.min(ratios.length - 1, Math.ceil(idxF));\n" +
      "    var f = idxF - i0;\n" +
      "    var yr = ratios[i0] + (ratios[i1] - ratios[i0]) * f;\n" +
      "    [_cStart + prog * _cW, _yBot - yr * _yH];\n" +
      "}";

    if (tStart > 0) {
      dotLayer.property("Transform").property("Opacity").expression =
        "easeOut(time, " + tStart.toFixed(3) + ", " + (tStart + 0.15).toFixed(3) + ", 0, 100);";
    }

    var trailIndices = getXAxisIndices(data.length, maxXLabels);

    for (var ti = 0; ti < trailIndices.length; ti++) {
      var i = trailIndices[ti];
      var frac = i / Math.max(1, data.length - 1);
      var yRatio = (data[i].nilai - bounds.min) / bounds.range;
      var x = m.xStartAbs + frac * m.chartW;
      var y = m.yBaseAbs - yRatio * m.chartH;

      var trailLayer = comp.layers.addShape();
      trailLayer.name = trailPrefix + i;
      var tc = trailLayer.property("Contents");
      var tg = tc.addProperty("ADBE Vector Group");
      tg.name = "Trail";
      var tgc = tg.property("Contents");
      var te = tgc.addProperty("ADBE Vector Shape - Ellipse");

      te.property("Size").expression =
        "var s = thisComp.layer('Control').effect('Dot trail size')('Slider');\n[s, s];";
      var tf = tgc.addProperty("ADBE Vector Graphic - Fill");
      tf.property("Color").expression = colorExpr;

      trailLayer.property("Transform").property("Position").setValue([x, y]);
      trailLayer.property("Transform").property("Position").expression =
        "try {\n" +
        MARGIN_EXPR_HEADER +
        "[_cStart + (" + frac.toFixed(6) + ") * _cW, _yBot - (" + yRatio.toFixed(6) + ") * _yH];\n" +
        "} catch(e) { value; }";
      trailLayer.inPoint = 0;

      var opacityProp = trailLayer.property("Transform").property("Opacity");
      opacityProp.expression =
        "try {\n" +
        MARGIN_EXPR_HEADER +
        "    var targetLayer = thisComp.layer('" + lineTargetName + "');\n" +
        "    var trimEnd = targetLayer.content('Line').content('Trim Paths 1').end;\n" +
        "    var pathProp = targetLayer.content('Line').content('Path 1').path;\n" +
        "    var pt = pathProp.pointOnPath(trimEnd / 100);\n" +
        "    var xLoc = (_cStart + (" + frac.toFixed(6) + ") * _cW) - _ax;\n" +
        "    var _introOn = 0;\n" +
        "    try { _introOn = (_ctrl.effect('Grid Intro Anim')('Checkbox') == 1) ? 1 : 0; } catch(eIn) {}\n" +
        "    ((!_introOn || trimEnd > 0.001) && pt[0] >= xLoc - 0.5) ? 50 : 0;\n" +
        "} catch(err) {\n" +
        "    var tStart = " + tStart.toFixed(3) + ";\n" +
        "    var dur = " + duration + ";\n" +
        "    var tNorm = Math.min(1, Math.max(0, (time - tStart) / dur));\n" +
        "    var prog = tNorm * tNorm * (3 - 2 * tNorm);\n" +
        "    (time >= tStart && prog * " + Math.max(1, data.length - 1) + " >= " + i + ") ? 50 : 0;\n" +
        "}";
    }
  }

  function buildDotChart(comp, data, duration, bounds, maxXLabels, startTime) {
    removeLayersWithPrefix(comp, "Dot_Cursor");
    removeLayersWithPrefix(comp, "Trail_");
    buildDotChartSingleSeries(comp, data, duration, bounds, maxXLabels, 0, startTime);
    pruneOrphanedCallouts(comp, data.length);
  }

  function buildDotChartMulti(comp, seriesList, duration, bounds, maxXLabels, startTime) {
    removeLayersWithPrefix(comp, "Dot_Cursor");
    removeLayersWithPrefix(comp, "Trail_");
    for (var s = 0; s < seriesList.length; s++) {
      buildDotChartSingleSeries(comp, seriesList[s].data, duration, bounds, maxXLabels, s, startTime);
    }
    if (seriesList.length > 0) {
      pruneOrphanedCallouts(comp, seriesList[0].data.length);
    }
  }

  // Horizontal Legend built automatically when seriesList.length >= 2
  function buildChartLegend(comp, seriesList, preferredFont) {
    removeLayersWithPrefix(comp, "Chart_Legend_Swatches");
    removeLayersWithPrefix(comp, "Legend_Label_");
    if (!seriesList || seriesList.length < 2) return;

    var activeFont = resolveActiveCompFont(comp, preferredFont);
    var legendY = 104;
    var swatchW = 12;
    var swatchGap = 7;
    var itemGap = 24;

    var labelLayers = [];
    var itemWidths = [];
    var totalW = 0;

    for (var s = 0; s < seriesList.length; s++) {
      var lblName = "Legend_Label_" + (s + 1);
      var txtLyr = comp.layers.addText(String(seriesList[s].name || ("Series " + (s + 1))));
      txtLyr.name = lblName;

      var td = txtLyr.property("Source Text").value;
      td.resetCharStyle();
      applyDefaultFontSafe(td, activeFont);
      td.fontSize = 15;
      td.fillColor = [0.88, 0.9, 0.94];
      td.justification = ParagraphJustification.LEFT_JUSTIFY;
      txtLyr.property("Source Text").setValue(td);

      var rect = txtLyr.sourceRectAtTime(0, false);
      var textW = (rect && rect.width > 0) ? rect.width : (String(seriesList[s].name).length * 9);
      txtLyr.property("Transform").property("Anchor Point").setValue([
        rect ? rect.left : 0,
        rect ? (rect.top + rect.height / 2) : -6
      ]);
      applyTextColorEffect(txtLyr);

      labelLayers.push(txtLyr);
      var wItem = swatchW + swatchGap + textW;
      itemWidths.push(wItem);
      totalW += wItem;
      if (s > 0) totalW += itemGap;
    }

    var startX = (comp.width - totalW) / 2;
    var curX = startX;

    var swLayer = comp.layers.addShape();
    swLayer.name = "Chart_Legend_Swatches";
    swLayer.property("Transform").property("Position").setValue([comp.width / 2, legendY]);
    var swContents = swLayer.property("Contents");

    for (var j = 0; j < seriesList.length; j++) {
      var swCenterX = curX + swatchW / 2;
      var textX = curX + swatchW + swatchGap;

      labelLayers[j].property("Transform").property("Position").setValue([textX, legendY]);

      var gSw = swContents.addProperty("ADBE Vector Group");
      gSw.name = "Legend_Swatch_" + (j + 1);
      var gc = gSw.property("Contents");
      var rSw = gc.addProperty("ADBE Vector Shape - Rect");
      rSw.property("Size").setValue([swatchW, swatchW]);
      rSw.property("Position").setValue([swCenterX - comp.width / 2, 0]);
      var rcSw = gc.addProperty("ADBE Vector Filter - RC");
      rcSw.property("Radius").setValue(3);
      var fSw = gc.addProperty("ADBE Vector Graphic - Fill");
      var rgbDef = SERIES_PALETTE[j] || [64, 196, 255];
      fSw.property("Color").setValue(hex(rgbDef[0], rgbDef[1], rgbDef[2]));
      fSw.property("Color").expression = j === 0
        ? "try { thisComp.layer('Control').effect('Line color')('Color'); } catch(e) { [0.25, 0.77, 1, 1]; }"
        : "try { thisComp.layer('Control').effect('Series " + (j + 1) + " Color')('Color'); } catch(e) { [1, 0.54, 0.3, 1]; }";

      curX += itemWidths[j] + itemGap;
    }

    collapseShapeLayer(swLayer, "Chart_Legend_Swatches", null, null);
  }

  function refreshExistingCallouts(comp, data, bounds, durAnim, meta) {
    if (!comp || !data || !bounds || data.length < 2) return;
    pruneOrphanedCallouts(comp, data.length);

    var calloutEntries = [];
    for (var i = 1; i <= comp.numLayers; i++) {
      var lyr = comp.layer(i);
      var m = /^Callout_(\d+)_Line$/.exec(lyr.name);
      if (!m) continue;
      calloutEntries.push({ id: parseInt(m[1], 10), lineLyr: lyr });
    }
    if (calloutEntries.length === 0) return;
    calloutEntries.sort(function (a, b) { return a.id - b.id; });

    var tStart = (typeof durAnim === "number" && !isNaN(durAnim) && durAnim >= 0) ? durAnim : 4;
    var tRingEnd = tStart + 0.35;
    var tLineEnd = tStart + 0.65;
    var tLblStart = tStart + 0.25;
    var tLblEnd = tStart + 0.70;

    for (var c = 0; c < calloutEntries.length; c++) {
      var idNum = calloutEntries[c].id;
      var lineLyr = calloutEntries[c].lineLyr;
      var cm = {};
      try {
        if (lineLyr.comment && lineLyr.comment.indexOf("{") === 0) {
          cm = parseJSON(lineLyr.comment) || {};
        }
      } catch (eC) {}

      var idxA = parseInt(cm.idxA, 10);
      var idxB = parseInt(cm.idxB, 10);
      if (isNaN(idxA) || isNaN(idxB) || idxA < 0 || idxB >= data.length || idxA === idxB) continue;
      if (idxA > idxB) {
        var sw = idxA;
        idxA = idxB;
        idxB = sw;
      }

      var useStyle = cm.style === "l" ? "l" : "u";
      var forcedSide = cm.side === "below" ? "below" : "above";
      var placement = computeSmartCalloutPlacement(comp, data, bounds, idxA, idxB, forcedSide, idNum);

      var trailAName = "Trail_" + idxA;
      var trailBName = "Trail_" + idxB;
      var hasTrailA = layerExists(comp, trailAName);
      var hasTrailB = layerExists(comp, trailBName);

      var fracAVal = idxA / Math.max(1, data.length - 1);
      var yRatioAVal = (data[idxA].nilai - bounds.min) / bounds.range;
      var fracBVal = idxB / Math.max(1, data.length - 1);
      var yRatioBVal = (data[idxB].nilai - bounds.min) / bounds.range;

      var anchorASnippet = buildCalloutAnchorSnippet("_pA", hasTrailA, trailAName, fracAVal, yRatioAVal);
      var anchorBSnippet = buildCalloutAnchorSnippet("_pB", hasTrailB, trailBName, fracBVal, yRatioBVal);
      var refRatioStr = placement.refRatio.toFixed(6);

      var effectiveOffset =
        useStyle === "l"
          ? (placement.side === "above" ? -(22 + placement.tier * 36) : (22 + placement.tier * 36))
          : placement.bracketOffset;

      // Update Rings
      var ringDefs = [
        { name: "Callout_" + idNum + "_RingA", hasTrail: hasTrailA, trailName: trailAName, frac: fracAVal, yr: yRatioAVal },
        { name: "Callout_" + idNum + "_RingB", hasTrail: hasTrailB, trailName: trailBName, frac: fracBVal, yr: yRatioBVal }
      ];
      for (var r = 0; r < ringDefs.length; r++) {
        var rd = ringDefs[r];
        if (!layerExists(comp, rd.name)) continue;
        try {
          var rLyr = comp.layer(rd.name);
          if (rd.hasTrail) {
            rLyr.property("Transform").property("Position").expression =
              "try { thisComp.layer('" + rd.trailName + "').toComp([0, 0]); } catch(e) { value; }";
          } else {
            rLyr.property("Transform").property("Position").expression =
              "try {\n" +
              MARGIN_EXPR_HEADER +
              buildCalloutAnchorSnippet("_pR", false, rd.trailName, rd.frac, rd.yr) +
              "_pR;\n" +
              "} catch(e) { value; }";
          }
          rLyr.property("Transform").property("Scale").expression =
            "var _s = easeOut(time, " + tStart.toFixed(3) + ", " + tRingEnd.toFixed(3) + ", 0, 100); [_s, _s];";
          rLyr.property("Transform").property("Opacity").expression =
            "easeOut(time, " + tStart.toFixed(3) + ", " + (tStart + 0.25).toFixed(3) + ", 0, 100);";
        } catch (eR) {}
      }

      // Update Line (Bracket Offset, Path expr, Trim Paths keyframes)
      try {
        var fxOff = getEffectSafe(lineLyr, "Bracket Offset");
        if (fxOff) fxOff.property("Slider").setValue(effectiveOffset);

        var brkGrp = lineLyr.property("Contents").property("Callout_Bracket");
        var brkContents = brkGrp ? brkGrp.property("Contents") : null;
        if (brkContents) {
          var pathGrp = null;
          try { pathGrp = brkContents.property("ADBE Vector Shape - Group"); } catch (eP1) {}
          if (!pathGrp) {
            for (var pi = 1; pi <= brkContents.numProperties; pi++) {
              var pItem = brkContents.property(pi);
              if (pItem && pItem.matchName === "ADBE Vector Shape - Group") { pathGrp = pItem; break; }
            }
          }
          if (pathGrp) {
            pathGrp.property("Path").expression =
              buildCalloutLinePathExpr(useStyle, anchorASnippet, anchorBSnippet, refRatioStr);
          }

          var trimProp = null;
          try { trimProp = brkContents.property("ADBE Vector Filter - Trim"); } catch (eT1) {}
          if (trimProp) {
            var endProp = trimProp.property("End");
            if (endProp) {
              while (endProp.numKeys > 0) {
                endProp.removeKey(1);
              }
              endProp.setValue(0);
              endProp.setValueAtTime(tStart, 0);
              endProp.setValueAtTime(tLineEnd, 100);
              for (var k = 1; k <= endProp.numKeys; k++) {
                endProp.setTemporalEaseAtKey(
                  k,
                  [new KeyframeEase(0, 75)],
                  [new KeyframeEase(0, 33)]
                );
              }
            }
          }
        }
      } catch (eL) {}

      // Refresh Text diff (if format known) & Position/Opacity timing
      var textName = "Callout_" + idNum + "_Text";
      var valA = data[idxA].nilai;
      var valB = data[idxB].nilai;
      var diff = valB - valA;
      var pct = valA !== 0 ? (diff / Math.abs(valA)) * 100 : null;
      var isPositive = diff >= 0;

      if (layerExists(comp, textName)) {
        try {
          var txtLyr = comp.layer(textName);
          if (cm.format) {
            var pref = meta && meta.indPrefix !== undefined ? String(meta.indPrefix) : "";
            var suff = meta && meta.indSuffix !== undefined ? String(meta.indSuffix) : "";
            var dec = meta && meta.indDecimals !== undefined ? parseInt(meta.indDecimals, 10) : NaN;
            if (isNaN(dec)) {
              var bothInt = Math.abs(valA - Math.round(valA)) < 1e-6 && Math.abs(valB - Math.round(valB)) < 1e-6;
              dec = bothInt ? 0 : 2;
            }
            var newTxt = formatCalloutDiffText(diff, pct, cm.format, pref, suff, dec);
            var spTxt = txtLyr.property("Source Text");
            var td = spTxt.value;
            if (td.text !== newTxt) {
              td.text = newTxt;
              spTxt.setValue(td);
              var nr = txtLyr.sourceRectAtTime(0, false);
              txtLyr.property("Transform").property("Anchor Point").setValue([
                nr.left + nr.width / 2,
                nr.top + nr.height / 2
              ]);
            }
            cm.text = newTxt;
          }
          txtLyr.property("Transform").property("Position").expression =
            buildCalloutTextPosExpr(useStyle, lineLyr.name, anchorASnippet, anchorBSnippet, refRatioStr, tLblStart, tLblEnd);
          txtLyr.property("Transform").property("Opacity").expression =
            "easeOut(time, " + tLblStart.toFixed(3) + ", " + tLblEnd.toFixed(3) + ", 0, 100);";
        } catch (eTxt) {}
      }

      cm.id = idNum;
      cm.idxA = idxA;
      cm.idxB = idxB;
      cm.needTrailA = hasTrailA;
      cm.needTrailB = hasTrailB;
      cm.fracA = Number(fracAVal.toFixed(6));
      cm.yRatioA = Number(yRatioAVal.toFixed(6));
      cm.fracB = Number(fracBVal.toFixed(6));
      cm.yRatioB = Number(yRatioBVal.toFixed(6));
      cm.maxRatio = Number(placement.maxRatio.toFixed(6));
      cm.minRatio = Number(placement.minRatio.toFixed(6));
      cm.durAnim = Number(tStart.toFixed(4));
      cm.labelA = data[idxA].tanggal;
      cm.labelB = data[idxB].tanggal;
      cm.isPositive = isPositive;
      cm.side = placement.side;
      cm.tier = placement.tier;
      lineLyr.comment = stringifyJSON(cm);
    }
  }

  function pruneOrphanedCallouts(comp, dataLen) {
    if (!comp) return;
    var orphanIds = [];
    for (var i = 1; i <= comp.numLayers; i++) {
      var lyr = comp.layer(i);
      var m = /^Callout_(\d+)_Line$/.exec(lyr.name);
      if (!m) continue;
      var idStr = m[1];
      try {
        if (lyr.comment && lyr.comment.indexOf("{") === 0) {
          var cm = parseJSON(lyr.comment);
          if (cm && cm.idxA !== undefined && cm.idxB !== undefined) {
            var missingA = cm.needTrailA !== false && !layerExists(comp, "Trail_" + cm.idxA);
            var missingB = cm.needTrailB !== false && !layerExists(comp, "Trail_" + cm.idxB);
            var outOfRange = typeof dataLen === "number" && dataLen > 0 && (cm.idxA < 0 || cm.idxB >= dataLen);
            if (missingA || missingB || outOfRange) {
              orphanIds.push(idStr);
            }
          }
        }
      } catch (e) {}
    }
    for (var j = 0; j < orphanIds.length; j++) {
      removeLayersWithPrefix(comp, "Callout_" + orphanIds[j] + "_");
    }
  }

  function buildIndicatorBgExpressions(bgLayer, fixedW, fixedH, fixedTop) {
    try {
      var bgShapes = bgLayer.property("Contents").property("Background_Box").property("Contents");
      var rectShape = bgShapes.property("ADBE Vector Shape - Rect");
      var rc = bgShapes.property("ADBE Vector Filter - RC");
      var rectFill = bgShapes.property("ADBE Vector Graphic - Fill");

      var fw = Math.max(20, Math.ceil(fixedW));
      var fh = Math.max(16, Math.ceil(fixedH));
      var fTop = Number(fixedTop).toFixed(2);

      rectShape.property("Size").expression =
        "try {\n" +
        "    var t = thisComp.layer('Value_Indikator');\n" +
        "    var s = t.sourceRectAtTime(time, false);\n" +
        "    var fixed = (thisComp.layer('Control').effect('Indicator Fixed BG')('Checkbox') == 1);\n" +
        "    var w = fixed ? Math.max(" + fw + ", s.width) : s.width;\n" +
        "    var h = fixed ? Math.max(" + fh + ", s.height) : s.height;\n" +
        "    [w + 32, h + 18];\n" +
        "} catch(e) { value; }";

      rectShape.property("Position").expression =
        "try {\n" +
        "    var t = thisComp.layer('Value_Indikator');\n" +
        "    var s = t.sourceRectAtTime(time, false);\n" +
        "    var ctrl = thisComp.layer('Control');\n" +
        "    var fixed = (ctrl.effect('Indicator Fixed BG')('Checkbox') == 1);\n" +
        "    if (!fixed) {\n" +
        "        [s.left + s.width / 2, s.top + s.height / 2];\n" +
        "    } else {\n" +
        "        var align = Math.round(ctrl.effect('Indicator Align')('Slider'));\n" +
        "        var w = Math.max(" + fw + ", s.width);\n" +
        "        var h = Math.max(" + fh + ", s.height);\n" +
        "        var cx = (align === 0) ? (w / 2) : ((align === 2) ? -(w / 2) : 0);\n" +
        "        var cy = (" + fTop + ") + h / 2;\n" +
        "        [cx, cy];\n" +
        "    }\n" +
        "} catch(e) { value; }";

      rc.property("Radius").expression =
        "try { Math.max(0, thisComp.layer('Control').effect('Indicator Radius')('Slider')); } catch(e) { 8; }";

      rectFill.property("Color").expression =
        "try { thisComp.layer('Control').effect('Indicator BG Color')('Color'); } catch(e) { var c = thisComp.layer('Control').effect('Line color')('Color'); [c[0]*0.15, c[1]*0.15, c[2]*0.15, 1]; }";

      rectFill.property("Opacity").expression =
        "try { Math.min(100, Math.max(0, thisComp.layer('Control').effect('Indicator BG Opacity')('Slider'))); } catch(e) { 90; }";
    } catch (e) {}
  }

  function measureIndicatorMaxRect(tagLayer, widestStr) {
    var srcProp = tagLayer.property("Source Text");
    var hadExpr = false;
    try {
      if (srcProp.expression && srcProp.expressionEnabled) {
        hadExpr = true;
        srcProp.expressionEnabled = false;
      }
    } catch (e1) {}

    var prevDoc = srcProp.value;
    var prevText = prevDoc.text;
    var maxRect = { width: 120, height: 28, top: -22 };

    try {
      var tempDoc = srcProp.value;
      tempDoc.text = widestStr || "88.888,88";
      srcProp.setValue(tempDoc);
      maxRect = tagLayer.sourceRectAtTime(0, false);
    } catch (e2) {}

    try {
      var restoreDoc = srcProp.value;
      restoreDoc.text = prevText || "Value";
      srcProp.setValue(restoreDoc);
    } catch (e3) {}

    if (hadExpr) {
      try { srcProp.expressionEnabled = true; } catch (e4) {}
    }

    return maxRect;
  }

  function resolveActiveCompFont(comp, preferredFont) {
    var pref = trimStr(preferredFont);
    if (pref) return pref;
    if (!comp) return "";

    function readLyrFont(lyr) {
      if (!lyr) return "";
      try {
        var sp = lyr.property("Source Text");
        if (sp && sp.value && sp.value.font) return String(sp.value.font);
      } catch (e) {}
      return "";
    }

    if (layerExists(comp, "Value_Indikator")) {
      var vf = readLyrFont(comp.layer("Value_Indikator"));
      if (vf) return vf;
    }

    if (layerExists(comp, "Control")) {
      var meta = readBuildMeta(comp.layer("Control"));
      if (meta && meta.appliedFont) return String(meta.appliedFont);
    }

    var fallbackNames = ["YLabel_", "XLabel_", "Chart_Title"];
    for (var p = 0; p < fallbackNames.length; p++) {
      var prefix = fallbackNames[p];
      for (var i = 1; i <= comp.numLayers; i++) {
        var lyr = comp.layer(i);
        if (
          (prefix === "Chart_Title" && lyr.name === "Chart_Title") ||
          (prefix !== "Chart_Title" && lyr.name.indexOf(prefix) === 0 && lyr.name !== "XLabel_Group_Marker")
        ) {
          var f = readLyrFont(lyr);
          if (f) return f;
        }
      }
    }
    return "";
  }

  // Value_Indikator intro (only when Grid Intro Anim is ON, i.e. chart start > 0):
  // Swipe Up (slide +28px -> 0) + Fade In Opacity, layered on top of the user's static Position via 'value',
  // OR combined with Follow Line Chart mode (auto left-flush -> center -> right-flush + Y above line by Padding).
  var INDICATOR_INTRO_DUR = 0.5;
  var INDICATOR_INTRO_SLIDE = 28;

  function readIndicatorFollowState(comp) {
    if (!comp || !layerExists(comp, "Control")) return false;
    try {
      var fx = getEffectSafe(comp.layer("Control"), "Indicator Follow Line");
      return !!(fx && fx.property("Checkbox").value == 1);
    } catch (e) {
      return false;
    }
  }

  function buildIndicatorFollowPositionExpr(tStart) {
    var hasIntro = typeof tStart === "number" && !isNaN(tStart) && tStart > 0;
    var introSlideLine = hasIntro
      ? "var _sy = easeOut(time, " + tStart.toFixed(3) + ", " + (tStart + INDICATOR_INTRO_DUR).toFixed(3) + ", " + INDICATOR_INTRO_SLIDE + ", 0);\n"
      : "var _sy = 0;\n";

    return (
      "try {\n" +
      MARGIN_EXPR_HEADER +
      introSlideLine +
      "var _follow = 0;\n" +
      "try { _follow = (_ctrl.effect('Indicator Follow Line')('Checkbox') == 1) ? 1 : 0; } catch(eFl) {}\n" +
      "if (!_follow) {\n" +
      "    value + [0, _sy];\n" +
      "} else {\n" +
      "    var _tip = null;\n" +
      "    var _hasLine = false;\n" +
      "    try {\n" +
      "        var _line = thisComp.layer('Line_Chart');\n" +
      "        var _te = _line.content('Line').content('Trim Paths 1').end;\n" +
      "        var _pp = _line.content('Line').content('Path 1').path;\n" +
      "        _tip = _line.toComp(_pp.pointOnPath(_te / 100));\n" +
      "        _hasLine = true;\n" +
      "    } catch(eLn) {\n" +
      "        try {\n" +
      "            _tip = thisComp.layer('Dot_Cursor').toComp([0, 0]);\n" +
      "        } catch(eDot) {}\n" +
      "    }\n" +
      "    if (!_tip) {\n" +
      "        value + [0, _sy];\n" +
      "    } else {\n" +
      "        var _sc = 1;\n" +
      "        try { _sc = Math.max(0.1, _ctrl.effect('Indicator Size')('Slider') / 100); } catch(eSc) {}\n" +
      "        var _padY = 200;\n" +
      "        try { _padY = _ctrl.effect('Indicator Follow Padding')('Slider'); } catch(ePad) {}\n" +
      "        var _bgW = 140; var _bgH = 44; var _bgPosX = 0; var _bgPosY = -10;\n" +
      "        try {\n" +
      "            var _bgRect = thisComp.layer('Value_Indikator_BG').content('Background_Box').content('Rectangle Path 1');\n" +
      "            var _sz = _bgRect.size;\n" +
      "            var _rp = _bgRect.position;\n" +
      "            _bgW = _sz[0]; _bgH = _sz[1]; _bgPosX = _rp[0]; _bgPosY = _rp[1];\n" +
      "        } catch(eBg) {\n" +
      "            var _sr = sourceRectAtTime(time, false);\n" +
      "            _bgW = _sr.width + 32; _bgH = _sr.height + 18;\n" +
      "            _bgPosX = _sr.left + _sr.width / 2; _bgPosY = _sr.top + _sr.height / 2;\n" +
      "        }\n" +
      "        var _boxW = Math.max(10, _bgW * _sc);\n" +
      "        var _halfW = _boxW / 2;\n" +
      "        var _dx = 0;\n" +
      "        if (_hasLine) {\n" +
      "            try { _dx = thisComp.layer('Chart_Mover').transform.position[0]; } catch(eCm) {}\n" +
      "        }\n" +
      "        var _xStart = _cStart + _dx;\n" +
      "        var _xEnd = _cEnd + _dx;\n" +
      "        var _spanW = Math.max(1, _xEnd - _xStart);\n" +
      "        var _dL = Math.max(0, _tip[0] - _xStart);\n" +
      "        var _dR = Math.max(0, _xEnd - _tip[0]);\n" +
      "        var _alignOff = 0;\n" +
      "        if (_spanW <= _boxW * 2) {\n" +
      "            var _pX = Math.min(1, Math.max(0, _dL / _spanW));\n" +
      "            _alignOff = _halfW * (1 - 2 * _pX);\n" +
      "        } else {\n" +
      "            var _uL = Math.min(1, Math.max(0, _dL / _boxW));\n" +
      "            var _uR = Math.min(1, Math.max(0, _dR / _boxW));\n" +
      "            var _fL = 1 - (_uL * _uL * (3 - 2 * _uL));\n" +
      "            var _fR = 1 - (_uR * _uR * (3 - 2 * _uR));\n" +
      "            _alignOff = _halfW * (_fL - _fR);\n" +
      "        }\n" +
      "        var _centerX = _tip[0] + _alignOff;\n" +
      "        var _layerX = _centerX - _bgPosX * _sc;\n" +
      "        var _targetBottomY = _tip[1] - _padY;\n" +
      "        if (_targetBottomY - _bgH * _sc < 16) {\n" +
      "            _targetBottomY = 16 + _bgH * _sc;\n" +
      "        }\n" +
      "        var _layerY = _targetBottomY - (_bgPosY + _bgH / 2) * _sc;\n" +
      "        [_layerX, _layerY + _sy];\n" +
      "    }\n" +
      "}\n" +
      "} catch(e) { value; }"
    );
  }

  function applyIndicatorIntroAnim(tagLayer, tStart, followOn) {
    if (!tagLayer) return;
    var posProp = tagLayer.property("Transform").property("Position");
    var opProp = tagLayer.property("Transform").property("Opacity");
    var hasIntro = typeof tStart === "number" && !isNaN(tStart) && tStart > 0;
    var isFollow = !!followOn;

    if (isFollow) {
      try { posProp.expression = buildIndicatorFollowPositionExpr(tStart); } catch (ePF) {}
    } else if (hasIntro) {
      var t0p = tStart.toFixed(3);
      var t1p = (tStart + INDICATOR_INTRO_DUR).toFixed(3);
      try {
        posProp.expression =
          "var _sy = easeOut(time, " + t0p + ", " + t1p + ", " + INDICATOR_INTRO_SLIDE + ", 0);\n" +
          "value + [0, _sy];";
      } catch (eP) {}
    } else {
      try { posProp.expression = ""; } catch (eP2) {}
    }

    if (hasIntro) {
      var t0 = tStart.toFixed(3);
      var t1 = (tStart + INDICATOR_INTRO_DUR).toFixed(3);
      try {
        opProp.expression = "easeOut(time, " + t0 + ", " + t1 + ", 0, 100);";
      } catch (eO) {}
    } else {
      try {
        opProp.expression = "";
        opProp.setValue(100);
      } catch (eO2) {}
    }
  }

  // Read a Position value WITHOUT the intro swipe-up expression offset (prevents cumulative drift on Update)
  function readPreExprPosition(posProp) {
    if (!posProp) return null;
    try {
      var v = posProp.valueAtTime(0, true);
      if (v && v.length >= 2 && !isNaN(v[0])) return v;
    } catch (e) {}
    try { return posProp.value; } catch (e2) {}
    return null;
  }

  function buildValueIndikatorManual(comp, data, duration, prefix, suffix, numDecimals, preferredFont, startTime) {
    var activeFont = resolveActiveCompFont(comp, preferredFont);
    var tStart = (typeof startTime === "number" && !isNaN(startTime) && startTime >= 0) ? startTime : CHART_INTRO_DUR;
    removeLayersWithPrefix(comp, "Value_Indikator");

    var m = getLayoutMetrics(comp);
    var ctrlLayer = getOrCreateControlLayer(comp, 24);
    ensureIndicatorEffects(ctrlLayer);

    var vals = [];
    var maxAbsVal = 0;
    var hasNegative = false;
    for (var i = 0; i < data.length; i++) {
      vals.push(data[i].nilai);
      if (Math.abs(data[i].nilai) > maxAbsVal) maxAbsVal = Math.abs(data[i].nilai);
      if (data[i].nilai < 0) hasNegative = true;
    }
    var dataArrayString = "[" + vals.join(",") + "]";

    var d = Math.max(0, Math.min(4, parseInt(numDecimals, 10) || 0));
    var prefStr = String(prefix || "");
    var suffStr = String(suffix || "");
    var prefEsc = prefStr.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
    var suffEsc = suffStr.replace(/\\/g, "\\\\").replace(/'/g, "\\'");

    // Build widest possible sample string (replacing digits with "8") for anti-jitter Fixed BG
    var sampleMaxFormatted = formatCurrency(hasNegative ? -maxAbsVal : maxAbsVal, d);
    var widestStr = prefStr + sampleMaxFormatted.replace(/[0-9]/g, "8") + suffStr;

    var alignVal = 1;
    try {
      alignVal = Math.round(getEffectSafe(ctrlLayer, "Indicator Align").property("Slider").value);
    } catch (eA) {}
    var justif =
      alignVal === 0
        ? ParagraphJustification.LEFT_JUSTIFY
        : (alignVal === 2 ? ParagraphJustification.RIGHT_JUSTIFY : ParagraphJustification.CENTER_JUSTIFY);

    var tagLayer = comp.layers.addText(widestStr);
    tagLayer.name = "Value_Indikator";
    tagLayer.comment = widestStr;

    var tagTextProp = tagLayer.property("Source Text");
    var tagTextVal = tagTextProp.value;
    tagTextVal.resetCharStyle();
    applyDefaultFontSafe(tagTextVal, activeFont);
    tagTextVal.fontSize = 24;
    tagTextVal.fillColor = [1, 1, 1];
    tagTextVal.justification = justif;
    tagTextProp.setValue(tagTextVal);

    // Measure max text bounding box before enabling live expression
    var maxRect = tagLayer.sourceRectAtTime(0, false);

    // Live text color via Fill effect linked to Control -> Indicator Text Color
    try {
      var fillFx = tagLayer.property("Effects").addProperty("ADBE Fill");
      fillFx.name = "Indicator Text Fill";
      fillFx.property("Color").expression =
        "try { thisComp.layer('Control').effect('Indicator Text Color')('Color'); } catch(e) { [1, 1, 1, 1]; }";
    } catch (eFill) {}

    // Sub-pixel accurate value mapping (margin-aware):
    tagTextProp.expression =
      "var progress = 0;\n" +
      "try {\n" +
      MARGIN_EXPR_HEADER +
      "    var targetLayer = thisComp.layer('Line_Chart');\n" +
      "    var trimEnd = targetLayer.content('Line').content('Trim Paths 1').end;\n" +
      "    var pathProp = targetLayer.content('Line').content('Path 1').path;\n" +
      "    var pt = pathProp.pointOnPath(trimEnd / 100);\n" +
      "    progress = (pt[0] - (_cStart - _ax)) / _cW;\n" +
      "    if (progress < 0) progress = 0;\n" +
      "    if (progress > 1) progress = 1;\n" +
      "} catch(err) {\n" +
      "    var tStart = " + tStart.toFixed(3) + ";\n" +
      "    var dur = " + duration + ";\n" +
      "    var tNorm = Math.min(1, Math.max(0, (time - tStart) / dur));\n" +
      "    progress = tNorm * tNorm * (3 - 2 * tNorm);\n" +
      "}\n" +
      "var csvData = " + dataArrayString + ";\n" +
      "var dataIndex = progress * (csvData.length - 1);\n" +
      "var idxLow = Math.floor(dataIndex);\n" +
      "var idxHigh = Math.min(csvData.length - 1, Math.ceil(dataIndex));\n" +
      "var t = dataIndex - idxLow;\n" +
      "var currentVal = csvData[idxLow] + (csvData[idxHigh] - csvData[idxLow]) * t;\n" +
      "if (isNaN(currentVal)) currentVal = csvData[idxLow];\n" +
      "var isNeg = currentVal < 0;\n" +
      "var fixedStr = Math.abs(currentVal).toFixed(" + d + ");\n" +
      "if (parseFloat(fixedStr) === 0) isNeg = false;\n" +
      "var parts = fixedStr.split('.');\n" +
      "var mainStr = parts[0];\n" +
      "var decStr = (" + d + " > 0 && parts.length > 1) ? (',' + parts[1]) : '';\n" +
      "var reg = /(\\d+)(\\d{3})/;\n" +
      "while (reg.test(mainStr)) { mainStr = mainStr.replace(reg, '$1.$2'); }\n" +
      "'" + prefEsc + "' + (isNeg ? '-' : '') + mainStr + decStr + '" + suffEsc + "';";

    var defaultIndPos = [m.w / 2, (m.h / 2) - 150];
    if (layerExists(comp, "Chart_Mover")) {
      tagLayer.property("Transform").property("Position").setValue([1119, 897]);
      var trackMeta = readBuildMeta(ctrlLayer);
      trackMeta.preTrackIndPos = defaultIndPos;
      writeBuildMeta(ctrlLayer, trackMeta);
    } else {
      tagLayer.property("Transform").property("Position").setValue(defaultIndPos);
    }
    tagLayer.property("Transform").property("Scale").expression =
      "try { var s = thisComp.layer('Control').effect('Indicator Size')('Slider'); [s, s]; } catch(e) { value; }";
    applyIndicatorIntroAnim(tagLayer, tStart, readIndicatorFollowState(comp));

    // Real ShapeLayer background box parented to Value_Indikator
    // Explicitly reset Scale to [100, 100] AFTER parenting so AE doesn't counter-scale when Indicator Size != 100%
    var bgLayer = comp.layers.addShape();
    bgLayer.name = "Value_Indikator_BG";
    bgLayer.parent = tagLayer;
    bgLayer.property("Transform").property("Anchor Point").setValue([0, 0]);
    bgLayer.property("Transform").property("Position").setValue([0, 0]);
    bgLayer.property("Transform").property("Scale").setValue([100, 100]);
    bgLayer.property("Transform").property("Rotation").setValue(0);
    bgLayer.property("Transform").property("Opacity").expression =
      "try { thisComp.layer('Value_Indikator').transform.opacity; } catch(e) { 100; }";

    var bgContents = bgLayer.property("Contents");
    var bgGroup = bgContents.addProperty("ADBE Vector Group");
    bgGroup.name = "Background_Box";
    var bgShapes = bgGroup.property("Contents");

    bgShapes.addProperty("ADBE Vector Shape - Rect");
    bgShapes.addProperty("ADBE Vector Filter - RC").property("Radius").setValue(8);
    bgShapes.addProperty("ADBE Vector Graphic - Fill");

    var rectStroke = bgShapes.addProperty("ADBE Vector Graphic - Stroke");
    rectStroke.property("Color").expression =
      "try { thisComp.layer('Control').effect('Line color')('Color'); } catch(e) { [0.25, 0.77, 1, 1]; }";
    rectStroke.property("Stroke Width").setValue(1);
    rectStroke.property("Opacity").expression =
      "try { var op = thisComp.layer('Control').effect('Indicator BG Opacity')('Slider'); Math.min(35, op * 0.35); } catch(e) { 30; }";

    buildIndicatorBgExpressions(bgLayer, maxRect.width, maxRect.height, maxRect.top);
  }

  function buildValueIndikatorMulti(comp, seriesList, duration, prefix, suffix, numDecimals, preferredFont, startTime) {
    if (!seriesList || seriesList.length <= 1) {
      if (seriesList && seriesList.length === 1) {
        buildValueIndikatorManual(comp, seriesList[0].data, duration, prefix, suffix, numDecimals, preferredFont, startTime);
      }
      return;
    }

    var activeFont = resolveActiveCompFont(comp, preferredFont);
    var tStart = (typeof startTime === "number" && !isNaN(startTime) && startTime >= 0) ? startTime : CHART_INTRO_DUR;
    removeLayersWithPrefix(comp, "Value_Indikator");

    var m = getLayoutMetrics(comp);
    var ctrlLayer = getOrCreateControlLayer(comp, 24);
    ensureIndicatorEffects(ctrlLayer);

    var d = Math.max(0, Math.min(4, parseInt(numDecimals, 10) || 0));
    var prefStr = String(prefix || "");
    var suffStr = String(suffix || "");
    var prefEsc = prefStr.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
    var suffEsc = suffStr.replace(/\\/g, "\\\\").replace(/'/g, "\\'");

    var widestLines = [];
    var seriesJsonParts = [];

    for (var s = 0; s < seriesList.length; s++) {
      var sr = seriesList[s];
      var sData = sr.data;
      var sName = String(sr.name || ("S" + (s + 1)));
      var sNameEsc = sName.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
      var lineTargetName = s === 0 ? "Line_Chart" : ("Line_Chart_S" + (s + 1));

      var vals = [];
      var maxAbsVal = 0;
      var hasNeg = false;
      for (var i = 0; i < sData.length; i++) {
        vals.push(sData[i].nilai);
        if (Math.abs(sData[i].nilai) > maxAbsVal) maxAbsVal = Math.abs(sData[i].nilai);
        if (sData[i].nilai < 0) hasNeg = true;
      }
      var sampleMaxFmt = formatCurrency(hasNeg ? -maxAbsVal : maxAbsVal, d);
      widestLines.push(sName + ": " + prefStr + sampleMaxFmt.replace(/[0-9]/g, "8") + suffStr);
      seriesJsonParts.push("{name:'" + sNameEsc + "',layer:'" + lineTargetName + "',vals:[" + vals.join(",") + "]}");
    }

    var widestStr = widestLines.join("\r");

    var alignVal = 1;
    try {
      alignVal = Math.round(getEffectSafe(ctrlLayer, "Indicator Align").property("Slider").value);
    } catch (eA) {}
    var justif =
      alignVal === 0
        ? ParagraphJustification.LEFT_JUSTIFY
        : (alignVal === 2 ? ParagraphJustification.RIGHT_JUSTIFY : ParagraphJustification.CENTER_JUSTIFY);

    var tagLayer = comp.layers.addText(widestStr);
    tagLayer.name = "Value_Indikator";
    tagLayer.comment = widestStr;

    var tagTextProp = tagLayer.property("Source Text");
    var tagTextVal = tagTextProp.value;
    tagTextVal.resetCharStyle();
    applyDefaultFontSafe(tagTextVal, activeFont);
    tagTextVal.fontSize = 20;
    tagTextVal.fillColor = [1, 1, 1];
    tagTextVal.justification = justif;
    tagTextProp.setValue(tagTextVal);

    var maxRect = tagLayer.sourceRectAtTime(0, false);

    try {
      var fillFx = tagLayer.property("Effects").addProperty("ADBE Fill");
      fillFx.name = "Indicator Text Fill";
      fillFx.property("Color").expression =
        "try { thisComp.layer('Control').effect('Indicator Text Color')('Color'); } catch(e) { [1, 1, 1, 1]; }";
    } catch (eFill) {}

    tagTextProp.expression =
      MARGIN_EXPR_HEADER +
      "var _series = [" + seriesJsonParts.join(",") + "];\n" +
      "var _out = [];\n" +
      "for (var _si = 0; _si < _series.length; _si++) {\n" +
      "    var _sr = _series[_si];\n" +
      "    var _prog = 0;\n" +
      "    try {\n" +
      "        var _tl = thisComp.layer(_sr.layer);\n" +
      "        var _te = _tl.content('Line').content('Trim Paths 1').end;\n" +
      "        var _pp = _tl.content('Line').content('Path 1').path;\n" +
      "        var _pt = _pp.pointOnPath(_te / 100);\n" +
      "        _prog = (_pt[0] - (_cStart - _ax)) / _cW;\n" +
      "        if (_prog < 0) _prog = 0;\n" +
      "        if (_prog > 1) _prog = 1;\n" +
      "    } catch(err) {\n" +
      "        var _ts = " + tStart.toFixed(3) + ";\n" +
      "        var _dur = " + duration + ";\n" +
      "        var _tn = Math.min(1, Math.max(0, (time - _ts) / _dur));\n" +
      "        _prog = _tn * _tn * (3 - 2 * _tn);\n" +
      "    }\n" +
      "    var _v = _sr.vals;\n" +
      "    var _di = _prog * (_v.length - 1);\n" +
      "    var _i0 = Math.floor(_di);\n" +
      "    var _i1 = Math.min(_v.length - 1, Math.ceil(_di));\n" +
      "    var _cv = _v[_i0] + (_v[_i1] - _v[_i0]) * (_di - _i0);\n" +
      "    if (isNaN(_cv)) _cv = _v[_i0];\n" +
      "    var _neg = _cv < 0;\n" +
      "    var _fs = Math.abs(_cv).toFixed(" + d + ");\n" +
      "    if (parseFloat(_fs) === 0) _neg = false;\n" +
      "    var _ps = _fs.split('.');\n" +
      "    var _ms = _ps[0];\n" +
      "    var _ds = (" + d + " > 0 && _ps.length > 1) ? (',' + _ps[1]) : '';\n" +
      "    var _rg = /(\\d+)(\\d{3})/;\n" +
      "    while (_rg.test(_ms)) { _ms = _ms.replace(_rg, '$1.$2'); }\n" +
      "    _out.push(_sr.name + ': " + prefEsc + "' + (_neg ? '-' : '') + _ms + _ds + '" + suffEsc + "');\n" +
      "}\n" +
      "_out.join('\\r');";

    var defaultIndPos = [m.w / 2, (m.h / 2) - 150];
    if (layerExists(comp, "Chart_Mover")) {
      tagLayer.property("Transform").property("Position").setValue([1119, 897]);
      var trackMeta = readBuildMeta(ctrlLayer);
      trackMeta.preTrackIndPos = defaultIndPos;
      writeBuildMeta(ctrlLayer, trackMeta);
    } else {
      tagLayer.property("Transform").property("Position").setValue(defaultIndPos);
    }
    tagLayer.property("Transform").property("Scale").expression =
      "try { var s = thisComp.layer('Control').effect('Indicator Size')('Slider'); [s, s]; } catch(e) { value; }";
    applyIndicatorIntroAnim(tagLayer, tStart, readIndicatorFollowState(comp));

    var bgLayer = comp.layers.addShape();
    bgLayer.name = "Value_Indikator_BG";
    bgLayer.parent = tagLayer;
    bgLayer.property("Transform").property("Anchor Point").setValue([0, 0]);
    bgLayer.property("Transform").property("Position").setValue([0, 0]);
    bgLayer.property("Transform").property("Scale").setValue([100, 100]);
    bgLayer.property("Transform").property("Rotation").setValue(0);
    bgLayer.property("Transform").property("Opacity").expression =
      "try { thisComp.layer('Value_Indikator').transform.opacity; } catch(e) { 100; }";

    var bgContents = bgLayer.property("Contents");
    var bgGroup = bgContents.addProperty("ADBE Vector Group");
    bgGroup.name = "Background_Box";
    var bgShapes = bgGroup.property("Contents");

    bgShapes.addProperty("ADBE Vector Shape - Rect");
    bgShapes.addProperty("ADBE Vector Filter - RC").property("Radius").setValue(8);
    bgShapes.addProperty("ADBE Vector Graphic - Fill");

    var rectStroke = bgShapes.addProperty("ADBE Vector Graphic - Stroke");
    rectStroke.property("Color").expression =
      "try { thisComp.layer('Control').effect('Line color')('Color'); } catch(e) { [0.25, 0.77, 1, 1]; }";
    rectStroke.property("Stroke Width").setValue(1);
    rectStroke.property("Opacity").expression =
      "try { var op = thisComp.layer('Control').effect('Indicator BG Opacity')('Slider'); Math.min(35, op * 0.35); } catch(e) { 30; }";

    buildIndicatorBgExpressions(bgLayer, maxRect.width, maxRect.height, maxRect.top);
  }

  function addChartTitle(comp, titleText) {
    if (layerExists(comp, "Chart_Title")) {
      var existingLayer = comp.layer("Chart_Title");
      var tp = existingLayer.property("Source Text").value;
      tp.text = titleText;
      existingLayer.property("Source Text").setValue(tp);
      existingLayer.property("Transform").property("Position").setValue([comp.width / 2, 70]);
      applyTextColorEffect(existingLayer);
      return;
    }
    var titleLayer = comp.layers.addText(titleText);
    titleLayer.name = "Chart_Title";
    var tp2 = titleLayer.property("Source Text").value;
    tp2.resetCharStyle();
    applyDefaultFontSafe(tp2);
    tp2.fontSize = 32;
    tp2.fillColor = [1, 1, 1];
    tp2.justification = ParagraphJustification.CENTER_JUSTIFY;
    titleLayer.property("Source Text").setValue(tp2);
    titleLayer.property("Transform").property("Position").setValue([comp.width / 2, 70]);
    applyTextColorEffect(titleLayer);
  }

  function addBackground(comp) {
    var bgLayer = null;
    if (layerExists(comp, "Background")) {
      bgLayer = comp.layer("Background");
      try {
        bgLayer.property("Contents").property("ADBE Vector Shape - Rect").property("Size").setValue([comp.width, comp.height]);
        bgLayer.property("Transform").property("Position").setValue([comp.width / 2, comp.height / 2]);
      } catch (e) {}
    } else {
      bgLayer = comp.layers.addShape();
      bgLayer.name = "Background";

      var contents = bgLayer.property("Contents");
      var rect = contents.addProperty("ADBE Vector Shape - Rect");
      rect.property("Size").setValue([comp.width, comp.height]);

      var fill = contents.addProperty("ADBE Vector Graphic - Fill");
      bgLayer.property("Transform").property("Position").setValue([comp.width / 2, comp.height / 2]);

      fill.property("Color").expression =
        "thisComp.layer('Control').effect('Background color')('Color');";
    }
    bgLayer.moveToEnd();
  }

  // ── GUIDE LAYER 9:16 (FIT TO COMP HEIGHT, DASHED STROKE, LOCKED, VISIBLE ONLY IN TRACKING) ──
  function buildTrackingGuide9x16(comp, visible) {
    removeLayersWithPrefix(comp, "Tracking_Guide_9x16");

    var guideLayer = comp.layers.addShape();
    guideLayer.name = "Tracking_Guide_9x16";

    var posProp = guideLayer.property("Transform").property("Position");
    posProp.setValue([comp.width / 2, comp.height / 2]);
    posProp.expression = "[thisComp.width / 2, thisComp.height / 2];";

    var contents = guideLayer.property("Contents");
    var grp = contents.addProperty("ADBE Vector Group");
    grp.name = "Guide_Frame_9x16";
    var grpContents = grp.property("Contents");

    var rect = grpContents.addProperty("ADBE Vector Shape - Rect");
    var guideW = (comp.height * 9) / 16;
    rect.property("Size").setValue([guideW, comp.height]);
    rect.property("Size").expression = "[thisComp.height * 9 / 16, thisComp.height];";
    rect.property("Position").setValue([0, 0]);

    var stroke = grpContents.addProperty("ADBE Vector Graphic - Stroke");
    stroke.property("Color").setValue(hex(251, 191, 36)); // #FBBF24 warm amber guide
    stroke.property("Stroke Width").setValue(1.5);
    stroke.property("Opacity").setValue(65);

    try {
      var dashes = stroke.property("Dashes");
      var d1 = dashes.addProperty("ADBE Vector Stroke Dash 1");
      var g1 = dashes.addProperty("ADBE Vector Stroke Gap 1");
      d1.setValue(10);
      g1.setValue(8);
    } catch (eDash) {}

    guideLayer = collapseShapeLayer(guideLayer, "Tracking_Guide_9x16", null, null);
    try { guideLayer.guideLayer = true; } catch (eGuide) {}
    try { guideLayer.enabled = !!visible; } catch (eEn) {}
    try { guideLayer.locked = true; } catch (eLock) {}
    return guideLayer;
  }

  function setTrackingGuideVisibility(comp, visible) {
    if (!comp) return;
    if (!layerExists(comp, "Tracking_Guide_9x16")) {
      buildTrackingGuide9x16(comp, !!visible);
      return;
    }
    var lyr = comp.layer("Tracking_Guide_9x16");
    try { if (lyr.locked) lyr.locked = false; } catch (eU) {}
    try { lyr.guideLayer = true; } catch (eG) {}
    try { lyr.enabled = !!visible; } catch (eE) {}
    try { lyr.locked = true; } catch (eL) {}
  }

  function resetTwoKeyEase(prop, t1, v1, t2, v2, inInf, outInf) {
    if (!prop) return;
    try {
      while (prop.numKeys > 0) {
        prop.removeKey(prop.numKeys);
      }
      prop.setValue(v1);
      prop.setValueAtTime(t1, v1);
      prop.setValueAtTime(t2, v2);
      for (var k = 1; k <= prop.numKeys; k++) {
        prop.setTemporalEaseAtKey(
          k,
          [new KeyframeEase(0, inInf)],
          [new KeyframeEase(0, outInf)]
        );
      }
    } catch (e) {}
  }

  function shiftKeysByDelta(prop, delta, inInf, outInf) {
    if (!prop || prop.numKeys === 0 || Math.abs(delta) < 1e-6) return;
    try {
      var saved = [];
      for (var k = 1; k <= prop.numKeys; k++) {
        saved.push({ t: prop.keyTime(k), v: prop.keyValue(k) });
      }
      while (prop.numKeys > 0) {
        prop.removeKey(prop.numKeys);
      }
      for (var i = 0; i < saved.length; i++) {
        prop.setValueAtTime(Math.max(0, saved[i].t + delta), saved[i].v);
      }
      for (var j = 1; j <= prop.numKeys; j++) {
        prop.setTemporalEaseAtKey(
          j,
          [new KeyframeEase(0, inInf)],
          [new KeyframeEase(0, outInf)]
        );
      }
    } catch (e) {}
  }

  function replaceEaseOutWindow(expr, t0, t1) {
    if (!expr) return expr;
    return String(expr).replace(
      /easeOut\(\s*time\s*,\s*[-0-9.]+\s*,\s*[-0-9.]+\s*,/g,
      "easeOut(time, " + t0.toFixed(3) + ", " + t1.toFixed(3) + ","
    );
  }

  function ensureGridIntroLinkedOnLegacy(comp) {
    if (!comp) return;
    var gridIntroTrimExpr =
      "try { (thisComp.layer('Control').effect('Grid Intro Anim')('Checkbox') == 1) ? value : 100; } catch(e) { value; }";

    if (layerExists(comp, "Grid_Lines")) {
      try {
        var root = comp.layer("Grid_Lines").property("Contents");
        var defs = [
          { name: "Baseline", t0: 0, t1: 0.45 },
          { name: "Grid_Horizontal", t0: 0.10, t1: 0.65 },
          { name: "Grid_Vertical", t0: 0.18, t1: 0.72 }
        ];
        for (var g = 0; g < defs.length; g++) {
          var grp = null;
          try { grp = root.property(defs[g].name); } catch (eG) {}
          if (!grp) continue;
          var gc = grp.property("Contents");
          var tr = null;
          for (var p = 1; p <= gc.numProperties; p++) {
            var item = gc.property(p);
            if (item && item.matchName === "ADBE Vector Filter - Trim") {
              tr = item;
              break;
            }
          }
          if (!tr) {
            tr = gc.addProperty("ADBE Vector Filter - Trim");
            tr.property("Start").setValue(0);
            resetTwoKeyEase(tr.property("End"), defs[g].t0, 0, defs[g].t1, 100, 75, 33);
          }
          if (!tr.property("End").expression || tr.property("End").expression.indexOf("Grid Intro Anim") === -1) {
            tr.property("End").expression = gridIntroTrimExpr;
          }
        }
      } catch (eGL) {}
    }

    var yLayers = [];
    var xLayers = [];
    for (var i = 1; i <= comp.numLayers; i++) {
      var lyr = comp.layer(i);
      if (lyr.name.indexOf("YLabel_") === 0) yLayers.push(lyr);
      else if (lyr.name.indexOf("XLabel_") === 0 && lyr.name !== "XLabel_Group_Marker") xLayers.push(lyr);
    }

    for (var yi = 0; yi < yLayers.length; yi++) {
      var yl = yLayers[yi];
      var yOp = yl.property("Transform").property("Opacity");
      if (!yOp.expression || yOp.expression.indexOf("Grid Intro Anim") === -1) {
        var ys = 0.15 + (yi / Math.max(1, yLayers.length - 1)) * 0.25;
        var ye = ys + 0.32;
        yOp.expression =
          "try { (thisComp.layer('Control').effect('Grid Intro Anim')('Checkbox') == 1) ? easeOut(time, " + ys.toFixed(3) + ", " + ye.toFixed(3) + ", 0, 100) : 100; } catch(e) { 100; }";
      }
    }

    for (var xi = 0; xi < xLayers.length; xi++) {
      var xl = xLayers[xi];
      var xOp = xl.property("Transform").property("Opacity");
      if (!xOp.expression || xOp.expression.indexOf("Grid Intro Anim") === -1) {
        var xs = 0.18 + (xi / Math.max(1, xLayers.length - 1)) * 0.30;
        var xe = xs + 0.30;
        xOp.expression =
          "try { (thisComp.layer('Control').effect('Grid Intro Anim')('Checkbox') == 1) ? easeOut(time, " + xs.toFixed(3) + ", " + xe.toFixed(3) + ", 0, 100) : 100; } catch(e) { 100; }";
      }
    }
  }

  function retimeCompChartStart(comp, oldStart, newStart, durAnim) {
    if (!comp) return;
    var delta = newStart - oldStart;
    if (Math.abs(delta) < 1e-4) return;
    var newEnd = newStart + durAnim;

    for (var i = 1; i <= comp.numLayers; i++) {
      var lyr = comp.layer(i);
      var n = lyr.name;

      // 1. Line_Chart*
      if (n.indexOf("Line_Chart") === 0) {
        try {
          var endProp = lyr
            .property("Contents")
            .property("Line")
            .property("Contents")
            .property("ADBE Vector Filter - Trim")
            .property("End");
          resetTwoKeyEase(endProp, newStart, 0, newEnd, 100, 33, 33);
        } catch (eL) {}
        try {
          var lOp = lyr.property("Transform").property("Opacity");
          if (newStart > 0) {
            lOp.expression = "try { (content('Line').content('Trim Paths 1').end <= 0.001) ? 0 : 100; } catch(e) { 100; }";
          } else {
            lOp.expression = "";
            lOp.setValue(100);
          }
        } catch (eLO) {}
      }

      // 2. Bar_Chart*
      else if (n.indexOf("Bar_") === 0) {
        try {
          var bContents = lyr.property("Contents");
          for (var bi = 1; bi <= bContents.numProperties; bi++) {
            var bGrp = bContents.property(bi);
            if (bGrp && bGrp.matchName === "ADBE Vector Group") {
              shiftKeysByDelta(bGrp.property("Transform").property("Scale"), delta, 33, 33);
            }
          }
        } catch (eB) {}
      }

      // 3. Dot_Cursor*
      else if (n.indexOf("Dot_Cursor") === 0) {
        try {
          var dPos = lyr.property("Transform").property("Position");
          if (dPos.expression && dPos.expression.indexOf("var tStart =") !== -1) {
            dPos.expression = dPos.expression.replace(/var tStart = [-0-9.]+;/g, "var tStart = " + newStart.toFixed(3) + ";");
          }
          var dOp = lyr.property("Transform").property("Opacity");
          if (newStart > 0) {
            dOp.expression = "easeOut(time, " + newStart.toFixed(3) + ", " + (newStart + 0.15).toFixed(3) + ", 0, 100);";
          } else {
            dOp.expression = "";
            dOp.setValue(100);
          }
        } catch (eD) {}
      }

      // 4. Trail_*
      else if (n.indexOf("Trail_") === 0) {
        try {
          var tOp = lyr.property("Transform").property("Opacity");
          if (tOp.expression && tOp.expression.indexOf("var tStart =") !== -1) {
            tOp.expression = tOp.expression.replace(/var tStart = [-0-9.]+;/g, "var tStart = " + newStart.toFixed(3) + ";");
          }
        } catch (eT) {}
      }

      // 5. Tracking_HLine
      else if (n === "Tracking_HLine") {
        try {
          lyr.property("Transform").property("Opacity").expression =
            "try {\n" +
            "    var on = thisComp.layer('Control').effect('Tracking H-Line')('Checkbox');\n" +
            (newStart > 0
              ? "    (on == 1) ? easeOut(time, " + newStart.toFixed(3) + ", " + (newStart + 0.2).toFixed(3) + ", 0, 55) : 0;\n"
              : "    (on == 1) ? 55 : 0;\n") +
            "} catch(e) {\n" +
            "    0;\n" +
            "}";
        } catch (eH) {}
      }

      // 6. Value_Indikator & BG
      else if (n === "Value_Indikator") {
        try {
          var stProp = lyr.property("Source Text");
          if (stProp.expression) {
            stProp.expression = stProp.expression
              .replace(/var tStart = [-0-9.]+;/g, "var tStart = " + newStart.toFixed(3) + ";")
              .replace(/var _ts = [-0-9.]+;/g, "var _ts = " + newStart.toFixed(3) + ";");
          }
          applyIndicatorIntroAnim(lyr, newStart, readIndicatorFollowState(comp));
        } catch (eV) {}
      }

      // 7. High_Line & Low_Line
      else if (n === "High_Line" || n === "Low_Line") {
        try {
          var hlEnd = lyr
            .property("Contents")
            .property("HL_Group")
            .property("Contents")
            .property("ADBE Vector Filter - Trim")
            .property("End");
          resetTwoKeyEase(hlEnd, newEnd, 0, newEnd + 0.6, 100, 75, 33);
        } catch (eHL) {}
      }

      // 8. High_Label & Low_Label
      else if (n === "High_Label" || n === "Low_Label") {
        try {
          var hlPos = lyr.property("Transform").property("Position");
          if (hlPos.expression) hlPos.expression = replaceEaseOutWindow(hlPos.expression, newEnd + 0.15, newEnd + 0.60);
          var hlOp = lyr.property("Transform").property("Opacity");
          if (hlOp.expression) hlOp.expression = replaceEaseOutWindow(hlOp.expression, newEnd + 0.15, newEnd + 0.60);
        } catch (eHLL) {}
      }

      // 9. Callout_*_Line, RingA/B, Text
      else if (/^Callout_(\d+)_Line$/.test(n)) {
        try {
          var cEnd = lyr
            .property("Contents")
            .property("Callout_Bracket")
            .property("Contents")
            .property("ADBE Vector Filter - Trim")
            .property("End");
          resetTwoKeyEase(cEnd, newEnd, 0, newEnd + 0.65, 100, 75, 33);
          if (lyr.comment && lyr.comment.indexOf("{") === 0) {
            var cm = parseJSON(lyr.comment);
            if (cm) {
              cm.durAnim = Number(newEnd.toFixed(4));
              lyr.comment = stringifyJSON(cm);
            }
          }
        } catch (eCL) {}
      } else if (/^Callout_(\d+)_Ring[AB]$/.test(n)) {
        try {
          var rSc = lyr.property("Transform").property("Scale");
          if (rSc.expression) rSc.expression = replaceEaseOutWindow(rSc.expression, newEnd, newEnd + 0.35);
          var rOp = lyr.property("Transform").property("Opacity");
          if (rOp.expression) rOp.expression = replaceEaseOutWindow(rOp.expression, newEnd, newEnd + 0.25);
        } catch (eCR) {}
      } else if (/^Callout_(\d+)_Text$/.test(n)) {
        try {
          var cPos = lyr.property("Transform").property("Position");
          if (cPos.expression) cPos.expression = replaceEaseOutWindow(cPos.expression, newEnd + 0.25, newEnd + 0.70);
          var cOp = lyr.property("Transform").property("Opacity");
          if (cOp.expression) cOp.expression = replaceEaseOutWindow(cOp.expression, newEnd + 0.25, newEnd + 0.70);
        } catch (eCT) {}
      }
    }
  }

  // ── FUNGSI INTI TRACKING & CENTERING ──
  var TRACKING_VERTICAL_YLABEL_X = 764;
  var TRACKING_VERTICAL_IND_POS = [1119, 897];

  function disableTracking(comp, keepStateForRebuild) {
    if (!layerExists(comp, "Chart_Mover")) return;
    var mover = comp.layer("Chart_Mover");
    var m = getLayoutMetrics(comp);

    mover.property("Transform").property("Position").expression = "";
    mover.property("Transform").property("Position").setValue([0, 0]);

    for (var i = 1; i <= comp.numLayers; i++) {
      var lyr = comp.layer(i);
      if (lyr.parent === mover) lyr.parent = null;
      if (lyr.name.indexOf("YLabel_") === 0) {
        var posProp = lyr.property("Transform").property("Position");
        // Preserve dynamic margin-aware expression (it auto-switches back to Margin Left when Chart_Mover is removed).
        // Only clear legacy non-margin tracking expressions.
        if (posProp.expression && posProp.expression.indexOf("Margin Left") === -1) {
          posProp.expression = "";
          var currPos = posProp.value;
          posProp.setValue([m.yLabelX, currPos[1]]);
        }
      }
    }
    mover.remove();

    if (!keepStateForRebuild) {
      var ctrl = layerExists(comp, "Control") ? comp.layer("Control") : null;
      var meta = readBuildMeta(ctrl);

      // Reset Y Label Track X slider back to default
      if (ctrl) {
        var fxTrackX = getEffectSafe(ctrl, "Y Label Track X");
        if (fxTrackX) {
          fxTrackX.property("Slider").setValue(Math.round(comp.width * 0.45));
        }
      }

      // Reset Value_Indikator position back to pre-tracking / default position
      if (layerExists(comp, "Value_Indikator")) {
        var resetPos = [m.w / 2, (m.h / 2) - 150];
        if (
          meta.preTrackIndPos &&
          meta.preTrackIndPos.length >= 2 &&
          !isNaN(meta.preTrackIndPos[0]) &&
          !isNaN(meta.preTrackIndPos[1])
        ) {
          resetPos = [Number(meta.preTrackIndPos[0]), Number(meta.preTrackIndPos[1])];
        }
        try {
          comp.layer("Value_Indikator").property("Transform").property("Position").setValue(resetPos);
        } catch (eIndR) {}
      }

      if (ctrl && meta.preTrackIndPos !== undefined) {
        delete meta.preTrackIndPos;
        writeBuildMeta(ctrl, meta);
      }

      if (layerExists(comp, "Tracking_Guide_9x16")) {
        setTrackingGuideVisibility(comp, false);
      }
    }
  }

  function enableTracking(comp, keepStateForRebuild) {
    if (layerExists(comp, "Chart_Mover")) return;

    var ctrl = layerExists(comp, "Control") ? comp.layer("Control") : null;
    if (ctrl) {
      var fxTrackX = ensureTrackXSlider(ctrl, comp);
      if (!keepStateForRebuild) {
        fxTrackX.property("Slider").setValue(TRACKING_VERTICAL_YLABEL_X);
      }
    }

    // Position Value_Indikator for vertical video framing when entering Tracking mode
    if (!keepStateForRebuild && layerExists(comp, "Value_Indikator")) {
      var indLayer = comp.layer("Value_Indikator");
      var indPosProp = indLayer.property("Transform").property("Position");
      if (ctrl) {
        var meta = readBuildMeta(ctrl);
        try {
          var curInd = readPreExprPosition(indPosProp);
          var isAlreadyTrackPos =
            curInd &&
            Math.abs(curInd[0] - TRACKING_VERTICAL_IND_POS[0]) < 0.5 &&
            Math.abs(curInd[1] - TRACKING_VERTICAL_IND_POS[1]) < 0.5;
          if (!isAlreadyTrackPos && curInd && curInd.length >= 2) {
            meta.preTrackIndPos = [curInd[0], curInd[1]];
          } else if (!meta.preTrackIndPos) {
            meta.preTrackIndPos = [comp.width / 2, (comp.height / 2) - 150];
          }
          writeBuildMeta(ctrl, meta);
        } catch (eSave) {}
      }
      try {
        indPosProp.setValue([TRACKING_VERTICAL_IND_POS[0], TRACKING_VERTICAL_IND_POS[1]]);
      } catch (eSetInd) {}
    }

    var mover = comp.layers.addNull();
    mover.name = "Chart_Mover";
    mover.property("Transform").property("Position").setValue([0, 0]);

    // PENTING: "Dot_Cursor" tidak diparent agar posisinya tetap absolut berdasar toComp(pt)
    var targetPrefixes = [
      "Line_Chart", "Line_Fill", "Baseline", "Bar_", "Trail_", "Grid_VLine_", "XLabel_"
    ];

    var yTrackExpr =
      "try {\n" +
      "    var tx = thisComp.layer('Control').effect('Y Label Track X')('Slider');\n" +
      "    [tx, value[1]];\n" +
      "} catch(e) {\n" +
      "    value;\n" +
      "}";

    for (var i = 1; i <= comp.numLayers; i++) {
      var lyr = comp.layer(i);
      var lName = lyr.name;

      var match = false;
      for (var p = 0; p < targetPrefixes.length; p++) {
        if (lName.indexOf(targetPrefixes[p]) === 0) {
          match = true;
          break;
        }
      }
      if (match) lyr.parent = mover;

      if (lName.indexOf("YLabel_") === 0) {
        var posProp = lyr.property("Transform").property("Position");
        // Keep unified margin+tracking expression intact; only attach fallback expression on legacy layers
        if (!posProp.expression || posProp.expression.indexOf("Y Label Track X") === -1) {
          var currPos = posProp.value;
          posProp.setValue([TRACKING_VERTICAL_YLABEL_X, currPos[1]]);
          posProp.expression = yTrackExpr;
        }
      }
    }

    var expr =
      "try {\n" +
      "    var line = thisComp.layer('Line_Chart');\n" +
      "    var trimEnd = line.content('Line').content('Trim Paths 1').end;\n" +
      "    var path = line.content('Line').content('Path 1').path;\n" +
      "    var pt = path.pointOnPath(trimEnd / 100);\n" +
      "    [value[0] - pt[0], value[1]];\n" +
      "} catch(e) {\n" +
      "    value;\n" +
      "}";

    mover.property("Transform").property("Position").expression = expr;
    setTrackingGuideVisibility(comp, true);
    organizeLayers(comp);
  }

  // ── HELPER DAFTAR KOMPOSISI ──
  function getVisualizerComps() {
    var comps = [];
    var proj = app.project;
    if (!proj) return comps;

    var mainFolder = null;
    for (var i = 1; i <= proj.rootFolder.numItems; i++) {
      if (
        proj.rootFolder.item(i) instanceof FolderItem &&
        proj.rootFolder.item(i).name === ROOT_FOLDER_NAME
      ) {
        mainFolder = proj.rootFolder.item(i);
        break;
      }
    }

    if (mainFolder) {
      for (var j = 1; j <= mainFolder.numItems; j++) {
        var item = mainFolder.item(j);
        if (item instanceof FolderItem) {
          for (var k = 1; k <= item.numItems; k++) {
            if (item.item(k) instanceof CompItem) {
              comps.push(item.item(k).name);
            }
          }
        } else if (item instanceof CompItem) {
          comps.push(item.name);
        }
      }
    }
    return comps;
  }

  function buildCSVSummary(filePath, fileName, rawText, valueColIndices, maxRows, maxXLabels) {
    var parsed = parseCSVMulti(rawText, valueColIndices, maxRows, maxXLabels);
    var data = parsed.data;
    var minV = parsed.globalMin;
    var maxV = parsed.globalMax;

    function downsamplePoints(arr) {
      if (!arr || arr.length <= 80) return arr || [];
      var pIdx = computeSampleIndices(arr.length, 80);
      var out = [];
      for (var pi = 0; pi < pIdx.length; pi++) {
        out.push(arr[pIdx[pi]]);
      }
      return out;
    }

    var previewData = downsamplePoints(data);
    var seriesPreview = [];
    for (var s = 0; s < parsed.series.length; s++) {
      var sr = parsed.series[s];
      var sData = sr.data;
      var sMin = null;
      var sMax = null;
      for (var k = 0; k < sData.length; k++) {
        if (sMin === null || sData[k].nilai < sMin) sMin = sData[k].nilai;
        if (sMax === null || sData[k].nilai > sMax) sMax = sData[k].nilai;
      }
      seriesPreview.push({
        colIndex: sr.colIndex,
        name: sr.name,
        min: sMin,
        max: sMax,
        lastValue: sData.length > 0 ? sData[sData.length - 1].nilai : null,
        data: downsamplePoints(sData)
      });
    }

    return {
      ok: true,
      path: filePath,
      fileName: fileName,
      headers: parsed.headers,
      valueColIndex: parsed.valueColIndex,
      valueColIndices: parsed.valueColIndices,
      rowCount: data.length,
      totalRows: parsed.totalRows,
      maxRows: parsed.maxRows,
      maxXLabels: parsed.maxXLabels,
      truncated: parsed.truncated,
      autoSkipActive: parsed.autoSkipActive,
      xLabelCount: parsed.xLabelCount,
      min: minV,
      max: maxV,
      lastValue: data.length > 0 ? data[data.length - 1].nilai : null,
      data: previewData,
      series: seriesPreview
    };
  }

  // ============================================================
  // PUBLIC CEP API
  // ============================================================
  return {
    browseCSV: function (encodedPayload) {
      try {
        var params = encodedPayload ? decodePayload(encodedPayload) : {};
        var f = File.openDialog("Pilih file CSV", "CSV:*.csv");
        if (!f) {
          return stringifyJSON({ ok: false, cancelled: true });
        }
        f.encoding = "UTF-8";
        f.open("r");
        var rawText = f.read();
        f.close();
        return stringifyJSON(
          buildCSVSummary(f.fsName, decodeURI(f.name), rawText, 1, params.maxRows, params.maxXLabels)
        );
      } catch (e) {
        return stringifyJSON({ ok: false, message: "Gagal membaca CSV: " + e.message });
      }
    },

    inspectCSV: function (encodedPayload) {
      try {
        var params = decodePayload(encodedPayload);
        var f = new File(params.path);
        if (!f.exists) {
          return stringifyJSON({ ok: false, message: "File CSV tidak ditemukan." });
        }
        f.encoding = "UTF-8";
        f.open("r");
        var rawText = f.read();
        f.close();
        return stringifyJSON(
          buildCSVSummary(
            f.fsName,
            decodeURI(f.name),
            rawText,
            params.valueColIndices || params.valueColIndex,
            params.maxRows,
            params.maxXLabels
          )
        );
      } catch (e) {
        return stringifyJSON({ ok: false, message: "Gagal memproses CSV: " + e.message });
      }
    },

    getAppState: function () {
      try {
        return stringifyJSON(buildStateSnapshot());
      } catch (e) {
        return stringifyJSON({ ok: false, message: e.message, comps: [] });
      }
    },

    setControlValue: function (encodedPayload) {
      var undoStarted = false;
      try {
        var params = decodePayload(encodedPayload);
        var target = resolveTargetComp();
        var actC = target.comp;
        if (!actC) {
          return stringifyJSON({
            ok: false,
            message: target.multiSelected
              ? "Terpilih lebih dari 1 layer comp plugin. Pilih 1 layer saja."
              : "Komposisi aktif / layer terpilih bukan hasil generate plugin."
          });
        }

        var ctrl = actC.layer("Control");
        var effectName = trimStr(params.effectName);
        var type = params.type || "slider";
        if (!effectName) {
          return stringifyJSON({ ok: false, message: "Nama controller kosong." });
        }

        var fx = getEffectSafe(ctrl, effectName);
        if (!fx && effectName === "Y Label Track X") {
          fx = ensureTrackXSlider(ctrl, actC);
        } else if (!fx && (effectName === "Margin Left" || effectName === "Margin Right" || effectName === "Margin Top" || effectName === "Margin Bottom")) {
          ensureMarginSliders(ctrl, actC);
          fx = getEffectSafe(ctrl, effectName);
        } else if (
          !fx &&
          (effectName === "Indicator Size" ||
            effectName === "Indicator Radius" ||
            effectName === "Indicator BG Opacity" ||
            effectName === "Indicator Align" ||
            effectName === "Indicator Fixed BG" ||
            effectName === "Indicator Follow Line" ||
            effectName === "Indicator Follow Padding" ||
            effectName === "Indicator Text Color" ||
            effectName === "Indicator BG Color")
        ) {
          ensureIndicatorEffects(ctrl);
          fx = getEffectSafe(ctrl, effectName);
        } else if (
          !fx &&
          (effectName === "High-Low Lines" ||
            effectName === "High-Low Size" ||
            effectName === "High-Low Dash" ||
            effectName === "High Color" ||
            effectName === "Low Color")
        ) {
          ensureHighLowEffects(ctrl);
          fx = getEffectSafe(ctrl, effectName);
        } else if (
          !fx &&
          (effectName === "Line Fill" ||
            effectName === "Line Fill Opacity" ||
            effectName === "Line Fill Color")
        ) {
          ensureLineFillEffects(ctrl);
          fx = getEffectSafe(ctrl, effectName);
        } else if (!fx && effectName === "Callout Label Size") {
          fx = ensureCalloutEffects(ctrl);
        } else if (
          !fx &&
          (effectName === "Grid Color" ||
            effectName === "Grid Stroke Width" ||
            effectName === "Grid Opacity")
        ) {
          ensureGridStyleEffects(ctrl);
          fx = getEffectSafe(ctrl, effectName);
        } else if (!fx && effectName === "Text color") {
          fx = ensureTextColorEffect(ctrl);
        } else if (!fx && /^Series ([2-6]) Color$/.test(effectName)) {
          var sMatch = /^Series ([2-6]) Color$/.exec(effectName);
          ensureSeriesColorEffects(ctrl, parseInt(sMatch[1], 10));
          fx = getEffectSafe(ctrl, effectName);
        } else if (!fx && effectName === "Tracking H-Line Size") {
          fx = ensureTrackingHLineSize(ctrl);
        } else if (!fx && effectName === "Tracking H-Line Color") {
          fx = ensureTrackingHLineColor(ctrl);
        } else if (!fx && effectName === "Tracking H-Line Dash") {
          fx = ensureTrackingHLineDash(ctrl);
        } else if (!fx && effectName === "Tracking H-Line") {
          fx = ensureTrackingHLineCheckbox(ctrl);
        }

        if (!fx) {
          return stringifyJSON({
            ok: false,
            message: "Effect '" + effectName + "' tidak ditemukan pada layer Control."
          });
        }

        function applyVal(rawVal) {
          if (type === "color") {
            fx.property("Color").setValue(hexToRgba(rawVal));
            return true;
          }
          if (type === "checkbox") {
            fx.property("Checkbox").setValue(rawVal ? 1 : 0);
            return true;
          }
          var numVal = parseFloat(rawVal);
          if (isNaN(numVal)) return false;
          fx.property("Slider").setValue(numVal);
          return true;
        }

        // Atomic undo for live dragging:
        // Restore pre-drag value outside undo group, then apply final value inside ONE clean Undo Group.
        if (params.recordUndo && params.prevValue !== undefined && params.prevValue !== null && params.prevValue !== "") {
          applyVal(params.prevValue);
        }

        if (params.recordUndo) {
          app.beginUndoGroup("CSVTableVisualizer: " + effectName);
          undoStarted = true;
        }

        if (!applyVal(params.value)) {
          if (undoStarted) { app.endUndoGroup(); undoStarted = false; }
          return stringifyJSON({ ok: false, message: "Nilai slider tidak valid." });
        }

        // If user adjusts Y Label Track X while tracking is active on an older comp
        // whose YLabels lacked the expression, auto-attach it.
        if (type !== "color" && effectName === "Y Label Track X" && layerExists(actC, "Chart_Mover")) {
          var yTrackExpr =
            "try {\n" +
            "    var tx = thisComp.layer('Control').effect('Y Label Track X')('Slider');\n" +
            "    [tx, value[1]];\n" +
            "} catch(e) {\n" +
            "    value;\n" +
            "}";
          for (var i = 1; i <= actC.numLayers; i++) {
            var lyr = actC.layer(i);
            if (lyr.name.indexOf("YLabel_") === 0) {
              var posProp = lyr.property("Transform").property("Position");
              if (!posProp.expression || posProp.expression.indexOf("Y Label Track X") === -1) {
                posProp.expression = yTrackExpr;
              }
            }
          }
        }

        // Ensure older Callout_*_Text layers inherit Callout Label Size seamlessly
        if (type !== "color" && effectName === "Callout Label Size") {
          var calloutScaleExpr =
            "try { var _s = thisComp.layer('Control').effect('Callout Label Size')('Slider'); [_s, _s]; } catch(e) { [120, 120]; }";
          for (var ci = 1; ci <= actC.numLayers; ci++) {
            var cLyr = actC.layer(ci);
            if (/^Callout_\d+_Text$/.test(cLyr.name)) {
              var scProp = cLyr.property("Transform").property("Scale");
              if (!scProp.expression || scProp.expression.indexOf("Callout Label Size") === -1) {
                scProp.expression = calloutScaleExpr;
              }
            }
          }
        }

        if (effectName === "Text color") {
          ensureTextColorLinked(actC);
        }

        // Ensure older comps' Grid_Lines (or legacy Grid_Line/Baseline layers) inherit Grid Style expressions seamlessly
        if (
          effectName === "Grid Color" ||
          effectName === "Grid Stroke Width" ||
          effectName === "Grid Opacity"
        ) {
          ensureGridStyleLinked(actC);
        }

        // Ensure older comps that lacked the new H-Line style expressions get upgraded seamlessly
        if (
          (effectName === "Tracking H-Line Size" ||
            effectName === "Tracking H-Line Color" ||
            effectName === "Tracking H-Line Dash") &&
          layerExists(actC, "Tracking_HLine")
        ) {
          var existingHLine = actC.layer("Tracking_HLine");
          var needsRebuild = false;
          try {
            var stExpr = existingHLine
              .property("Contents")
              .property("HLine_Group")
              .property("Contents")
              .property("ADBE Vector Graphic - Stroke")
              .property("Stroke Width").expression;
            if (!stExpr || stExpr.indexOf("Tracking H-Line Size") === -1 || !hasTrackingHLineDashOffset(actC)) {
              needsRebuild = true;
            }
          } catch (chkErr) {
            needsRebuild = true;
          }
          if (needsRebuild) {
            buildTrackingHLine(actC, getChartStartTime(actC, readBuildMeta(ctrl)));
            organizeLayers(actC);
          }
        }

        if (undoStarted) {
          app.endUndoGroup();
          undoStarted = false;
        }

        return stringifyJSON({ ok: true });
      } catch (e) {
        if (undoStarted) {
          try { app.endUndoGroup(); } catch (err2) {}
        }
        return stringifyJSON({ ok: false, message: "Gagal mengubah control: " + e.message });
      }
    },

    setIndicatorFollowLine: function (encodedPayload) {
      var undoStarted = false;
      try {
        var params = decodePayload(encodedPayload);
        var target = resolveTargetComp();
        var comp = target.comp;
        if (!comp || !layerExists(comp, "Value_Indikator")) {
          return stringifyJSON({ ok: false, message: "Layer Value_Indikator tidak ditemukan." });
        }

        var enabled = !!params.enabled;
        if (enabled && !layerExists(comp, "Line_Chart") && !layerExists(comp, "Dot_Cursor")) {
          return stringifyJSON({
            ok: false,
            message: "Mode Ikut Line Chart memerlukan layer Line_Chart atau Dot_Cursor."
          });
        }

        app.beginUndoGroup("CSVTableVisualizer: Toggle Value Indikator Ikut Line Chart");
        undoStarted = true;

        var ctrl = comp.layer("Control");
        ensureIndicatorEffects(ctrl);
        getEffectSafe(ctrl, "Indicator Follow Line").property("Checkbox").setValue(enabled ? 1 : 0);

        var meta = readBuildMeta(ctrl);
        var tChartStart = getChartStartTime(comp, meta);
        var tagLayer = comp.layer("Value_Indikator");

        if (!enabled) {
          var m = getLayoutMetrics(comp);
          var defaultPos = layerExists(comp, "Chart_Mover")
            ? [TRACKING_VERTICAL_IND_POS[0], TRACKING_VERTICAL_IND_POS[1]]
            : [m.w / 2, (m.h / 2) - 150];
          try {
            tagLayer.property("Transform").property("Position").setValue(defaultPos);
          } catch (eReset) {}
        }

        applyIndicatorIntroAnim(tagLayer, tChartStart, enabled);

        app.endUndoGroup();
        undoStarted = false;

        return stringifyJSON(
          buildStateSnapshot({
            message: enabled
              ? "Value Indikator aktif mengikuti animasi Line Chart / Dot."
              : "Ikut Line Chart dimatikan. Posisi Value Indikator dikembalikan ke default."
          })
        );
      } catch (e) {
        if (undoStarted) {
          try { app.endUndoGroup(); } catch (err2) {}
        }
        return stringifyJSON({ ok: false, message: "Gagal mengubah Ikut Line Chart: " + e.message });
      }
    },

    setIndicatorAlign: function (encodedPayload) {
      var undoStarted = false;
      try {
        var params = decodePayload(encodedPayload);
        var target = resolveTargetComp();
        var comp = target.comp;
        if (!comp || !layerExists(comp, "Value_Indikator")) {
          return stringifyJSON({ ok: false, message: "Layer Value_Indikator tidak ditemukan." });
        }

        var align = parseInt(params.align, 10);
        if (isNaN(align) || align < 0 || align > 2) align = 1;
        var justif =
          align === 0
            ? ParagraphJustification.LEFT_JUSTIFY
            : (align === 2 ? ParagraphJustification.RIGHT_JUSTIFY : ParagraphJustification.CENTER_JUSTIFY);

        app.beginUndoGroup("CSVTableVisualizer: Alignment Value Indikator");
        undoStarted = true;

        var ctrl = comp.layer("Control");
        ensureIndicatorEffects(ctrl);
        getEffectSafe(ctrl, "Indicator Align").property("Slider").setValue(align);

        var tagLayer = comp.layer("Value_Indikator");
        var srcProp = tagLayer.property("Source Text");
        var hadExpr = false;
        try {
          if (srcProp.expression && srcProp.expressionEnabled) {
            hadExpr = true;
            srcProp.expressionEnabled = false;
          }
        } catch (e1) {}

        var td = srcProp.value;
        td.justification = justif;
        srcProp.setValue(td);

        if (hadExpr) {
          try { srcProp.expressionEnabled = true; } catch (e2) {}
        }

        app.endUndoGroup();
        undoStarted = false;

        var labelAlign = align === 0 ? "Kiri" : (align === 2 ? "Kanan" : "Tengah");
        return stringifyJSON(buildStateSnapshot({ message: "Alignment Value Indikator → " + labelAlign + "." }));
      } catch (e) {
        if (undoStarted) {
          try { app.endUndoGroup(); } catch (err2) {}
        }
        return stringifyJSON({ ok: false, message: "Gagal mengubah alignment: " + e.message });
      }
    },

    toggleIndicatorVisibility: function (encodedPayload) {
      var undoStarted = false;
      try {
        var params = decodePayload(encodedPayload);
        var target = resolveTargetComp();
        var comp = target.comp;
        if (!comp || !layerExists(comp, "Value_Indikator")) {
          return stringifyJSON({ ok: false, message: "Layer Value_Indikator tidak ditemukan." });
        }

        var nextEnabled = params.enabled !== undefined
          ? !!params.enabled
          : !comp.layer("Value_Indikator").enabled;

        app.beginUndoGroup("CSVTableVisualizer: Toggle Value Indikator");
        undoStarted = true;

        comp.layer("Value_Indikator").enabled = nextEnabled;
        if (layerExists(comp, "Value_Indikator_BG")) {
          comp.layer("Value_Indikator_BG").enabled = nextEnabled;
        }

        app.endUndoGroup();
        undoStarted = false;

        return stringifyJSON(
          buildStateSnapshot({
            message: nextEnabled ? "Value Indikator ditampilkan." : "Value Indikator disembunyikan."
          })
        );
      } catch (e) {
        if (undoStarted) {
          try { app.endUndoGroup(); } catch (err2) {}
        }
        return stringifyJSON({ ok: false, message: "Gagal toggle Value Indikator: " + e.message });
      }
    },

    toggleModeVisibility: function (encodedPayload) {
      var undoStarted = false;
      try {
        var params = decodePayload(encodedPayload);
        var target = resolveTargetComp();
        var comp = target.comp;
        if (!comp) {
          return stringifyJSON({
            ok: false,
            message: target.multiSelected
              ? "Terpilih lebih dari 1 layer comp plugin. Pilih 1 layer saja."
              : "Tidak ada komposisi plugin yang terhubung."
          });
        }

        var mode = trimStr(params.mode);
        if (mode !== "line" && mode !== "bar" && mode !== "dot") {
          return stringifyJSON({ ok: false, message: "Mode visualisasi tidak dikenal." });
        }

        var currentVis = readChartVisibility(comp);
        var hasMode = mode === "line" ? currentVis.hasLine : (mode === "bar" ? currentVis.hasBar : currentVis.hasDot);
        if (!hasMode) {
          return stringifyJSON({
            ok: false,
            message: "Mode '" + mode + "' belum digenerate pada komposisi '" + comp.name + "'."
          });
        }

        var nextEnabled =
          params.enabled !== undefined
            ? !!params.enabled
            : !(mode === "line" ? currentVis.lineVisible : (mode === "bar" ? currentVis.barVisible : currentVis.dotVisible));

        var modeLabel = mode === "line" ? "Line Draw" : (mode === "bar" ? "Bar Chart" : "Dot Moving");
        app.beginUndoGroup("CSVTableVisualizer: Toggle " + modeLabel);
        undoStarted = true;

        for (var i = 1; i <= comp.numLayers; i++) {
          var lyr = comp.layer(i);
          var n = lyr.name;
          if (mode === "line" && (n.indexOf("Line_Chart") === 0 || n.indexOf("Line_Fill") === 0)) {
            lyr.enabled = nextEnabled;
          } else if (mode === "bar" && n.indexOf("Bar_") === 0) {
            lyr.enabled = nextEnabled;
          } else if (mode === "dot" && (n.indexOf("Dot_Cursor") === 0 || n.indexOf("Trail_") === 0)) {
            lyr.enabled = nextEnabled;
          }
        }

        app.endUndoGroup();
        undoStarted = false;

        return stringifyJSON(
          buildStateSnapshot({
            message: modeLabel + (nextEnabled ? " ditampilkan." : " disembunyikan.")
          })
        );
      } catch (e) {
        if (undoStarted) {
          try { app.endUndoGroup(); } catch (err2) {}
        }
        return stringifyJSON({ ok: false, message: "Gagal mengubah visibilitas: " + e.message });
      }
    },

    applyFont: function (encodedPayload) {
      var undoStarted = false;
      try {
        var params = decodePayload(encodedPayload);
        var target = resolveTargetComp();
        var comp = target.comp;
        if (!comp) {
          return stringifyJSON({
            ok: false,
            message: target.multiSelected
              ? "Terpilih lebih dari 1 layer comp plugin. Pilih 1 layer saja."
              : "Tidak ada komposisi plugin yang terhubung."
          });
        }

        var fontName = trimStr(params.font);
        if (!fontName) {
          var liveFont = detectSelectedTextFont();
          if (liveFont) fontName = liveFont.font;
        }
        if (!fontName) {
          return stringifyJSON({
            ok: false,
            message: "Belum ada font terdeteksi. Pilih 1 layer teks di Timeline terlebih dahulu."
          });
        }

        var targets = params.targets || { title: true, xLabel: true, yLabel: true, valueIndikator: true };

        app.beginUndoGroup("CSVTableVisualizer: Ganti Font (" + fontName + ")");
        undoStarted = true;

        var updatedCount = 0;
        for (var i = 1; i <= comp.numLayers; i++) {
          var lyr = comp.layer(i);
          var lName = lyr.name;
          var matchKind = "";

          if (targets.title && (lName === "Chart_Title" || lName.indexOf("Legend_Label_") === 0)) matchKind = "title";
          else if (targets.xLabel && lName.indexOf("XLabel_") === 0) matchKind = "xLabel";
          else if (targets.yLabel && (lName.indexOf("YLabel_") === 0 || lName === "High_Label" || lName === "Low_Label")) matchKind = lName.indexOf("YLabel_") === 0 ? "yLabel" : "hlLabel";
          else if (targets.valueIndikator && lName === "Value_Indikator") matchKind = "value";
          else if (targets.valueIndikator && lName.indexOf("Callout_") === 0 && lName.indexOf("_Text") === lName.length - 5) matchKind = "callout";

          if (!matchKind) continue;

          var srcTextProp = null;
          try {
            srcTextProp = lyr.property("Source Text");
          } catch (e) {}
          if (!srcTextProp) continue;

          var hadExpr = false;
          try {
            if (srcTextProp.expression && srcTextProp.expressionEnabled) {
              hadExpr = true;
              srcTextProp.expressionEnabled = false;
            }
          } catch (eExpr1) {}

          try {
            var td = srcTextProp.value;
            td.font = fontName;
            srcTextProp.setValue(td);
            updatedCount++;
          } catch (eFont) {}

          if (hadExpr) {
            try { srcTextProp.expressionEnabled = true; } catch (eExpr2) {}
          }

          // Re-align Anchor Point after font change so YLabel & XLabel stay razor-aligned with grid
          try {
            if (matchKind === "yLabel") {
              var yRect = lyr.sourceRectAtTime(0, false);
              lyr.property("Transform").property("Anchor Point").setValue([
                yRect.left + yRect.width,
                yRect.top + yRect.height / 2
              ]);
            } else if (matchKind === "xLabel") {
              var xRect = lyr.sourceRectAtTime(0, false);
              var rot = lyr.property("Transform").property("Rotation").value;
              if (Math.abs(rot) > 1) {
                lyr.property("Transform").property("Anchor Point").setValue([
                  xRect.left + xRect.width,
                  xRect.top + xRect.height / 2
                ]);
              } else {
                lyr.property("Transform").property("Anchor Point").setValue([
                  xRect.left + xRect.width / 2,
                  xRect.top
                ]);
              }
            } else if (matchKind === "hlLabel") {
              var hlRect = lyr.sourceRectAtTime(0, false);
              lyr.property("Transform").property("Anchor Point").setValue([
                hlRect.left + hlRect.width,
                hlRect.top + hlRect.height
              ]);
            } else if (matchKind === "callout") {
              var cRect = lyr.sourceRectAtTime(0, false);
              lyr.property("Transform").property("Anchor Point").setValue([
                cRect.left + cRect.width / 2,
                cRect.top + cRect.height / 2
              ]);
            } else if (matchKind === "value") {
              if (layerExists(comp, "Value_Indikator_BG")) {
                var newMaxRect = measureIndicatorMaxRect(lyr, lyr.comment || "88.888,88");
                buildIndicatorBgExpressions(
                  comp.layer("Value_Indikator_BG"),
                  newMaxRect.width,
                  newMaxRect.height,
                  newMaxRect.top
                );
              }
            }
          } catch (eAnchor) {}
        }

        if (updatedCount > 0 && layerExists(comp, "Control")) {
          var fCtrl = comp.layer("Control");
          var fMeta = readBuildMeta(fCtrl);
          fMeta.appliedFont = fontName;
          writeBuildMeta(fCtrl, fMeta);
        }

        app.endUndoGroup();
        undoStarted = false;

        if (updatedCount === 0) {
          return stringifyJSON({
            ok: false,
            message: "Tidak ada layer teks target yang ditemukan pada '" + comp.name + "'."
          });
        }

        return stringifyJSON(
          buildStateSnapshot({
            message: "Font '" + fontName + "' diterapkan ke " + updatedCount + " layer teks."
          })
        );
      } catch (e) {
        if (undoStarted) {
          try { app.endUndoGroup(); } catch (err2) {}
        }
        return stringifyJSON({ ok: false, message: "Gagal mengganti font: " + e.message });
      }
    },

    resetMargins: function () {
      var undoStarted = false;
      try {
        var target = resolveTargetComp();
        var actC = target.comp;
        if (!actC) {
          return stringifyJSON({ ok: false, message: "Tidak ada komposisi plugin yang terhubung." });
        }
        var m = getLayoutMetrics(actC);
        var ctrl = actC.layer("Control");
        app.beginUndoGroup("CSVTableVisualizer: Reset Layout Margin");
        undoStarted = true;
        ensureMarginSliders(ctrl, actC);
        getEffectSafe(ctrl, "Margin Left").property("Slider").setValue(m.padX);
        getEffectSafe(ctrl, "Margin Right").property("Slider").setValue(m.padX);
        getEffectSafe(ctrl, "Margin Top").property("Slider").setValue(m.padY);
        getEffectSafe(ctrl, "Margin Bottom").property("Slider").setValue(m.padY);
        app.endUndoGroup();
        undoStarted = false;
        return stringifyJSON(buildStateSnapshot({ message: "Margin dikembalikan ke default (" + m.padX + "×" + m.padY + " px)." }));
      } catch (e) {
        if (undoStarted) {
          try { app.endUndoGroup(); } catch (err2) {}
        }
        return stringifyJSON({ ok: false, message: "Gagal reset margin: " + e.message });
      }
    },

    setHighLowLines: function (encodedPayload) {
      var undoStarted = false;
      try {
        var params = decodePayload(encodedPayload);
        var target = resolveTargetComp();
        var actC = target.comp;
        if (!actC) {
          return stringifyJSON({
            ok: false,
            message: target.multiSelected
              ? "Terpilih lebih dari 1 layer comp plugin. Pilih 1 layer saja."
              : "Komposisi aktif / layer terpilih bukan hasil generate plugin."
          });
        }

        if (!layerExists(actC, "High_Line") && !layerExists(actC, "Low_Line")) {
          return stringifyJSON({
            ok: false,
            message: "Comp ini belum memiliki layer High/Low Lines. Klik Update atau Generate dahulu."
          });
        }

        var enabled = !!params.enabled;
        app.beginUndoGroup("CSVTableVisualizer: Toggle High/Low Lines");
        undoStarted = true;

        var ctrl = actC.layer("Control");
        ensureHighLowEffects(ctrl);
        getEffectSafe(ctrl, "High-Low Lines").property("Checkbox").setValue(enabled ? 1 : 0);

        app.endUndoGroup();
        undoStarted = false;

        return stringifyJSON(
          buildStateSnapshot({
            message: enabled ? "High / Low Lines ditampilkan." : "High / Low Lines disembunyikan."
          })
        );
      } catch (e) {
        if (undoStarted) {
          try { app.endUndoGroup(); } catch (err2) {}
        }
        return stringifyJSON({ ok: false, message: "Gagal mengubah High/Low Lines: " + e.message });
      }
    },

    setGridIntroAnim: function (encodedPayload) {
      var undoStarted = false;
      try {
        var params = decodePayload(encodedPayload);
        var target = resolveTargetComp();
        var actC = target.comp;
        if (!actC) {
          return stringifyJSON({
            ok: false,
            message: target.multiSelected
              ? "Terpilih lebih dari 1 layer comp plugin. Pilih 1 layer saja."
              : "Komposisi aktif / layer terpilih bukan hasil generate plugin."
          });
        }

        var enabled = !!params.enabled;
        var ctrl = actC.layer("Control");
        var meta = readBuildMeta(ctrl);
        var oldStart = getChartStartTime(actC, meta);
        var durAnim = getChartAnimDuration(actC, meta);
        var newStart = enabled ? CHART_INTRO_DUR : 0;
        var newEnd = newStart + durAnim;

        app.beginUndoGroup("CSVTableVisualizer: Toggle Animasi Intro Grid & Label");
        undoStarted = true;

        ensureGridStyleEffects(ctrl);
        getEffectSafe(ctrl, "Grid Intro Anim").property("Checkbox").setValue(enabled ? 1 : 0);
        ensureGridIntroLinkedOnLegacy(actC);

        if (actC.duration < newEnd) {
          var prevActDur = actC.duration;
          actC.duration = newEnd;
          syncLayerDurationsToComp(actC, newEnd, prevActDur);
        }

        retimeCompChartStart(actC, oldStart, newStart, durAnim);

        meta.gridIntroAnim = enabled;
        meta.chartStart = newStart;
        meta.durAnim = durAnim;
        writeBuildMeta(ctrl, meta);

        app.endUndoGroup();
        undoStarted = false;

        return stringifyJSON(
          buildStateSnapshot({
            durComp: actC.duration,
            message: enabled
              ? "Animasi intro Grid & Label X/Y aktif (0.8s sebelum build grafik)."
              : "Animasi intro Grid & Label X/Y dimatikan (grafik mulai di 0s)."
          })
        );
      } catch (e) {
        if (undoStarted) {
          try { app.endUndoGroup(); } catch (err2) {}
        }
        return stringifyJSON({ ok: false, message: "Gagal mengubah Animasi Intro Grid & Label: " + e.message });
      }
    },

    setLineFill: function (encodedPayload) {
      var undoStarted = false;
      try {
        var params = decodePayload(encodedPayload);
        var target = resolveTargetComp();
        var actC = target.comp;
        if (!actC) {
          return stringifyJSON({
            ok: false,
            message: target.multiSelected
              ? "Terpilih lebih dari 1 layer comp plugin. Pilih 1 layer saja."
              : "Komposisi aktif / layer terpilih bukan hasil generate plugin."
          });
        }

        if (!layerExists(actC, "Line_Fill")) {
          return stringifyJSON({
            ok: false,
            message: "Comp ini belum memiliki layer Line_Fill. Generate Line Draw atau klik Update dahulu."
          });
        }

        var enabled = !!params.enabled;
        app.beginUndoGroup("CSVTableVisualizer: Toggle Fill Gradasi Line");
        undoStarted = true;

        var ctrl = actC.layer("Control");
        ensureLineFillEffects(ctrl);
        getEffectSafe(ctrl, "Line Fill").property("Checkbox").setValue(enabled ? 1 : 0);

        app.endUndoGroup();
        undoStarted = false;

        return stringifyJSON(
          buildStateSnapshot({
            message: enabled ? "Fill gradasi Line Chart aktif." : "Fill gradasi Line Chart dimatikan."
          })
        );
      } catch (e) {
        if (undoStarted) {
          try { app.endUndoGroup(); } catch (err2) {}
        }
        return stringifyJSON({ ok: false, message: "Gagal mengubah Fill Gradasi Line: " + e.message });
      }
    },

    setTrackingHLine: function (encodedPayload) {
      var undoStarted = false;
      try {
        var params = decodePayload(encodedPayload);
        var target = resolveTargetComp();
        var actC = target.comp;
        if (!actC) {
          return stringifyJSON({
            ok: false,
            message: target.multiSelected
              ? "Terpilih lebih dari 1 layer comp plugin. Pilih 1 layer saja."
              : "Komposisi aktif / layer terpilih bukan hasil generate plugin."
          });
        }

        var enabled = !!params.enabled;
        app.beginUndoGroup("CSVTableVisualizer: Toggle Garis Horizontal Pelacak");
        undoStarted = true;

        var ctrl = actC.layer("Control");
        ensureAllTrackingHLineEffects(ctrl);
        var fx = ensureTrackingHLineCheckbox(ctrl);
        fx.property("Checkbox").setValue(enabled ? 1 : 0);

        if (!layerExists(actC, "Tracking_HLine") || !hasTrackingHLineDashOffset(actC)) {
          buildTrackingHLine(actC, getChartStartTime(actC, readBuildMeta(ctrl)));
          organizeLayers(actC);
        }

        app.endUndoGroup();
        undoStarted = false;

        return stringifyJSON({
          ok: true,
          trackingHLine: enabled,
          controls: readControlValues(actC),
          message: enabled
            ? "Garis horizontal pelacak aktif mengikuti ujung animasi grafik."
            : "Garis horizontal pelacak dimatikan."
        });
      } catch (e) {
        if (undoStarted) {
          try { app.endUndoGroup(); } catch (err2) {}
        }
        return stringifyJSON({ ok: false, message: "Gagal mengubah garis horizontal: " + e.message });
      }
    },

    undo: function () {
      try {
        var cmdId = 16;
        if (typeof app.findMenuCommandId === "function") {
          var found = app.findMenuCommandId("Undo");
          if (found && found > 0) cmdId = found;
        }
        app.executeCommand(cmdId);
        return stringifyJSON(buildStateSnapshot({ message: "Undo berhasil dijalankan." }));
      } catch (e) {
        return stringifyJSON({ ok: false, message: "Undo gagal: " + e.message });
      }
    },

    redo: function () {
      try {
        var cmdId = 2035;
        if (typeof app.findMenuCommandId === "function") {
          var found = app.findMenuCommandId("Redo");
          if (found && found > 0) cmdId = found;
        }
        app.executeCommand(cmdId);
        return stringifyJSON(buildStateSnapshot({ message: "Redo berhasil dijalankan." }));
      } catch (e) {
        return stringifyJSON({ ok: false, message: "Redo gagal: " + e.message });
      }
    },

    generate: function (encodedPayload) {
      var undoStarted = false;
      try {
        if (!app.project) app.newProject();
        var params = decodePayload(encodedPayload);

        var rawText = readCSVText(params.csvPath, params.csvContent);
        if (rawText === null) {
          return stringifyJSON({ ok: false, message: "File CSV tidak ditemukan." });
        }

        var parsed = parseCSVMulti(rawText, params.valueColIndices || params.valueColIndex, params.maxRows, params.maxXLabels);
        var data = parsed.data;
        var seriesList = parsed.series;
        if (data.length < 2) {
          return stringifyJSON({
            ok: false,
            message: "Data CSV terlalu sedikit (minimal 2 baris numerik valid)."
          });
        }

        var compName = trimStr(params.compName) || "Visualisasi_Data";
        var gridIntroOn = params.gridIntroAnim !== undefined ? !!params.gridIntroAnim : true;
        var tChartStart = gridIntroOn ? CHART_INTRO_DUR : 0;
        var durAnim = parseFloat(params.durAnim);
        if (isNaN(durAnim) || durAnim <= 0) durAnim = 4;
        var tChartEnd = tChartStart + durAnim;
        var durComp = parseFloat(params.durComp);
        if (isNaN(durComp) || durComp <= 0) durComp = 6;
        if (durComp < tChartEnd) durComp = tChartEnd;

        var fps = parseFloat(params.fps);
        if (isNaN(fps) || fps <= 0) fps = 24;
        var cw = parseInt(params.width, 10);
        if (isNaN(cw) || cw < 100) cw = 1920;
        var ch = parseInt(params.height, 10);
        if (isNaN(ch) || ch < 100) ch = 1080;

        var mode = params.mode || "line";
        var chartTitle = trimStr(params.chartTitle) || "Estimasi Trafik Data Seluler Indonesia";

        var manualMin = (params.minY === "" || params.minY === null || params.minY === undefined)
          ? NaN
          : parseNumericString(params.minY);
        var manualMax = (params.maxY === "" || params.maxY === null || params.maxY === undefined)
          ? NaN
          : parseNumericString(params.maxY);

        var bounds = getChartBoundsMulti(seriesList, manualMin, manualMax);

        app.beginUndoGroup("CSVTableVisualizer: Generate " + mode);
        undoStarted = true;

        var comp = getOrCreateComp(compName, cw, ch, durComp, fps);
        var mainFolder = getOrCreateFolder(ROOT_FOLDER_NAME, app.project.rootFolder);
        var compFolder = getOrCreateFolder(compName, mainFolder);
        comp.parentFolder = compFolder;

        comp.openInViewer();

        // Suspend tracking sementara sebelum layer ditimpa
        var wasTracking = false;
        if (layerExists(comp, "Chart_Mover")) {
          wasTracking = true;
          disableTracking(comp, true);
        }

        var m = getLayoutMetrics(comp);
        var slotW = m.chartW / (data.length - 1);
        var defaultBarW = seriesList.length > 1
          ? Math.max(2, (slotW * 0.72) / seriesList.length)
          : Math.max(2, slotW * 0.4);

        var ctrlLayer = getOrCreateControlLayer(comp, defaultBarW);
        if (seriesList.length > 1) {
          ensureSeriesColorEffects(ctrlLayer, seriesList.length);
        }
        var fxGridIntro = getEffectSafe(ctrlLayer, "Grid Intro Anim");
        if (fxGridIntro) fxGridIntro.property("Checkbox").setValue(gridIntroOn ? 1 : 0);
        var meta = readBuildMeta(ctrlLayer);

        var seriesNames = [];
        for (var sn = 0; sn < seriesList.length; sn++) seriesNames.push(seriesList[sn].name);

        var effectiveMaxX = resolveMaxXLabels(params.maxXLabels);
        var dimSig = comp.width + "x" + comp.height;
        var xIdxForSig = getXAxisIndices(data.length, effectiveMaxX);
        var xLabelNames = [];
        for (var xi = 0; xi < xIdxForSig.length; xi++) {
          xLabelNames.push(xIdxForSig[xi] + ":" + data[xIdxForSig[xi]].tanggal);
        }
        var xSig = dimSig + "|i2|" + data.length + "|" + effectiveMaxX + "|" + xLabelNames.join("|");
        var ySig = dimSig + "|i2|" + bounds.min + "|" + bounds.max + "|" + bounds.gridRows;

        addBackground(comp);
        addChartTitle(comp, chartTitle);
        buildChartLegend(comp, seriesList, "");

        // Smart Signature Caching:
        // Only rebuild X/Y labels, unified Grid_Lines, and Tracking_HLine when missing or when data/bounds/dimensions actually changed.
        var hasXAxis = hasLayerWithPrefix(comp, "XLabel_");
        if (!hasXAxis || meta.xSig !== xSig) {
          buildXAxisLabels(comp, data, effectiveMaxX);
          meta.xSig = xSig;
        }

        var hasYAxis = hasLayerWithPrefix(comp, "YLabel_");
        if (!hasYAxis || meta.ySig !== ySig) {
          buildYAxisLabels(comp, bounds);
          meta.ySig = ySig;
        }

        var gridSig = xSig + "|" + ySig;
        if (!layerExists(comp, "Grid_Lines") || meta.gridSig !== gridSig) {
          buildUnifiedGridLines(comp, data, bounds, effectiveMaxX);
          meta.gridSig = gridSig;
        } else {
          ensureGridStyleLinked(comp);
        }

        if (!layerExists(comp, "Tracking_HLine") || meta.dimSig !== dimSig || meta.chartStart !== tChartStart || !hasTrackingHLineDashOffset(comp)) {
          buildTrackingHLine(comp, tChartStart);
        }

        if (!layerExists(comp, "Tracking_Guide_9x16")) {
          buildTrackingGuide9x16(comp, wasTracking);
        } else {
          setTrackingGuideVisibility(comp, wasTracking);
        }

        var hlMin = data[0].nilai;
        var hlMax = data[0].nilai;
        for (var hli = 1; hli < data.length; hli++) {
          if (data[hli].nilai < hlMin) hlMin = data[hli].nilai;
          if (data[hli].nilai > hlMax) hlMax = data[hli].nilai;
        }
        var hlSig = ySig + "|" + hlMin + "|" + hlMax + "|" + tChartStart + "|" + durAnim;
        var hasHL = layerExists(comp, "High_Line") && layerExists(comp, "Low_Line");
        if (!hasHL || meta.hlSig !== hlSig) {
          buildHighLowLines(comp, data, bounds, tChartEnd);
          meta.hlSig = hlSig;
        }

        meta.dimSig = dimSig;
        if (params.csvPath) meta.csvPath = params.csvPath;
        meta.valueColIndex = parsed.valueColIndex;
        meta.valueColIndices = parsed.valueColIndices;
        meta.seriesNames = seriesNames;
        meta.maxRows = params.maxRows !== undefined ? params.maxRows : 0;
        meta.maxXLabels = effectiveMaxX;
        meta.gridIntroAnim = gridIntroOn;
        meta.chartStart = tChartStart;
        meta.durAnim = durAnim;
        meta.boundsMin = bounds.min;
        meta.boundsMax = bounds.max;
        meta.boundsRange = bounds.range;
        writeBuildMeta(ctrlLayer, meta);

        var seriesTag = seriesList.length > 1 ? (" (" + seriesList.length + " series)") : "";
        var msg = "";
        if (mode === "line") {
          buildLineChartMulti(comp, seriesList, durAnim, bounds, tChartStart);
          msg = "Line Chart" + seriesTag + " berhasil dibuat pada '" + compName + "'.";
        } else if (mode === "bar") {
          buildBarChartMulti(comp, seriesList, durAnim, bounds, tChartStart);
          msg = "Bar Chart" + seriesTag + " berhasil dibuat pada '" + compName + "'.";
        } else {
          buildDotChartMulti(comp, seriesList, durAnim, bounds, effectiveMaxX, tChartStart);
          msg = "Dot Chart" + seriesTag + " berhasil ditambahkan ke '" + compName + "'.";
        }

        ensureTextColorLinked(comp);
        addBackground(comp);
        organizeLayers(comp);

        if (wasTracking) {
          enableTracking(comp, true);
        }
        applyDefaultShyLayers(comp);

        app.endUndoGroup();
        undoStarted = false;

        return stringifyJSON({
          ok: true,
          message: msg,
          compName: comp.name,
          activeCompName: comp.name,
          targetSource: "comp",
          multiSelected: false,
          activeCompWidth: comp.width,
          activeCompHeight: comp.height,
          isPluginComp: true,
          durComp: durComp,
          trackingActive: layerExists(comp, "Chart_Mover"),
          hasLineChart: layerExists(comp, "Line_Chart"),
          controls: readControlValues(comp),
          visibility: readChartVisibility(comp),
          selectedTextFont: detectSelectedTextFont(),
          callout: detectSelectedTrailDots(comp, "comp"),
          comps: getVisualizerComps()
        });
      } catch (e) {
        if (undoStarted) {
          try { app.endUndoGroup(); } catch (err2) {}
        }
        return stringifyJSON({ ok: false, message: "Error: " + e.message });
      }
    },

    addValueIndikator: function (encodedPayload) {
      var undoStarted = false;
      try {
        var params = decodePayload(encodedPayload);
        var resolvedTarget = resolveTargetComp();
        var compName = trimStr(params.compName) || "Visualisasi_Data";
        var comp = resolvedTarget.comp || findCompByName(compName);

        if (!comp) {
          return stringifyJSON({
            ok: false,
            message: "Komposisi '" + compName + "' tidak ditemukan. Generate terlebih dahulu."
          });
        }

        var existingCtrl = layerExists(comp, "Control") ? comp.layer("Control") : null;
        var meta = readBuildMeta(existingCtrl);

        var hadInd = layerExists(comp, "Value_Indikator");
        var prevIndVisible = hadInd ? !!comp.layer("Value_Indikator").enabled : true;
        var prevIndPos = null;
        if (hadInd) {
          try {
            var pVal = readPreExprPosition(comp.layer("Value_Indikator").property("Transform").property("Position"));
            if (pVal && pVal.length >= 2) prevIndPos = [pVal[0], pVal[1]];
          } catch (eP) {}
        }

        var effectivePath = params.csvPath || meta.csvPath || "";
        var rawText = readCSVText(effectivePath, params.csvContent);
        if (rawText === null) {
          return stringifyJSON({
            ok: false,
            message: "File CSV tidak ditemukan. Pilih file CSV di tab Generator dahulu."
          });
        }

        var effectiveCols =
          params.csvPath || params.csvContent
            ? (params.valueColIndices || params.valueColIndex)
            : (meta.valueColIndices || (meta.valueColIndex !== undefined ? meta.valueColIndex : params.valueColIndex));
        var effectiveMaxRows =
          params.csvPath || params.csvContent
            ? params.maxRows
            : (meta.maxRows !== undefined ? meta.maxRows : params.maxRows);

        var parsed = parseCSVMulti(rawText, effectiveCols, effectiveMaxRows);
        var data = parsed.data;
        var seriesList = parsed.series;
        if (data.length < 2) {
          return stringifyJSON({ ok: false, message: "Data CSV terlalu sedikit." });
        }

        var durAnim = parseFloat(params.durAnim);
        if (isNaN(durAnim) || durAnim <= 0) {
          durAnim = getChartAnimDuration(comp, meta);
        }
        var tChartStart = getChartStartTime(comp, meta);

        var prefix = params.prefix !== undefined ? String(params.prefix) : "";
        var suffix = params.suffix !== undefined ? String(params.suffix) : "";
        var numDecimals = parseInt(params.decimals, 10);
        if (isNaN(numDecimals)) numDecimals = 0;
        numDecimals = Math.max(0, Math.min(4, numDecimals));

        app.beginUndoGroup(
          hadInd
            ? "CSVTableVisualizer: Update Value Indikator"
            : "CSVTableVisualizer: Add Value Indikator"
        );
        undoStarted = true;

        buildValueIndikatorMulti(comp, seriesList, durAnim, prefix, suffix, numDecimals, params.font, tChartStart);
        if (prevIndPos && layerExists(comp, "Value_Indikator")) {
          try {
            comp.layer("Value_Indikator").property("Transform").property("Position").setValue(prevIndPos);
          } catch (eRP) {}
        }
        if (hadInd && !prevIndVisible) {
          if (layerExists(comp, "Value_Indikator")) comp.layer("Value_Indikator").enabled = false;
          if (layerExists(comp, "Value_Indikator_BG")) comp.layer("Value_Indikator_BG").enabled = false;
        }
        organizeLayers(comp);

        if (layerExists(comp, "Control")) {
          var indCtrl = comp.layer("Control");
          var indMeta = readBuildMeta(indCtrl);
          indMeta.indPrefix = prefix;
          indMeta.indSuffix = suffix;
          indMeta.indDecimals = numDecimals;
          if (effectivePath) indMeta.csvPath = effectivePath;
          writeBuildMeta(indCtrl, indMeta);
        }

        app.endUndoGroup();
        undoStarted = false;

        return stringifyJSON(
          buildStateSnapshot({
            message: hadInd
              ? "Value Indikator pada '" + comp.name + "' berhasil diperbarui."
              : "Value Indikator + Background Box ditambahkan ke '" + comp.name + "'."
          })
        );
      } catch (err) {
        if (undoStarted) {
          try { app.endUndoGroup(); } catch (err2) {}
        }
        return stringifyJSON({
          ok: false,
          message: "Gagal membuat Value Indikator: " + err.message
        });
      }
    },

    updateComp: function (encodedPayload) {
      var undoStarted = false;
      try {
        if (!app.project) {
          return stringifyJSON({ ok: false, message: "Tidak ada project After Effects aktif." });
        }
        var params = decodePayload(encodedPayload);
        var compName = trimStr(params.compName);
        var comp = compName ? findCompByName(compName) : null;
        if (!comp) {
          var resolved = resolveTargetComp();
          comp = resolved.comp;
        }
        if (!comp) {
          return stringifyJSON({
            ok: false,
            message: "Komposisi '" + (compName || "") + "' belum ditemukan. Gunakan Generate dahulu."
          });
        }

        var existingCtrl = layerExists(comp, "Control") ? comp.layer("Control") : null;
        var meta = readBuildMeta(existingCtrl);

        var effectivePath = params.csvPath || meta.csvPath || "";
        var rawText = readCSVText(effectivePath, params.csvContent);
        if (rawText === null) {
          return stringifyJSON({
            ok: false,
            message: "File CSV tidak ditemukan. Silakan pilih file CSV terlebih dahulu."
          });
        }

        var effectiveCols =
          params.csvPath || params.csvContent
            ? (params.valueColIndices || params.valueColIndex)
            : (meta.valueColIndices || (meta.valueColIndex !== undefined ? meta.valueColIndex : params.valueColIndex));
        var effectiveMaxRows =
          params.csvPath || params.csvContent
            ? params.maxRows
            : (meta.maxRows !== undefined ? meta.maxRows : params.maxRows);

        var parsed = parseCSVMulti(rawText, effectiveCols, effectiveMaxRows);
        var data = parsed.data;
        var seriesList = parsed.series;
        if (data.length < 2) {
          return stringifyJSON({
            ok: false,
            message: "Data CSV terlalu sedikit (minimal 2 baris numerik valid)."
          });
        }

        var gridIntroOnUpd = params.gridIntroAnim !== undefined
          ? !!params.gridIntroAnim
          : (meta.gridIntroAnim !== undefined ? !!meta.gridIntroAnim : true);
        var tChartStart = gridIntroOnUpd ? CHART_INTRO_DUR : 0;
        var durAnim = parseFloat(params.durAnim);
        if (isNaN(durAnim) || durAnim <= 0) durAnim = 4;
        var tChartEnd = tChartStart + durAnim;
        var durComp = parseFloat(params.durComp);
        if (isNaN(durComp) || durComp <= 0) durComp = 6;
        if (durComp < tChartEnd) durComp = tChartEnd;

        var fps = parseFloat(params.fps);
        if (isNaN(fps) || fps <= 0) fps = 24;
        var cw = parseInt(params.width, 10);
        if (isNaN(cw) || cw < 100) cw = comp.width;
        var ch = parseInt(params.height, 10);
        if (isNaN(ch) || ch < 100) ch = comp.height;

        var chartTitle = trimStr(params.chartTitle) || "Estimasi Trafik Data Seluler Indonesia";
        var manualMin = (params.minY === "" || params.minY === null || params.minY === undefined)
          ? NaN
          : parseNumericString(params.minY);
        var manualMax = (params.maxY === "" || params.maxY === null || params.maxY === undefined)
          ? NaN
          : parseNumericString(params.maxY);

        var bounds = getChartBoundsMulti(seriesList, manualMin, manualMax);

        // Snapshot existing modes, visibility, tracking, indicator position, and custom fonts BEFORE rebuild
        var prevVis = readChartVisibility(comp);
        var hadIndicator = layerExists(comp, "Value_Indikator");
        var prevIndVisible = hadIndicator ? !!comp.layer("Value_Indikator").enabled : true;
        var prevIndPos = null;
        if (hadIndicator) {
          try {
            var curIndPos = readPreExprPosition(comp.layer("Value_Indikator").property("Transform").property("Position"));
            if (curIndPos && curIndPos.length >= 2) prevIndPos = [curIndPos[0], curIndPos[1]];
          } catch (eIP) {}
        }

        function readLayerFont(lyr) {
          if (!lyr) return "";
          try {
            var sp = lyr.property("Source Text");
            if (sp && sp.value && sp.value.font) return String(sp.value.font);
          } catch (e) {}
          return "";
        }

        var prevFonts = { title: "", xLabel: "", yLabel: "", hlLabel: "", value: "" };
        for (var fi = 1; fi <= comp.numLayers; fi++) {
          var fl = comp.layer(fi);
          if (!prevFonts.title && fl.name === "Chart_Title") prevFonts.title = readLayerFont(fl);
          else if (!prevFonts.xLabel && fl.name.indexOf("XLabel_") === 0 && fl.name !== "XLabel_Group_Marker") prevFonts.xLabel = readLayerFont(fl);
          else if (!prevFonts.yLabel && fl.name.indexOf("YLabel_") === 0) prevFonts.yLabel = readLayerFont(fl);
          else if (!prevFonts.hlLabel && (fl.name === "High_Label" || fl.name === "Low_Label")) prevFonts.hlLabel = readLayerFont(fl);
          else if (!prevFonts.value && fl.name === "Value_Indikator") prevFonts.value = readLayerFont(fl);
        }

        app.beginUndoGroup("CSVTableVisualizer: Update Comp");
        undoStarted = true;

        // Update composition dimensions, duration, and FPS in-place (preserves precomp links!)
        var prevCompDur = comp.duration;
        comp.width = cw;
        comp.height = ch;
        comp.duration = durComp;
        comp.frameRate = fps;
        syncLayerDurationsToComp(comp, durComp, prevCompDur);
        comp.openInViewer();

        var wasTracking = false;
        if (layerExists(comp, "Chart_Mover")) {
          wasTracking = true;
          disableTracking(comp, true);
        }

        var m = getLayoutMetrics(comp);
        var slotW = m.chartW / (data.length - 1);
        var defaultBarW = seriesList.length > 1
          ? Math.max(2, (slotW * 0.72) / seriesList.length)
          : Math.max(2, slotW * 0.4);

        var ctrlLayer = getOrCreateControlLayer(comp, defaultBarW);
        if (seriesList.length > 1) {
          ensureSeriesColorEffects(ctrlLayer, seriesList.length);
        }
        var fxGridIntroUpd = getEffectSafe(ctrlLayer, "Grid Intro Anim");
        if (fxGridIntroUpd) fxGridIntroUpd.property("Checkbox").setValue(gridIntroOnUpd ? 1 : 0);

        var seriesNamesUpd = [];
        for (var snu = 0; snu < seriesList.length; snu++) seriesNamesUpd.push(seriesList[snu].name);

        var effectiveMaxX = resolveMaxXLabels(
          params.maxXLabels !== undefined ? params.maxXLabels : meta.maxXLabels
        );
        var dimSig = comp.width + "x" + comp.height;
        var xIdxForSig = getXAxisIndices(data.length, effectiveMaxX);
        var xLabelNames = [];
        for (var xi = 0; xi < xIdxForSig.length; xi++) {
          xLabelNames.push(xIdxForSig[xi] + ":" + data[xIdxForSig[xi]].tanggal);
        }
        var xSig = dimSig + "|i2|" + data.length + "|" + effectiveMaxX + "|" + xLabelNames.join("|");
        var ySig = dimSig + "|i2|" + bounds.min + "|" + bounds.max + "|" + bounds.gridRows;

        addBackground(comp);
        addChartTitle(comp, chartTitle);
        buildChartLegend(comp, seriesList, prevFonts.title || prevFonts.yLabel);

        var rebuiltX = false;
        var rebuiltY = false;
        var rebuiltHL = false;

        var hasXAxis = hasLayerWithPrefix(comp, "XLabel_");
        if (!hasXAxis || meta.xSig !== xSig) {
          buildXAxisLabels(comp, data, effectiveMaxX);
          meta.xSig = xSig;
          rebuiltX = true;
        }

        var hasYAxis = hasLayerWithPrefix(comp, "YLabel_");
        if (!hasYAxis || meta.ySig !== ySig) {
          buildYAxisLabels(comp, bounds);
          meta.ySig = ySig;
          rebuiltY = true;
        }

        var gridSig = xSig + "|" + ySig;
        if (!layerExists(comp, "Grid_Lines") || meta.gridSig !== gridSig) {
          buildUnifiedGridLines(comp, data, bounds, effectiveMaxX);
          meta.gridSig = gridSig;
        } else {
          ensureGridStyleLinked(comp);
        }

        if (!layerExists(comp, "Tracking_HLine") || meta.dimSig !== dimSig || meta.chartStart !== tChartStart || !hasTrackingHLineDashOffset(comp)) {
          buildTrackingHLine(comp, tChartStart);
        }

        if (!layerExists(comp, "Tracking_Guide_9x16")) {
          buildTrackingGuide9x16(comp, wasTracking);
        } else {
          setTrackingGuideVisibility(comp, wasTracking);
        }

        var hlMin = data[0].nilai;
        var hlMax = data[0].nilai;
        for (var hli = 1; hli < data.length; hli++) {
          if (data[hli].nilai < hlMin) hlMin = data[hli].nilai;
          if (data[hli].nilai > hlMax) hlMax = data[hli].nilai;
        }
        var hlSig = ySig + "|" + hlMin + "|" + hlMax + "|" + tChartStart + "|" + durAnim;
        var hasHL = layerExists(comp, "High_Line") && layerExists(comp, "Low_Line");
        if (!hasHL || meta.hlSig !== hlSig) {
          buildHighLowLines(comp, data, bounds, tChartEnd);
          meta.hlSig = hlSig;
          rebuiltHL = true;
        }

        // Rebuild ALL existing stacked modes simultaneously so everything stays 100% synced
        var rebuiltModes = [];
        var anyModeExisted = prevVis.hasLine || prevVis.hasBar || prevVis.hasDot;

        if (prevVis.hasLine || (!anyModeExisted && (params.mode || "line") === "line")) {
          buildLineChartMulti(comp, seriesList, durAnim, bounds, tChartStart);
          if (prevVis.hasLine && !prevVis.lineVisible) {
            for (var li = 1; li <= comp.numLayers; li++) {
              var ln = comp.layer(li).name;
              if (ln.indexOf("Line_Chart") === 0 || ln.indexOf("Line_Fill") === 0) {
                comp.layer(li).enabled = false;
              }
            }
          }
          rebuiltModes.push("Line");
        }

        if (prevVis.hasBar || (!anyModeExisted && params.mode === "bar")) {
          buildBarChartMulti(comp, seriesList, durAnim, bounds, tChartStart);
          if (prevVis.hasBar && !prevVis.barVisible) {
            for (var bi = 1; bi <= comp.numLayers; bi++) {
              if (comp.layer(bi).name.indexOf("Bar_") === 0) comp.layer(bi).enabled = false;
            }
          }
          rebuiltModes.push("Bar");
        }

        if (prevVis.hasDot || (!anyModeExisted && params.mode === "dot")) {
          buildDotChartMulti(comp, seriesList, durAnim, bounds, effectiveMaxX, tChartStart);
          if (prevVis.hasDot && !prevVis.dotVisible) {
            for (var di = 1; di <= comp.numLayers; di++) {
              var dn = comp.layer(di).name;
              if (dn.indexOf("Dot_Cursor") === 0 || dn.indexOf("Trail_") === 0) comp.layer(di).enabled = false;
            }
          }
          rebuiltModes.push("Dot");
        }

        if (hadIndicator) {
          var usePrefix = params.prefix !== undefined ? String(params.prefix) : (meta.indPrefix !== undefined ? String(meta.indPrefix) : "");
          var useSuffix = params.suffix !== undefined ? String(params.suffix) : (meta.indSuffix !== undefined ? String(meta.indSuffix) : "");
          var useDec = parseInt(params.decimals, 10);
          if (isNaN(useDec)) useDec = meta.indDecimals !== undefined ? meta.indDecimals : 2;
          useDec = Math.max(0, Math.min(4, useDec));

          buildValueIndikatorMulti(comp, seriesList, durAnim, usePrefix, useSuffix, useDec, prevFonts.value, tChartStart);
          if (prevIndPos && layerExists(comp, "Value_Indikator")) {
            try {
              comp.layer("Value_Indikator").property("Transform").property("Position").setValue(prevIndPos);
            } catch (eIndKeep) {}
          }
          if (!prevIndVisible) {
            if (layerExists(comp, "Value_Indikator")) comp.layer("Value_Indikator").enabled = false;
            if (layerExists(comp, "Value_Indikator_BG")) comp.layer("Value_Indikator_BG").enabled = false;
          }
          meta.indPrefix = usePrefix;
          meta.indSuffix = useSuffix;
          meta.indDecimals = useDec;
          rebuiltModes.push("Indikator");
        }

        // Restore any custom fonts on rebuilt text layers
        function applySavedFont(lyr, fontName, kind) {
          if (!lyr || !fontName) return;
          try {
            var sp = lyr.property("Source Text");
            if (!sp) return;
            var hadExpr = false;
            if (sp.expression && sp.expressionEnabled) {
              hadExpr = true;
              sp.expressionEnabled = false;
            }
            var td = sp.value;
            if (td.font !== fontName) {
              td.font = fontName;
              sp.setValue(td);
            }
            if (hadExpr) sp.expressionEnabled = true;

            if (kind === "yLabel") {
              var yr = lyr.sourceRectAtTime(0, false);
              lyr.property("Transform").property("Anchor Point").setValue([yr.left + yr.width, yr.top + yr.height / 2]);
            } else if (kind === "xLabel") {
              var xr = lyr.sourceRectAtTime(0, false);
              var rot = lyr.property("Transform").property("Rotation").value;
              if (Math.abs(rot) > 1) {
                lyr.property("Transform").property("Anchor Point").setValue([xr.left + xr.width, xr.top + xr.height / 2]);
              } else {
                lyr.property("Transform").property("Anchor Point").setValue([xr.left + xr.width / 2, xr.top]);
              }
            } else if (kind === "hlLabel") {
              var hlr = lyr.sourceRectAtTime(0, false);
              lyr.property("Transform").property("Anchor Point").setValue([hlr.left + hlr.width, hlr.top + hlr.height]);
            } else if (kind === "value" && layerExists(comp, "Value_Indikator_BG")) {
              var nmr = measureIndicatorMaxRect(lyr, lyr.comment || "88.888,88");
              buildIndicatorBgExpressions(comp.layer("Value_Indikator_BG"), nmr.width, nmr.height, nmr.top);
            }
          } catch (eF) {}
        }

        if (rebuiltX && prevFonts.xLabel) {
          for (var rx = 1; rx <= comp.numLayers; rx++) {
            var xl = comp.layer(rx);
            if (xl.name.indexOf("XLabel_") === 0 && xl.name !== "XLabel_Group_Marker") {
              applySavedFont(xl, prevFonts.xLabel, "xLabel");
            }
          }
        }
        if (rebuiltY && prevFonts.yLabel) {
          for (var ry = 1; ry <= comp.numLayers; ry++) {
            var yl = comp.layer(ry);
            if (yl.name.indexOf("YLabel_") === 0) {
              applySavedFont(yl, prevFonts.yLabel, "yLabel");
            }
          }
        }
        if (rebuiltHL && (prevFonts.hlLabel || prevFonts.yLabel)) {
          var hlFont = prevFonts.hlLabel || prevFonts.yLabel;
          if (layerExists(comp, "High_Label")) applySavedFont(comp.layer("High_Label"), hlFont, "hlLabel");
          if (layerExists(comp, "Low_Label")) applySavedFont(comp.layer("Low_Label"), hlFont, "hlLabel");
        }
        if (hadIndicator && prevFonts.value && layerExists(comp, "Value_Indikator")) {
          applySavedFont(comp.layer("Value_Indikator"), prevFonts.value, "value");
        }

        meta.dimSig = dimSig;
        if (effectivePath) meta.csvPath = effectivePath;
        meta.valueColIndex = parsed.valueColIndex;
        meta.valueColIndices = parsed.valueColIndices;
        meta.seriesNames = seriesNamesUpd;
        meta.maxRows = effectiveMaxRows !== undefined ? effectiveMaxRows : 0;
        meta.maxXLabels = effectiveMaxX;
        meta.gridIntroAnim = gridIntroOnUpd;
        meta.chartStart = tChartStart;
        meta.durAnim = durAnim;
        meta.boundsMin = bounds.min;
        meta.boundsMax = bounds.max;
        meta.boundsRange = bounds.range;
        writeBuildMeta(ctrlLayer, meta);

        refreshExistingCallouts(comp, data, bounds, tChartEnd, meta);

        ensureTextColorLinked(comp);
        addBackground(comp);
        syncLayerDurationsToComp(comp, durComp, prevCompDur);
        organizeLayers(comp);

        if (wasTracking) {
          enableTracking(comp, true);
        }
        applyDefaultShyLayers(comp);

        app.endUndoGroup();
        undoStarted = false;

        return stringifyJSON(
          buildStateSnapshot({
            compName: comp.name,
            durComp: durComp,
            message: "Comp '" + comp.name + "' diperbarui (" + rebuiltModes.join(" + ") + ")."
          })
        );
      } catch (e) {
        if (undoStarted) {
          try { app.endUndoGroup(); } catch (err2) {}
        }
        return stringifyJSON({ ok: false, message: "Gagal update comp: " + e.message });
      }
    },

    toggleTracking: function () {
      var undoStarted = false;
      try {
        var target = resolveTargetComp();
        var comp = target.comp;
        if (!comp) {
          return stringifyJSON({
            ok: false,
            message: target.multiSelected
              ? "Terpilih lebih dari 1 layer comp plugin. Pilih 1 layer saja."
              : "Aktifkan Komposisi plugin atau pilih 1 layer precomp-nya di Timeline."
          });
        }

        app.beginUndoGroup("CSVTableVisualizer: Toggle Tracking");
        undoStarted = true;

        if (layerExists(comp, "Chart_Mover")) {
          disableTracking(comp);
          app.endUndoGroup();
          undoStarted = false;
          return stringifyJSON({
            ok: true,
            trackingActive: false,
            controls: readControlValues(comp),
            message: "Tracking dimatikan. Grafik & Label Y kembali normal."
          });
        } else {
          if (!layerExists(comp, "Line_Chart")) {
            app.endUndoGroup();
            undoStarted = false;
            return stringifyJSON({
              ok: false,
              trackingActive: false,
              message: "Tracking butuh layer 'Line_Chart'. Generate Mode Line Draw dahulu."
            });
          }
          enableTracking(comp);
          app.endUndoGroup();
          undoStarted = false;
          return stringifyJSON({
            ok: true,
            trackingActive: true,
            controls: readControlValues(comp),
            message: "Tracking aktif (YLabel X: 764, Indikator: 1119, 897 — siap untuk video vertikal)."
          });
        }
      } catch (e) {
        if (undoStarted) {
          try { app.endUndoGroup(); } catch (err2) {}
        }
        return stringifyJSON({ ok: false, message: "Error Tracking: " + e.message });
      }
    },

    createCallout: function (encodedPayload) {
      var undoStarted = false;
      try {
        var params = encodedPayload ? decodePayload(encodedPayload) : {};
        var target = resolveTargetComp();
        var comp = target.comp;
        if (!comp) {
          return stringifyJSON({
            ok: false,
            message: target.multiSelected
              ? "Terpilih lebih dari 1 layer comp plugin. Pilih 1 layer saja."
              : "Buka komposisi plugin terlebih dahulu di Timeline."
          });
        }

        var idxA = parseInt(params.idxA, 10);
        var idxB = parseInt(params.idxB, 10);
        if (isNaN(idxA) || isNaN(idxB)) {
          var detected = detectSelectedTrailDots(comp, target.source);
          if (!detected.ready) {
            return stringifyJSON({
              ok: false,
              message: detected.samePoint
                ? "Dot_Cursor berada di titik yang sama dengan Trail_" + detected.sameIdx + ". Geser playhead atau pilih dot lain."
                : "Pilih tepat 2 dot (Trail_* atau Dot_Cursor) di Timeline terlebih dahulu."
            });
          }
          idxA = detected.idxA;
          idxB = detected.idxB;
        }
        if (idxA === idxB) {
          return stringifyJSON({ ok: false, message: "Pilih 2 titik dot yang berbeda." });
        }
        if (idxA > idxB) {
          var swap = idxA;
          idxA = idxB;
          idxB = swap;
        }

        var ctrl = comp.layer("Control");
        var meta = readBuildMeta(ctrl);

        var effectivePath = meta.csvPath || params.csvPath || "";
        var rawText = readCSVText(effectivePath, params.csvContent);
        if (rawText === null) {
          return stringifyJSON({
            ok: false,
            message: "Data CSV tidak ditemukan. Muat ulang file CSV di tab Generator."
          });
        }

        var effectiveCol = meta.csvPath ? meta.valueColIndex : params.valueColIndex;
        var effectiveMaxRows = meta.csvPath ? meta.maxRows : params.maxRows;
        var effectiveMaxX = meta.maxXLabels !== undefined ? meta.maxXLabels : params.maxXLabels;
        var parsed = parseCSV(rawText, effectiveCol, effectiveMaxRows, effectiveMaxX);
        var data = parsed.data;

        if (idxA < 0 || idxB >= data.length) {
          return stringifyJSON({
            ok: false,
            message: "Indeks dot tidak cocok dengan jumlah baris CSV saat ini."
          });
        }

        var bounds = null;
        if (
          typeof meta.boundsMin === "number" &&
          typeof meta.boundsMax === "number" &&
          typeof meta.boundsRange === "number" &&
          meta.boundsRange > 0
        ) {
          bounds = { min: meta.boundsMin, max: meta.boundsMax, range: meta.boundsRange, gridRows: 4 };
        } else {
          bounds = getChartBounds(data, NaN, NaN);
        }

        var valA = data[idxA].nilai;
        var valB = data[idxB].nilai;
        var diff = valB - valA;
        var pct = valA !== 0 ? (diff / Math.abs(valA)) * 100 : null;
        var isPositive = diff >= 0;

        var format = params.format || "both";
        var style = String(params.style || "u-top");
        var pref = params.prefix !== undefined && params.prefix !== ""
          ? String(params.prefix)
          : (meta.indPrefix !== undefined ? String(meta.indPrefix) : "");
        var suff = params.suffix !== undefined && params.suffix !== ""
          ? String(params.suffix)
          : (meta.indSuffix !== undefined ? String(meta.indSuffix) : "");

        var dec = meta.indDecimals !== undefined ? parseInt(meta.indDecimals, 10) : parseInt(params.decimals, 10);
        if (isNaN(dec)) {
          var bothInt = Math.abs(valA - Math.round(valA)) < 1e-6 && Math.abs(valB - Math.round(valB)) < 1e-6;
          dec = bothInt ? 0 : 2;
        }

        var calloutText = formatCalloutDiffText(diff, pct, format, pref, suff, dec);
        var tChartEnd = getChartEndTime(comp, meta);

        app.beginUndoGroup("CSVTableVisualizer: Buat Callout Selisih");
        undoStarted = true;

        ensureCalloutEffects(ctrl);
        var built = buildCalloutLayers(comp, data, bounds, idxA, idxB, calloutText, isPositive, tChartEnd, style, format);
        organizeLayers(comp);

        app.endUndoGroup();
        undoStarted = false;

        var styleLabel =
          (built.style === "l" ? "L" : "U") + " " + (built.side === "below" ? "Bawah" : "Atas");
        return stringifyJSON(
          buildStateSnapshot({
            calloutId: built.calloutId,
            calloutText: calloutText,
            style: built.style,
            side: built.side,
            tier: built.tier,
            message: "Callout #" + built.calloutId + " (" + styleLabel + ", " + calloutText + ")."
          })
        );
      } catch (e) {
        if (undoStarted) {
          try { app.endUndoGroup(); } catch (err2) {}
        }
        return stringifyJSON({ ok: false, message: "Gagal membuat Callout: " + e.message });
      }
    },

    updateCalloutStyle: function (encodedPayload) {
      var undoStarted = false;
      try {
        var params = encodedPayload ? decodePayload(encodedPayload) : {};
        var idNum = parseInt(params.id, 10);
        if (isNaN(idNum) || idNum <= 0) {
          return stringifyJSON({ ok: false, message: "ID Callout tidak valid." });
        }

        var target = resolveTargetComp();
        var comp = target.comp;
        if (!comp) {
          return stringifyJSON({ ok: false, message: "Tidak ada komposisi plugin yang terhubung." });
        }

        var lineName = "Callout_" + idNum + "_Line";
        var textName = "Callout_" + idNum + "_Text";
        if (!layerExists(comp, lineName)) {
          return stringifyJSON({ ok: false, message: "Callout #" + idNum + " tidak ditemukan di comp." });
        }

        var lineLyr = comp.layer(lineName);
        var txtLyr = layerExists(comp, textName) ? comp.layer(textName) : null;
        var cm = {};
        try {
          if (lineLyr.comment && lineLyr.comment.indexOf("{") === 0) {
            cm = parseJSON(lineLyr.comment) || {};
          }
        } catch (eMeta) {}

        var idxA = parseInt(cm.idxA, 10);
        var idxB = parseInt(cm.idxB, 10);
        if (isNaN(idxA)) idxA = 0;
        if (isNaN(idxB)) idxB = 1;

        var rawStyle = String(params.style || "u-top");
        var useStyle = (rawStyle === "l" || rawStyle === "l-top" || rawStyle === "l-bottom") ? "l" : "u";
        var forcedSide = null;
        if (rawStyle === "u-top" || rawStyle === "l-top") forcedSide = "above";
        else if (rawStyle === "u-bottom" || rawStyle === "l-bottom") forcedSide = "below";

        var ctrl = layerExists(comp, "Control") ? comp.layer("Control") : null;
        var buildMeta = readBuildMeta(ctrl);

        var data = null;
        var bounds = null;
        try {
          var effectivePath = buildMeta.csvPath || params.csvPath || "";
          var rawText = readCSVText(effectivePath, params.csvContent);
          if (rawText !== null) {
            var effectiveCol = buildMeta.csvPath ? buildMeta.valueColIndex : params.valueColIndex;
            var effectiveMaxRows = buildMeta.csvPath ? buildMeta.maxRows : params.maxRows;
            var effectiveMaxX = buildMeta.maxXLabels !== undefined ? buildMeta.maxXLabels : params.maxXLabels;
            var parsed = parseCSV(rawText, effectiveCol, effectiveMaxRows, effectiveMaxX);
            if (parsed && parsed.data && parsed.data.length > 0) {
              data = parsed.data;
              if (
                typeof buildMeta.boundsMin === "number" &&
                typeof buildMeta.boundsMax === "number" &&
                typeof buildMeta.boundsRange === "number" &&
                buildMeta.boundsRange > 0
              ) {
                bounds = { min: buildMeta.boundsMin, max: buildMeta.boundsMax, range: buildMeta.boundsRange, gridRows: 4 };
              } else {
                bounds = getChartBounds(data, NaN, NaN);
              }
            }
          }
        } catch (eCsv) {}

        var fallbackRatios = (typeof cm.maxRatio === "number" && typeof cm.minRatio === "number")
          ? { maxRatio: cm.maxRatio, minRatio: cm.minRatio }
          : null;
        var placement = computeSmartCalloutPlacement(comp, data, bounds, idxA, idxB, forcedSide, idNum, fallbackRatios);

        var trailAName = "Trail_" + idxA;
        var trailBName = "Trail_" + idxB;
        var hasTrailA = layerExists(comp, trailAName);
        var hasTrailB = layerExists(comp, trailBName);

        var hasFresh = !!(data && bounds && bounds.range > 0 && idxA >= 0 && idxB < data.length && data.length > 1);
        var fracAVal = hasFresh
          ? (idxA / (data.length - 1))
          : (typeof cm.fracA === "number" ? cm.fracA : 0);
        var yRatioAVal = hasFresh
          ? ((data[idxA].nilai - bounds.min) / bounds.range)
          : (typeof cm.yRatioA === "number" ? cm.yRatioA : 0.5);
        var fracBVal = hasFresh
          ? (idxB / (data.length - 1))
          : (typeof cm.fracB === "number" ? cm.fracB : 1);
        var yRatioBVal = hasFresh
          ? ((data[idxB].nilai - bounds.min) / bounds.range)
          : (typeof cm.yRatioB === "number" ? cm.yRatioB : 0.5);

        var anchorASnippet = buildCalloutAnchorSnippet("_pA", hasTrailA, trailAName, fracAVal, yRatioAVal);
        var anchorBSnippet = buildCalloutAnchorSnippet("_pB", hasTrailB, trailBName, fracBVal, yRatioBVal);

        var tStart = typeof cm.durAnim === "number" && !isNaN(cm.durAnim)
          ? cm.durAnim
          : getChartEndTime(comp, buildMeta);
        var tLblStart = tStart + 0.25;
        var tLblEnd = tStart + 0.70;
        var refRatioStr = placement.refRatio.toFixed(6);

        var effectiveOffset =
          useStyle === "l"
            ? (placement.side === "above" ? -(22 + placement.tier * 36) : (22 + placement.tier * 36))
            : placement.bracketOffset;

        var styleLabel = (useStyle === "l" ? "L" : "U") + " " + (placement.side === "below" ? "Bawah" : "Atas");

        app.beginUndoGroup("CSVTableVisualizer: Ubah Gaya Callout #" + idNum);
        undoStarted = true;

        var fxOff = getEffectSafe(lineLyr, "Bracket Offset");
        if (fxOff) {
          fxOff.property("Slider").setValue(effectiveOffset);
        }

        // Update Path expression inside Callout_Bracket
        try {
          var brkGrp = lineLyr.property("Contents").property("Callout_Bracket");
          var brkContents = brkGrp ? brkGrp.property("Contents") : null;
          if (brkContents) {
            var pathGrp = null;
            try { pathGrp = brkContents.property("ADBE Vector Shape - Group"); } catch (eP1) {}
            if (!pathGrp) {
              for (var pi = 1; pi <= brkContents.numProperties; pi++) {
                var pItem = brkContents.property(pi);
                if (pItem && pItem.matchName === "ADBE Vector Shape - Group") {
                  pathGrp = pItem;
                  break;
                }
              }
            }
            if (pathGrp) {
              pathGrp.property("Path").expression =
                buildCalloutLinePathExpr(useStyle, anchorASnippet, anchorBSnippet, refRatioStr);
            }
          }
        } catch (ePath) {}

        if (txtLyr) {
          txtLyr.property("Transform").property("Position").expression =
            buildCalloutTextPosExpr(useStyle, lineName, anchorASnippet, anchorBSnippet, refRatioStr, tLblStart, tLblEnd);
        }

        cm.id = idNum;
        cm.style = useStyle;
        cm.side = placement.side;
        cm.tier = placement.tier;
        cm.maxRatio = Number(placement.maxRatio.toFixed(6));
        cm.minRatio = Number(placement.minRatio.toFixed(6));
        lineLyr.comment = stringifyJSON(cm);

        app.endUndoGroup();
        undoStarted = false;

        return stringifyJSON(
          buildStateSnapshot({
            calloutId: idNum,
            style: useStyle,
            side: placement.side,
            tier: placement.tier,
            message: "Callout #" + idNum + " diubah ke " + styleLabel + "."
          })
        );
      } catch (e) {
        if (undoStarted) {
          try { app.endUndoGroup(); } catch (err2) {}
        }
        return stringifyJSON({ ok: false, message: "Gagal mengubah gaya Callout: " + e.message });
      }
    },

    deleteCallout: function (encodedPayload) {
      var undoStarted = false;
      try {
        var params = encodedPayload ? decodePayload(encodedPayload) : {};
        var idNum = parseInt(params.id, 10);
        if (isNaN(idNum) || idNum <= 0) {
          return stringifyJSON({ ok: false, message: "ID Callout tidak valid." });
        }

        var target = resolveTargetComp();
        var comp = target.comp;
        if (!comp) {
          return stringifyJSON({ ok: false, message: "Tidak ada komposisi plugin yang terhubung." });
        }

        var prefix = "Callout_" + idNum + "_";
        var removed = 0;

        app.beginUndoGroup("CSVTableVisualizer: Hapus Callout #" + idNum);
        undoStarted = true;

        for (var i = comp.numLayers; i >= 1; i--) {
          if (comp.layer(i).name.indexOf(prefix) === 0) {
            comp.layer(i).remove();
            removed++;
          }
        }

        app.endUndoGroup();
        undoStarted = false;

        return stringifyJSON(
          buildStateSnapshot({
            message: removed > 0
              ? "Callout #" + idNum + " berhasil dihapus."
              : "Callout #" + idNum + " tidak ditemukan."
          })
        );
      } catch (e) {
        if (undoStarted) {
          try { app.endUndoGroup(); } catch (err2) {}
        }
        return stringifyJSON({ ok: false, message: "Gagal menghapus Callout: " + e.message });
      }
    },

    selectCallout: function (encodedPayload) {
      try {
        var params = encodedPayload ? decodePayload(encodedPayload) : {};
        var idNum = parseInt(params.id, 10);
        var target = resolveTargetComp();
        var comp = target.comp;
        if (!comp || isNaN(idNum) || idNum <= 0) {
          return stringifyJSON({ ok: false, message: "Callout tidak ditemukan." });
        }
        var lineName = "Callout_" + idNum + "_Line";
        if (!layerExists(comp, lineName)) {
          return stringifyJSON({ ok: false, message: "Layer " + lineName + " tidak ditemukan." });
        }
        for (var i = 1; i <= comp.numLayers; i++) {
          var sLyr = comp.layer(i);
          if (!sLyr.locked) {
            try { sLyr.selected = (sLyr.name === lineName); } catch (eSel) {}
          }
        }
        return stringifyJSON({
          ok: true,
          message: "Memilih " + lineName + " (atur Bracket Offset di Effect Controls)."
        });
      } catch (e) {
        return stringifyJSON({ ok: false, message: "Gagal memilih Callout: " + e.message });
      }
    },

    clearCallouts: function () {
      var undoStarted = false;
      try {
        var target = resolveTargetComp();
        var comp = target.comp;
        if (!comp) {
          return stringifyJSON({ ok: false, message: "Tidak ada komposisi plugin yang terhubung." });
        }

        var removed = 0;
        app.beginUndoGroup("CSVTableVisualizer: Hapus Semua Callout");
        undoStarted = true;

        for (var i = comp.numLayers; i >= 1; i--) {
          if (comp.layer(i).name.indexOf("Callout_") === 0) {
            comp.layer(i).remove();
            removed++;
          }
        }

        app.endUndoGroup();
        undoStarted = false;

        return stringifyJSON(
          buildStateSnapshot({
            message: removed > 0
              ? "Semua layer Callout berhasil dihapus."
              : "Tidak ada layer Callout di komposisi ini."
          })
        );
      } catch (e) {
        if (undoStarted) {
          try { app.endUndoGroup(); } catch (err2) {}
        }
        return stringifyJSON({ ok: false, message: "Gagal menghapus Callout: " + e.message });
      }
    },

    openComp: function (encodedPayload) {
      try {
        var params = decodePayload(encodedPayload);
        var targetName = trimStr(params.compName);
        var comp = findCompByName(targetName);
        if (!comp) {
          return stringifyJSON({
            ok: false,
            message: "Komposisi tidak ditemukan.",
            comps: getVisualizerComps()
          });
        }
        comp.openInViewer();
        return stringifyJSON({
          ok: true,
          activeCompName: comp.name,
          targetSource: layerExists(comp, "Control") ? "comp" : "none",
          multiSelected: false,
          activeCompWidth: comp.width,
          activeCompHeight: comp.height,
          isPluginComp: layerExists(comp, "Control"),
          trackingActive: layerExists(comp, "Chart_Mover"),
          hasLineChart: layerExists(comp, "Line_Chart"),
          controls: readControlValues(comp),
          visibility: readChartVisibility(comp),
          selectedTextFont: detectSelectedTextFont(),
          callout: detectSelectedTrailDots(comp, "comp"),
          comps: getVisualizerComps(),
          message: "Membuka komposisi '" + comp.name + "'."
        });
      } catch (e) {
        return stringifyJSON({ ok: false, message: e.message });
      }
    },

    deleteComp: function (encodedPayload) {
      var undoStarted = false;
      try {
        var params = decodePayload(encodedPayload);
        var targetName = trimStr(params.compName);
        if (!targetName) {
          return stringifyJSON({ ok: false, message: "Tidak ada komposisi yang dipilih." });
        }

        app.beginUndoGroup("CSVTableVisualizer: Hapus Comp");
        undoStarted = true;

        var proj = app.project;
        var deleted = false;
        for (var i = 1; i <= proj.numItems; i++) {
          var item = proj.item(i);
          if (item instanceof CompItem && item.name === targetName) {
            var parentFolder = item.parentFolder;
            item.remove();
            deleted = true;
            if (
              parentFolder &&
              parentFolder.name !== ROOT_FOLDER_NAME &&
              parentFolder.numItems === 0
            ) {
              parentFolder.remove();
            }
            break;
          }
        }

        app.endUndoGroup();
        undoStarted = false;

        if (deleted) {
          return stringifyJSON(
            buildStateSnapshot({ message: "Komposisi '" + targetName + "' berhasil dihapus." })
          );
        }
        return stringifyJSON({
          ok: false,
          message: "Gagal menemukan komposisi '" + targetName + "'.",
          comps: getVisualizerComps()
        });
      } catch (e) {
        if (undoStarted) {
          try { app.endUndoGroup(); } catch (err2) {}
        }
        return stringifyJSON({ ok: false, message: "Error menghapus: " + e.message });
      }
    }
  };
})();
