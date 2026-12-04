"""Bundle a strawpage into ONE self-contained HTML file for Tumblr.

Tumblr custom pages can't see ../style.css or ../img/, so this:
  - inlines style.css + the page's own stylesheet into a <style> tag
  - shrinks every image the page uses and embeds it as a data: URI
  - drops css images whose rules the page never uses (so the file stays small)

Run it from anywhere, after editing:
    uv run --no-project --with pillow python straw/build_tumblr.py              (index.html   -> tumblr.html)
    uv run --no-project --with pillow python straw/build_tumblr.py compact.html (compact.html -> tumblr-compact.html)
Then paste the output file's whole contents into a Tumblr custom page.
"""

import base64
import io
import re
import sys
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
SITE = HERE.parent
MAX_W = 400        # px; ink drawings survive being a little soft
QUALITY = 62
# faded background textures don't need detail
SMALLER = {"grunge.jpg": 320, "clockwork.jpg": 320}


def embed(path: Path) -> str:
    im = Image.open(path)
    # everything is shown greyscale anyway; one channel = much smaller file
    im = im.convert("L")
    max_w = SMALLER.get(path.name, MAX_W)
    if im.width > max_w:
        im = im.resize((max_w, round(im.height * max_w / im.width)), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, "JPEG", quality=QUALITY, optimize=True, progressive=True)
    return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()


def main() -> None:
    page = sys.argv[1] if len(sys.argv) > 1 else "index.html"
    html = (HERE / page).read_text(encoding="utf-8")

    # the page's own stylesheet: the <link> that isn't ../style.css
    own = re.search(r'<link rel="stylesheet" href="([\w.-]+\.css)">', html)
    css = (SITE / "style.css").read_text(encoding="utf-8")
    if own:
        css += "\n" + (HERE / own.group(1)).read_text(encoding="utf-8")

    cache: dict[Path, str] = {}

    def data_uri(path: Path) -> str:
        if path not in cache:
            cache[path] = embed(path)
        return cache[path]

    # editing notes are for you, not for tumblr
    html = re.sub(r"<!--.*?-->\s*", "", html, flags=re.S)
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)

    # images in the html: src="../img/x.jpg"
    def html_src(m: re.Match) -> str:
        path = (HERE / m.group(1)).resolve()
        if not path.is_file():
            print(f"  ! missing image, left as-is: {m.group(1)}")
            return m.group(0)
        return f'src="{data_uri(path)}"'
    html = re.sub(r'src="(\.\./img/[^"]+)"', html_src, html)

    # images in the css: keep one only if its rule targets body/html or a class this page uses.
    # each kept image is embedded once as a css variable, then referenced by var()
    used = set()
    for attr in re.findall(r'class="([^"]+)"', html):
        used.update(attr.split())
    css_vars: dict[str, str] = {}

    def css_url(m: re.Match) -> str:
        name = Path(m.group(1)).name
        var = "--img-" + Path(name).stem
        css_vars[var] = f'url("{data_uri(SITE / "img" / name)}")'
        return f"var({var})"

    def css_rule(m: re.Match) -> str:
        selector, body = m.group(1), m.group(2)
        if "url(" not in body:
            return m.group(0)
        wanted = re.search(r"\b(body|html)\b", selector) or any(c in used for c in re.findall(r"\.([\w-]+)", selector))
        if wanted:
            body = re.sub(r'url\("([^"]*img/[^"]+)"\)', css_url, body)
        else:
            body = re.sub(r'url\("[^"]*"\)', "none", body)
        return f"{selector}{{{body}}}"
    css = re.sub(r"([^{}]+)\{([^{}]*)\}", css_rule, css)
    css = ":root {\n" + "".join(f"  {k}: {v};\n" for k, v in css_vars.items()) + "}\n" + css

    # swap the stylesheet links for the inlined css
    html = re.sub(r'\s*<link rel="stylesheet" href="\.\./style\.css">', "", html)
    if own:
        html = html.replace(own.group(0), f"<style>\n{css}\n</style>")

    out = HERE / ("tumblr.html" if page == "index.html" else f"tumblr-{Path(page).stem}.html")
    out.write_text(html, encoding="utf-8")
    print(f"wrote {out}  ({out.stat().st_size / 1024:.0f} KB, {len(cache)} images embedded)")


if __name__ == "__main__":
    main()
