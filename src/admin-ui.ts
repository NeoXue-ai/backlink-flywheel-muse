export const ADMIN_HTML = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <meta name="color-scheme" content="dark light" />
  <title>Backlink Flywheel Hub</title>
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%2309090b'/%3E%3Ccircle cx='16' cy='16' r='7.5' fill='none' stroke='%2310b981' stroke-width='2.2' stroke-dasharray='30 10'/%3E%3Ccircle cx='16' cy='16' r='2.3' fill='%23fafafa'/%3E%3C/svg%3E" />
  <style>
    /* =====================================================================
       Design System — True Neutral Carbon (Dark) & Gallery Alabaster (Light)
       Zero nested box-in-box clutter. Precision hairlines. Sculpted light.
       ===================================================================== */
    :root {
      --bg: #fafafa;
      --sidebar: #f6f6f7;
      --surface: #ffffff;
      --surface-elev: rgba(255, 255, 255, 0.88);
      --hover: rgba(9, 9, 11, 0.038);
      --active-bg: rgba(9, 9, 11, 0.065);
      --bd: rgba(9, 9, 11, 0.085);
      --bd-soft: rgba(9, 9, 11, 0.055);
      --bd-strong: rgba(9, 9, 11, 0.16);
      --ink: #09090b;
      --ink-2: #3f3f46;
      --muted: #71717a;
      --muted-2: #a1a1aa;
      --acc: #059669;
      --acc-bright: #10b981;
      --acc-soft: rgba(16, 185, 129, 0.1);
      --acc-bd: rgba(16, 185, 129, 0.24);
      --indigo: #4f46e5;
      --indigo-soft: rgba(79, 70, 229, 0.09);
      --amber: #d97706;
      --err: #dc2626;
      --err-soft: rgba(220, 38, 38, 0.08);
      --bar-track: rgba(9, 9, 11, 0.08);
      --btn-pri-bg: #18181b;
      --btn-pri-hover: #27272a;
      --btn-pri-fg: #fafafa;
      --btn-pri-shadow: 0 1px 2px rgba(0, 0, 0, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.14);
      --popover-bg: rgba(255, 255, 255, 0.96);
      --popover-shadow: 0 12px 36px -8px rgba(9, 9, 11, 0.16), 0 0 0 1px rgba(9, 9, 11, 0.08);
      --toast-ok-bg: #18181b;
      --toast-ok-fg: #fafafa;
      --pre-bg: #111113;
      --pre-fg: #e4e4e7;
      --beam-1: rgba(16, 185, 129, 0.11);
      --beam-2: rgba(99, 102, 241, 0.08);
      --beam-3: rgba(14, 165, 233, 0.06);
      --beam-4: rgba(168, 85, 247, 0.055);
      --top-edge-gleam: linear-gradient(90deg, transparent 5%, rgba(16, 185, 129, 0.35) 32%, rgba(99, 102, 241, 0.28) 68%, transparent 95%);
      --grid-line: rgba(9, 9, 11, 0.028);
      --sans: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", "Segoe UI", "PingFang SC", "Hiragino Sans GB", sans-serif;
      --mono: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Monaco, Consolas, monospace;
      --r: 8px;
    }

    @media (prefers-color-scheme: dark) {
      :root:not([data-theme="light"]) {
        --bg: #09090b;
        --sidebar: #0c0c0e;
        --surface: #111114;
        --surface-elev: rgba(18, 18, 21, 0.84);
        --hover: rgba(255, 255, 255, 0.036);
        --active-bg: rgba(255, 255, 255, 0.07);
        --bd: rgba(255, 255, 255, 0.08);
        --bd-soft: rgba(255, 255, 255, 0.05);
        --bd-strong: rgba(255, 255, 255, 0.15);
        --ink: #f4f4f5;
        --ink-2: #d4d4d8;
        --muted: #71717a;
        --muted-2: #52525b;
        --acc: #10b981;
        --acc-bright: #34d399;
        --acc-soft: rgba(16, 185, 129, 0.13);
        --acc-bd: rgba(52, 211, 153, 0.25);
        --indigo: #818cf8;
        --indigo-soft: rgba(129, 140, 248, 0.13);
        --amber: #f59e0b;
        --err: #f87171;
        --err-soft: rgba(248, 113, 113, 0.12);
        --bar-track: rgba(255, 255, 255, 0.075);
        --btn-pri-bg: #fafafa;
        --btn-pri-hover: #e4e4e7;
        --btn-pri-fg: #09090b;
        --btn-pri-shadow: 0 1px 2px rgba(0, 0, 0, 0.5), 0 0 20px -6px rgba(255, 255, 255, 0.28);
        --popover-bg: rgba(20, 20, 23, 0.96);
        --popover-shadow: 0 18px 42px -10px rgba(0, 0, 0, 0.8), 0 0 0 1px rgba(255, 255, 255, 0.1);
        --toast-ok-bg: #fafafa;
        --toast-ok-fg: #09090b;
        --pre-bg: #070709;
        --pre-fg: #e4e4e7;
        --beam-1: rgba(16, 185, 129, 0.17);
        --beam-2: rgba(120, 119, 198, 0.15);
        --beam-3: rgba(56, 189, 248, 0.09);
        --beam-4: rgba(168, 85, 247, 0.09);
        --top-edge-gleam: linear-gradient(90deg, transparent 5%, rgba(52, 211, 153, 0.45) 30%, rgba(129, 140, 248, 0.35) 70%, transparent 95%);
        --grid-line: rgba(255, 255, 255, 0.025);
      }
    }

    :root[data-theme="dark"] {
      --bg: #09090b;
      --sidebar: #0c0c0e;
      --surface: #111114;
      --surface-elev: rgba(18, 18, 21, 0.84);
      --hover: rgba(255, 255, 255, 0.036);
      --active-bg: rgba(255, 255, 255, 0.07);
      --bd: rgba(255, 255, 255, 0.08);
      --bd-soft: rgba(255, 255, 255, 0.05);
      --bd-strong: rgba(255, 255, 255, 0.15);
      --ink: #f4f4f5;
      --ink-2: #d4d4d8;
      --muted: #71717a;
      --muted-2: #52525b;
      --acc: #10b981;
      --acc-bright: #34d399;
      --acc-soft: rgba(16, 185, 129, 0.13);
      --acc-bd: rgba(52, 211, 153, 0.25);
      --indigo: #818cf8;
      --indigo-soft: rgba(129, 140, 248, 0.13);
      --amber: #f59e0b;
      --err: #f87171;
      --err-soft: rgba(248, 113, 113, 0.12);
      --bar-track: rgba(255, 255, 255, 0.075);
      --btn-pri-bg: #fafafa;
      --btn-pri-hover: #e4e4e7;
      --btn-pri-fg: #09090b;
      --btn-pri-shadow: 0 1px 2px rgba(0, 0, 0, 0.5), 0 0 20px -6px rgba(255, 255, 255, 0.28);
      --popover-bg: rgba(20, 20, 23, 0.96);
      --popover-shadow: 0 18px 42px -10px rgba(0, 0, 0, 0.8), 0 0 0 1px rgba(255, 255, 255, 0.1);
      --toast-ok-bg: #fafafa;
      --toast-ok-fg: #09090b;
      --pre-bg: #070709;
      --pre-fg: #e4e4e7;
      --beam-1: rgba(16, 185, 129, 0.17);
      --beam-2: rgba(120, 119, 198, 0.15);
      --beam-3: rgba(56, 189, 248, 0.09);
      --beam-4: rgba(168, 85, 247, 0.09);
      --top-edge-gleam: linear-gradient(90deg, transparent 5%, rgba(52, 211, 153, 0.45) 30%, rgba(129, 140, 248, 0.35) 70%, transparent 95%);
      --grid-line: rgba(255, 255, 255, 0.025);
    }

    *, *::before, *::after { box-sizing: border-box; }

    html {
      touch-action: manipulation;
      -webkit-tap-highlight-color: transparent;
      -webkit-text-size-adjust: 100%;
    }

    body {
      margin: 0;
      min-height: 100dvh;
      background-color: var(--bg);
      color: var(--ink);
      font: 13.5px/1.5 var(--sans);
      letter-spacing: -0.011em;
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
      padding-bottom: env(safe-area-inset-bottom);
      overflow-x: hidden;
    }

    /* Sculpted Architectural Lighting Layer */
    .ambient-layer {
      position: fixed;
      inset: 0;
      z-index: 0;
      pointer-events: none;
      overflow: hidden;
    }
    .ambient-layer::before {
      content: "";
      position: absolute;
      inset: 0;
      background-image:
        radial-gradient(ellipse 42% 380px at 26% -40px, var(--beam-1), transparent 72%),
        radial-gradient(ellipse 40% 360px at 78% -20px, var(--beam-2), transparent 74%),
        radial-gradient(ellipse 34% 340px at 94% 68%, var(--beam-3), transparent 74%),
        radial-gradient(ellipse 36% 320px at 14% 92%, var(--beam-4), transparent 76%);
    }
    .ambient-layer::after {
      content: "";
      position: absolute;
      inset: 0;
      background-image:
        linear-gradient(to right, var(--grid-line) 1px, transparent 1px),
        linear-gradient(to bottom, var(--grid-line) 1px, transparent 1px);
      background-size: 64px 64px;
      -webkit-mask-image: radial-gradient(ellipse 75% 45% at 55% 0%, rgba(0, 0, 0, 0.85) 0%, transparent 100%);
      mask-image: radial-gradient(ellipse 75% 45% at 55% 0%, rgba(0, 0, 0, 0.85) 0%, transparent 100%);
    }

    a {
      color: var(--ink-2);
      text-decoration: none;
      transition: color 0.14s ease;
    }
    @media (hover: hover) {
      a:hover { color: var(--ink); text-decoration: underline; text-underline-offset: 3px; text-decoration-color: var(--bd-strong); }
    }

    :focus-visible { outline: 2px solid var(--acc); outline-offset: 2px; }

    /* Toast */
    .toast-slot {
      position: fixed;
      bottom: 20px;
      right: 20px;
      z-index: 60;
      max-width: min(360px, calc(100vw - 32px));
      pointer-events: none;
    }
    .banner {
      pointer-events: auto;
      padding: 10px 14px;
      border-radius: 10px;
      font-size: 13px;
      font-weight: 500;
      box-shadow: var(--popover-shadow);
      display: none;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      animation: toastUp 0.18s cubic-bezier(0.16, 1, 0.3, 1);
    }
    @keyframes toastUp {
      from { opacity: 0; transform: translateY(8px); }
      to { opacity: 1; transform: translateY(0); }
    }
    .banner.ok {
      display: flex;
      background: var(--toast-ok-bg);
      color: var(--toast-ok-fg);
    }
    .banner.err {
      display: flex;
      background: var(--surface);
      color: var(--err);
      border: 1px solid rgba(248, 113, 113, 0.35);
    }
    .banner-close {
      background: transparent;
      border: none;
      color: inherit;
      opacity: 0.55;
      padding: 0 2px;
      min-height: auto;
      font-size: 16px;
      line-height: 1;
      cursor: pointer;
      box-shadow: none;
    }
    @media (max-width: 639px) {
      .toast-slot {
        top: 12px;
        bottom: auto;
        left: 16px;
        right: 16px;
        max-width: none;
      }
    }

    /* =====================================================================
       Login View (Clean Standalone Center Stage)
       ===================================================================== */
    .login-shell {
      position: relative;
      z-index: 1;
      min-height: 100dvh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 24px 16px;
    }
    .login-theme-pin {
      position: fixed;
      top: 16px;
      right: 16px;
      z-index: 20;
    }
    .login-card {
      width: 100%;
      max-width: 360px;
      background: var(--surface-elev);
      backdrop-filter: blur(20px);
      -webkit-backdrop-filter: blur(20px);
      border: 1px solid var(--bd);
      border-radius: 14px;
      padding: 30px 26px;
      box-shadow: var(--popover-shadow);
      position: relative;
      overflow: hidden;
    }
    .login-card::before {
      content: "";
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      height: 1px;
      background: var(--top-edge-gleam);
    }
    .login-brand {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 22px;
    }
    .login-brand h2 {
      margin: 0;
      font-size: 15.5px;
      font-weight: 600;
      letter-spacing: -0.025em;
    }
    .input-group {
      position: relative;
      display: flex;
      align-items: center;
      width: 100%;
    }
    .input-group input { width: 100%; padding-right: 38px; }
    .icon-toggle {
      position: absolute;
      right: 5px;
      z-index: 2;
      background: transparent;
      border: none;
      color: var(--muted);
      padding: 5px;
      border-radius: 6px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 28px;
      min-width: 28px;
      box-shadow: none;
    }
    .icon-toggle svg { pointer-events: none; }
    @media (hover: hover) {
      .icon-toggle:hover { color: var(--ink); background: var(--hover); box-shadow: none; }
    }
    .login-submit { width: 100%; margin-top: 12px; min-height: 38px; }

    /* =====================================================================
       Pro App Shell (Desktop Left Sidebar + Fluid Main Workspace)
       ===================================================================== */
    .app-shell {
      position: relative;
      z-index: 1;
      min-height: 100dvh;
      display: grid;
      grid-template-columns: 232px minmax(0, 1fr);
    }
    @media (max-width: 959px) {
      .app-shell {
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: auto minmax(0, 1fr);
      }
    }

    /* Sidebar Rail */
    .sidebar {
      background: var(--sidebar);
      border-right: 1px solid var(--bd);
      display: flex;
      flex-direction: column;
      position: sticky;
      top: 0;
      height: 100dvh;
      padding: 16px 12px 14px;
      z-index: 20;
    }
    @media (max-width: 959px) {
      .sidebar {
        position: sticky;
        top: 0;
        height: auto;
        border-right: none;
        border-bottom: 1px solid var(--bd);
        padding: 10px 16px;
        background: var(--surface-elev);
        backdrop-filter: blur(18px);
        -webkit-backdrop-filter: blur(18px);
      }
    }

    .sb-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 2px 6px 16px;
    }
    @media (max-width: 959px) {
      .sb-head { padding: 0 0 10px; }
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 9px;
      min-width: 0;
    }
    .mark {
      width: 24px;
      height: 24px;
      border-radius: 7px;
      background: #09090b;
      border: 1px solid rgba(255, 255, 255, 0.14);
      color: #34d399;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      box-shadow: 0 2px 10px rgba(16, 185, 129, 0.24);
    }
    .brand-name {
      font-size: 13.5px;
      font-weight: 650;
      letter-spacing: -0.025em;
      white-space: nowrap;
      color: var(--ink);
    }
    .role-pill {
      font-size: 10.5px;
      font-weight: 600;
      letter-spacing: 0.01em;
      color: var(--muted);
      background: var(--active-bg);
      border: 1px solid var(--bd);
      padding: 1px 7px;
      border-radius: 999px;
      white-space: nowrap;
    }

    .sb-mobile-tools {
      display: none;
      align-items: center;
      gap: 6px;
    }
    @media (max-width: 959px) {
      .sb-mobile-tools { display: flex; }
    }

    /* Sidebar Navigation */
    .sb-nav {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    @media (max-width: 959px) {
      .sb-nav {
        flex-direction: row;
        gap: 4px;
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;
      }
    }
    .nav-item {
      width: 100%;
      background: transparent;
      border: 1px solid transparent;
      box-shadow: none;
      color: var(--muted);
      font-size: 13px;
      font-weight: 500;
      min-height: 34px;
      padding: 6px 10px;
      border-radius: 8px;
      justify-content: space-between;
      transition: background 0.14s ease, color 0.14s ease, border-color 0.14s ease;
    }
    @media (max-width: 959px) {
      .nav-item { width: auto; flex: 0 0 auto; min-height: 34px; padding: 6px 12px; gap: 8px; }
    }
    .nav-item-left {
      display: inline-flex;
      align-items: center;
      gap: 9px;
    }
    .nav-item svg { opacity: 0.65; transition: opacity 0.14s ease, color 0.14s ease; }
    @media (hover: hover) {
      .nav-item:hover {
        background: var(--hover);
        color: var(--ink);
        box-shadow: none;
      }
      .nav-item:hover svg { opacity: 1; }
    }
    .nav-item.active {
      background: var(--active-bg);
      color: var(--ink);
      font-weight: 550;
      border-color: var(--bd);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.05);
    }
    .nav-item.active svg { opacity: 1; color: var(--acc-bright); }
    .nav-count {
      font-size: 11px;
      font-weight: 550;
      font-variant-numeric: tabular-nums;
      color: var(--muted);
    }
    .nav-item.active .nav-count { color: var(--ink-2); }

    /* Sidebar Live Telemetry Block (Desktop only) */
    .sb-telemetry {
      margin-top: auto;
      padding: 12px 10px;
      border-top: 1px solid var(--bd-soft);
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    @media (max-width: 959px) {
      .sb-telemetry { display: none; }
    }
    .tele-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 11.5px;
      color: var(--muted);
      font-variant-numeric: tabular-nums;
    }
    .tele-row b { color: var(--ink-2); font-weight: 600; }
    .hair-bar {
      height: 3px;
      border-radius: 999px;
      background: var(--bar-track);
      overflow: hidden;
      display: flex;
      gap: 1.5px;
    }
    .hair-bar > div { height: 100%; transition: width 0.35s ease; }
    .b-ok { background: var(--acc-bright); }
    .b-mid { background: var(--indigo); }
    .b-err { background: var(--err); }
    .b-mute { background: var(--muted-2); opacity: 0.45; }

    /* Sidebar Footer Controls (Desktop) */
    .sb-foot {
      padding-top: 10px;
      border-top: 1px solid var(--bd-soft);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
    }
    @media (max-width: 959px) {
      .sb-foot { display: none; }
    }
    .sb-foot-icons {
      display: flex;
      align-items: center;
      gap: 4px;
    }

    /* =====================================================================
       Main Workspace Canvas (Full-Bleed Precision Grid)
       ===================================================================== */
    .workspace {
      min-width: 0;
      display: flex;
      flex-direction: column;
      position: relative;
    }
    .workspace::before {
      content: "";
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      height: 1px;
      background: var(--top-edge-gleam);
      pointer-events: none;
    }

    /* Workspace Header */
    .ws-header {
      padding: 22px 32px 18px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    @media (max-width: 959px) {
      .ws-header { padding: 16px 16px 14px; }
    }
    .ws-title-group {
      display: flex;
      align-items: baseline;
      gap: 10px;
    }
    .ws-title {
      margin: 0;
      font-size: 20px;
      font-weight: 650;
      letter-spacing: -0.03em;
      color: var(--ink);
    }
    .ws-sub-count {
      font-size: 13px;
      font-variant-numeric: tabular-nums;
      color: var(--muted);
    }
    .ws-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    /* Edge-to-Edge Telemetry Ribbon (Zero nested cards!) */
    .kpi-ribbon {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      border-top: 1px solid var(--bd);
      border-bottom: 1px solid var(--bd);
      background: var(--surface-elev);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
    }
    @media (max-width: 820px) {
      .kpi-ribbon { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    .kpi-cell {
      padding: 18px 28px 16px;
      border-right: 1px solid var(--bd-soft);
      position: relative;
      min-width: 0;
      transition: background 0.16s ease;
    }
    .kpi-cell:last-child { border-right: none; }
    @media (max-width: 820px) {
      .kpi-cell { padding: 14px 16px; border-bottom: 1px solid var(--bd-soft); }
      .kpi-cell:nth-child(2n) { border-right: none; }
      .kpi-cell:nth-last-child(-n+2) { border-bottom: none; }
    }
    .kpi-cell.clickable { cursor: pointer; }
    @media (hover: hover) {
      .kpi-cell.clickable:hover { background: var(--hover); }
    }
    .kpi-cell.hero-cell::after {
      content: "";
      position: absolute;
      left: 0;
      right: 0;
      top: 0;
      height: 1.5px;
      background: linear-gradient(90deg, var(--acc-bright), transparent 80%);
    }
    .kpi-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .kpi-label {
      font-size: 11.5px;
      font-weight: 550;
      color: var(--muted);
      letter-spacing: 0.01em;
    }
    .kpi-tag {
      font-size: 11px;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      color: var(--acc-bright);
    }
    .kpi-val {
      font-size: 32px;
      font-weight: 650;
      font-variant-numeric: tabular-nums;
      letter-spacing: -0.045em;
      line-height: 1.15;
      margin-top: 6px;
      color: var(--ink);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .kpi-val.sm-val { font-size: 20px; line-height: 36px; }
    .kpi-denom {
      font-size: 15px;
      font-weight: 450;
      color: var(--muted-2);
      letter-spacing: -0.02em;
      margin-left: 3px;
    }
    .kpi-foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-top: 8px;
      font-size: 11.5px;
      color: var(--muted);
      font-variant-numeric: tabular-nums;
    }
    .pips {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .pip {
      width: 6px;
      height: 6px;
      border-radius: 999px;
      background: var(--bar-track);
    }
    .pip.live {
      background: var(--acc-bright);
      box-shadow: 0 0 8px rgba(52, 211, 153, 0.7);
    }
    .pip.standby { background: var(--indigo); opacity: 0.75; }

    /* Integrated Filter Strip (Flush — No outer box!) */
    .filter-bar {
      padding: 12px 32px;
      border-bottom: 1px solid var(--bd-soft);
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    @media (max-width: 959px) {
      .filter-bar { padding: 12px 16px; }
    }
    .filter-group {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }
    @media (max-width: 639px) {
      .filter-bar { flex-direction: column; align-items: stretch; }
      .filter-group { width: 100%; }
    }

    /* Clean Segmented Switch */
    .seg-switch {
      display: inline-flex;
      align-items: center;
      background: var(--hover);
      border: 1px solid var(--bd);
      border-radius: var(--r);
      padding: 2px;
      gap: 1px;
    }
    .seg-switch button {
      background: transparent;
      border: 1px solid transparent;
      box-shadow: none;
      color: var(--muted);
      font-size: 12.5px;
      font-weight: 500;
      min-height: 28px;
      padding: 3px 10px;
      border-radius: 6px;
    }
    @media (max-width: 639px) {
      .seg-switch button { min-height: 34px; padding: 5px 11px; font-size: 13px; }
    }
    @media (hover: hover) {
      .seg-switch button:hover { color: var(--ink); background: transparent; box-shadow: none; }
    }
    .seg-switch button.active {
      background: var(--surface);
      color: var(--ink);
      font-weight: 550;
      border-color: var(--bd);
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
    }

    /* Bespoke Popover Dropdown (Replaces ugly native <select>!) */
    .dd {
      position: relative;
      display: inline-flex;
    }
    .dd-trigger {
      background: var(--surface);
      color: var(--ink-2);
      border: 1px solid var(--bd);
      box-shadow: none;
      font-size: 12.5px;
      font-weight: 500;
      min-height: 32px;
      padding: 5px 10px;
      border-radius: var(--r);
      gap: 6px;
    }
    @media (max-width: 639px) {
      .dd-trigger { min-height: 38px; font-size: 13.5px; padding: 6px 12px; }
    }
    @media (hover: hover) {
      .dd-trigger:not(:disabled):hover {
        background: var(--hover);
        color: var(--ink);
        border-color: var(--bd-strong);
        box-shadow: none;
      }
    }
    .dd-trigger svg { opacity: 0.55; transition: transform 0.15s ease; }
    .dd.open .dd-trigger { border-color: var(--bd-strong); color: var(--ink); }
    .dd.open .dd-trigger svg { transform: rotate(180deg); opacity: 0.9; }
    .dd-menu {
      position: absolute;
      top: calc(100% + 6px);
      left: 0;
      min-width: 144px;
      padding: 4px;
      border-radius: 10px;
      background: var(--popover-bg);
      backdrop-filter: blur(20px);
      -webkit-backdrop-filter: blur(20px);
      box-shadow: var(--popover-shadow);
      z-index: 45;
      display: none;
      flex-direction: column;
      gap: 1px;
      animation: menuIn 0.12s cubic-bezier(0.16, 1, 0.3, 1);
    }
    @keyframes menuIn {
      from { opacity: 0; transform: translateY(-4px) scale(0.98); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }
    .dd.open .dd-menu { display: flex; }
    .dd-opt {
      width: 100%;
      background: transparent;
      border: none;
      box-shadow: none;
      color: var(--ink-2);
      font-size: 12.5px;
      font-weight: 450;
      min-height: 30px;
      padding: 5px 9px;
      border-radius: 6px;
      justify-content: space-between;
    }
    @media (hover: hover) {
      .dd-opt:hover { background: var(--active-bg); color: var(--ink); box-shadow: none; }
    }
    .dd-opt.selected { color: var(--ink); font-weight: 600; }
    .dd-check { color: var(--acc-bright); opacity: 0; font-size: 12px; }
    .dd-opt.selected .dd-check { opacity: 1; }

    /* Inputs & Buttons */
    input, textarea, select {
      font-family: inherit;
      font-size: 16px;
      min-height: 38px;
      padding: 6px 11px;
      border: 1px solid var(--bd);
      border-radius: var(--r);
      background: var(--surface);
      color: var(--ink);
      outline: none;
      transition: border-color 0.14s ease, box-shadow 0.14s ease;
    }
    textarea { min-height: 76px; resize: vertical; line-height: 1.5; }
    input::placeholder, textarea::placeholder { color: var(--muted-2); }
    input:focus, textarea:focus, select:focus {
      border-color: var(--bd-strong);
      box-shadow: 0 0 0 3px var(--active-bg);
    }
    @media (min-width: 640px) {
      input, textarea, select { font-size: 13px; min-height: 32px; padding: 5px 10px; }
      textarea { min-height: 72px; }
    }

    .search-box {
      position: relative;
      display: inline-flex;
      align-items: center;
      width: 220px;
    }
    .search-box input { width: 100%; padding-left: 29px; padding-right: 28px; }
    .search-ico {
      position: absolute;
      left: 9px;
      color: var(--muted);
      pointer-events: none;
      display: inline-flex;
    }
    .kbd-hint {
      position: absolute;
      right: 7px;
      font-family: var(--mono);
      font-size: 10.5px;
      color: var(--muted);
      border: 1px solid var(--bd);
      background: var(--hover);
      border-radius: 4px;
      padding: 0 5px;
      line-height: 17px;
      pointer-events: none;
    }
    .search-box input:focus ~ .kbd-hint,
    .search-box.has-val .kbd-hint { display: none; }
    .search-clear {
      position: absolute;
      right: 4px;
      background: transparent;
      border: none;
      color: var(--muted);
      padding: 2px 6px;
      min-height: 24px;
      font-size: 14px;
      border-radius: 4px;
      box-shadow: none;
    }
    @media (max-width: 639px) {
      .search-box { width: 100%; }
      .kbd-hint { display: none; }
    }

    button {
      font-family: inherit;
      font-size: 12.5px;
      font-weight: 550;
      min-height: 38px;
      padding: 6px 13px;
      border-radius: var(--r);
      border: 1px solid transparent;
      cursor: pointer;
      background: transparent;
      color: var(--ink);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      white-space: nowrap;
      transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease, opacity 0.14s ease;
    }
    @media (min-width: 640px) {
      button { min-height: 32px; padding: 5px 12px; }
    }
    button:disabled { opacity: 0.4; cursor: not-allowed; }
    button.pri {
      background: var(--btn-pri-bg);
      color: var(--btn-pri-fg);
      box-shadow: var(--btn-pri-shadow);
    }
    @media (hover: hover) {
      button.pri:not(:disabled):hover { background: var(--btn-pri-hover); }
    }

    button.sec {
      background: var(--surface);
      color: var(--ink-2);
      border-color: var(--bd);
      box-shadow: none;
    }
    @media (hover: hover) {
      button.sec:not(:disabled):hover {
        background: var(--hover);
        color: var(--ink);
        border-color: var(--bd-strong);
      }
    }

    button.ghost {
      background: transparent;
      color: var(--muted);
      border-color: transparent;
      box-shadow: none;
      min-height: 28px;
      padding: 4px 8px;
      font-size: 12px;
    }
    @media (hover: hover) {
      button.ghost:not(:disabled):hover { background: var(--hover); color: var(--ink); }
    }

    button.icon-sq {
      width: 30px;
      height: 30px;
      min-height: 30px;
      padding: 0;
      border-radius: 7px;
      background: transparent;
      border: 1px solid var(--bd);
      color: var(--muted);
      box-shadow: none;
    }
    @media (hover: hover) {
      button.icon-sq:not(:disabled):hover {
        background: var(--hover);
        color: var(--ink);
        border-color: var(--bd-strong);
      }
    }

    button.danger {
      background: transparent;
      color: var(--muted);
      border-color: transparent;
      box-shadow: none;
      min-height: 26px;
      padding: 3px 7px;
      font-size: 12px;
    }
    @media (hover: hover) {
      button.danger:not(:disabled):hover { background: var(--err-soft); color: var(--err); }
    }
    @media (hover: none) {
      button.danger { color: var(--err); }
    }

    .sync-pill {
      font-variant-numeric: tabular-nums;
      font-size: 11.5px;
      font-weight: 500;
      color: var(--muted);
      background: transparent;
      border: 1px solid var(--bd);
      box-shadow: none;
      border-radius: 999px;
      min-height: 28px;
      padding: 2px 9px;
      gap: 6px;
    }
    .sync-pill.on {
      color: var(--acc-bright);
      background: var(--acc-soft);
      border-color: var(--acc-bd);
    }

    @keyframes spin { to { transform: rotate(360deg); } }
    .spinning svg { animation: spin 0.7s linear infinite; }

    /* Status Dots */
    .dot {
      width: 6px;
      height: 6px;
      border-radius: 999px;
      display: inline-block;
      background: var(--muted-2);
      flex-shrink: 0;
    }
    .dot.ok {
      background: var(--acc-bright);
      box-shadow: 0 0 8px rgba(52, 211, 153, 0.7);
    }
    .dot.warn { background: var(--amber); }
    .dot.err { background: var(--err); }
    .status-text {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      font-size: 12.5px;
      color: var(--ink-2);
      white-space: nowrap;
    }
    .status-text.muted { color: var(--muted-2); }

    /* =====================================================================
       Edge-to-Edge Precision Data Table (No Nested Card Borders!)
       ===================================================================== */
    .table-scroll {
      overflow-x: auto;
      -webkit-overflow-scrolling: touch;
      flex: 1;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13px;
    }
    th, td {
      text-align: left;
      padding: 11px 12px;
      border-bottom: 1px solid var(--bd-soft);
      vertical-align: middle;
    }
    th:first-child, td:first-child { padding-left: 32px; }
    th:last-child, td:last-child { padding-right: 32px; text-align: right; }
    @media (max-width: 959px) {
      th:first-child, td:first-child { padding-left: 16px; }
      th:last-child, td:last-child { padding-right: 16px; }
    }
    th {
      color: var(--muted);
      font-weight: 500;
      font-size: 11.5px;
      letter-spacing: 0.01em;
      white-space: nowrap;
      padding-top: 9px;
      padding-bottom: 9px;
      border-bottom: 1px solid var(--bd);
    }
    th.num-col, td.num-col { text-align: right; }
    th.sortable { cursor: pointer; user-select: none; }
    @media (hover: hover) {
      th.sortable:hover { color: var(--ink); }
      tbody tr { transition: background 0.1s ease; }
      tbody tr:hover td { background: var(--hover); }
    }
    th.sorted { color: var(--ink); }
    .sort-ind {
      display: inline-block;
      margin-left: 3px;
      font-size: 10px;
      color: var(--acc-bright);
    }

    .mono { font-family: var(--mono); font-size: 12px; }
    .num { font-variant-numeric: tabular-nums; }
    .sub { font-size: 12px; color: var(--muted); }
    .domain-name {
      font-weight: 550;
      color: var(--ink);
      white-space: nowrap;
      letter-spacing: -0.01em;
    }

    /* DR Micro-Gauge (Right-aligned sleek bar) */
    .dr-wrap {
      display: inline-flex;
      align-items: center;
      justify-content: flex-end;
      gap: 9px;
    }
    .dr-num {
      min-width: 22px;
      text-align: right;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      color: var(--ink);
    }
    .dr-num.mid { color: var(--ink-2); }
    .dr-num.low { color: var(--muted-2); font-weight: 500; }
    .dr-bar {
      display: inline-block;
      width: 30px;
      height: 3.5px;
      border-radius: 999px;
      background: var(--bar-track);
      overflow: hidden;
      flex-shrink: 0;
    }
    .dr-fill { display: block; height: 100%; border-radius: 999px; }
    .dr-fill.high { background: linear-gradient(90deg, #10b981, #34d399); }
    .dr-fill.mid { background: #f59e0b; }
    .dr-fill.low { background: var(--muted-2); }

    /* Minimal Co-occurrence Badge */
    .co-val {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 24px;
      padding: 1px 6px;
      border-radius: 5px;
      font-size: 12px;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      color: var(--muted);
    }
    .co-val.hot {
      background: var(--indigo-soft);
      color: var(--indigo);
    }

    .url-cell {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      max-width: 420px;
    }
    .url-cell a, .url-cell span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      display: inline-block;
      min-width: 0;
    }

    /* Hover-reveal quiet row controls */
    .row-actions {
      display: inline-flex;
      align-items: center;
      justify-content: flex-end;
      gap: 4px;
      flex-wrap: nowrap;
    }
    .copy-mini {
      opacity: 0;
      padding: 2px 6px;
      min-height: 24px;
      font-size: 11px;
      transition: opacity 0.12s ease, color 0.12s ease;
    }
    .copy-mini.copied { opacity: 1; color: var(--acc-bright); }
    @media (hover: hover) {
      tr:hover .copy-mini,
      .copy-mini:focus-visible { opacity: 1; }
      .row-actions .ghost,
      .row-actions .danger { opacity: 0.55; transition: opacity 0.12s ease, background 0.12s ease, color 0.12s ease; }
      tr:hover .row-actions .ghost,
      tr:hover .row-actions .danger { opacity: 1; }
    }
    @media (hover: none) {
      .copy-mini { opacity: 0.7; }
    }

    .tag-quiet {
      display: inline-block;
      font-size: 11px;
      font-weight: 550;
      color: var(--muted);
      background: var(--hover);
      border: 1px solid var(--bd);
      padding: 1px 7px;
      border-radius: 5px;
      white-space: nowrap;
    }
    .tag-quiet.acc {
      color: var(--acc-bright);
      background: var(--acc-soft);
      border-color: var(--acc-bd);
    }
    .tag-quiet.indigo {
      color: var(--indigo);
      background: var(--indigo-soft);
      border-color: rgba(99, 102, 241, 0.28);
    }
    .tag-quiet.warn {
      color: var(--amber);
      background: rgba(245, 158, 11, 0.11);
      border-color: rgba(245, 158, 11, 0.28);
    }
    .tag-quiet.err {
      color: var(--err);
      background: var(--err-soft);
      border-color: rgba(248, 113, 113, 0.3);
    }
    .dot.indigo { background: var(--indigo); }
    .prog-wrap {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-width: 112px;
    }
    .prog-bar {
      width: 56px;
      height: 5px;
      border-radius: 999px;
      background: var(--bar-track);
      overflow: hidden;
      flex-shrink: 0;
    }
    .prog-fill {
      display: block;
      height: 100%;
      border-radius: 999px;
      background: var(--indigo);
      transition: width 0.3s ease;
    }
    .prog-fill.done { background: var(--acc-bright); }
    .note-box {
      font-size: 11.5px;
      line-height: 1.45;
      color: var(--ink-2);
      max-width: 300px;
      word-break: break-word;
    }
    .note-box.recip {
      background: var(--indigo-soft);
      border: 1px solid rgba(99, 102, 241, 0.22);
      border-radius: 6px;
      padding: 4px 8px;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      max-width: 320px;
    }
    .note-box.recip span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      max-width: 240px;
      display: inline-block;
    }
    .cell-stack {
      display: flex;
      flex-direction: column;
      gap: 3px;
      min-width: 0;
    }
    .cell-inline {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }

    /* Modal Dialog (Mobile-Safe 88dvh + Overscroll Contain + Grid Min-W-0) */
    .modal-backdrop {
      position: fixed;
      inset: 0;
      z-index: 55;
      background: rgba(9, 9, 11, 0.56);
      backdrop-filter: blur(6px);
      -webkit-backdrop-filter: blur(6px);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
    }
    .modal-card {
      width: 100%;
      max-width: 620px;
      max-height: 88dvh;
      overscroll-behavior: contain;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      background: var(--surface);
      border: 1px solid var(--bd-strong);
      border-radius: 14px;
      box-shadow: var(--popover-shadow);
    }
    .modal-card.sm { max-width: 440px; }
    .modal-head {
      padding: 16px 20px;
      border-bottom: 1px solid var(--bd);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-shrink: 0;
    }
    .modal-head h3 {
      margin: 0;
      font-size: 15px;
      font-weight: 650;
      letter-spacing: -0.02em;
    }
    .modal-body {
      padding: 18px 20px;
      overflow-y: auto;
      overflow-x: hidden;
      flex: 1;
    }
    .modal-foot {
      padding: 12px 20px;
      border-top: 1px solid var(--bd);
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 8px;
      flex-shrink: 0;
      background: var(--surface);
    }
    .form-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }
    .form-grid > * { min-width: 0; }
    @media (max-width: 639px) {
      .form-grid { grid-template-columns: minmax(0, 1fr); }
    }
    .field {
      display: flex;
      flex-direction: column;
      gap: 5px;
      min-width: 0;
    }
    .field.full { grid-column: 1 / -1; }
    .field label {
      font-size: 12px;
      font-weight: 550;
      color: var(--ink-2);
    }
    .field .hint {
      font-size: 11px;
      color: var(--muted);
    }
    .field input, .field textarea, .field select { width: 100%; }
    .err-note {
      display: block;
      font-size: 11px;
      color: var(--err);
      margin-top: 2px;
      max-width: 240px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    /* Footer Pagination Bar */
    .table-foot {
      padding: 12px 32px;
      border-top: 1px solid var(--bd-soft);
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      font-size: 12px;
      color: var(--muted);
      font-variant-numeric: tabular-nums;
      margin-top: auto;
    }
    @media (max-width: 959px) {
      .table-foot { padding: 12px 16px; }
    }
    .pager {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }

    /* Provision Box */
    .provision-wrap {
      padding: 14px 32px 0;
    }
    @media (max-width: 959px) {
      .provision-wrap { padding: 12px 16px 0; }
    }
    .provision-box {
      border: 1px solid var(--acc-bd);
      background: var(--acc-soft);
      border-radius: 10px;
      padding: 14px;
    }
    .provision-head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 10px;
      font-size: 12.5px;
      font-weight: 600;
      color: var(--ink);
    }
    pre {
      margin: 0;
      padding: 13px 15px;
      border-radius: 8px;
      background: var(--pre-bg);
      color: var(--pre-fg);
      border: 1px solid var(--bd);
      font: 12px/1.6 var(--mono);
      overflow-x: auto;
      white-space: pre-wrap;
      word-break: break-word;
    }

    /* Worker Isolated View */
    .worker-stage {
      padding: 24px 32px;
    }
    @media (max-width: 959px) {
      .worker-stage { padding: 16px; }
    }
    .code-inline {
      display: inline-block;
      background: var(--hover);
      border: 1px solid var(--bd);
      border-radius: 6px;
      padding: 2px 8px;
      font-family: var(--mono);
      font-size: 12px;
      margin: 3px 5px 3px 0;
    }
    .task-row {
      padding: 14px 0;
      border-bottom: 1px solid var(--bd-soft);
    }
    .task-row:last-child { border-bottom: none; }

    /* Skeleton */
    @keyframes shimmer {
      0%, 100% { opacity: 0.35; }
      50% { opacity: 0.75; }
    }
    .skel {
      height: 11px;
      border-radius: 5px;
      background: var(--bar-track);
      animation: shimmer 1.2s ease-in-out infinite;
    }

    .empty {
      text-align: center;
      color: var(--muted-2);
      padding: 56px 16px;
      font-size: 13px;
    }

    .row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
    .hide { display: none !important; }
  </style>
</head>
<body>
  <div class="ambient-layer" aria-hidden="true"></div>

  <div class="toast-slot" aria-live="polite" aria-atomic="true">
    <div id="msg" class="banner" role="status">
      <span id="msgText"></span>
      <button type="button" class="banner-close" aria-label="关闭提示" onclick="hideMsg()">×</button>
    </div>
  </div>

  <!-- LOGIN STAGE -->
  <section id="publicView" class="login-shell">
    <div class="login-theme-pin">
      <button type="button" class="icon-sq" id="btnThemeLogin" aria-label="切换主题" title="切换主题" onclick="toggleTheme()">
        <svg class="ico-sun hide" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>
        <svg class="ico-moon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>
      </button>
    </div>
    <div class="login-card">
      <div class="login-brand">
        <span class="mark" aria-hidden="true">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round">
            <circle cx="12" cy="12" r="8" stroke-dasharray="34 12" />
            <circle cx="12" cy="12" r="2.4" fill="#fafafa" stroke="none" />
          </svg>
        </span>
        <h2>Backlink Flywheel Hub</h2>
      </div>
      <form onsubmit="event.preventDefault();login();">
        <div class="input-group">
          <input id="tokenInput" type="password" autocomplete="current-password" aria-label="访问 Token" placeholder="输入 Token" />
          <button type="button" class="icon-toggle" id="btnTogglePwd" aria-label="显示或隐藏 Token" onclick="toggleTokenVisibility()">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
          </button>
        </div>
        <button type="submit" id="btnLogin" class="pri login-submit">登录</button>
      </form>
    </div>
  </section>

  <!-- AUTHENTICATED APP SHELL -->
  <div id="appShell" class="app-shell hide">
    <aside class="sidebar">
      <div class="sb-head">
        <div class="brand">
          <span class="mark" aria-hidden="true">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round">
              <circle cx="12" cy="12" r="8" stroke-dasharray="34 12" />
              <circle cx="12" cy="12" r="2.4" fill="#fafafa" stroke="none" />
            </svg>
          </span>
          <span class="brand-name">Flywheel</span>
          <span class="role-pill" id="roleBadge">管理员</span>
        </div>
        <div class="sb-mobile-tools">
          <button type="button" class="icon-sq" aria-label="切换主题" onclick="toggleTheme()">
            <svg class="ico-sun hide" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>
            <svg class="ico-moon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>
          </button>
          <button type="button" class="icon-sq" aria-label="刷新" onclick="refreshCurrent()">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>
          </button>
          <button type="button" class="ghost" onclick="logout()">退出</button>
        </div>
      </div>

      <!-- Admin Sidebar Nav -->
      <nav id="adminNav" class="sb-nav" role="tablist" aria-label="控制台视图">
        <button type="button" role="tab" id="tBacklinks" class="nav-item active" aria-selected="true" onclick="switchTab('backlinks')">
          <span class="nav-item-left">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
            <span>外链库</span>
          </span>
          <span class="nav-count" id="cBacklinks">-</span>
        </button>
        <button type="button" role="tab" id="tProjects" class="nav-item" aria-selected="false" onclick="switchTab('projects')">
          <span class="nav-item-left">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="14" x="3" y="4" rx="2"/><path d="M8 20h8"/><path d="M12 18v2"/></svg>
            <span>我的网站</span>
          </span>
          <span class="nav-count" id="cProjects">-</span>
        </button>
        <button type="button" role="tab" id="tSubmissions" class="nav-item" aria-selected="false" onclick="switchTab('submissions')">
          <span class="nav-item-left">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>
            <span>发链记录</span>
          </span>
          <span class="nav-count" id="cSubmissions">-</span>
        </button>
        <button type="button" role="tab" id="tDirs" class="nav-item" aria-selected="false" onclick="switchTab('dirs')">
          <span class="nav-item-left">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18"/></svg>
            <span>导航站</span>
          </span>
          <span class="nav-count" id="cDirs">-</span>
        </button>
        <button type="button" role="tab" id="tWorkers" class="nav-item" aria-selected="false" onclick="switchTab('workers')">
          <span class="nav-item-left">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            <span>账号</span>
          </span>
          <span class="nav-count" id="cWorkers">-</span>
        </button>
      </nav>

      <!-- Desktop Live Telemetry -->
      <div id="sbTelemetry" class="sb-telemetry">
        <div>
          <div class="tele-row"><span>今日发链</span><b id="sbTodaySub">-</b></div>
          <div class="hair-bar" style="margin-top:6px;">
            <div class="b-ok" id="subSegDone" style="width:0%"></div>
          </div>
        </div>
        <div>
          <div class="tele-row"><span>净率</span><b id="sbCleanRate">-</b></div>
          <div class="hair-bar" style="margin-top:6px;">
            <div class="b-ok" id="bSegActive" style="width:0%"></div>
            <div class="b-err" id="bSegSpam" style="width:0%"></div>
            <div class="b-mute" id="bSegUnsub" style="width:0%"></div>
          </div>
        </div>
        <div>
          <div class="tele-row"><span>种子池</span><b id="sbSeedsPct">-</b></div>
          <div class="hair-bar" style="margin-top:6px;">
            <div class="b-ok" id="sSegDone" style="width:0%"></div>
            <div class="b-mid" id="sSegLeased" style="width:0%"></div>
            <div class="b-mute" id="sSegReady" style="width:0%"></div>
          </div>
        </div>
      </div>

      <div class="sb-foot">
        <button type="button" class="sync-pill" id="btnAutoRefresh" title="切换 30 秒自动刷新" onclick="toggleAutoRefresh()">
          <span class="dot" id="syncDot"></span>
          <span id="lastSyncText">-</span>
        </button>
        <div class="sb-foot-icons">
          <button type="button" class="icon-sq" id="btnTheme" aria-label="切换浅色或深色模式" title="切换主题" onclick="toggleTheme()">
            <svg id="icoSun" class="ico-sun hide" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>
            <svg id="icoMoon" class="ico-moon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>
          </button>
          <button type="button" class="icon-sq" id="btnRefresh" aria-label="刷新" title="刷新 (R)" onclick="refreshCurrent()">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>
          </button>
          <button type="button" class="icon-sq" id="btnLogout" aria-label="退出" title="退出" onclick="logout()">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
          </button>
        </div>
      </div>
    </aside>

    <!-- MAIN WORKSPACE -->
    <main class="workspace">
      <!-- WORKER VIEW -->
      <section id="workerView" class="hide">
        <div class="ws-header">
          <div class="ws-title-group">
            <h1 class="ws-title mono" id="wName">-</h1>
            <span class="tag-quiet" id="wRoleTag">采集号</span>
            <span class="ws-sub-count" id="wLastSeen">-</span>
          </div>
        </div>
        <div class="kpi-ribbon">
          <div class="kpi-cell hero-cell">
            <div class="kpi-label" id="wKpi1Label">贡献外链</div>
            <div class="kpi-val num" id="wEdges">0</div>
          </div>
          <div class="kpi-cell">
            <div class="kpi-label" id="wKpi2Label">导航站</div>
            <div class="kpi-val num" id="wDirs">0</div>
          </div>
          <div class="kpi-cell">
            <div class="kpi-label" id="wKpi3Label">反查站点</div>
            <div class="kpi-val num" id="wSeeds">0</div>
          </div>
          <div class="kpi-cell">
            <div class="kpi-label">状态</div>
            <div class="kpi-val sm-val"><span class="status-text"><span class="dot ok"></span>活跃</span></div>
          </div>
        </div>
        <div class="worker-stage">
          <div id="workerActiveTasks" class="empty">暂无任务</div>
        </div>
      </section>

      <!-- ADMIN VIEW -->
      <section id="adminView" class="hide" style="display:flex;flex-direction:column;flex:1;">
        <!-- Dynamic Workspace Header -->
        <div class="ws-header">
          <div class="ws-title-group">
            <h1 class="ws-title" id="wsTitle">外链库</h1>
            <span class="ws-sub-count" id="wsSubCount"></span>
          </div>
          <div class="ws-actions" id="actionsBacklinks">
            <button type="button" class="sec" id="btnCheckDofollow" onclick="triggerDofollowCheck()">测 Dofollow</button>
            <button type="button" class="sec" id="btnCleanPool" onclick="cleanPool()">清洗</button>
            <button type="button" class="sec" id="btnDownloadCsv" onclick="downloadCsv()">导出 CSV</button>
            <button type="button" class="pri" onclick="copyTxt()">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>
              复制 URL
            </button>
          </div>
          <div class="ws-actions hide" id="actionsProjects">
            <button type="button" class="pri" onclick="openProjectModal()">+ 添加网站</button>
          </div>
          <div class="ws-actions hide" id="actionsSubmissions">
            <button type="button" class="sec" id="btnDownloadSubCsv" onclick="downloadSubmissionsCsv()">导出 CSV</button>
          </div>
          <div class="ws-actions hide" id="actionsDirs">
            <button type="button" class="sec" id="btnSnowball" onclick="triggerSnowball()">探测新站</button>
          </div>
          <div class="ws-actions hide" id="actionsWorkers"></div>
        </div>

        <!-- Edge-to-Edge KPI Ribbon -->
        <div class="kpi-ribbon">
          <div class="kpi-cell hero-cell clickable" onclick="switchTab('backlinks')">
            <div class="kpi-top">
              <span class="kpi-label">有效外链</span>
              <span class="kpi-tag" id="kCleanRate">-</span>
            </div>
            <div class="kpi-val num" id="kBacklinks">-</div>
            <div class="kpi-foot"><span id="kCleanedHint">-</span></div>
          </div>

          <div class="kpi-cell clickable" onclick="switchTab('submissions')">
            <div class="kpi-top">
              <span class="kpi-label">今日发链</span>
              <span class="kpi-tag" id="kSubPct">-</span>
            </div>
            <div class="kpi-val num"><span id="kSubToday">-</span><span class="kpi-denom" id="kSubTarget">/ 0</span></div>
            <div class="kpi-foot"><span id="kSubHint">-</span></div>
          </div>

          <div class="kpi-cell clickable" onclick="switchTab('dirs')">
            <div class="kpi-top">
              <span class="kpi-label">已完成种子</span>
              <span class="sub num" id="kSeedsPct">-</span>
            </div>
            <div class="kpi-val num" id="kSeedsDone">-</div>
            <div class="kpi-foot"><span id="kSeedsHint">-</span></div>
          </div>

          <div class="kpi-cell clickable" onclick="switchTab('workers')">
            <div class="kpi-top">
              <span class="kpi-label">活跃账号</span>
              <span class="sub num" id="kOnlineBadge">-</span>
            </div>
            <div class="kpi-val num" id="kWorkers">-</div>
            <div class="kpi-foot">
              <span id="kWorkersHint">-</span>
              <span class="pips" id="workerPips" aria-hidden="true"></span>
            </div>
          </div>
        </div>

        <!-- TAB 1: BACKLINKS -->
        <div id="pBacklinks" role="tabpanel" style="display:flex;flex-direction:column;flex:1;">
          <input type="hidden" id="statusFilter" value="active" />
          <input type="hidden" id="linkTypeFilter" value="all" />
          <input type="hidden" id="pricingFilter" value="all" />
          <input type="hidden" id="minCo" value="1" />
          <input type="hidden" id="minDr" value="10" />

          <div class="filter-bar">
            <div class="filter-group">
              <div class="seg-switch" role="group" aria-label="外链状态">
                <button type="button" id="sf-active" class="active" onclick="setBacklinkStatus('active')">有效</button>
                <button type="button" id="sf-spam" onclick="setBacklinkStatus('spam')">垃圾</button>
                <button type="button" id="sf-unsubmittable" onclick="setBacklinkStatus('unsubmittable')">不可投</button>
              </div>
              <div class="search-box" id="backlinkSearchWrap">
                <span class="search-ico" aria-hidden="true">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
                </span>
                <input id="searchDomain" type="search" placeholder="搜索域名" aria-label="搜索域名" oninput="onBacklinkSearch()" />
                <span class="kbd-hint">/</span>
                <button type="button" id="clearBacklinkSearch" class="search-clear hide" aria-label="清空搜索" onclick="clearSearch('searchDomain','clearBacklinkSearch','backlinkSearchWrap',onBacklinkSearch)">×</button>
              </div>
            </div>

            <div class="filter-group">
              <div class="dd" id="ddLinkType">
                <button type="button" class="dd-trigger" id="ddLinkTypeBtn" aria-haspopup="listbox" aria-expanded="false" onclick="toggleDropdown('ddLinkType', event)">
                  <span id="ddLinkTypeLabel">全部属性</span>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="m6 9 6 6 6-6"/></svg>
                </button>
                <div class="dd-menu" role="listbox">
                  <button type="button" class="dd-opt selected" data-val="all" onclick="selectLinkType('all','全部属性')"><span>全部属性</span><span class="dd-check">✓</span></button>
                  <button type="button" class="dd-opt" data-val="dofollow" onclick="selectLinkType('dofollow','仅 Dofollow')"><span>仅 Dofollow</span><span class="dd-check">✓</span></button>
                  <button type="button" class="dd-opt" data-val="nofollow" onclick="selectLinkType('nofollow','仅 Nofollow')"><span>仅 Nofollow</span><span class="dd-check">✓</span></button>
                  <button type="button" class="dd-opt" data-val="unknown" onclick="selectLinkType('unknown','未知 / 待测')"><span>未知 / 待测</span><span class="dd-check">✓</span></button>
                </div>
              </div>

              <div class="dd" id="ddPricing">
                <button type="button" class="dd-trigger" id="ddPricingBtn" aria-haspopup="listbox" aria-expanded="false" onclick="toggleDropdown('ddPricing', event)">
                  <span id="ddPricingLabel">全部类型</span>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="m6 9 6 6 6-6"/></svg>
                </button>
                <div class="dd-menu" role="listbox">
                  <button type="button" class="dd-opt selected" data-val="all" onclick="selectPricingType('all','全部类型')"><span>全部类型</span><span class="dd-check">✓</span></button>
                  <button type="button" class="dd-opt" data-val="free" onclick="selectPricingType('free','免费')"><span>免费</span><span class="dd-check">✓</span></button>
                  <button type="button" class="dd-opt" data-val="reciprocal" onclick="selectPricingType('reciprocal','互换友链')"><span>互换友链</span><span class="dd-check">✓</span></button>
                  <button type="button" class="dd-opt" data-val="paid" onclick="selectPricingType('paid','收费')"><span>收费</span><span class="dd-check">✓</span></button>
                  <button type="button" class="dd-opt" data-val="unknown" onclick="selectPricingType('unknown','未探测')"><span>未探测</span><span class="dd-check">✓</span></button>
                </div>
              </div>

              <div class="dd" id="ddCo">
                <button type="button" class="dd-trigger" id="ddCoBtn" aria-haspopup="listbox" aria-expanded="false" onclick="toggleDropdown('ddCo', event)">
                  <span id="ddCoLabel">共现 ≥ 1</span>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="m6 9 6 6 6-6"/></svg>
                </button>
                <div class="dd-menu" role="listbox">
                  <button type="button" class="dd-opt selected" data-val="1" onclick="selectMinCo('1','共现 ≥ 1')"><span>共现 ≥ 1</span><span class="dd-check">✓</span></button>
                  <button type="button" class="dd-opt" data-val="2" onclick="selectMinCo('2','共现 ≥ 2')"><span>共现 ≥ 2</span><span class="dd-check">✓</span></button>
                  <button type="button" class="dd-opt" data-val="3" onclick="selectMinCo('3','共现 ≥ 3')"><span>共现 ≥ 3</span><span class="dd-check">✓</span></button>
                  <button type="button" class="dd-opt" data-val="5" onclick="selectMinCo('5','共现 ≥ 5')"><span>共现 ≥ 5</span><span class="dd-check">✓</span></button>
                </div>
              </div>

              <div class="dd" id="ddDr">
                <button type="button" class="dd-trigger" id="ddDrBtn" aria-haspopup="listbox" aria-expanded="false" onclick="toggleDropdown('ddDr', event)">
                  <span id="ddDrLabel">DR ≥ 10</span>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="m6 9 6 6 6-6"/></svg>
                </button>
                <div class="dd-menu" role="listbox">
                  <button type="button" class="dd-opt" data-val="0" onclick="selectMinDr('0','DR 不限')"><span>DR 不限</span><span class="dd-check">✓</span></button>
                  <button type="button" class="dd-opt selected" data-val="10" onclick="selectMinDr('10','DR ≥ 10')"><span>DR ≥ 10</span><span class="dd-check">✓</span></button>
                  <button type="button" class="dd-opt" data-val="20" onclick="selectMinDr('20','DR ≥ 20')"><span>DR ≥ 20</span><span class="dd-check">✓</span></button>
                  <button type="button" class="dd-opt" data-val="40" onclick="selectMinDr('40','DR ≥ 40')"><span>DR ≥ 40</span><span class="dd-check">✓</span></button>
                  <button type="button" class="dd-opt" data-val="60" onclick="selectMinDr('60','DR ≥ 60')"><span>DR ≥ 60</span><span class="dd-check">✓</span></button>
                </div>
              </div>
            </div>
          </div>

          <div class="table-scroll">
            <table>
              <thead>
                <tr>
                  <th class="sortable" data-sort="domain" onclick="toggleBacklinkSort('domain')">域名<span class="sort-ind" id="sort-domain"></span></th>
                  <th>入口</th>
                  <th class="sortable num-col" data-sort="dr" onclick="toggleBacklinkSort('dr')">DR<span class="sort-ind" id="sort-dr"></span></th>
                  <th class="sortable num-col sorted" data-sort="co_occurrence" onclick="toggleBacklinkSort('co_occurrence')">共现<span class="sort-ind" id="sort-co_occurrence">↓</span></th>
                  <th class="sortable num-col" data-sort="last_seen_at" onclick="toggleBacklinkSort('last_seen_at')">时间<span class="sort-ind" id="sort-last_seen_at"></span></th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody id="tbBacklinks"></tbody>
            </table>
          </div>

          <div class="table-foot">
            <span id="backlinkSummary">0</span>
            <div class="pager">
              <button type="button" class="sec" style="min-height:28px;padding:3px 9px;font-size:12px;" id="btnPrevPage" onclick="changeBacklinkPage(-1)">上一页</button>
              <span id="pageIndicator" style="padding:0 4px;">1 / 1</span>
              <button type="button" class="sec" style="min-height:28px;padding:3px 9px;font-size:12px;" id="btnNextPage" onclick="changeBacklinkPage(1)">下一页</button>
            </div>
          </div>
        </div>

        <!-- TAB 2: PROJECTS -->
        <div id="pProjects" class="hide" role="tabpanel" style="display:flex;flex-direction:column;flex:1;">
          <input type="hidden" id="projStatusFilter" value="all" />
          <div class="filter-bar">
            <div class="filter-group">
              <div class="seg-switch" role="group" aria-label="网站状态">
                <button type="button" id="pf-all" class="active" onclick="setProjectFilter('all')">全部</button>
                <button type="button" id="pf-active" onclick="setProjectFilter('active')">运行中</button>
                <button type="button" id="pf-paused" onclick="setProjectFilter('paused')">已暂停</button>
              </div>
              <div class="search-box" id="projSearchWrap">
                <span class="search-ico" aria-hidden="true">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
                </span>
                <input id="searchProj" type="search" placeholder="筛选我的网站" aria-label="筛选我的网站" oninput="renderProjects()" />
                <span class="kbd-hint">/</span>
                <button type="button" id="clearProjSearch" class="search-clear hide" aria-label="清空筛选" onclick="clearSearch('searchProj','clearProjSearch','projSearchWrap',renderProjects)">×</button>
              </div>
            </div>
            <div class="filter-group">
              <span class="sub" id="projTodayLabel"></span>
            </div>
          </div>

          <div class="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>网站与资料</th>
                  <th>状态</th>
                  <th>今日进度</th>
                  <th class="num-col">累计成功</th>
                  <th>待处理 / 筛选</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody id="tbProjects"></tbody>
            </table>
          </div>

          <div class="table-foot">
            <span id="projSummary">0</span>
          </div>
        </div>

        <!-- TAB 3: SUBMISSIONS -->
        <div id="pSubmissions" class="hide" role="tabpanel" style="display:flex;flex-direction:column;flex:1;">
          <input type="hidden" id="subProjFilter" value="" />
          <input type="hidden" id="subStatusFilter" value="all" />
          <input type="hidden" id="subDayFilter" value="all" />
          <input type="hidden" id="subPricingFilter" value="all" />

          <div class="filter-bar">
            <div class="filter-group">
              <div class="seg-switch" role="group" aria-label="提交状态">
                <button type="button" id="subf-all" class="active" onclick="setSubStatus('all')">全部</button>
                <button type="button" id="subf-success" onclick="setSubStatus('success')">成功</button>
                <button type="button" id="subf-needs_reciprocal" onclick="setSubStatus('needs_reciprocal')">待挂友链</button>
                <button type="button" id="subf-skipped_paid" onclick="setSubStatus('skipped_paid')">收费跳过</button>
                <button type="button" id="subf-issues" onclick="setSubStatus('issues')">失败/不可投</button>
                <button type="button" id="subf-leased" onclick="setSubStatus('leased')">进行中</button>
              </div>
              <div class="search-box" id="subSearchWrap">
                <span class="search-ico" aria-hidden="true">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
                </span>
                <input id="searchSub" type="search" placeholder="搜索域名/账号/备注" aria-label="搜索提交记录" oninput="onSubSearch()" />
                <span class="kbd-hint">/</span>
                <button type="button" id="clearSubSearch" class="search-clear hide" aria-label="清空搜索" onclick="clearSearch('searchSub','clearSubSearch','subSearchWrap',onSubSearch)">×</button>
              </div>
            </div>

            <div class="filter-group">
              <div class="dd" id="ddSubProj">
                <button type="button" class="dd-trigger" id="ddSubProjBtn" aria-haspopup="listbox" aria-expanded="false" onclick="toggleDropdown('ddSubProj', event)">
                  <span id="ddSubProjLabel">全部网站</span>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="m6 9 6 6 6-6"/></svg>
                </button>
                <div class="dd-menu" id="ddSubProjMenu" role="listbox"></div>
              </div>

              <div class="dd" id="ddSubDay">
                <button type="button" class="dd-trigger" id="ddSubDayBtn" aria-haspopup="listbox" aria-expanded="false" onclick="toggleDropdown('ddSubDay', event)">
                  <span id="ddSubDayLabel">全部时间</span>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="m6 9 6 6 6-6"/></svg>
                </button>
                <div class="dd-menu" role="listbox">
                  <button type="button" class="dd-opt selected" data-val="all" onclick="selectSubDay('all','全部时间')"><span>全部时间</span><span class="dd-check">✓</span></button>
                  <button type="button" class="dd-opt" data-val="today" onclick="selectSubDay('today','今天')"><span>今天</span><span class="dd-check">✓</span></button>
                  <button type="button" class="dd-opt" data-val="7d" onclick="selectSubDay('7d','近 7 天')"><span>近 7 天</span><span class="dd-check">✓</span></button>
                </div>
              </div>

              <div class="dd" id="ddSubPricing">
                <button type="button" class="dd-trigger" id="ddSubPricingBtn" aria-haspopup="listbox" aria-expanded="false" onclick="toggleDropdown('ddSubPricing', event)">
                  <span id="ddSubPricingLabel">全部标签</span>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="m6 9 6 6 6-6"/></svg>
                </button>
                <div class="dd-menu" role="listbox">
                  <button type="button" class="dd-opt selected" data-val="all" onclick="selectSubPricing('all','全部标签')"><span>全部标签</span><span class="dd-check">✓</span></button>
                  <button type="button" class="dd-opt" data-val="reciprocal" onclick="selectSubPricing('reciprocal','互换友链')"><span>互换友链</span><span class="dd-check">✓</span></button>
                  <button type="button" class="dd-opt" data-val="free" onclick="selectSubPricing('free','免费')"><span>免费</span><span class="dd-check">✓</span></button>
                  <button type="button" class="dd-opt" data-val="paid" onclick="selectSubPricing('paid','收费')"><span>收费</span><span class="dd-check">✓</span></button>
                </div>
              </div>
            </div>
          </div>

          <div class="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>我的网站</th>
                  <th>目标外链</th>
                  <th>状态</th>
                  <th>凭证 / 提交页</th>
                  <th>备注 / 友链要求 / 原因</th>
                  <th>账号 & 时间</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody id="tbSubmissions"></tbody>
            </table>
          </div>

          <div class="table-foot">
            <span id="subSummary">0</span>
            <div class="pager">
              <button type="button" class="sec" style="min-height:28px;padding:3px 9px;font-size:12px;" id="btnSubPrev" onclick="changeSubPage(-1)">上一页</button>
              <span id="subPageIndicator" style="padding:0 4px;">1 / 1</span>
              <button type="button" class="sec" style="min-height:28px;padding:3px 9px;font-size:12px;" id="btnSubNext" onclick="changeSubPage(1)">下一页</button>
            </div>
          </div>
        </div>

        <!-- TAB 4: DIRECTORIES -->
        <div id="pDirs" class="hide" role="tabpanel" style="display:flex;flex-direction:column;flex:1;">
          <input type="hidden" id="dirStatusFilter" value="active" />
          <div class="filter-bar">
            <div class="filter-group">
              <div class="seg-switch" role="group" aria-label="导航站状态">
                <button type="button" id="df-active" class="active" onclick="setDirFilter('active')">活跃</button>
                <button type="button" id="df-inactive" onclick="setDirFilter('inactive')">已停用</button>
                <button type="button" id="df-all" onclick="setDirFilter('all')">全部</button>
              </div>
              <div class="search-box" id="dirSearchWrap">
                <span class="search-ico" aria-hidden="true">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
                </span>
                <input id="searchDir" type="search" placeholder="筛选导航站" aria-label="筛选导航站" oninput="renderDirs()" />
                <span class="kbd-hint">/</span>
                <button type="button" id="clearDirSearch" class="search-clear hide" aria-label="清空筛选" onclick="clearSearch('searchDir','clearDirSearch','dirSearchWrap',renderDirs)">×</button>
              </div>
            </div>
            <div class="filter-group">
              <input id="newDirUrl" placeholder="添加导航站链接" aria-label="导航站链接" style="width:220px;" onkeydown="if(event.key==='Enter')addDir()" />
              <button type="button" class="pri" id="btnAddDir" onclick="addDir()">添加</button>
            </div>
          </div>

          <div class="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>域名</th>
                  <th>入口</th>
                  <th>状态</th>
                  <th>占用</th>
                  <th class="num-col">上次抓取</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody id="tbDirs"></tbody>
            </table>
          </div>

          <div class="table-foot">
            <span id="dirSummary">0</span>
          </div>
        </div>

        <!-- TAB 5: WORKERS -->
        <div id="pWorkers" class="hide" role="tabpanel" style="display:flex;flex-direction:column;flex:1;">
          <input type="hidden" id="workerStatusFilter" value="active" />
          <input type="hidden" id="workerRoleFilter" value="all" />
          <div class="filter-bar">
            <div class="filter-group">
              <div class="seg-switch" role="group" aria-label="账号状态">
                <button type="button" id="wf-active" class="active" onclick="setWorkerFilter('active')">活跃</button>
                <button type="button" id="wf-revoked" onclick="setWorkerFilter('revoked')">已吊销</button>
                <button type="button" id="wf-all" onclick="setWorkerFilter('all')">全部</button>
              </div>
              <div class="seg-switch" role="group" aria-label="账号角色">
                <button type="button" id="wr-all" class="active" onclick="setWorkerRoleFilter('all')">全部角色</button>
                <button type="button" id="wr-collector" onclick="setWorkerRoleFilter('collector')">采集号</button>
                <button type="button" id="wr-submitter" onclick="setWorkerRoleFilter('submitter')">发链号</button>
              </div>
            </div>
            <div class="filter-group">
              <select id="newWorkerRole" aria-label="签发账号角色" style="width:120px;">
                <option value="submitter">发链号</option>
                <option value="collector">采集号</option>
                <option value="both">全能号</option>
              </select>
              <input id="newWorkerName" placeholder="账号名（如 poster-01）" aria-label="新账号名" style="width:180px;" onkeydown="if(event.key==='Enter')createSingleWorker()" />
              <button type="button" class="pri" id="btnCreateWorker" onclick="createSingleWorker()">签发</button>
            </div>
          </div>

          <div id="newWorkerBox" class="provision-wrap hide">
            <div class="provision-box">
              <div class="provision-head">
                <span id="newWorkerTitle">新凭证（仅展示一次）</span>
                <div class="row">
                  <button type="button" class="pri" style="min-height:28px;padding:3px 10px;font-size:12px;" onclick="copyNewWorkerPrompt()">复制接入提示词</button>
                  <button type="button" class="sec" style="min-height:28px;padding:3px 10px;font-size:12px;" onclick="copyNewWorkerConfig()">复制 JSON</button>
                  <button type="button" class="sec" style="min-height:28px;padding:3px 10px;font-size:12px;" onclick="copyNewWorkerToken()">复制 Token</button>
                  <button type="button" class="ghost" onclick="dismissProvisionBox()">关闭</button>
                </div>
              </div>
              <pre id="newWorkerPre"></pre>
            </div>
          </div>

          <div class="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>账号与角色</th>
                  <th>状态</th>
                  <th class="num-col">采集产出</th>
                  <th class="num-col">发链成功 / 尝试</th>
                  <th class="num-col">最近活跃</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody id="tbWorkers"></tbody>
            </table>
          </div>

          <div class="table-foot">
            <span id="workerSummary">0</span>
          </div>
        </div>
      </section>
    </main>
  </div>

  <!-- MODAL: CREATE / EDIT WEBSITE PROJECT -->
  <div id="projectModal" class="modal-backdrop hide" role="dialog" aria-modal="true" aria-labelledby="projModalTitle" onclick="if(event.target===this)closeProjectModal()">
    <div class="modal-card">
      <div class="modal-head">
        <h3 id="projModalTitle">添加我的网站</h3>
        <button type="button" class="ghost" aria-label="关闭窗口" onclick="closeProjectModal()">×</button>
      </div>
      <form id="projForm" onsubmit="event.preventDefault();saveProject();" style="display:flex;flex-direction:column;flex:1;min-height:0;">
        <div class="modal-body">
          <input type="hidden" id="pmId" value="" />
          <div class="form-grid">
            <div class="field">
              <label for="pmName">网站名称 *</label>
              <input id="pmName" required placeholder="例如 MySaaS" maxlength="120" />
            </div>
            <div class="field">
              <label for="pmUrl">网站网址 URL *</label>
              <input id="pmUrl" required placeholder="https://example.com" maxlength="500" />
            </div>
            <div class="field">
              <label for="pmDaily">每日成功上限</label>
              <input id="pmDaily" type="number" min="0" max="50" value="5" />
              <span class="hint">按北京时间统计，满额自动停发</span>
            </div>
            <div class="field">
              <label for="pmPricing">你的产品定价</label>
              <select id="pmPricing">
                <option value="freemium">Freemium（免费+付费）</option>
                <option value="free">Free（完全免费）</option>
                <option value="paid">Paid（付费）</option>
                <option value="open_source">Open Source（开源）</option>
              </select>
            </div>
            <div class="field">
              <label for="pmMinDr">选链最低 DR</label>
              <input id="pmMinDr" type="number" min="0" max="100" value="10" />
            </div>
            <div class="field">
              <label for="pmMinCo">选链最低共现</label>
              <input id="pmMinCo" type="number" min="1" max="100" value="1" />
            </div>
            <div class="field">
              <label for="pmEmail">提交用联系邮箱</label>
              <input id="pmEmail" type="email" placeholder="support@example.com" maxlength="200" />
            </div>
            <div class="field">
              <label for="pmCategories">分类 / 标签</label>
              <input id="pmCategories" placeholder="AI Tool, Productivity, SaaS" maxlength="300" />
            </div>
            <div class="field full">
              <label for="pmTagline">一句话简介（Tagline）</label>
              <input id="pmTagline" placeholder="60-120 字符英文/中文核心卖点" maxlength="200" />
            </div>
            <div class="field full">
              <label for="pmDesc">详细介绍（Description）</label>
              <textarea id="pmDesc" placeholder="200-500 字产品介绍，Muse 提交表单时直接填写" maxlength="2000"></textarea>
            </div>
            <div class="field">
              <label for="pmLogo">Logo 图片 URL</label>
              <input id="pmLogo" placeholder="https://example.com/logo.png" maxlength="500" />
            </div>
            <div class="field">
              <label for="pmShot">产品截图 / OG 图 URL</label>
              <input id="pmShot" placeholder="https://example.com/og-image.png" maxlength="500" />
            </div>
            <div class="field full">
              <label for="pmNotes">补充备注（社媒链接 / 友链说明等）</label>
              <textarea id="pmNotes" placeholder="如 X/Twitter 链接、创始人名称、特殊提交偏好等" maxlength="2000"></textarea>
            </div>
          </div>
        </div>
        <div class="modal-foot">
          <button type="button" class="sec" onclick="closeProjectModal()">取消</button>
          <button type="submit" class="pri" id="btnSaveProject">保存网站</button>
        </div>
      </form>
    </div>
  </div>

  <!-- MODAL: MARK SUBMISSION LIVE WITH PROOF URL -->
  <div id="liveProofModal" class="modal-backdrop hide" role="dialog" aria-modal="true" aria-labelledby="liveModalTitle" onclick="if(event.target===this)closeLiveModal()">
    <div class="modal-card sm">
      <div class="modal-head">
        <h3 id="liveModalTitle">标为已上线（Live）</h3>
        <button type="button" class="ghost" aria-label="关闭窗口" onclick="closeLiveModal()">×</button>
      </div>
      <form onsubmit="event.preventDefault();confirmMarkLive();" style="display:flex;flex-direction:column;">
        <div class="modal-body">
          <input type="hidden" id="lmSubId" value="" />
          <div class="field">
            <label for="lmProofUrl">外链上线页 URL（可选）</label>
            <input id="lmProofUrl" placeholder="https://directory.com/tool/my-site" maxlength="2000" />
            <span class="hint">填写后可直接从发链记录一键打开核验</span>
          </div>
        </div>
        <div class="modal-foot">
          <button type="button" class="sec" onclick="closeLiveModal()">取消</button>
          <button type="submit" class="pri" id="btnConfirmLive">确认标为已上线</button>
        </div>
      </form>
    </div>
  </div>

  <!-- MODAL: EDIT BACKLINK PRICING TAG -->
  <div id="pricingModal" class="modal-backdrop hide" role="dialog" aria-modal="true" aria-labelledby="pricingModalTitle" onclick="if(event.target===this)closePricingModal()">
    <div class="modal-card sm">
      <div class="modal-head">
        <h3 id="pricingModalTitle">修改外链费用标签</h3>
        <button type="button" class="ghost" aria-label="关闭窗口" onclick="closePricingModal()">×</button>
      </div>
      <form onsubmit="event.preventDefault();saveBacklinkPricing();" style="display:flex;flex-direction:column;">
        <div class="modal-body">
          <input type="hidden" id="prBdId" value="" />
          <div class="form-grid" style="grid-template-columns:minmax(0,1fr);">
            <div class="field">
              <label for="prType">外链类型</label>
              <select id="prType">
                <option value="free">免费（自动发）</option>
                <option value="reciprocal">互换友链（照发并打标）</option>
                <option value="paid">收费（默认跳过）</option>
                <option value="unknown">未探测</option>
              </select>
            </div>
            <div class="field">
              <label for="prNote">价格 / 友链备注（可选）</label>
              <input id="prNote" placeholder="例如 $19 one-time 或 需挂首页徽章" maxlength="300" />
            </div>
          </div>
        </div>
        <div class="modal-foot">
          <button type="button" class="sec" onclick="closePricingModal()">取消</button>
          <button type="submit" class="pri" id="btnSavePricing">保存标签</button>
        </div>
      </form>
    </div>
  </div>

<script>
const STORAGE_TOKEN = 'bf_hub_token';
const STORAGE_ROLE = 'bf_hub_role';
const STORAGE_THEME = 'bf_hub_theme';
const PAGE_SIZE = 100;

let TOKEN = localStorage.getItem(STORAGE_TOKEN) || '';
let ROLE = localStorage.getItem(STORAGE_ROLE) || '';
let cachedItems = [];
let cachedProjects = [];
let cachedSubmissions = [];
let cachedDirs = [];
let cachedWorkers = [];
let lastProvisionedWorker = null;

let activeTab = 'backlinks';
let backlinkPage = 1;
let subPage = 1;
let backlinkSortKey = 'co_occurrence';
let backlinkSortDir = 'desc';
let searchDebounceTimer = null;
let subSearchDebounceTimer = null;
let autoRefreshTimer = null;
let autoRefreshEnabled = false;

function getEffectiveTheme() {
  const saved = localStorage.getItem(STORAGE_THEME);
  if (saved === 'dark' || saved === 'light') return saved;
  if (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

function applyTheme(theme) {
  if (document.documentElement && document.documentElement.setAttribute) {
    document.documentElement.setAttribute('data-theme', theme);
  }
  if (typeof document.querySelectorAll === 'function') {
    document.querySelectorAll('.ico-sun').forEach((el) => el.classList.toggle('hide', theme !== 'dark'));
    document.querySelectorAll('.ico-moon').forEach((el) => el.classList.toggle('hide', theme === 'dark'));
  }
  const btn = document.getElementById('btnTheme');
  if (btn) btn.title = theme === 'dark' ? '切换为浅色' : '切换为夜间';
}

function toggleTheme() {
  const next = getEffectiveTheme() === 'dark' ? 'light' : 'dark';
  localStorage.setItem(STORAGE_THEME, next);
  applyTheme(next);
}

applyTheme(getEffectiveTheme());

function closeAllDropdowns() {
  if (typeof document.querySelectorAll !== 'function') return;
  document.querySelectorAll('.dd.open').forEach((el) => {
    el.classList.remove('open');
    const trig = el.querySelector('.dd-trigger');
    if (trig) trig.setAttribute('aria-expanded', 'false');
  });
}

function toggleDropdown(id, ev) {
  if (ev) ev.stopPropagation();
  const dd = document.getElementById(id);
  if (!dd) return;
  const wasOpen = dd.classList.contains('open');
  closeAllDropdowns();
  if (!wasOpen) {
    dd.classList.add('open');
    const trig = dd.querySelector('.dd-trigger');
    if (trig) trig.setAttribute('aria-expanded', 'true');
  }
}

function syncDropdownSelection(ddId, val) {
  const dd = document.getElementById(ddId);
  if (!dd || typeof dd.querySelectorAll !== 'function') return;
  dd.querySelectorAll('.dd-opt').forEach((opt) => {
    opt.classList.toggle('selected', opt.dataset.val === String(val));
  });
}

function selectLinkType(val, label) {
  document.getElementById('linkTypeFilter').value = val;
  document.getElementById('ddLinkTypeLabel').textContent = label;
  syncDropdownSelection('ddLinkType', val);
  closeAllDropdowns();
  loadBacklinks();
}

function selectPricingType(val, label) {
  document.getElementById('pricingFilter').value = val;
  document.getElementById('ddPricingLabel').textContent = label;
  syncDropdownSelection('ddPricing', val);
  closeAllDropdowns();
  loadBacklinks();
}

function selectMinCo(val, label) {
  document.getElementById('minCo').value = val;
  document.getElementById('ddCoLabel').textContent = label;
  syncDropdownSelection('ddCo', val);
  closeAllDropdowns();
  loadBacklinks();
}

function selectMinDr(val, label) {
  document.getElementById('minDr').value = val;
  document.getElementById('ddDrLabel').textContent = label;
  syncDropdownSelection('ddDr', val);
  closeAllDropdowns();
  loadBacklinks();
}

function selectSubProject(val, label) {
  document.getElementById('subProjFilter').value = val;
  document.getElementById('ddSubProjLabel').textContent = label;
  syncDropdownSelection('ddSubProj', val);
  closeAllDropdowns();
  loadSubmissions();
}

function selectSubDay(val, label) {
  document.getElementById('subDayFilter').value = val;
  document.getElementById('ddSubDayLabel').textContent = label;
  syncDropdownSelection('ddSubDay', val);
  closeAllDropdowns();
  loadSubmissions();
}

function selectSubPricing(val, label) {
  document.getElementById('subPricingFilter').value = val;
  document.getElementById('ddSubPricingLabel').textContent = label;
  syncDropdownSelection('ddSubPricing', val);
  closeAllDropdowns();
  loadSubmissions();
}

function setProjectFilter(val) {
  document.getElementById('projStatusFilter').value = val;
  for (const k of ['all', 'active', 'paused']) {
    const btn = document.getElementById('pf-' + k);
    if (btn) btn.classList.toggle('active', k === val);
  }
  renderProjects();
}

function setSubStatus(val) {
  document.getElementById('subStatusFilter').value = val;
  for (const k of ['all', 'success', 'needs_reciprocal', 'skipped_paid', 'issues', 'leased']) {
    const btn = document.getElementById('subf-' + k);
    if (btn) btn.classList.toggle('active', k === val);
  }
  loadSubmissions();
}

function setWorkerRoleFilter(val) {
  document.getElementById('workerRoleFilter').value = val;
  for (const k of ['all', 'collector', 'submitter']) {
    const btn = document.getElementById('wr-' + k);
    if (btn) btn.classList.toggle('active', k === val);
  }
  renderWorkers();
}

function showMsg(text, isErr) {
  const el = document.getElementById('msg');
  const txt = document.getElementById('msgText');
  if (txt) txt.textContent = text;
  else el.textContent = text;
  el.className = 'banner ' + (isErr ? 'err' : 'ok');
  clearTimeout(window.__msgTimer);
  window.__msgTimer = setTimeout(() => { el.className = 'banner'; }, isErr ? 5000 : 2800);
}

function hideMsg() {
  clearTimeout(window.__msgTimer);
  document.getElementById('msg').className = 'banner';
}

async function copyText(text, okLabel) {
  try {
    await navigator.clipboard.writeText(text);
    showMsg(okLabel || '已复制');
    return true;
  } catch {
    showMsg('复制失败', true);
    return false;
  }
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function safeHttpUrl(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith('//')) return null;
  try {
    const u = new URL(trimmed);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    return u.toString();
  } catch {
    return null;
  }
}

function renderSafeLink(raw, label) {
  const safe = safeHttpUrl(raw);
  const text = esc(label !== undefined ? label : (raw || ''));
  if (!safe) return '<span>' + text + '</span>';
  return '<a href="' + esc(safe) + '" target="_blank" rel="noopener noreferrer" title="' + esc(safe) + '">' + text + '</a>';
}

function formatNum(n) {
  const num = Number(n ?? 0);
  return Number.isFinite(num) ? num.toLocaleString('zh-CN') : '-';
}

function formatTime(iso, showRelative) {
  if (!iso) return { text: '-', title: '', recent: false };
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return { text: String(iso).slice(0, 16), title: String(iso), recent: false };
  const d = new Date(ms);
  const pad = (x) => String(x).padStart(2, '0');
  const localStr = pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  const fullLocal = d.getFullYear() + '-' + localStr + ':' + pad(d.getSeconds());
  const diffSec = Math.floor((Date.now() - ms) / 1000);
  const recent = diffSec >= -60 && diffSec <= 15 * 60;
  if (!showRelative) return { text: localStr, title: fullLocal, recent };
  let rel = localStr;
  if (diffSec < 60) rel = '刚刚';
  else if (diffSec < 3600) rel = Math.floor(diffSec / 60) + ' 分钟前';
  else if (diffSec < 86400) rel = Math.floor(diffSec / 3600) + ' 小时前';
  else if (diffSec < 86400 * 7) rel = Math.floor(diffSec / 86400) + ' 天前';
  return { text: rel, title: fullLocal, recent };
}

function markSynced() {
  const now = new Date();
  const pad = (x) => String(x).padStart(2, '0');
  const el = document.getElementById('lastSyncText');
  if (el) el.textContent = pad(now.getHours()) + ':' + pad(now.getMinutes());
}

function setBtnBusy(id, busy, busyLabel) {
  const btn = document.getElementById(id);
  if (!btn) return;
  if (busy) {
    if (!btn.dataset.origText) btn.dataset.origText = btn.textContent;
    btn.disabled = true;
    if (busyLabel) btn.textContent = busyLabel;
  } else {
    btn.disabled = false;
    if (btn.dataset.origText) {
      btn.textContent = btn.dataset.origText;
      delete btn.dataset.origText;
    }
  }
}

function toggleTokenVisibility() {
  const inp = document.getElementById('tokenInput');
  const btn = document.getElementById('btnTogglePwd');
  const showing = inp.type === 'password';
  inp.type = showing ? 'text' : 'password';
  if (btn) {
    btn.setAttribute('aria-pressed', showing ? 'true' : 'false');
    btn.title = showing ? '隐藏' : '显示';
  }
}

function clearSearch(inputId, btnId, wrapId, handler) {
  document.getElementById(inputId).value = '';
  document.getElementById(btnId).classList.add('hide');
  const wrap = document.getElementById(wrapId);
  if (wrap) wrap.classList.remove('has-val');
  handler();
}

function setBacklinkStatus(val) {
  document.getElementById('statusFilter').value = val;
  for (const k of ['active', 'spam', 'unsubmittable']) {
    const btn = document.getElementById('sf-' + k);
    if (btn) btn.classList.toggle('active', k === val);
  }
  loadBacklinks();
}

function setDirFilter(val) {
  document.getElementById('dirStatusFilter').value = val;
  for (const k of ['active', 'inactive', 'all']) {
    const btn = document.getElementById('df-' + k);
    if (btn) btn.classList.toggle('active', k === val);
  }
  renderDirs();
}

function setWorkerFilter(val) {
  document.getElementById('workerStatusFilter').value = val;
  for (const k of ['active', 'revoked', 'all']) {
    const btn = document.getElementById('wf-' + k);
    if (btn) btn.classList.toggle('active', k === val);
  }
  renderWorkers();
}

function stopAutoRefresh() {
  autoRefreshEnabled = false;
  if (autoRefreshTimer) {
    clearInterval(autoRefreshTimer);
    autoRefreshTimer = null;
  }
  const btn = document.getElementById('btnAutoRefresh');
  const dot = document.getElementById('syncDot');
  if (btn) btn.classList.remove('on');
  if (dot) dot.className = 'dot';
}

function toggleAutoRefresh() {
  if (autoRefreshEnabled) {
    stopAutoRefresh();
    showMsg('已关闭自动刷新');
    return;
  }
  autoRefreshEnabled = true;
  const btn = document.getElementById('btnAutoRefresh');
  const dot = document.getElementById('syncDot');
  if (btn) btn.classList.add('on');
  if (dot) dot.className = 'dot ok';
  showMsg('已开启 30s 自动刷新');
  autoRefreshTimer = setInterval(() => {
    if (TOKEN && !document.hidden) refreshCurrent(true);
  }, 30000);
}

function renderSkeletonRows(tbodyId, cols, rows) {
  const tb = document.getElementById(tbodyId);
  if (!tb || tb.innerHTML.trim()) return;
  let html = '';
  for (let r = 0; r < rows; r++) {
    html += '<tr>';
    for (let c = 0; c < cols; c++) {
      const w = c === 0 ? 115 : c === 1 ? 210 : 44;
      html += '<td><div class="skel" style="width:' + w + 'px"></div></td>';
    }
    html += '</tr>';
  }
  tb.innerHTML = html;
}

async function api(path, opts = {}) {
  const res = await fetch(path, {
    ...opts,
    headers: {
      ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
      Authorization: 'Bearer ' + TOKEN,
    },
  });
  const ct = res.headers.get('content-type') || '';
  const data = ct.includes('json') ? await res.json() : await res.text();
  if (res.status === 401) throw new Error('Token 无效');
  if (!res.ok) throw new Error((data && data.error) || '请求失败 ' + res.status);
  return data;
}

async function login() {
  const raw = document.getElementById('tokenInput').value.trim();
  if (!raw) return showMsg('请输入 Token', true);
  setBtnBusy('btnLogin', true, '登录中...');
  TOKEN = raw;

  try {
    try {
      await api('/admin/stats');
      ROLE = 'admin';
      localStorage.setItem(STORAGE_TOKEN, TOKEN);
      localStorage.setItem(STORAGE_ROLE, ROLE);
      enterAdmin();
      return;
    } catch {}

    try {
      const me = await api('/worker/me');
      ROLE = 'worker';
      localStorage.setItem(STORAGE_TOKEN, TOKEN);
      localStorage.setItem(STORAGE_ROLE, ROLE);
      enterWorker(me);
      return;
    } catch {
      TOKEN = '';
      ROLE = '';
      showMsg('Token 无效', true);
    }
  } finally {
    setBtnBusy('btnLogin', false);
  }
}

function dismissProvisionBox() {
  lastProvisionedWorker = null;
  document.getElementById('newWorkerPre').textContent = '';
  document.getElementById('newWorkerBox').classList.add('hide');
}

function closeAllModals() {
  for (const id of ['projectModal', 'liveProofModal', 'pricingModal']) {
    const el = document.getElementById(id);
    if (el) el.classList.add('hide');
  }
}

function logout() {
  stopAutoRefresh();
  closeAllDropdowns();
  closeAllModals();
  setBtnBusy('btnLogin', false);
  localStorage.removeItem(STORAGE_TOKEN);
  localStorage.removeItem(STORAGE_ROLE);
  TOKEN = '';
  ROLE = '';
  cachedItems = [];
  cachedProjects = [];
  cachedSubmissions = [];
  cachedDirs = [];
  cachedWorkers = [];
  lastProvisionedWorker = null;
  backlinkPage = 1;
  subPage = 1;
  document.getElementById('tokenInput').value = '';
  document.getElementById('tokenInput').type = 'password';
  const toggleBtn = document.getElementById('btnTogglePwd');
  if (toggleBtn) toggleBtn.setAttribute('aria-pressed', 'false');
  document.getElementById('newWorkerPre').textContent = '';
  document.getElementById('newWorkerBox').classList.add('hide');
  document.getElementById('tbBacklinks').innerHTML = '';
  document.getElementById('tbProjects').innerHTML = '';
  document.getElementById('tbSubmissions').innerHTML = '';
  document.getElementById('tbDirs').innerHTML = '';
  document.getElementById('tbWorkers').innerHTML = '';
  document.getElementById('workerActiveTasks').textContent = '暂无任务';
  document.getElementById('publicView').classList.remove('hide');
  document.getElementById('appShell').classList.add('hide');
  document.getElementById('workerView').classList.add('hide');
  document.getElementById('adminView').classList.add('hide');
}

const ROLE_LABELS = { collector: '采集号', submitter: '发链号', both: '全能号' };

function enterWorker(meData) {
  document.getElementById('publicView').classList.add('hide');
  document.getElementById('appShell').classList.remove('hide');
  document.getElementById('adminView').classList.add('hide');
  document.getElementById('adminNav').classList.add('hide');
  document.getElementById('sbTelemetry').classList.add('hide');
  document.getElementById('workerView').classList.remove('hide');
  document.getElementById('roleBadge').textContent = meData.worker?.name || 'Worker';

  const w = meData.worker || {};
  const wRole = meData.worker_role || w.role || 'collector';
  document.getElementById('wName').textContent = w.name || '-';
  const roleTagEl = document.getElementById('wRoleTag');
  if (roleTagEl) {
    roleTagEl.textContent = ROLE_LABELS[wRole] || wRole;
    roleTagEl.className = 'tag-quiet ' + (wRole === 'submitter' ? 'indigo' : 'acc');
  }
  const subs = meData.current_tasks?.submissions || [];
  if (wRole === 'submitter') {
    document.getElementById('wKpi1Label').textContent = '发链成功';
    document.getElementById('wKpi2Label').textContent = '累计尝试';
    document.getElementById('wKpi3Label').textContent = '进行中任务';
    document.getElementById('wEdges').textContent = formatNum(w.submissions_completed ?? 0);
    document.getElementById('wDirs').textContent = formatNum(w.submissions_attempted ?? 0);
    document.getElementById('wSeeds').textContent = formatNum(subs.length);
  } else {
    document.getElementById('wKpi1Label').textContent = '贡献外链';
    document.getElementById('wKpi2Label').textContent = '导航站';
    document.getElementById('wKpi3Label').textContent = '反查站点';
    document.getElementById('wEdges').textContent = formatNum(w.backlinks_submitted ?? 0);
    document.getElementById('wDirs').textContent = formatNum(w.directories_crawled ?? 0);
    document.getElementById('wSeeds').textContent = formatNum(w.seeds_checked ?? 0);
  }
  const seen = formatTime(w.last_seen_at, true);
  document.getElementById('wLastSeen').textContent = w.last_seen_at ? seen.text : '';

  const taskBox = document.getElementById('workerActiveTasks');
  const dir = meData.current_tasks?.directory;
  const seeds = meData.current_tasks?.seeds || [];
  if (!dir && seeds.length === 0 && subs.length === 0) {
    taskBox.innerHTML = '<div class="empty">暂无任务</div>';
  } else {
    const lines = [];
    if (subs.length > 0) {
      lines.push(
        '<div class="task-row"><div class="sub" style="margin-bottom:8px;">进行中的发链任务（' + subs.length + '）</div>' +
        subs.map((s) => {
          const exp = formatTime(s.lease_until, false);
          return '<div style="margin-bottom:6px;"><span class="tag-quiet indigo">' + esc(s.project_name) + '</span> ' +
            '<span class="sub">→</span> <span class="mono domain-name">' + esc(s.backlink_domain) + '</span> ' +
            renderSafeLink(s.open_url, s.open_url) +
            ' <span class="sub">（到期 ' + esc(exp.text) + '）</span></div>';
        }).join('') + '</div>'
      );
    }
    if (dir) {
      const exp = formatTime(dir.lease_until, false);
      lines.push(
        '<div class="task-row"><div><span class="mono domain-name">' + esc(dir.domain) + '</span> <span class="sub">→</span> ' +
        renderSafeLink(dir.entry_url, dir.entry_url) +
        '</div><div class="sub" style="margin-top:4px;">到期 ' + esc(exp.text) + '</div></div>'
      );
    }
    if (seeds.length > 0) {
      lines.push(
        '<div class="task-row"><div class="sub" style="margin-bottom:6px;">待反查（' + seeds.length + '）</div><div>' +
        seeds.map((s) => '<span class="code-inline">' + esc(s.domain) + '</span>').join('') +
        '</div></div>'
      );
    }
    taskBox.innerHTML = lines.join('');
  }
  markSynced();
}

function enterAdmin() {
  document.getElementById('publicView').classList.add('hide');
  document.getElementById('appShell').classList.remove('hide');
  document.getElementById('workerView').classList.add('hide');
  document.getElementById('adminNav').classList.remove('hide');
  document.getElementById('sbTelemetry').classList.remove('hide');
  document.getElementById('adminView').classList.remove('hide');
  document.getElementById('roleBadge').textContent = '管理员';
  renderSkeletonRows('tbBacklinks', 6, 5);
  loadAdminAll();
}

async function refreshCurrent(silent) {
  const btn = document.getElementById('btnRefresh');
  if (btn) btn.classList.add('spinning');
  try {
    if (ROLE === 'admin') {
      await loadAdminAll();
    } else if (ROLE === 'worker') {
      const me = await api('/worker/me');
      enterWorker(me);
    }
  } catch (e) {
    if (!silent) showMsg(e.message, true);
  } finally {
    if (btn) btn.classList.remove('spinning');
  }
}

const TAB_TITLES = { backlinks: '外链库', projects: '我的网站', submissions: '发链记录', dirs: '导航站', workers: '账号' };
const ALL_TABS = ['backlinks', 'projects', 'submissions', 'dirs', 'workers'];

function switchTab(name) {
  activeTab = name;
  closeAllDropdowns();
  document.getElementById('wsTitle').textContent = TAB_TITLES[name] || '';
  for (const t of ALL_TABS) {
    const cap = t[0].toUpperCase() + t.slice(1);
    const active = t === name;
    document.getElementById('p' + cap).classList.toggle('hide', !active);
    document.getElementById('actions' + cap).classList.toggle('hide', !active);
    const tabBtn = document.getElementById('t' + cap);
    tabBtn.classList.toggle('active', active);
    tabBtn.setAttribute('aria-selected', active ? 'true' : 'false');
  }
  updateHeaderSubCount();
}

function updateHeaderSubCount() {
  const el = document.getElementById('wsSubCount');
  if (!el) return;
  if (activeTab === 'backlinks') el.textContent = document.getElementById('cBacklinks').textContent;
  else if (activeTab === 'projects') el.textContent = document.getElementById('cProjects').textContent;
  else if (activeTab === 'submissions') el.textContent = document.getElementById('cSubmissions').textContent;
  else if (activeTab === 'dirs') el.textContent = document.getElementById('cDirs').textContent;
  else el.textContent = document.getElementById('cWorkers').textContent;
}

const REASON_LABELS = {
  'auto:spam_tld': '垃圾后缀',
  'auto:spam_domain': '站群域名',
  'auto:spam_url_path': '垃圾路径',
  'auto:spam_title': '垃圾标题',
  'auto:spam_home_content': '垃圾首页',
  'auto:unsubmittable_platform': '大站',
  'submitter:unsubmittable': '发链不可投',
  'manual:spam': '手动拉黑',
  'manual:unsubmittable': '手动不可投',
  'manual_keep': '已保留',
};

const PRICING_BADGES = {
  free: { cls: 'acc', text: '免费' },
  reciprocal: { cls: 'indigo', text: '互换友链' },
  paid: { cls: 'warn', text: '收费' },
};

const LINK_TYPE_BADGES = {
  dofollow: { cls: 'acc', text: 'Dofollow', title: '调度台实测为 Dofollow' },
  nofollow: { cls: '', text: 'Nofollow', title: '调度台实测为 Nofollow / UGC / Sponsored' },
};

const SUB_STATUS_META = {
  live: { dot: 'ok', text: '已上线' },
  submitted: { dot: 'ok', text: '已提交待审' },
  needs_reciprocal: { dot: 'indigo', text: '待挂友链' },
  skipped_paid: { dot: 'warn', text: '收费跳过' },
  unsubmittable: { dot: 'err', text: '不可投' },
  failed: { dot: 'err', text: '失败' },
  skipped: { dot: '', text: '已跳过' },
  leased: { dot: 'indigo', text: '提交中' },
  todo: { dot: '', text: '待重发' },
};

function renderPricingBadge(type, note) {
  const meta = PRICING_BADGES[type];
  if (!meta) return '';
  const tip = note ? ' title="' + esc(note) + '"' : '';
  return '<span class="tag-quiet ' + meta.cls + '"' + tip + '>' + meta.text + '</span>';
}

function renderLinkTypeBadge(type, checkedAt) {
  const meta = LINK_TYPE_BADGES[type];
  if (!meta) return '';
  const tip = checkedAt ? meta.title + '（' + formatTime(checkedAt, true).text + '）' : meta.title;
  return '<span class="tag-quiet ' + meta.cls + '" title="' + esc(tip) + '">' + meta.text + '</span>';
}

function getFilteredSortedBacklinks() {
  const q = (document.getElementById('searchDomain').value || '').trim().toLowerCase();
  const filtered = q
    ? cachedItems.filter((i) =>
        i.domain.toLowerCase().includes(q) ||
        (i.entry_url || '').toLowerCase().includes(q) ||
        (i.sample_referring_url || '').toLowerCase().includes(q)
      )
    : cachedItems.slice();

  const dir = backlinkSortDir === 'asc' ? 1 : -1;
  filtered.sort((a, b) => {
    if (backlinkSortKey === 'domain') return a.domain.localeCompare(b.domain) * dir;
    if (backlinkSortKey === 'last_seen_at') return String(a.last_seen_at || '').localeCompare(String(b.last_seen_at || '')) * dir;
    if (backlinkSortKey === 'dr') {
      const av = a.dr ?? -1;
      const bv = b.dr ?? -1;
      if (av !== bv) return (av - bv) * dir;
      return b.co_occurrence - a.co_occurrence;
    }
    if (a.co_occurrence !== b.co_occurrence) return (a.co_occurrence - b.co_occurrence) * dir;
    return (b.dr ?? -1) - (a.dr ?? -1);
  });
  return filtered;
}

function toggleBacklinkSort(key) {
  if (backlinkSortKey === key) {
    backlinkSortDir = backlinkSortDir === 'desc' ? 'asc' : 'desc';
  } else {
    backlinkSortKey = key;
    backlinkSortDir = key === 'domain' ? 'asc' : 'desc';
  }
  backlinkPage = 1;
  for (const k of ['domain', 'dr', 'co_occurrence', 'last_seen_at']) {
    const ind = document.getElementById('sort-' + k);
    if (!ind) continue;
    const th = ind.parentElement;
    if (k === backlinkSortKey) {
      ind.textContent = backlinkSortDir === 'asc' ? '↑' : '↓';
      if (th) th.classList.add('sorted');
    } else {
      ind.textContent = '';
      if (th) th.classList.remove('sorted');
    }
  }
  renderBacklinks();
}

function onBacklinkSearch() {
  const val = document.getElementById('searchDomain').value;
  document.getElementById('clearBacklinkSearch').classList.toggle('hide', !val);
  const wrap = document.getElementById('backlinkSearchWrap');
  if (wrap) wrap.classList.toggle('has-val', Boolean(val));
  clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(() => {
    backlinkPage = 1;
    renderBacklinks();
  }, 120);
}

function changeBacklinkPage(delta) {
  backlinkPage = Math.max(1, backlinkPage + delta);
  renderBacklinks();
}

async function copyRowUrl(btn) {
  if (!btn || !btn.dataset || !btn.dataset.url) return;
  const ok = await copyText(btn.dataset.url, '已复制 URL');
  if (ok) {
    const orig = btn.textContent;
    btn.textContent = '✓';
    btn.classList.add('copied');
    setTimeout(() => {
      btn.textContent = orig;
      btn.classList.remove('copied');
    }, 1200);
  }
}

function renderBacklinks() {
  const status = document.getElementById('statusFilter').value || 'active';
  const list = getFilteredSortedBacklinks();
  const total = list.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (backlinkPage > totalPages) backlinkPage = totalPages;
  const start = (backlinkPage - 1) * PAGE_SIZE;
  const slice = list.slice(start, start + PAGE_SIZE);

  document.getElementById('cBacklinks').textContent = formatNum(total);
  if (activeTab === 'backlinks') updateHeaderSubCount();
  document.getElementById('backlinkSummary').textContent =
    total === 0 ? '0 条' : formatNum(start + 1) + '–' + formatNum(start + slice.length) + ' / ' + formatNum(total);
  document.getElementById('pageIndicator').textContent = backlinkPage + ' / ' + totalPages;
  document.getElementById('btnPrevPage').disabled = backlinkPage <= 1;
  document.getElementById('btnNextPage').disabled = backlinkPage >= totalPages;

  const tb = document.getElementById('tbBacklinks');
  if (!slice.length) {
    tb.innerHTML = '<tr><td colspan="6"><div class="empty">暂无数据</div></td></tr>';
    return;
  }

  tb.innerHTML = slice.map((i) => {
    const drNum = typeof i.dr === 'number' ? Math.max(0, Math.min(100, i.dr)) : null;
    const drTier = drNum === null ? 'low' : drNum >= 50 ? 'high' : drNum >= 20 ? 'mid' : 'low';
    const drHtml = drNum === null
      ? '<span class="dr-num low">-</span>'
      : '<div class="dr-wrap"><span class="dr-bar"><span class="dr-fill ' + drTier + '" style="width:' + drNum + '%"></span></span><span class="dr-num ' + drTier + '">' + drNum + '</span></div>';
    const coHtml = '<span class="co-val' + (i.co_occurrence >= 2 ? ' hot' : '') + '">' + i.co_occurrence + '</span>';
    const reasonLabel = REASON_LABELS[i.notes] || '';
    const linkHref = status === 'active' ? i.entry_url : (i.sample_referring_url || i.entry_url);
    const linkText = status === 'active' ? i.entry_url : (i.sample_referring_url || i.entry_url);
    const safeForCopy = safeHttpUrl(linkHref);
    const copyBtn = safeForCopy
      ? '<button type="button" class="ghost copy-mini" title="复制" aria-label="复制 URL" data-url="' + esc(safeForCopy) + '" onclick="copyRowUrl(this)">复制</button>'
      : '';
    const seen = formatTime(i.last_seen_at, false);
    const actionsHtml = status === 'active'
      ? '<div class="row-actions">' +
          (i.notes === 'manual_keep' ? '<span class="tag-quiet acc">已保留</span>' : '') +
          '<button type="button" class="ghost" data-id="' + i.backlink_domain_id + '" onclick="openPricingModal(this.dataset.id)">标费用</button>' +
          '<button type="button" class="ghost" data-id="' + i.backlink_domain_id + '" data-status="unsubmittable" onclick="markBacklink(this.dataset.id, this.dataset.status, this)">不可投</button>' +
          '<button type="button" class="danger" data-id="' + i.backlink_domain_id + '" data-status="spam" onclick="markBacklink(this.dataset.id, this.dataset.status, this)">拉黑</button>' +
        '</div>'
      : '<div class="row-actions">' +
          (reasonLabel ? '<span class="tag-quiet">' + esc(reasonLabel) + '</span>' : '') +
          '<button type="button" class="ghost" data-id="' + i.backlink_domain_id + '" data-status="active" onclick="markBacklink(this.dataset.id, this.dataset.status, this)">恢复</button>' +
        '</div>';
    const linkTypeHtml = status === 'active' ? renderLinkTypeBadge(i.link_type, i.link_checked_at) : '';
    const pricingHtml = renderPricingBadge(i.pricing_type, i.pricing_note);
    return '<tr>' +
      '<td><div class="cell-inline"><span class="mono domain-name">' + esc(i.domain) + '</span>' + linkTypeHtml + pricingHtml + '</div></td>' +
      '<td class="mono"><div class="url-cell">' + renderSafeLink(linkHref, linkText) + copyBtn + '</div></td>' +
      '<td class="num-col">' + drHtml + '</td>' +
      '<td class="num-col">' + coHtml + '</td>' +
      '<td class="mono sub num-col" title="' + esc(seen.title) + '">' + esc(seen.text) + '</td>' +
      '<td>' + actionsHtml + '</td>' +
    '</tr>';
  }).join('');
}

const DIR_STATUS_MAP = {
  active: { dot: 'ok', text: '活跃' },
  paused: { dot: 'warn', text: '暂停' },
  error: { dot: 'err', text: '异常' },
  rejected: { dot: '', text: '已移出' },
};

function renderDirs() {
  const st = document.getElementById('dirStatusFilter').value || 'active';
  const q = (document.getElementById('searchDir').value || '').trim().toLowerCase();
  document.getElementById('clearDirSearch').classList.toggle('hide', !q);
  const wrap = document.getElementById('dirSearchWrap');
  if (wrap) wrap.classList.toggle('has-val', Boolean(q));

  const list = cachedDirs.filter((d) => {
    if (st === 'active' && d.status !== 'active') return false;
    if (st === 'inactive' && d.status === 'active') return false;
    if (q) {
      const hay = (d.domain + ' ' + (d.entry_url || '') + ' ' + (d.leased_by || '')).toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  document.getElementById('dirSummary').textContent = formatNum(list.length) + ' / ' + formatNum(cachedDirs.length);
  const tb = document.getElementById('tbDirs');
  if (!list.length) {
    tb.innerHTML = '<tr><td colspan="6"><div class="empty">暂无数据</div></td></tr>';
    return;
  }

  const nowIso = new Date().toISOString();
  tb.innerHTML = list.map((d) => {
    const meta = DIR_STATUS_MAP[d.status] || { dot: '', text: d.status };
    const isActivelyLeased = d.leased_by && d.lease_until && d.lease_until > nowIso;
    const leaseHtml = isActivelyLeased
      ? '<span class="tag-quiet acc mono">' + esc(d.leased_by) + '</span>'
      : '<span class="sub">-</span>';
    const checked = formatTime(d.last_checked_at, true);
    const errHtml = d.last_error
      ? '<span class="err-note" title="' + esc(d.last_error) + '">' + esc(d.last_error) + '</span>'
      : '';
    return '<tr>' +
      '<td><span class="mono domain-name">' + esc(d.domain) + '</span>' + errHtml + '</td>' +
      '<td class="mono"><div class="url-cell">' + renderSafeLink(d.entry_url, d.entry_url) + '</div></td>' +
      '<td><span class="status-text' + (d.status === 'rejected' ? ' muted' : '') + '"><span class="dot ' + meta.dot + '"></span>' + esc(meta.text) + '</span></td>' +
      '<td>' + leaseHtml + '</td>' +
      '<td class="mono sub num-col" title="' + esc(checked.title) + '">' + esc(checked.text) + '</td>' +
      '<td><div class="row-actions">' + (d.status === 'active'
        ? '<button type="button" class="danger" data-id="' + d.id + '" data-status="rejected" onclick="setDirStatus(this.dataset.id, this.dataset.status, this)">移出</button>'
        : '<button type="button" class="ghost" data-id="' + d.id + '" data-status="active" onclick="setDirStatus(this.dataset.id, this.dataset.status, this)">启用</button>') +
      '</div></td>' +
    '</tr>';
  }).join('');
}

function syncSubProjectDropdown() {
  const menu = document.getElementById('ddSubProjMenu');
  if (!menu) return;
  const cur = document.getElementById('subProjFilter').value || '';
  const opts = ['<button type="button" class="dd-opt' + (cur === '' ? ' selected' : '') + '" data-val="" data-label="全部网站" onclick="selectSubProject(this.dataset.val, this.dataset.label)"><span>全部网站</span><span class="dd-check">✓</span></button>'];
  for (const p of cachedProjects) {
    const val = String(p.id);
    const label = p.name + ' (' + p.domain + ')';
    opts.push(
      '<button type="button" class="dd-opt' + (cur === val ? ' selected' : '') + '" data-val="' + esc(val) + '" data-label="' + esc(label) + '" onclick="selectSubProject(this.dataset.val, this.dataset.label)"><span>' + esc(p.name) + '</span><span class="dd-check">✓</span></button>'
    );
  }
  menu.innerHTML = opts.join('');
}

function renderProjects() {
  const st = document.getElementById('projStatusFilter').value || 'all';
  const q = (document.getElementById('searchProj').value || '').trim().toLowerCase();
  document.getElementById('clearProjSearch').classList.toggle('hide', !q);
  const wrap = document.getElementById('projSearchWrap');
  if (wrap) wrap.classList.toggle('has-val', Boolean(q));

  const list = cachedProjects.filter((p) => {
    if (st !== 'all' && p.status !== st) return false;
    if (q) {
      const hay = (p.name + ' ' + p.domain + ' ' + (p.tagline || '') + ' ' + (p.categories || '')).toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const activeCount = cachedProjects.filter((p) => p.status === 'active').length;
  document.getElementById('cProjects').textContent = String(activeCount);
  if (activeTab === 'projects') updateHeaderSubCount();
  document.getElementById('projSummary').textContent = list.length + ' / ' + cachedProjects.length + ' 个网站';

  const tb = document.getElementById('tbProjects');
  if (!list.length) {
    tb.innerHTML = '<tr><td colspan="6"><div class="empty">还没有添加网站，点击右上角「+ 添加网站」开始配置发外链目标</div></td></tr>';
    return;
  }

  tb.innerHTML = list.map((p) => {
    const target = Number(p.daily_target ?? 5);
    const todayDone = Number(p.today_succeeded ?? 0);
    const pct = target > 0 ? Math.min(100, Math.round((todayDone / target) * 100)) : 0;
    const isDone = target > 0 && todayDone >= target;
    const statusHtml = p.status === 'active'
      ? '<span class="status-text"><span class="dot ok"></span>运行中</span>'
      : '<span class="status-text muted"><span class="dot"></span>已暂停</span>';
    const progHtml = '<div class="prog-wrap">' +
      '<span class="prog-bar"><span class="prog-fill' + (isDone ? ' done' : '') + '" style="width:' + pct + '%"></span></span>' +
      '<span class="mono num ' + (isDone ? 'domain-name' : '') + '">' + todayDone + ' / ' + target + '</span>' +
      (isDone ? '<span class="tag-quiet acc">已达标</span>' : '') +
      '</div>';
    const pendingTags = [];
    if (p.needs_reciprocal_count > 0) {
      pendingTags.push('<span class="tag-quiet indigo">待挂友链 ' + p.needs_reciprocal_count + '</span>');
    }
    if (p.active_leases > 0) {
      pendingTags.push('<span class="tag-quiet acc">提交中 ' + p.active_leases + '</span>');
    }
    if (p.skipped_paid_count > 0) {
      pendingTags.push('<span class="tag-quiet warn">收费 ' + p.skipped_paid_count + '</span>');
    }
    pendingTags.push('<span class="sub">DR≥' + (p.min_dr ?? 10) + ' · 共现≥' + (p.min_co_occurrence ?? 1) + '</span>');

    const profileHint = [p.contact_email, p.categories].filter(Boolean).join(' · ');
    return '<tr>' +
      '<td><div class="cell-stack">' +
        '<div class="cell-inline"><span class="domain-name">' + esc(p.name) + '</span> ' + renderSafeLink(p.url, p.domain) + '</div>' +
        (p.tagline ? '<div class="sub" style="max-width:340px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="' + esc(p.tagline) + '">' + esc(p.tagline) + '</div>' : '') +
        (profileHint ? '<div class="sub" style="font-size:11px;">' + esc(profileHint) + '</div>' : '') +
      '</div></td>' +
      '<td>' + statusHtml + '</td>' +
      '<td>' + progHtml + '</td>' +
      '<td class="num num-col"><span class="domain-name">' + formatNum(p.total_succeeded ?? 0) + '</span></td>' +
      '<td><div class="cell-inline">' + pendingTags.join('') + '</div></td>' +
      '<td><div class="row-actions">' +
        '<button type="button" class="ghost" data-id="' + p.id + '" data-label="' + esc(p.name + ' (' + p.domain + ')') + '" onclick="viewProjectSubmissions(this.dataset.id, this.dataset.label)">看记录</button>' +
        '<button type="button" class="ghost" data-id="' + p.id + '" onclick="openProjectModal(this.dataset.id)">编辑</button>' +
        '<button type="button" class="ghost" data-id="' + p.id + '" data-status="' + (p.status === 'active' ? 'paused' : 'active') + '" onclick="toggleProjectStatus(this.dataset.id, this.dataset.status, this)">' + (p.status === 'active' ? '暂停' : '启用') + '</button>' +
        '<button type="button" class="danger" data-id="' + p.id + '" data-name="' + esc(p.name) + '" onclick="deleteProjectConfirm(this.dataset.id, this.dataset.name, this)">删除</button>' +
      '</div></td>' +
    '</tr>';
  }).join('');
}

function viewProjectSubmissions(projId, label) {
  document.getElementById('subProjFilter').value = String(projId);
  document.getElementById('ddSubProjLabel').textContent = label || '指定网站';
  syncSubProjectDropdown();
  switchTab('submissions');
  loadSubmissions();
}

function openProjectModal(projId) {
  const modal = document.getElementById('projectModal');
  const title = document.getElementById('projModalTitle');
  const p = projId ? cachedProjects.find((x) => String(x.id) === String(projId)) : null;
  document.getElementById('pmId').value = p ? String(p.id) : '';
  document.getElementById('pmName').value = p ? (p.name || '') : '';
  document.getElementById('pmUrl').value = p ? (p.url || '') : '';
  document.getElementById('pmDaily').value = p ? String(p.daily_target ?? 5) : '5';
  document.getElementById('pmPricing').value = p ? (p.pricing_model || 'freemium') : 'freemium';
  document.getElementById('pmMinDr').value = p ? String(p.min_dr ?? 10) : '10';
  document.getElementById('pmMinCo').value = p ? String(p.min_co_occurrence ?? 1) : '1';
  document.getElementById('pmEmail').value = p ? (p.contact_email || '') : '';
  document.getElementById('pmCategories').value = p ? (p.categories || '') : '';
  document.getElementById('pmTagline').value = p ? (p.tagline || '') : '';
  document.getElementById('pmDesc').value = p ? (p.description || '') : '';
  document.getElementById('pmLogo').value = p ? (p.logo_url || '') : '';
  document.getElementById('pmShot').value = p ? (p.screenshot_url || '') : '';
  document.getElementById('pmNotes').value = p ? (p.extra_notes || '') : '';
  if (title) title.textContent = p ? '编辑网站：' + p.name : '添加我的网站';
  if (modal) modal.classList.remove('hide');
}

function closeProjectModal() {
  const modal = document.getElementById('projectModal');
  if (modal) modal.classList.add('hide');
}

async function saveProject() {
  const id = document.getElementById('pmId').value.trim();
  const payload = {
    name: document.getElementById('pmName').value.trim(),
    url: document.getElementById('pmUrl').value.trim(),
    daily_target: Number(document.getElementById('pmDaily').value || '5'),
    pricing_model: document.getElementById('pmPricing').value || 'freemium',
    min_dr: Number(document.getElementById('pmMinDr').value || '10'),
    min_co_occurrence: Number(document.getElementById('pmMinCo').value || '1'),
    contact_email: document.getElementById('pmEmail').value.trim(),
    categories: document.getElementById('pmCategories').value.trim(),
    tagline: document.getElementById('pmTagline').value.trim(),
    description: document.getElementById('pmDesc').value.trim(),
    logo_url: document.getElementById('pmLogo').value.trim(),
    screenshot_url: document.getElementById('pmShot').value.trim(),
    extra_notes: document.getElementById('pmNotes').value.trim(),
  };
  setBtnBusy('btnSaveProject', true, '保存中...');
  try {
    if (id) {
      await api('/admin/projects/' + encodeURIComponent(id), { method: 'PATCH', body: JSON.stringify(payload) });
      showMsg('已更新网站资料');
    } else {
      await api('/admin/projects', { method: 'POST', body: JSON.stringify(payload) });
      showMsg('已添加网站');
    }
    closeProjectModal();
    await loadAdminAll();
  } catch (e) {
    showMsg(e.message, true);
  } finally {
    setBtnBusy('btnSaveProject', false);
  }
}

async function toggleProjectStatus(id, nextStatus, btn) {
  if (btn) btn.disabled = true;
  try {
    await api('/admin/projects/' + encodeURIComponent(id), { method: 'PATCH', body: JSON.stringify({ status: nextStatus }) });
    showMsg(nextStatus === 'active' ? '已恢复自动发链' : '已暂停发链');
    await loadAdminAll();
  } catch (e) {
    showMsg(e.message, true);
    if (btn) btn.disabled = false;
  }
}

async function deleteProjectConfirm(id, name, btn) {
  if (!confirm('确认删除网站「' + name + '」及其全部发链记录？')) return;
  if (btn) btn.disabled = true;
  try {
    await api('/admin/projects/' + encodeURIComponent(id), { method: 'DELETE' });
    if (document.getElementById('subProjFilter').value === String(id)) {
      document.getElementById('subProjFilter').value = '';
      document.getElementById('ddSubProjLabel').textContent = '全部网站';
    }
    showMsg('已删除网站 ' + name);
    await loadAdminAll();
  } catch (e) {
    showMsg(e.message, true);
    if (btn) btn.disabled = false;
  }
}

function buildSubmissionsQuery(format) {
  const params = new URLSearchParams();
  if (format) params.set('format', format);
  const pid = document.getElementById('subProjFilter').value;
  if (pid) params.set('project_id', pid);
  const st = document.getElementById('subStatusFilter').value || 'all';
  if (st && st !== 'all') params.set('status', st);
  const day = document.getElementById('subDayFilter').value || 'all';
  if (day && day !== 'all') params.set('day', day);
  const pt = document.getElementById('subPricingFilter').value || 'all';
  if (pt && pt !== 'all') params.set('pricing_tag', pt);
  const q = (document.getElementById('searchSub').value || '').trim();
  if (q) params.set('q', q);
  params.set('limit', '1000');
  return params.toString();
}

async function loadSubmissions() {
  const data = await api('/admin/submissions?' + buildSubmissionsQuery('json'));
  cachedSubmissions = data.items || [];
  subPage = 1;
  renderSubmissions();
}

function onSubSearch() {
  const val = document.getElementById('searchSub').value;
  document.getElementById('clearSubSearch').classList.toggle('hide', !val);
  const wrap = document.getElementById('subSearchWrap');
  if (wrap) wrap.classList.toggle('has-val', Boolean(val));
  clearTimeout(subSearchDebounceTimer);
  subSearchDebounceTimer = setTimeout(() => {
    loadSubmissions();
  }, 180);
}

function changeSubPage(delta) {
  subPage = Math.max(1, subPage + delta);
  renderSubmissions();
}

function renderSubmissions() {
  const total = cachedSubmissions.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (subPage > totalPages) subPage = totalPages;
  const start = (subPage - 1) * PAGE_SIZE;
  const slice = cachedSubmissions.slice(start, start + PAGE_SIZE);

  document.getElementById('cSubmissions').textContent = formatNum(total);
  if (activeTab === 'submissions') updateHeaderSubCount();
  document.getElementById('subSummary').textContent =
    total === 0 ? '0 条记录' : formatNum(start + 1) + '–' + formatNum(start + slice.length) + ' / ' + formatNum(total) + ' 条';
  document.getElementById('subPageIndicator').textContent = subPage + ' / ' + totalPages;
  document.getElementById('btnSubPrev').disabled = subPage <= 1;
  document.getElementById('btnSubNext').disabled = subPage >= totalPages;

  const tb = document.getElementById('tbSubmissions');
  if (!slice.length) {
    tb.innerHTML = '<tr><td colspan="7"><div class="empty">暂无符合条件的发链记录</div></td></tr>';
    return;
  }

  tb.innerHTML = slice.map((s) => {
    const meta = SUB_STATUS_META[s.status] || { dot: '', text: s.status };
    const drTag = typeof s.backlink_dr === 'number' ? '<span class="sub mono">DR ' + s.backlink_dr + '</span>' : '';
    const pBadge = renderPricingBadge(s.pricing_tag !== 'unknown' ? s.pricing_tag : s.domain_pricing_type, s.domain_pricing_note);

    const links = [];
    const safeProof = safeHttpUrl(s.proof_url);
    if (safeProof) {
      links.push(
        '<div class="url-cell">' +
          '<span class="tag-quiet acc">凭证</span>' +
          renderSafeLink(safeProof, safeProof) +
          '<button type="button" class="ghost copy-mini" data-url="' + esc(safeProof) + '" onclick="copyRowUrl(this)">复制</button>' +
        '</div>'
      );
    }
    const safeEntry = safeHttpUrl(s.submit_url || s.entry_url);
    if (safeEntry) {
      links.push(
        '<div class="url-cell">' +
          renderSafeLink(safeEntry, s.submit_url ? '提交页' : s.backlink_domain) +
          '<button type="button" class="ghost copy-mini" data-url="' + esc(safeEntry) + '" onclick="copyRowUrl(this)">复制</button>' +
        '</div>'
      );
    }

    const noteParts = [];
    if (s.reciprocal_note) {
      noteParts.push(
        '<div class="note-box recip" title="' + esc(s.reciprocal_note) + '">' +
          '<span>友链: ' + esc(s.reciprocal_note) + '</span>' +
          '<button type="button" class="ghost" style="padding:1px 5px;min-height:20px;font-size:11px;" data-note="' + esc(s.reciprocal_note) + '" onclick="copyNoteText(this)">复制</button>' +
        '</div>'
      );
    }
    if (s.fail_reason) {
      noteParts.push('<div class="note-box" style="color:var(--muted);">' + esc(s.fail_reason) + '</div>');
    } else if (s.pricing_tag === 'paid' && s.domain_pricing_note) {
      noteParts.push('<div class="note-box" style="color:var(--amber);">' + esc(s.domain_pricing_note) + '</div>');
    }

    const actor = s.submitted_by || s.leased_by || '-';
    const ts = formatTime(s.submitted_at || s.updated_at, false);

    const acts = [];
    if (s.status === 'submitted') {
      acts.push('<button type="button" class="ghost" data-id="' + s.id + '" data-proof="' + esc(s.proof_url || '') + '" onclick="openLiveModal(this.dataset.id, this.dataset.proof)">标已上线</button>');
    }
    if (['needs_reciprocal', 'failed', 'skipped', 'leased'].includes(s.status)) {
      acts.push('<button type="button" class="ghost" data-id="' + s.id + '" onclick="resetSubmission(this.dataset.id, this)">重置重发</button>');
    }

    return '<tr>' +
      '<td><div class="cell-stack"><span class="domain-name">' + esc(s.project_name) + '</span><span class="mono sub">' + esc(s.project_domain) + '</span></div></td>' +
      '<td><div class="cell-stack"><div class="cell-inline"><span class="mono domain-name">' + esc(s.backlink_domain) + '</span>' + pBadge + '</div>' + drTag + '</div></td>' +
      '<td><span class="status-text"><span class="dot ' + meta.dot + '"></span>' + esc(meta.text) + '</span></td>' +
      '<td class="mono"><div class="cell-stack">' + (links.join('') || '<span class="sub">-</span>') + '</div></td>' +
      '<td>' + (noteParts.join('') || '<span class="sub">-</span>') + '</td>' +
      '<td><div class="cell-stack"><span class="mono sub">' + esc(actor) + '</span><span class="mono sub" title="' + esc(ts.title) + '">' + esc(ts.text) + '</span></div></td>' +
      '<td><div class="row-actions">' + (acts.join('') || '<span class="sub">-</span>') + '</div></td>' +
    '</tr>';
  }).join('');
}

function copyNoteText(btn) {
  if (!btn || !btn.dataset || !btn.dataset.note) return;
  copyText(btn.dataset.note, '已复制友链要求');
}

function openLiveModal(subId, currentProof) {
  document.getElementById('lmSubId').value = String(subId);
  document.getElementById('lmProofUrl').value = currentProof || '';
  document.getElementById('liveProofModal').classList.remove('hide');
}

function closeLiveModal() {
  document.getElementById('liveProofModal').classList.add('hide');
}

async function confirmMarkLive() {
  const id = document.getElementById('lmSubId').value;
  const proofUrl = document.getElementById('lmProofUrl').value.trim();
  setBtnBusy('btnConfirmLive', true, '更新中...');
  try {
    await api('/admin/submissions/' + encodeURIComponent(id), {
      method: 'PATCH',
      body: JSON.stringify({ status: 'live', proof_url: proofUrl || null }),
    });
    closeLiveModal();
    showMsg('已标为已上线');
    await loadAdminAll();
  } catch (e) {
    showMsg(e.message, true);
  } finally {
    setBtnBusy('btnConfirmLive', false);
  }
}

async function resetSubmission(id, btn) {
  if (btn) btn.disabled = true;
  try {
    await api('/admin/submissions/' + encodeURIComponent(id), {
      method: 'PATCH',
      body: JSON.stringify({ status: 'todo' }),
    });
    showMsg('已重置，下轮发链号将重新领取');
    await loadAdminAll();
  } catch (e) {
    showMsg(e.message, true);
    if (btn) btn.disabled = false;
  }
}

async function downloadSubmissionsCsv() {
  setBtnBusy('btnDownloadSubCsv', true, '导出中...');
  try {
    const csv = await api('/admin/submissions?' + buildSubmissionsQuery('csv'));
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'submissions-' + new Date().toISOString().slice(0, 10) + '.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (e) {
    showMsg(e.message, true);
  } finally {
    setBtnBusy('btnDownloadSubCsv', false);
  }
}

function openPricingModal(bdId) {
  const item = cachedItems.find((x) => String(x.backlink_domain_id) === String(bdId));
  if (!item) return;
  document.getElementById('prBdId').value = String(item.backlink_domain_id);
  document.getElementById('prType').value = item.pricing_type || 'unknown';
  document.getElementById('prNote').value = item.pricing_note || '';
  document.getElementById('pricingModalTitle').textContent = '修改标签：' + item.domain;
  document.getElementById('pricingModal').classList.remove('hide');
}

function closePricingModal() {
  document.getElementById('pricingModal').classList.add('hide');
}

async function saveBacklinkPricing() {
  const id = document.getElementById('prBdId').value;
  const pricingType = document.getElementById('prType').value;
  const pricingNote = document.getElementById('prNote').value.trim();
  setBtnBusy('btnSavePricing', true, '保存中...');
  try {
    await api('/admin/backlinks/' + encodeURIComponent(id), {
      method: 'PATCH',
      body: JSON.stringify({ pricing_type: pricingType, pricing_note: pricingNote }),
    });
    closePricingModal();
    showMsg('已更新外链标签');
    await loadAdminAll();
  } catch (e) {
    showMsg(e.message, true);
  } finally {
    setBtnBusy('btnSavePricing', false);
  }
}

function renderWorkers() {
  const st = document.getElementById('workerStatusFilter').value || 'active';
  const rf = document.getElementById('workerRoleFilter').value || 'all';
  const list = cachedWorkers.filter((w) => {
    if (st !== 'all' && w.status !== st) return false;
    const role = w.role || 'collector';
    if (rf === 'collector' && role === 'submitter') return false;
    if (rf === 'submitter' && role === 'collector') return false;
    return true;
  });
  const activeList = cachedWorkers.filter((w) => w.status === 'active');
  const onlineCount = activeList.filter((w) => formatTime(w.last_seen_at, true).recent).length;
  const colCnt = activeList.filter((w) => (w.role || 'collector') !== 'submitter').length;
  const subCnt = activeList.filter((w) => w.role === 'submitter' || w.role === 'both').length;

  document.getElementById('kOnlineBadge').textContent = '在线 ' + onlineCount;
  document.getElementById('kWorkersHint').textContent = '采集 ' + colCnt + ' · 发链 ' + subCnt;
  document.getElementById('cWorkers').textContent = String(activeList.length);
  if (activeTab === 'workers') updateHeaderSubCount();
  document.getElementById('workerSummary').textContent = list.length + ' / ' + cachedWorkers.length;

  const pipsEl = document.getElementById('workerPips');
  if (pipsEl) {
    pipsEl.innerHTML = cachedWorkers.slice(0, 12).map((w) => {
      const recent = w.status === 'active' && formatTime(w.last_seen_at, true).recent;
      const cls = w.status !== 'active' ? 'pip' : recent ? 'pip live' : 'pip standby';
      return '<span class="' + cls + '" title="' + esc(w.name) + '"></span>';
    }).join('');
  }

  const tb = document.getElementById('tbWorkers');
  if (!list.length) {
    tb.innerHTML = '<tr><td colspan="6"><div class="empty">暂无数据</div></td></tr>';
    return;
  }

  tb.innerHTML = list.map((w) => {
    const role = w.role || 'collector';
    const roleBadge = role === 'submitter'
      ? '<span class="tag-quiet indigo">发链号</span>'
      : role === 'both'
        ? '<span class="tag-quiet acc">全能号</span>'
        : '<span class="tag-quiet">采集号</span>';
    const seen = formatTime(w.last_seen_at, true);
    const isOnline = w.status === 'active' && seen.recent;
    const statusHtml = w.status === 'active'
      ? (isOnline
          ? '<span class="status-text"><span class="dot ok"></span>在线</span>'
          : '<span class="status-text"><span class="dot"></span>活跃</span>')
      : '<span class="status-text muted"><span class="dot"></span>已吊销</span>';
    const collectCell = role === 'submitter'
      ? '<span class="sub">-</span>'
      : '<span class="num">' + formatNum(w.backlinks_submitted) + '</span> <span class="sub">(' + formatNum(w.directories_crawled) + '站/' + formatNum(w.seeds_checked) + '查)</span>';
    const submitCell = role === 'collector'
      ? '<span class="sub">-</span>'
      : '<span class="domain-name num">' + formatNum(w.submissions_completed ?? 0) + '</span> <span class="sub">/ ' + formatNum(w.submissions_attempted ?? 0) + '</span>';
    return '<tr>' +
      '<td><div class="cell-inline"><span class="mono domain-name">' + esc(w.name) + '</span>' + roleBadge + '</div></td>' +
      '<td>' + statusHtml + '</td>' +
      '<td class="num-col">' + collectCell + '</td>' +
      '<td class="num-col">' + submitCell + '</td>' +
      '<td class="mono sub num-col" title="' + esc(seen.title) + '">' + esc(seen.text) + '</td>' +
      '<td><div class="row-actions">' + (w.status === 'active'
        ? '<button type="button" class="danger" data-name="' + esc(w.name) + '" onclick="revokeWorker(this.dataset.name, this)">吊销</button>'
        : '<span class="sub">-</span>') +
      '</div></td>' +
    '</tr>';
  }).join('');
}

async function loadBacklinks() {
  const status = document.getElementById('statusFilter').value || 'active';
  const linkType = status === 'active' ? (document.getElementById('linkTypeFilter').value || 'all') : 'all';
  const pricingType = document.getElementById('pricingFilter').value || 'all';
  const minCo = document.getElementById('minCo').value;
  const minDr = status === 'active' ? (document.getElementById('minDr').value || 0) : 0;
  const drBtn = document.getElementById('ddDrBtn');
  if (drBtn) drBtn.disabled = status !== 'active';
  const ltBtn = document.getElementById('ddLinkTypeBtn');
  if (ltBtn) ltBtn.disabled = status !== 'active';
  const data = await api(
    '/admin/export?format=json&status=' + encodeURIComponent(status) +
    '&link_type=' + encodeURIComponent(linkType) +
    '&pricing_type=' + encodeURIComponent(pricingType) +
    '&min_co=' + minCo + '&min_dr=' + minDr
  );
  cachedItems = data.items || [];
  backlinkPage = 1;
  renderBacklinks();
}

async function loadAdminAll() {
  try {
    const [stats, dirs, workers, projects] = await Promise.all([
      api('/admin/stats'),
      api('/admin/directories'),
      api('/admin/workers'),
      api('/admin/projects'),
    ]);

    const bdActive = Number(stats.active_backlinks ?? 0);
    const bdSpam = Number(stats.spam_backlinks ?? 0);
    const bdUnsub = Number(stats.unsubmittable_backlinks ?? 0);
    const bdTotal = bdActive + bdSpam + bdUnsub;
    const cleanPct = bdTotal > 0 ? Math.round((bdActive / bdTotal) * 100) : 0;
    document.getElementById('kBacklinks').textContent = formatNum(bdActive);
    document.getElementById('kCleanRate').textContent = cleanPct + '%';
    document.getElementById('sbCleanRate').textContent = cleanPct + '%';
    document.getElementById('bSegActive').style.width = (bdTotal > 0 ? (bdActive / bdTotal) * 100 : 0) + '%';
    document.getElementById('bSegSpam').style.width = (bdTotal > 0 ? (bdSpam / bdTotal) * 100 : 0) + '%';
    document.getElementById('bSegUnsub').style.width = (bdTotal > 0 ? (bdUnsub / bdTotal) * 100 : 0) + '%';
    const bdDofollow = Number(stats.dofollow_backlinks ?? 0);
    const bdNofollow = Number(stats.nofollow_backlinks ?? 0);
    document.getElementById('kCleanedHint').textContent =
      (bdDofollow + bdNofollow > 0 ? formatNum(bdDofollow) + ' DF · ' : '') +
      formatNum(bdSpam) + ' 垃圾 · ' + formatNum(bdUnsub) + ' 不可投';

    const subStats = stats.submissions || {};
    const subToday = Number(subStats.today_succeeded ?? 0);
    const subTarget = Number(subStats.today_target_total ?? 0);
    const subTotal = Number(subStats.total_succeeded ?? 0);
    const subNeedRecip = Number(subStats.needs_reciprocal ?? 0);
    const subPct = subTarget > 0 ? Math.min(100, Math.round((subToday / subTarget) * 100)) : 0;
    document.getElementById('kSubToday').textContent = formatNum(subToday);
    document.getElementById('kSubTarget').textContent = '/ ' + formatNum(subTarget);
    document.getElementById('kSubPct').textContent = subTarget > 0 ? subPct + '%' : '-';
    document.getElementById('sbTodaySub').textContent = subToday + ' / ' + subTarget;
    document.getElementById('subSegDone').style.width = subPct + '%';
    document.getElementById('kSubHint').textContent =
      '累计 ' + formatNum(subTotal) + ' 成功' + (subNeedRecip > 0 ? ' · ' + subNeedRecip + ' 待挂友链' : '');

    const activeDirs = Number(stats.active_directories ?? 0);
    document.getElementById('cDirs').textContent = formatNum(activeDirs);

    const sReady = Number(stats.seeds?.ready ?? 0);
    const sLeased = Number(stats.seeds?.leased ?? 0);
    const sDone = Number(stats.seeds?.done ?? 0);
    const sTotal = sReady + sLeased + sDone;
    const sPct = sTotal > 0 ? Math.round((sDone / sTotal) * 100) : 0;
    document.getElementById('kSeedsDone').textContent = formatNum(sDone);
    document.getElementById('kSeedsPct').textContent = sPct + '%';
    document.getElementById('sbSeedsPct').textContent = sPct + '%';
    document.getElementById('sSegDone').style.width = (sTotal > 0 ? (sDone / sTotal) * 100 : 0) + '%';
    document.getElementById('sSegLeased').style.width = (sTotal > 0 ? (sLeased / sTotal) * 100 : 0) + '%';
    document.getElementById('sSegReady').style.width = (sTotal > 0 ? (sReady / sTotal) * 100 : 0) + '%';
    document.getElementById('kSeedsHint').textContent = formatNum(sReady) + ' 待查 · ' + formatNum(activeDirs) + ' 导航站';

    document.getElementById('kWorkers').textContent = formatNum(stats.active_workers);

    cachedDirs = dirs.items || [];
    cachedWorkers = workers.items || [];
    cachedProjects = projects.items || [];
    const todayEl = document.getElementById('projTodayLabel');
    if (todayEl && projects.today) todayEl.textContent = '统计日期：' + projects.today + ' (UTC+8)';

    syncSubProjectDropdown();
    renderProjects();
    renderDirs();
    renderWorkers();

    await Promise.all([loadBacklinks(), loadSubmissions()]);
    updateHeaderSubCount();
    markSynced();
  } catch (e) {
    showMsg(e.message, true);
    if (e.message.includes('Token')) logout();
  }
}

async function addDir() {
  const inp = document.getElementById('newDirUrl');
  const url = inp.value.trim();
  if (!url) return showMsg('请输入链接', true);
  setBtnBusy('btnAddDir', true, '添加中...');
  try {
    const res = await api('/admin/directories', { method: 'POST', body: JSON.stringify({ url }) });
    if (!res.count) {
      showMsg('链接无效', true);
      return;
    }
    inp.value = '';
    showMsg('已添加');
    await loadAdminAll();
  } catch (e) {
    showMsg(e.message, true);
  } finally {
    setBtnBusy('btnAddDir', false);
  }
}

async function triggerSnowball() {
  setBtnBusy('btnSnowball', true, '探测中...');
  try {
    const res = await api('/admin/snowball?limit=25', { method: 'POST', body: '{}' });
    const extra = (res.enrolled_domains || []).length ? '：' + res.enrolled_domains.join(', ') : '';
    showMsg('已探测 ' + (res.probed ?? 0) + '，新增 ' + res.enrolled + extra);
    await loadAdminAll();
  } catch (e) {
    showMsg(e.message, true);
  } finally {
    setBtnBusy('btnSnowball', false);
  }
}

async function setDirStatus(id, status, btn) {
  if (btn) btn.disabled = true;
  try {
    await api('/admin/directories/' + id, { method: 'PATCH', body: JSON.stringify({ status }) });
    showMsg(status === 'active' ? '已启用' : '已移出');
    await loadAdminAll();
  } catch (e) {
    showMsg(e.message, true);
    if (btn) btn.disabled = false;
  }
}

async function triggerDofollowCheck() {
  setBtnBusy('btnCheckDofollow', true, '检测中...');
  try {
    const res = await api('/admin/check-dofollow?limit=12', { method: 'POST', body: '{}' });
    const rem = Number(res.remaining_unchecked ?? 0);
    showMsg(
      '已测 ' + (res.checked ?? 0) + ' 个：' + (res.dofollow ?? 0) + ' Dofollow · ' +
      (res.nofollow ?? 0) + ' Nofollow · ' + (res.unknown ?? 0) + ' 未知' +
      (rem > 0 ? '（剩余 ' + formatNum(rem) + ' 待测）' : '（已全部测完）')
    );
    await loadAdminAll();
  } catch (e) {
    showMsg(e.message, true);
  } finally {
    setBtnBusy('btnCheckDofollow', false);
  }
}

async function cleanPool() {
  setBtnBusy('btnCleanPool', true, '清洗中...');
  try {
    const res = await api('/admin/clean', { method: 'POST', body: '{}' });
    showMsg('已清洗：拦截 ' + (res.marked_spam + res.marked_unsubmittable) + '，剩余 ' + formatNum(res.remaining_active));
    await loadAdminAll();
  } catch (e) {
    showMsg(e.message, true);
  } finally {
    setBtnBusy('btnCleanPool', false);
  }
}

async function markBacklink(id, status, btn) {
  if (btn) btn.disabled = true;
  try {
    await api('/admin/backlinks/' + id, { method: 'PATCH', body: JSON.stringify({ global_status: status }) });
    showMsg(status === 'spam' ? '已拉黑' : status === 'active' ? '已恢复' : '已标为不可投');
    await loadAdminAll();
  } catch (e) {
    showMsg(e.message, true);
    if (btn) btn.disabled = false;
  }
}

async function createSingleWorker() {
  const inp = document.getElementById('newWorkerName');
  const roleSel = document.getElementById('newWorkerRole');
  const name = inp.value.trim();
  const role = (roleSel && roleSel.value) || 'submitter';
  if (!name) return showMsg('请输入账号名', true);
  setBtnBusy('btnCreateWorker', true, '签发中...');
  try {
    const res = await api('/admin/workers', { method: 'POST', body: JSON.stringify({ name, role }) });
    const w = res.workers && res.workers[0];
    if (w) {
      lastProvisionedWorker = w;
      const titleEl = document.getElementById('newWorkerTitle');
      if (titleEl) titleEl.textContent = '新凭证 · ' + w.name + '（' + (ROLE_LABELS[w.role] || w.role) + '，仅展示一次）';
      document.getElementById('newWorkerPre').textContent = JSON.stringify(w.mcp_config, null, 2);
      document.getElementById('newWorkerBox').classList.remove('hide');
      inp.value = '';
      showMsg('已签发 ' + w.name);
      await loadAdminAll();
    }
  } catch (e) {
    showMsg(e.message, true);
  } finally {
    setBtnBusy('btnCreateWorker', false);
  }
}

function copyNewWorkerPrompt() {
  if (!lastProvisionedWorker) return;
  const w = lastProvisionedWorker;
  const mcpUrl = (w.mcp_config && w.mcp_config.mcpServers && w.mcp_config.mcpServers['backlink-flywheel'] && w.mcp_config.mcpServers['backlink-flywheel'].url) || (location.origin + '/mcp');
  const bt = String.fromCharCode(96);
  const toolsHint = w.role === 'submitter'
    ? bt + 'list_projects' + bt + '、' + bt + 'claim_submission_tasks' + bt + '、' + bt + 'report_submission' + bt + ' 这三个发链工具'
    : w.role === 'both'
      ? '采集与发链全部 6 个工具'
      : bt + 'claim_work' + bt + '、' + bt + 'submit_directory_sites' + bt + '、' + bt + 'submit_backlinks' + bt + ' 这三个采集工具';
  const prompt = '帮我接入一个远程 HTTP MCP 服务器，名称叫 ' + bt + 'backlink-flywheel' + bt + '，URL 是 ' + bt + mcpUrl + bt + '，请求头 ' + bt + 'Authorization' + bt + ' 为 ' + bt + 'Bearer ' + w.token + bt + '。接好后检查一下是否能看到 ' + toolsHint + '。';
  copyText(prompt, '已复制接入提示词');
}

function copyNewWorkerConfig() {
  if (!lastProvisionedWorker) return;
  copyText(JSON.stringify(lastProvisionedWorker.mcp_config, null, 2), '已复制 JSON');
}

function copyNewWorkerToken() {
  if (!lastProvisionedWorker) return;
  copyText(lastProvisionedWorker.token, '已复制 Token');
}

async function revokeWorker(name, btn) {
  if (!confirm('确认吊销 ' + name + '？')) return;
  if (btn) btn.disabled = true;
  try {
    await api('/admin/workers/' + encodeURIComponent(name), { method: 'DELETE' });
    showMsg('已吊销 ' + name);
    await loadAdminAll();
  } catch (e) {
    showMsg(e.message, true);
    if (btn) btn.disabled = false;
  }
}

async function copyTxt() {
  const list = getFilteredSortedBacklinks();
  const txt = list.map((i) => i.entry_url).join('\\n');
  if (!txt) return showMsg('暂无数据', true);
  copyText(txt, '已复制 ' + formatNum(list.length) + ' 条');
}

async function downloadCsv() {
  const status = document.getElementById('statusFilter').value || 'active';
  const linkType = status === 'active' ? (document.getElementById('linkTypeFilter').value || 'all') : 'all';
  const pricingType = document.getElementById('pricingFilter').value || 'all';
  const minCo = document.getElementById('minCo').value;
  const minDr = status === 'active' ? (document.getElementById('minDr').value || 0) : 0;
  setBtnBusy('btnDownloadCsv', true, '导出中...');
  try {
    const csv = await api(
      '/admin/export?format=csv&status=' + encodeURIComponent(status) +
      '&link_type=' + encodeURIComponent(linkType) +
      '&pricing_type=' + encodeURIComponent(pricingType) +
      '&min_co=' + minCo + '&min_dr=' + minDr
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'backlinks-' + status + '-' + new Date().toISOString().slice(0, 10) + '.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (e) {
    showMsg(e.message, true);
  } finally {
    setBtnBusy('btnDownloadCsv', false);
  }
}

if (typeof document.addEventListener === 'function') {
  document.addEventListener('click', () => closeAllDropdowns());
  let pendingSearchFocusId = null;
  document.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName) || '';
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    if (e.key === 'Escape') {
      closeAllDropdowns();
      closeAllModals();
      hideMsg();
      if (typing && e.target) {
        e.preventDefault();
        if (tag === 'INPUT' && e.target.type === 'search' && e.target.value) {
          e.target.value = '';
          e.target.dispatchEvent(new Event('input', { bubbles: true }));
        }
        if (typeof e.target.blur === 'function') e.target.blur();
      }
      return;
    }
    if (typing || e.metaKey || e.ctrlKey || e.altKey || ROLE !== 'admin') return;
    if (e.key === '/') {
      e.preventDefault();
      e.stopPropagation();
      const targetMap = { backlinks: 'searchDomain', projects: 'searchProj', submissions: 'searchSub', dirs: 'searchDir' };
      const targetId = targetMap[activeTab] || 'searchDomain';
      if (activeTab === 'workers') switchTab('backlinks');
      pendingSearchFocusId = targetId;
    } else if (e.key === '1') {
      switchTab('backlinks');
    } else if (e.key === '2') {
      switchTab('projects');
    } else if (e.key === '3') {
      switchTab('submissions');
    } else if (e.key === '4') {
      switchTab('dirs');
    } else if (e.key === '5') {
      switchTab('workers');
    } else if (e.key === 'r' || e.key === 'R') {
      refreshCurrent();
    }
  });
  document.addEventListener('keyup', (e) => {
    if (e.key === '/' && pendingSearchFocusId) {
      const el = document.getElementById(pendingSearchFocusId);
      pendingSearchFocusId = null;
      if (el) el.focus();
    }
  });
}

if (TOKEN) {
  if (ROLE === 'worker') {
    api('/worker/me').then(enterWorker).catch(logout);
  } else {
    api('/admin/stats').then(() => { ROLE = 'admin'; enterAdmin(); }).catch(() => {
      api('/worker/me').then((me) => { ROLE = 'worker'; enterWorker(me); }).catch(logout);
    });
  }
} else {
  const inp = document.getElementById('tokenInput');
  if (inp && typeof inp.focus === 'function') inp.focus();
}
</script>
</body>
</html>`;
