# CSVTableVisualizer

Adobe After Effects CEP extension with a modern, elegant, minimalist interface for visualizing CSV data as animated charts directly inside After Effects.

## Features

- **Drag & Drop + Browse CSV**: Supports comma (`,`) and semicolon (`;`) delimiters, multi-column CSV selection, Indonesian/US numeric formats, live SVG sparkline preview, and automatic notice when files exceed the 24-row cap.
- **Stackable Visualization Modes**:
  - **Line Draw** (`Trim Paths` animation + `Baseline`)
  - **Bar Chart** (staggered scale-in bars + `Baseline`)
  - **Dot Moving** (`Dot_Cursor` + sub-pixel synchronized `Trail_*`, with standalone fallback)
- **Sub-Pixel Synchronized Value Indicator**: Live formatted counter with prefix, suffix, true decimal rounding (0–4), and an auto-resizing `Value_Indikator_BG` ShapeLayer parented to the text.
- **Tracking & Centering**: One-click camera/null tracking (`Chart_Mover`) with HUD Y-axis alignment and automatic suspend/restore when stacking new chart modes.
- **Composition Controls**: Auto Nice Scale (with optional manual `Min Y`/`Max Y` override), `16:9` / `9:16` / `1:1` aspect presets, dynamic X/Y grid rebuild, and inline composition manager.

## Installation

1. Copy or clone this folder into your Adobe CEP extensions directory:
   - **Windows**: `%APPDATA%\Adobe\CEP\extensions\CSVTableVisualizer`
   - **macOS**: `~/Library/Application Support/Adobe/CEP/extensions/CSVTableVisualizer`
2. Enable unsigned CEP extensions:
   - **Windows**: Add String Value `PlayerDebugMode` = `1` under `HKEY_CURRENT_USER\Software\Adobe\CSXS.11` (or your After Effects CSXS version).
   - **macOS**: Run `defaults write com.adobe.CSXS.11 PlayerDebugMode 1`.
3. Restart After Effects and open **Window → Extensions → CSVTableVisualizer**.
