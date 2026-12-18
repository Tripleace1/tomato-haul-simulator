#!/usr/bin/env python3
"""Inline src/engine.js into src/index.template.html -> index.html (single self-contained page)."""
from pathlib import Path
root = Path(__file__).parent
tpl = (root / "src/index.template.html").read_text(encoding="utf-8")
eng = (root / "src/engine.js").read_text(encoding="utf-8")
eng = eng.replace("if(typeof module!=='undefined') module.exports = ENGINE;", "")
sc = (root / "src/scene3d.js").read_text(encoding="utf-8")
(root / "index.html").write_text(tpl.replace("/*ENGINE*/", eng).replace("/*SCENE3D*/", sc), encoding="utf-8")
print("Built index.html")
