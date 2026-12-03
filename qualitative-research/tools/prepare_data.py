"""Export the supplied workbook without changing record values or provenance."""
from pathlib import Path
from datetime import datetime, date, timedelta
import argparse, csv, io, json, shutil, zipfile
import openpyxl

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--workbook', type=Path, help='Replacement research workbook')
parser.add_argument('--output', type=Path, help='Website directory')
args = parser.parse_args()
DIST = args.output or (ROOT / 'dist' if (ROOT / 'dist').is_dir() else ROOT)
workbook_path = args.workbook or DIST / 'downloads/research-workbook.xlsx'
for directory in ['data', 'downloads', 'media', 'assets']:
    (DIST / directory).mkdir(parents=True, exist_ok=True)

def scalar(value):
    if isinstance(value, (date, datetime)):
        return value.isoformat()[:10]
    return value

def packed(columns, rows):
    return {'columns': columns, 'rows': rows}

def write_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(',', ':'), allow_nan=False), encoding='utf-8')

def write_csv(path, columns, rows):
    with path.open('w', encoding='utf-8-sig', newline='') as handle:
        writer = csv.writer(handle)
        writer.writerow(columns)
        writer.writerows(rows)

if workbook_path.resolve() != (DIST / 'downloads/research-workbook.xlsx').resolve():
    shutil.copyfile(workbook_path, DIST / 'downloads/research-workbook.xlsx')
book = openpyxl.load_workbook(workbook_path, read_only=True, data_only=True)
names = {'Windows': 'observation-windows', 'Journeys': 'customer-journeys', 'Focus groups': 'focus-group-sessions', 'FG responses': 'coded-responses', 'Word associations': 'word-associations', 'Ladder chains': 'ladder-chains', 'Reviews': 'review-summaries'}
tables, inventory = {}, []
for name, slug in names.items():
    values = list(book[name].values)
    columns = list(values[0])
    rows = [[scalar(value) for value in row] for row in values[1:] if any(value is not None for value in row)]
    tables[slug] = packed(columns, rows)
    write_csv(DIST / f'downloads/source-{slug}.csv', columns, rows)
    inventory.append({'title': name, 'records': len(rows), 'file': f'downloads/source-{slug}.csv'})
for sheet, filename in [('Dictionary', 'source-codebook.csv'), ('Issues', 'source-quality-issues.csv')]:
    values = list(book[sheet].values)
    rows = [[scalar(v) for v in row] for row in values[1:] if row[0] in names]
    write_csv(DIST / 'downloads' / filename, values[0], rows)

write_json(DIST / 'data/observations.json', {key: tables[key] for key in ['observation-windows', 'customer-journeys']})
write_json(DIST / 'data/conversations.json', {key: tables[key] for key in ['focus-group-sessions', 'coded-responses', 'word-associations', 'ladder-chains', 'review-summaries']})
guide = json.loads((DIST / 'data/discussion-guide.json').read_text())
write_json(DIST / 'data/discussion-guide.json', guide)
source_notes = '''CAFÉ DE CORAL — SUPPLIED QUALITATIVE RECORDS

Source: Cafe_de_Coral_Merged_Cleaned.xlsx supplied by the project team.
This export preserves original record values, identifiers and quality flags. Collection has not been independently verified. The source workbook labels its origin USER_CONFIRMED_REAL; this is a source declaration, not independent authentication.

Observation locations in dataset B are catchment areas: OFF = Admiralty, COMM = Mong Kok, RES = Tsuen Wan, MIX = Sha Tin. Specific branch addresses were not supplied. Source venue_type labels, including hypothetical-location wording, are retained in downloads. Do not equate these records with the four named branches in dataset A.

Window averages and individual-journey means are separate measures. Some differ; WINDOW_AVERAGE_DIFFERS flags are retained. Do not replace one measure with the other. Total experience can include stages beyond queue and pickup.

The source quality-check cutoff was 2026-11-30. DATE_AFTER_AS_OF and other original flags have not been recalculated against the website date. Missing values remain blank. No record is silently excluded.

Focus-group response summaries and online-review summaries are paraphrases, not verbatim transcripts. Ladder chains are illustrative analyst interpretations, not participant quotations. The session inventory is a workbook inventory; it does not independently confirm sessions or attendance. Session/source status fields are retained.

The uploaded audio and the written discussion guide are presented separately from the workbook records. The guide is not an audio-aligned transcript. The original guide files are provided unchanged. No additional research participants or findings are inferred from the recording.

'''
(DIST / 'downloads/source-notes.txt').write_text(source_notes, encoding='utf-8')
with zipfile.ZipFile(DIST / 'downloads/source-qualitative-data.zip', 'w', zipfile.ZIP_DEFLATED) as archive:
    for path in sorted((DIST / 'downloads').glob('source-*')):
        if path.suffix != '.zip':
            archive.write(path, path.name)
with zipfile.ZipFile(DIST / 'downloads/store-observation-records.zip', 'w', zipfile.ZIP_DEFLATED) as archive:
    for name in ['source-observation-windows.csv', 'source-customer-journeys.csv', 'source-notes.txt']:
        archive.write(DIST / 'downloads' / name, name)

with zipfile.ZipFile(DIST / 'downloads/complete-project-data.zip', 'w', zipfile.ZIP_DEFLATED) as archive:
    for sheet in book:
        values = [[scalar(value) for value in row] for row in sheet.values]
        buffer = io.StringIO(newline='')
        writer = csv.writer(buffer)
        writer.writerows(values)
        archive.writestr(sheet.title.lower().replace(' ', '-') + '.csv', '\ufeff' + buffer.getvalue())
    archive.write(DIST / 'downloads/source-notes.txt', 'source-notes.txt')

manifest = {
    'title': 'Café de Coral | Qualitative Research', 'updated': '2026-12-03',
    'recording': {'file': 'media/focus-group-recording.m4a', 'duration_seconds': 687.168, 'bytes': 11326447},
    'photos': [{'file': f'media/fieldwork-{n}.webp', 'caption': f'Team-supplied fieldwork photo {n}'} for n in range(1, 5)],
    'video': None, 'source_tables': inventory, 'workbook_sheets': book.sheetnames, 'full_workbook': 'downloads/research-workbook.xlsx',
    'guide_sections': len(guide['sections']), 'guide_turns': sum(len(s['turns']) for s in guide['sections'])
}
write_json(DIST / 'data/project.json', manifest)
print(json.dumps({'source_tables': inventory, 'script_turns': manifest['guide_turns'], 'files': sum(p.is_file() for p in DIST.rglob('*'))}))
