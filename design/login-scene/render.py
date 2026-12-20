"""Rend la scène 3D de connexion en WebP transparent pour le back-office.

Usage (depuis la racine du dépôt) :
    python design/login-scene/render.py
    python design/login-scene/render.py --cam 10,3.4,11 --look -2.2,1.6,-6 --fov 27

Prérequis : Google Chrome ou Microsoft Edge, Pillow (pip install pillow) et un accès réseau
(three.js et la police Inter sont chargés depuis jsDelivr et Google Fonts).
Le script affiche la ligne d'horizon : à reporter dans le SVG de index.html si la caméra change.
"""
import argparse
import functools
import http.server
import re
import subprocess
import tempfile
import threading
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[1]
DEFAULT_OUT = REPO / "backend-dotnet/ColdChain.Api/wwwroot/exploitation/assets/route-truck-3d.webp"
BROWSERS = [
    Path(r"C:/Program Files/Google/Chrome/Application/chrome.exe"),
    Path(r"C:/Program Files (x86)/Google/Chrome/Application/chrome.exe"),
    Path(r"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"),
    Path("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"),
    Path("/usr/bin/google-chrome"),
]


def browser() -> str:
    for candidate in BROWSERS:
        if candidate.exists():
            return str(candidate)
    raise SystemExit("Chrome ou Edge introuvable.")


def serve() -> tuple[http.server.ThreadingHTTPServer, int]:
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *args):
            pass

    handler = functools.partial(Quiet, directory=str(HERE))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, server.server_address[1]


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--cam", default="10,3.4,11")
    parser.add_argument("--look", default="-2.2,1.6,-6")
    parser.add_argument("--fov", default="27")
    parser.add_argument("--width", type=int, default=1600)
    parser.add_argument("--height", type=int, default=720)
    parser.add_argument("--scale", type=int, default=2, help="densité de rendu (2 = net sur écran Retina)")
    parser.add_argument("--out-width", type=int, default=2400)
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    parser.add_argument("--png", type=Path, help="copie PNG optionnelle pour vérifier le rendu")
    parser.add_argument("--no-road", action="store_true", help="camion seul, sans route ni décor")
    args = parser.parse_args()

    server, port = serve()
    query = f"w={args.width}&h={args.height}&cam={args.cam}&look={args.look}&fov={args.fov}"
    if args.no_road:
        query += "&road=0"
    url = f"http://127.0.0.1:{port}/scene.html?{query}"
    chrome = browser()
    with tempfile.TemporaryDirectory() as tmp:
        common = [
            chrome, "--headless=new", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
            f"--user-data-dir={tmp}", "--hide-scrollbars", "--virtual-time-budget=30000",
            # fenêtre plus grande que le canevas : la barre du navigateur sans tête réduit la zone utile
            f"--window-size={args.width + 100},{args.height + 180}",
        ]
        dom = subprocess.run(common + ["--dump-dom", url], capture_output=True, text=True, timeout=180).stdout
        horizon = re.search(r"horizon=([\d.]+)", dom)
        shot = Path(tmp) / "shot.png"
        subprocess.run(common + ["--default-background-color=00000000", f"--force-device-scale-factor={args.scale}",
                                 f"--screenshot={shot}", url], capture_output=True, timeout=180)
        image = Image.open(shot).crop((0, 0, args.width * args.scale, args.height * args.scale))
    server.shutdown()

    if args.png:
        image.save(args.png)
    out_height = round(args.out_width * args.height / args.width)
    image.resize((args.out_width, out_height), Image.LANCZOS).save(args.out, "WEBP", quality=84, method=6)
    print(f"Image : {args.out} ({args.out.stat().st_size // 1024} Ko)")
    if horizon:
        fraction = float(horizon.group(1))
        print(f"Horizon : {fraction:.4f} de la hauteur, soit y = {fraction * 360:.0f} dans le viewBox 800 x 360 du SVG")


if __name__ == "__main__":
    main()
