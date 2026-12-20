"""Rend les icônes lucide (PNG noirs 72 px, teintés par tintColor) et le fond de l'application chauffeur.

Usage, depuis la racine du dépôt : python design/mobile-assets/render.py
Prérequis : Chrome, Pillow et websocket-client (pip install pillow websocket-client).
Écrit mobile-react-native/assets/icons/*.png et mobile-react-native/assets/backdrop.webp.
"""
import base64, io, json, os, subprocess, tempfile, time, urllib.request, pathlib
import websocket
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "mobile-react-native/assets"
(OUT / "icons").mkdir(parents=True, exist_ok=True)
CH = os.environ.get("CHROME", r"C:/Program Files/Google/Chrome/Application/chrome.exe")
PORT = 9335
proc = subprocess.Popen([CH, "--headless=new", f"--remote-debugging-port={PORT}", f"--user-data-dir={tempfile.mkdtemp()}", "about:blank"],
                        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
for _ in range(50):
    try:
        page = next(p for p in json.load(urllib.request.urlopen(f"http://127.0.0.1:{PORT}/json/list")) if p["type"] == "page"); break
    except Exception: time.sleep(0.2)
ws = websocket.create_connection(page["webSocketDebuggerUrl"], timeout=60, suppress_origin=True)
seq = 0
def cmd(m, **p):
    global seq; seq += 1; ws.send(json.dumps({"id": seq, "method": m, "params": p}))
    while True:
        r = json.loads(ws.recv())
        if r.get("id") == seq:
            if "error" in r: raise RuntimeError(r["error"])
            return r.get("result", {})
cmd("Page.enable")
cmd("Emulation.setDefaultBackgroundColorOverride", color={"r": 0, "g": 0, "b": 0, "a": 0})
def render(html, w, h, scale=1):
    cmd("Emulation.setDeviceMetricsOverride", width=w, height=h, deviceScaleFactor=scale, mobile=False)
    frame = cmd("Page.getFrameTree")["frameTree"]["frame"]["id"]
    cmd("Page.setDocumentContent", frameId=frame, html=html); time.sleep(0.3)
    return Image.open(io.BytesIO(base64.b64decode(cmd("Page.captureScreenshot", format="png")["data"])))
icons = {
  "send": '<path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/>',
  "search": '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  "chevron-down": '<path d="m6 9 6 6 6-6"/>',
  "chevron-left": '<path d="m15 18-6-6 6-6"/>',
  "check": '<path d="M20 6 9 17l-5-5"/>',
  "book": '<path d="M12 7v14M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
  "refresh": '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8M21 3v5h-5M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16M8 16H3v5"/>',
  "logout": '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  "truck": '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2M15 18H9M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35a1 1 0 0 0-.78-.38H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
  "alert": '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3M12 9v4M12 17h.01"/>',
  "x": '<path d="M18 6 6 18M6 6l12 12"/>',
}
for name, d in icons.items():
    html = f'<html><body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">{d}</svg></body></html>'
    render(html, 72, 72).save(OUT / "icons" / f"{name}.png", optimize=True)
svg = (ROOT / "backend-dotnet/ColdChain.Api/wwwroot/exploitation/assets/backdrop.svg").read_text(encoding="utf-8")
uri = "data:image/svg+xml;base64," + base64.b64encode(svg.encode()).decode()
html = f'''<html><body style="margin:0;width:540px;height:1080px;background:
  url({uri}) 72% center / cover no-repeat,
  radial-gradient(70% 40% at 100% 0%, rgba(61,220,151,.18), rgba(61,220,151,0) 72%),
  radial-gradient(70% 40% at 0% 100%, rgba(11,22,64,.09), rgba(11,22,64,0) 72%), #E4ECF2"></body></html>'''
render(html, 540, 1080, 2).convert("RGB").save(OUT / "backdrop.webp", quality=82)
print(sorted(p.name for p in (OUT / "icons").iterdir()), (OUT / "backdrop.webp").stat().st_size)
ws.close(); proc.terminate()
