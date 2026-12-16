#!/usr/bin/env python3
"""Run a local, aggregate-only comparison on simulated lunch observations."""
import argparse
import csv
import datetime as dt
import json
from pathlib import Path
import re
import subprocess

HERE = Path(__file__).resolve().parent
HEADER = 'resident date main_code main_eaten rice_eaten broccoli_eaten'.split()
SAMPLE = HERE.parent / 'assets' / 'lunches.csv'


def fraction(text, line):
    if text == '':
        return None
    if not re.fullmatch(r'0(?:\.[0-9]+)?|1(?:\.0+)?|\.[0-9]+', text):
        raise ValueError(f'Line {line}: use a fraction from 0 to 1 or an empty cell.')
    return float(text)


def read_schedule(args):
    custom = args.csv is not None
    opts = (args.residents, args.start, args.days)
    if custom and None in opts:
        raise ValueError('Custom CSV requires --residents N --start YYYY-MM-DD --days N.')
    if not custom and any(x is not None for x in opts):
        raise ValueError('Schedule options require --csv.')
    count, start, days = opts if custom else (50, dt.date(2026, 11, 1), 7)
    if not 1 <= count <= 999 or not 1 <= days <= 31:
        raise ValueError('Choose 1–999 residents and 1–31 consecutive days.')
    roster = {f'R{i:02d}' for i in range(1, count+1)}
    dates = [(start+dt.timedelta(days=i)).isoformat() for i in range(days)]
    if args.example and (args.example not in roster or days < 2):
        raise ValueError('An example needs a scheduled resident and at least two dates.')
    rows = {}
    with (args.csv if custom else SAMPLE).open(encoding='utf-8-sig', newline='') as stream:
        reader = csv.reader(stream, strict=True)
        if next(reader, None) != HEADER:
            raise ValueError('Header must be '+','.join(HEADER))
        for fields in reader:
            line = reader.line_num
            if len(fields) != len(HEADER):
                raise ValueError(f'Line {line}: expected six columns.')
            resident, date, code, *values = fields
            key = date, resident
            if resident not in roster or date not in dates:
                raise ValueError(f'Line {line}: unexpected resident or date.')
            if key in rows:
                raise ValueError(f'Line {line}: duplicate tray.')
            if code not in ('18-323','16-373'):
                raise ValueError(f'Line {line}: missing or unsupported main.')
            rows[key] = [resident,date,code,*(fraction(v,line) for v in values)]
    if len(rows) != count*days:
        raise ValueError('Schedule incomplete. Include every planned tray, even if its observations are blank.')
    if args.example:
        return [rows[(date,args.example)] for date in dates[:2]]
    return [rows[key] for key in sorted(rows)]


def markdown(report):
    lines = ['# NourishCare | '+report['scope'], '',
             f"**{report['complete']} of {report['scheduled']}** lunches complete. "
             f"{report['incomplete']} to check. {report['uneatenMains']} mains recorded at zero.",
             '', '| Main | Complete | More needed |', '| --- | ---: | ---: |']
    for c in report['coverage']:
        need = c['needed'] if c['total'] else 'No trays scheduled'
        lines.append(f"| {c['dish']} | {c['complete']}/{c['total']} | {need} |")
    if report['status'] == 'withheld':
        rule = ('The example needs one complete tray of each main.' if report['scope'] != 'Whole schedule'
                else 'Each main needs at least 70% complete records and a non-empty schedule.')
        lines += ['', '**Comparison withheld.** '+rule, 'Check existing observations. Leave unknown portions blank.']
    else:
        comp = report['comparison']
        lines += ['', f"**{comp['fixedAt25']} at ±25 percentage points.**",
                  '', '| Main | Mean served (g) | Mean estimated (g) | Range at ±25 (g) |',
                  '| --- | ---: | ---: | ---: |']
        for dish in comp['means']:
            lines.append(f"| {dish['dish']} | {dish['servedG']:.3f} | {dish['estimatedG']:.3f} | "
                         f"{dish['lowerAt25G']:.3f}–{dish['upperAt25G']:.3f} |")
        tie = comp['firstTiePoints']
        lines += ['', 'No tie is reachable.' if tie is None else f'First possible tie at ±{tie:.2f} percentage points.', '']
        for scenario in comp['scenarios']:
            lines.append(f"- ±{scenario['points']} points. {scenario['outcome']}.")
        lines += ['', 'Only main portions vary. Side estimates stay fixed. These ranges are hypothetical.']
    if report['gapSample']:
        lines += ['', '## Missing observations (sample)', '']
        for row in report['gapSample']:
            lines.append(f"- {row['date']} · {row['resident']} · "+', '.join(row['missing']))
    return '\n'.join(lines+['', 'Synthetic records · CoFID 2021 · For discussion only.'])


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument('--csv', type=Path, help='One row per scheduled fictional lunch')
    parser.add_argument('--start', type=dt.date.fromisoformat)
    parser.add_argument('--days', type=int)
    parser.add_argument('--residents', type=int)
    parser.add_argument('--example', metavar='R01', help='Compare one resident on the first two days')
    parser.add_argument('--points', nargs='+', type=int, default=[0,17,18,25])
    parser.add_argument('--gaps', type=int, default=0, help='List up to 20 missing observations')
    parser.add_argument('--json', action='store_true', help='Return structured data')
    args = parser.parse_args()
    if not 0 <= args.gaps <= 20 or not all(0 <= v <= 25 for v in args.points):
        parser.error('Use 0–20 gaps and 0–25 percentage points.')
    try:
        rows = read_schedule(args)
        payload = dict(rows=rows, example=args.example, points=args.points, limit=args.gaps)
        result = subprocess.run(['node', str(HERE/'analyse.cjs')], input=json.dumps(payload),
                                text=True, capture_output=True, check=True)
        report = json.loads(result.stdout)
    except (OSError, OverflowError, ValueError, csv.Error) as exc:
        parser.error(str(exc))
    except subprocess.CalledProcessError:
        parser.error('Analysis failed. Check the Node.js installation and bundled engine and menu.')
    print(json.dumps(report, indent=2, ensure_ascii=False) if args.json else markdown(report))


if __name__ == '__main__':
    main()
