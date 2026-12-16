"""Pack the offline edition using only the Python standard library."""
from base64 import b64encode
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import re

root = Path(__file__).resolve().parent

def inline(match):
    path = root / match[0]
    mime = {'.mp3':'audio/mpeg','.webp':'image/webp','.woff2':'font/woff2','.svg':'image/svg+xml'}[path.suffix]
    return f'data:{mime};base64,' + b64encode(path.read_bytes()).decode()

html = (root / 'index.html').read_text()
css = (root / 'style.css').read_text()
js = (root / 'game.js').read_text()
for script in ("special.js","raid.js", "combat.js", "waves.js", "costumes.js", "crossroads.js", "guardians.js","heroes.js", "pilgrimage.js", "spirits.js", "motion.js", "interface.js", "soundtrack.js", "magic.js"):
    html = html.replace(f'<script src="{script}"></script>', '<script>'+(root / script).read_text()+'</script>')
html = html.replace('<link rel="stylesheet" href="style.css">', '<style>'+css+'</style>')
html = html.replace('<script src="game.js"></script>', '<script>'+js+'</script>')
html = html.replace('<script src="journey.js"></script>', '<script>'+(root / 'journey.js').read_text()+'</script>')
# Classic scripts share one global scope. A later function can silently override a boss attack.
functions = set()
for name in re.findall(r'^(?:async )?function (\w+)\(', html, re.MULTILINE):
    if name in functions:
        raise ValueError(f'Duplicate global function: {name}')
    functions.add(name)

html = re.sub(r'music/[^/\s\"]+\.mp3|art/[\w-]+\.(?:webp|woff2|svg)',inline,html)
html += '\n<!-- Montserrat license\n' + (root / 'art/OFL.txt').read_text() + '\n-->'
(root / 'dist').mkdir(exist_ok=True)
(root / 'dist/ronin.html').write_text(html)

# Browser upload for itch.io, with the same tested build at the archive root.
with ZipFile(root / 'dist/ronin-itch.zip', 'w', compression=ZIP_DEFLATED) as archive:
    archive.writestr(ZipInfo('index.html'), html.encode('utf-8'), compress_type=ZIP_DEFLATED)
