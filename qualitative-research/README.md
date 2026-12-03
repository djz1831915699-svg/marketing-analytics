# Café de Coral qualitative research website

A standalone, dependency-free website for the MARK5310 project. It contains the supplied observation records, qualitative tables, full discussion guide, four photographs and the uploaded recording. The complete original workbook and all 25 sheets are downloadable. No extra observation records have been created.

The public page is `https://djz1831915699-svg.github.io/marketing-analytics/qualitative-research/`.

## Files

- `index.html`, `assets/style.css`, `assets/app.js`: page and browser interactions.
- `data/observations.json`: compact observation tables used by the viewer.
- `data/conversations.json`: discussion, word association, ladder and review tables.
- `data/discussion-guide.json`: the written guide, separate from the recording.
- `media/`: original uploaded audio and photographs.
- `downloads/research-workbook.xlsx`: unchanged uploaded workbook.
- `downloads/`: original guide documents, CSV exports and ZIP packages.

In the development checkout, the deployable files are under `dist/`. On GitHub Pages, their contents are placed directly under `qualitative-research/`.

## Replace the data

Keep the workbook sheet names and column headings. With Python and `openpyxl` installed, run:

```sh
python tools/prepare_data.py --workbook /path/to/replacement.xlsx
```

The exporter copies the replacement workbook and updates the JSON, CSV and ZIP files. Existing media and the guide remain unchanged. Commit the changed files to the same GitHub directory to publish them. If record counts or collection dates change, update the static copy in `index.html` and the explanatory text in `assets/app.js` to match.

## Data interpretation

Uploaded record values and original quality flags are retained. Catchment areas are distinct from confirmed branch addresses. Window averages and individual-journey averages are separate measures. Text summaries are paraphrases; illustrative ladder chains are not participant quotations. The guide is not an audio-aligned transcript. See `downloads/source-notes.txt` for source details.

The viewer uses local assets without sign-in, external fonts, analytics or a backend. No new respondent data are collected.
