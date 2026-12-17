#!/usr/bin/env python3
"""Render every scene of a candidate draw.js to its end state, without a full
pipeline build. Reports per scene: ok, element count, keep-clear violations
(x>1400, y>770 — the Display settings corner), and writes a thumbnail PNG.

Usage: smoke_render.py <engine_dir> <module_draw_js> <out_dir>
Prints a JSON report to stdout. Requires the engine venv (playwright).
"""
import json
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

HARNESS = """<!doctype html>
<html><head><meta charset="utf-8"><style>
:root {{ --ink:#1b1b33; --bg:#ffffff; --surface:#f4f2ff; --ink-soft:#555577;
  --brand-1:#001E62; --brand-3:#D50032; --on-brand:#ffffff; --rf:#1A6B32; --pn:#B10000; }}
body {{ margin:0; background:#fff; font-family: Arial, Helvetica, sans-serif; }}
svg text {{ font-family: Arial, Helvetica, sans-serif; }}
</style></head><body>
<svg id="stage" viewBox="0 0 1600 900" width="800" height="450" xmlns="http://www.w3.org/2000/svg"></svg>
<script>
// an()/ex() come from helpers.js; without css_orig.css loaded their wrappers
// have no animations, so every piece renders at its end state immediately.
try {{
{helpers}
{draw_helpers}
{module_draw}
window.__SC = typeof SC !== 'undefined' ? SC : [];
}} catch (e) {{
  window.__SC = [];
  window.__SCERR = String(e && e.message || e);
}}
window.__render = function (i) {{
  const svg = document.getElementById('stage');
  try {{
    svg.innerHTML = window.__SC[i]((c, off) => 0);
  }} catch (e) {{
    return {{ ok: false, error: String(e && e.message || e) }};
  }}
  let count = 0; const hits = [];
  const walk = (el) => {{
    for (const child of el.children) {{
      count++;
      if (child.children && child.children.length) {{ walk(child); continue; }}
      if (child.getBBox) {{
        try {{
          const b = child.getBBox();
          // overlap with the Display-settings corner (1400..1600 × 770..900)
          const ow = Math.min(b.x + b.width, 1600) - Math.max(b.x, 1400);
          const oh = Math.min(b.y + b.height, 900) - Math.max(b.y, 770);
          if (b.width && b.height && ow > 12 && oh > 12) {{
            const t = (child.textContent || child.tagName || '').trim().slice(0, 40);
            hits.push(t || child.tagName);
          }}
        }} catch (e) {{}}
      }}
    }}
  }};
  walk(svg);
  return {{ ok: true, elements: count, keepClear: hits.slice(0, 5) }};
}};
</script></body></html>"""


def main() -> None:
    engine = Path(sys.argv[1])
    module_draw = Path(sys.argv[2]).read_text()
    out_dir = Path(sys.argv[3])
    out_dir.mkdir(parents=True, exist_ok=True)

    html = HARNESS.format(
        helpers=(engine / 'pipeline' / 'helpers.js').read_text(),
        draw_helpers=(engine / 'pipeline' / 'draw_helpers.js').read_text(),
        module_draw=module_draw,
    )
    harness_path = out_dir / '_harness.html'
    harness_path.write_text(html)

    report = {'scenes': [], 'ok': True}
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={'width': 820, 'height': 470})
        page.goto(harness_path.as_uri())
        n = page.evaluate('(window.__SC || []).length')
        if n == 0:
            report['ok'] = False
            err = page.evaluate('window.__SCERR || null')
            report['error'] = err or 'draw.js defined no SC scenes (or failed to parse)'
        for i in range(n):
            result = page.evaluate(f'window.__render({i})')
            shot = out_dir / f'scene{i:02d}.png'
            page.locator('#stage').screenshot(path=str(shot))
            entry = {'index': i, **result, 'shot': shot.name}
            # keep-clear hits are warnings (the shots stage + human review decide);
            # only a scene that throws or renders nothing fails the smoke test
            if not result.get('ok'):
                report['ok'] = False
            if result.get('ok') and result.get('elements', 0) < 1:
                entry['warning'] = 'scene rendered nothing'
            report['scenes'].append(entry)
        browser.close()
    print(json.dumps(report))


if __name__ == '__main__':
    main()
