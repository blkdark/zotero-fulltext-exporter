# FullText Exporter (Zotero 7–10 Plugin)

A native Zotero plugin to export extracted PDF text (`.zotero-ft-cache`) as Markdown (`.md` or any custom extension) with customizable destination folders, filename templates, YAML frontmatter, and recursive folder tag syncing.

## Features

- **Multiple destination folders**: manage one or more export folders (e.g., Obsidian, project folders, archives) with a default folder (`★`) and optional per-folder subfolder template (e.g., `{{year}}/{{collection}}`).
- **Quick context menu** when right-clicking one or more items (and optionally directly on PDF attachments):
  - **Export fullText → \<Default Folder\>** for one-click export.
  - **Export fullText to…** listing all saved folders, **Choose folder…** for one-off exports, and a shortcut to settings.
- **Flexible filename templates with live preview**:
  - **Prefix**, **filename template**, **suffix**, and **extension**.
  - **Quick presets** and **clickable token chips** to insert fields into the active input.
  - **Sanitization rules**: whitespace handling (`_`, `-`, keep, or remove), case transform, diacritic stripping, max length, and separator collapsing.
- **Customizable YAML frontmatter**:
  - Choose individually from **24 fields** (title, citationKey with or without `@`, authors, year, date, publication, volume, issue, pages, publisher, DOI, URL, ISBN, ISSN, item type, language, collections, tags, abstract, Zotero keys, `zotero://select` and `zotero://open-pdf` links, and export timestamp).
  - Configurable format for **authors** (YAML list or plain text; full name, `Last, First`, or last name only) and **tags** (multiline YAML list or inline list).
  - **Extra custom YAML properties** (multiline, supporting `{{field}}` tokens), **optional heading/text** after YAML, and a **live YAML preview**.
- **Scan Markdown folders & tag in Zotero** (independent folder list):
  - Configure one or more **folders to scan** separately from your export destination folders.
  - Scans recursively across subfolders and matches files by **filename** (enabled by default) and/or **YAML frontmatter** (disabled by default).
  - **Dry-run preview** showing matched, already tagged, to-tag, to-remove, and unmatched files.
  - Applies your chosen Zotero tag and **removes it from items that no longer have a matching file** (enabled by default, with a safety guard if none of the scan folders are accessible).
  - Optional automatic tagging during export.
  - Quick shortcut under **Tools → Scan .md folders and sync tag (FullText)**.
- **Auto-detection & extras**:
  - Automatically detects Zotero's `storage` directory and `.zotero-ft-cache` (with optional custom storage path).
  - Reads `citationKey` from **Better BibTeX**, native Zotero field, or `Extra`, with configurable fallback (`skip`, `itemKey`, or `short title`).
  - Configurable clipboard copy, collision handling (`overwrite`, `_2`, `_attachmentKey`, or `skip`), and optional auto-indexing when `.zotero-ft-cache` is missing.

## Installation

1. Download `zotero-fulltext-exporter.xpi` from the [latest release](https://github.com/blkdark/zotero-fulltext-exporter/releases/latest) (or build it locally with `.\build.ps1`).
2. In Zotero, open **Tools → Plugins**.
3. Click the gear icon → **Install Plugin From File…**.
4. Select `zotero-fulltext-exporter.xpi`.
5. Open **Edit → Settings → FullText Exporter** (or **Tools → Configure FullText Exporter…**) to configure your destination folders, templates, YAML options, and scan folders.

Future updates are checked automatically via `updates.json`.

## Available Template Fields

### Identifiers
| Token | Description | Example |
|---|---|---|
| `{{citationKey}}` | Citation key (Better BibTeX or native Zotero field) | `garcia2024learning` |
| `{{itemKey}}` / `{{parentKey}}` | Internal Zotero parent item key | `AB12CD34` |
| `{{attachmentKey}}` | Internal Zotero PDF attachment key | `WX56YZ78` |
| `{{doi}}` | Item DOI | `10.1000/xyz123` |
| `{{isbn}}` | ISBN | `9780123456789` |
| `{{issn}}` | ISSN | `1234-5678` |

### Authorship
| Token | Description | Example |
|---|---|---|
| `{{firstAuthor}}` | Last name of the first author / creator | `Garcia` |
| `{{authors}}` | Last names of up to 3 authors | `Garcia Lopez Perez` |
| `{{authorsEtAl}}` | `Last`, `Last1 and Last2`, or `Last1 et al` | `Garcia et al` |

### Dates
| Token | Description | Example |
|---|---|---|
| `{{year}}` | Publication year (4 digits) | `2024` |
| `{{date}}` | Publication date (`YYYY-MM-DD`) | `2024-05-14` |
| `{{exportDate}}` | Export date (`YYYY-MM-DD`) | `2026-12-27` |
| `{{exportTimestamp}}` | Export date and time | `2026-12-27_180500` |

### Title & Publication
| Token | Description | Example |
|---|---|---|
| `{{title}}` | Full item title | `Deep Learning for Systematic Literature Reviews` |
| `{{shortTitle}}` | Short title (or full title if empty) | `Deep Learning Reviews` |
| `{{publicationTitle}}` / `{{journal}}` | Journal, book, or conference title | `Journal of Information Science` |
| `{{journalAbbreviation}}` | Journal abbreviation | `J Inf Sci` |
| `{{volume}}` | Volume | `50` |
| `{{issue}}` | Issue number | `3` |
| `{{pages}}` | Page range | `120-145` |
| `{{publisher}}` | Publisher or institution | `Academic Press` |
| `{{edition}}` | Edition | `2` |
| `{{language}}` | Item language | `en` |

### Zotero Organization & PDF Attachment
| Token | Description | Example |
|---|---|---|
| `{{itemType}}` | Item type | `journalArticle` |
| `{{collection}}` | Selected collection or first item collection | `Machine Learning` |
| `{{tags}}` | Tags (up to 5) | `NLP review` |
| `{{libraryName}}` | Library name | `My Library` |
| `{{attachmentTitle}}` | PDF attachment title without extension | `Garcia et al. - 2024 - Deep Learning` |
| `{{attachmentFilename}}` | Original PDF filename without extension | `garcia_2024_final` |
| `{{index}}` | PDF index within the item (`1`, `2`, …) | `1` |

### Optional Modifiers
- `{{title:40}}` → truncate to 40 characters.
- `{{title|lower}}` / `{{firstAuthor|upper}}` → lowercase or uppercase.
- `{{title|ascii}}` → strip diacritics from that field.
- `{{title:30|slug}}` → slug format (`deep-learning-for-systematic`).

## Building a New Version

1. Update `"version"` in `manifest.json` and add the new entry in `updates.json`.
2. Run `.\build.ps1` to regenerate `dist\zotero-fulltext-exporter.xpi`.
3. Create a GitHub release tagged `vX.Y.Z` and attach `dist\zotero-fulltext-exporter.xpi`.

## License

MIT — see [LICENSE](LICENSE).
