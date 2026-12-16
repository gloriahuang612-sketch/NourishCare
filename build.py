"""Build the standalone app and self-contained Skill from one synthetic snapshot."""
import base64
import csv
import json
from pathlib import Path
import shutil
import subprocess

ROOT = Path(__file__).resolve().parent
SRC = ROOT / 'src'
SKILL = ROOT / 'skills' / 'nourishcare-review'


def parse(name, header):
    with (ROOT / 'data' / name).open(encoding='utf-8-sig', newline='') as f:
        reader = csv.reader(f, strict=True)
        fields = header.split()
        if next(reader, None) != fields:
            raise ValueError(f'Unexpected header in {name}')
        rows = list(reader)
        if any(len(row) != len(fields) for row in rows):
            raise ValueError(f'Invalid field count in {name}')
        return rows


def snapshot():
    data = dict(
        foods=parse('foods.csv', 'code food protein_g_100g kcal_100g'),
        rows=parse('synthetic.csv', 'resident date meal code served_g eaten_fraction'),
    )
    return json.dumps(data, separators=(',', ':')).replace('<', r'\u003c')


def bundle_skill(raw):
    # Validate with the exact same code that runs when the HTML file opens.
    script = """
    const nc = require('./src/engine');
    const {food,trays} = nc.read(JSON.parse(require('fs').readFileSync(0,'utf8')));
    const menu = [...nc.mains,...nc.sides].map((code,i) => ({
        code, grams:nc.weights[Math.max(0,i-1)], per100:food.get(code).p
    }));
    const rows = trays.map(t=>[t.id,t.date,t.items[0].code,...t.items.map(a=>a?.value)]);
    process.stdout.write(JSON.stringify({menu,rows}));
    """
    checked = subprocess.run(['node', '-e', script], input=raw, text=True, cwd=ROOT,
                             capture_output=True)
    if checked.returncode:
        raise ValueError(checked.stderr)
    result = json.loads(checked.stdout)
    assets = SKILL / 'assets'
    with (assets / 'lunches.csv').open('w', newline='', encoding='utf-8') as f:
        writer = csv.writer(f, lineterminator='\n')
        writer.writerow(['resident', 'date', 'main_code', 'main_eaten', 'rice_eaten', 'broccoli_eaten'])
        writer.writerows(result['rows'])
    (assets / 'menu.json').write_text(json.dumps(result['menu'], indent=2)+'\n', encoding='utf-8')
    shutil.copyfile(SRC / 'engine.js', SKILL / 'scripts' / 'engine.js')
    shutil.copyfile(ROOT / 'LICENSE', SKILL / 'LICENSE')


def build_html(raw):
    def load(name):
        return (SRC / name).read_text(encoding='utf-8')

    fonts = []
    for font in sorted((SRC / 'fonts').glob('*.woff2')):
        name = 'Newsreader' if 'newsreader' in font.name else 'DM Sans'
        style = 'italic' if 'italic' in font.name else 'normal'
        encoded = base64.b64encode(font.read_bytes()).decode('ascii')
        fonts.append(f"@font-face{{font-family:'{name}';font-style:{style};font-weight:300 800;"
                     f"src:url(data:font/woff2;base64,{encoded}) format('woff2')}}")
    html = load('shell.html').replace('/*CSS*/', ''.join(fonts) + load('style.css')+'\n'+load('reports.css'))
    html = html.replace('/*JS*/', load('engine.js')+'\nconst snapshot='+raw+';\n'+load('insights.js')+'\n'+load('reports.js')+'\n'+load('ui.js'))
    notices = '\n'.join(f.read_text(encoding='utf-8').replace('--','—')
                        for f in sorted((SRC / 'fonts').glob('*.txt')))
    html = html.replace('<!--OFL-->', '<!--\n'+notices+'\n-->')
    (ROOT / 'app').mkdir(exist_ok=True)
    (ROOT / 'app/index.html').write_text(html, encoding='utf-8')


if __name__ == '__main__':
    raw = snapshot()
    bundle_skill(raw)
    build_html(raw)
    print('Built app/index.html and skills/nourishcare-review')
