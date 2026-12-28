/* global Zotero, Services, Components, ChromeUtils, IOUtils, PathUtils */
"use strict";

var FullTextExporter = (function () {
  const PLUGIN_ID = "fulltext-exporter@zotero.local";
  const PREF_PREFIX = "extensions.zotero.fulltext-exporter.";

  const TEMPLATE_FIELDS = [
    // Identifiers
    { group: "Identifiers", token: "citationKey", desc: "Citation key (Better BibTeX or native Zotero field)", sample: "garcia2024learning" },
    { group: "Identifiers", token: "itemKey", desc: "Internal Zotero item key", sample: "AB12CD34" },
    { group: "Identifiers", token: "parentKey", desc: "Alias for itemKey", sample: "AB12CD34" },
    { group: "Identifiers", token: "attachmentKey", desc: "Internal Zotero PDF attachment key", sample: "WX56YZ78" },
    { group: "Identifiers", token: "doi", desc: "Item DOI", sample: "10.1000/xyz123" },
    { group: "Identifiers", token: "isbn", desc: "ISBN", sample: "9780123456789" },
    { group: "Identifiers", token: "issn", desc: "ISSN", sample: "1234-5678" },

    // Authorship
    { group: "Authorship", token: "firstAuthor", desc: "Last name of the first author / creator", sample: "Garcia" },
    { group: "Authorship", token: "authors", desc: "Last names of up to 3 authors", sample: "Garcia Lopez Perez" },
    { group: "Authorship", token: "authorsEtAl", desc: "Last, Last1 and Last2, or Last1 et al", sample: "Garcia et al" },

    // Dates
    { group: "Dates", token: "year", desc: "Publication year (4 digits)", sample: "2024" },
    { group: "Dates", token: "date", desc: "Publication date (YYYY-MM-DD)", sample: "2024-05-14" },
    { group: "Dates", token: "exportDate", desc: "Current export date (YYYY-MM-DD)", sample: "2026-12-27" },
    { group: "Dates", token: "exportTimestamp", desc: "Export date and time (YYYY-MM-DD_HHmmss)", sample: "2026-12-27_180500" },

    // Title & publication
    { group: "Title & publication", token: "title", desc: "Full item title", sample: "Deep Learning for Systematic Literature Reviews" },
    { group: "Title & publication", token: "shortTitle", desc: "Short title (or full title if empty)", sample: "Deep Learning Reviews" },
    { group: "Title & publication", token: "publicationTitle", desc: "Journal, book, or conference title", sample: "Journal of Information Science" },
    { group: "Title & publication", token: "journal", desc: "Alias for publicationTitle", sample: "Journal of Information Science" },
    { group: "Title & publication", token: "journalAbbreviation", desc: "Journal abbreviation", sample: "J Inf Sci" },
    { group: "Title & publication", token: "volume", desc: "Volume", sample: "50" },
    { group: "Title & publication", token: "issue", desc: "Issue number", sample: "3" },
    { group: "Title & publication", token: "pages", desc: "Page range", sample: "120-145" },
    { group: "Title & publication", token: "publisher", desc: "Publisher or institution", sample: "Academic Press" },
    { group: "Title & publication", token: "edition", desc: "Edition", sample: "2" },
    { group: "Title & publication", token: "language", desc: "Item language", sample: "en" },

    // Zotero organization
    { group: "Zotero organization", token: "itemType", desc: "Item type (journalArticle, book, etc.)", sample: "journalArticle" },
    { group: "Zotero organization", token: "collection", desc: "Selected collection or first item collection", sample: "Machine Learning" },
    { group: "Zotero organization", token: "tags", desc: "Item tags (up to 5)", sample: "NLP review" },
    { group: "Zotero organization", token: "libraryName", desc: "Library name", sample: "My Library" },

    // PDF attachment
    { group: "PDF attachment", token: "attachmentTitle", desc: "PDF attachment title without extension", sample: "Garcia et al. - 2024 - Deep Learning" },
    { group: "PDF attachment", token: "attachmentFilename", desc: "Original PDF filename without extension", sample: "garcia_2024_final" },
    { group: "PDF attachment", token: "index", desc: "PDF index within the item (1, 2, …)", sample: "1" },
  ];

  const YAML_FIELD_DEFS = [
    { key: "title", label: "Title (title)", default: true },
    { key: "citationKey", label: "Citation Key (citationKey)", default: true },
    { key: "authors", label: "Authors (authors)", default: true },
    { key: "year", label: "Year (year)", default: true },
    { key: "date", label: "Full date (date)", default: false },
    { key: "publicationTitle", label: "Publication / Journal", default: true },
    { key: "volume", label: "Volume (volume)", default: false },
    { key: "issue", label: "Issue (issue)", default: false },
    { key: "pages", label: "Pages (pages)", default: false },
    { key: "publisher", label: "Publisher (publisher)", default: false },
    { key: "doi", label: "DOI (doi)", default: true },
    { key: "url", label: "URL (url)", default: false },
    { key: "isbn", label: "ISBN (isbn)", default: false },
    { key: "issn", label: "ISSN (issn)", default: false },
    { key: "itemType", label: "Item type (itemType)", default: true },
    { key: "language", label: "Language (language)", default: false },
    { key: "collections", label: "Collections (collections)", default: false },
    { key: "tags", label: "Tags (tags)", default: true },
    { key: "abstract", label: "Abstract (abstract)", default: false },
    { key: "itemKey", label: "Item key (itemKey)", default: true },
    { key: "attachmentKey", label: "PDF key (attachmentKey)", default: true },
    { key: "zoteroLink", label: "Zotero link (zotero://select)", default: true },
    { key: "pdfLink", label: "PDF link (zotero://open-pdf)", default: true },
    { key: "exported", label: "Export date (exported)", default: true },
  ];

  const DEFAULT_YAML_FIELDS = (function () {
    const out = {};
    for (const def of YAML_FIELD_DEFS) {
      out[def.key] = def.default;
    }
    return out;
  })();

  const SAMPLE_DATA = (function () {
    const data = {};
    for (const field of TEMPLATE_FIELDS) {
      data[field.token] = field.sample;
    }
    data.url = "https://doi.org/10.1000/xyz123";
    data.abstract = "This study reviews deep learning approaches applied to systematic literature reviews.";
    data.creatorsFull = ["Ana Garcia", "Luis Lopez", "Maria Perez"];
    data.creatorsLastFirst = ["Garcia, Ana", "Lopez, Luis", "Perez, Maria"];
    data.creatorsLast = ["Garcia", "Lopez", "Perez"];
    data.tagsList = ["NLP", "review", "deep-learning"];
    data.collectionsList = ["Machine Learning", "Thesis"];
    data.zoteroLink = "zotero://select/library/items/AB12CD34";
    data.pdfLink = "zotero://open-pdf/library/items/WX56YZ78";
    return data;
  })();

  function getPref(key, fallback) {
    try {
      const value = Zotero.Prefs.get(PREF_PREFIX + key, true);
      return value === undefined ? fallback : value;
    } catch (_e) {
      return fallback;
    }
  }

  function setPref(key, value) {
    Zotero.Prefs.set(PREF_PREFIX + key, value, true);
  }

  function getYamlFields() {
    const raw = getPref("yamlFields", "");
    try {
      const parsed = raw ? JSON.parse(raw) : {};
      if (!parsed || typeof parsed !== "object") {
        return { ...DEFAULT_YAML_FIELDS };
      }
      const merged = { ...DEFAULT_YAML_FIELDS };
      for (const def of YAML_FIELD_DEFS) {
        if (typeof parsed[def.key] === "boolean") {
          merged[def.key] = parsed[def.key];
        }
      }
      return merged;
    } catch (_e) {
      return { ...DEFAULT_YAML_FIELDS };
    }
  }

  function saveYamlFields(fieldsObj) {
    const clean = {};
    for (const def of YAML_FIELD_DEFS) {
      clean[def.key] = Boolean(fieldsObj && fieldsObj[def.key]);
    }
    setPref("yamlFields", JSON.stringify(clean));
    return clean;
  }

  function getFolders() {
    const raw = getPref("folders", "[]");
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((f) => f && typeof f.path === "string" && f.path.trim() !== "")
        .map((f, idx) => ({
          id: String(f.id || `folder-${idx + 1}`),
          name: String(f.name || getBaseName(f.path) || `Folder ${idx + 1}`).trim(),
          path: String(f.path).trim(),
          subfolderTemplate: String(f.subfolderTemplate || "").trim(),
        }));
    } catch (_e) {
      return [];
    }
  }

  function saveFolders(folders) {
    const clean = (Array.isArray(folders) ? folders : [])
      .filter((f) => f && typeof f.path === "string" && f.path.trim() !== "")
      .map((f, idx) => ({
        id: String(f.id || generateId()),
        name: String(f.name || getBaseName(f.path) || `Folder ${idx + 1}`).trim(),
        path: String(f.path).trim(),
        subfolderTemplate: String(f.subfolderTemplate || "").trim(),
      }));
    setPref("folders", JSON.stringify(clean));

    const currentDefault = String(getPref("defaultFolderId", "") || "");
    if (clean.length > 0 && !clean.some((f) => f.id === currentDefault)) {
      setPref("defaultFolderId", clean[0].id);
    } else if (clean.length === 0) {
      setPref("defaultFolderId", "");
    }
    return clean;
  }

  function getScanFolders() {
    const raw = getPref("scanFolders", "[]");
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((f) => f && typeof f.path === "string" && f.path.trim() !== "")
        .map((f, idx) => ({
          id: String(f.id || `scan-${idx + 1}`),
          name: String(f.name || getBaseName(f.path) || `Folder ${idx + 1}`).trim(),
          path: String(f.path).trim(),
        }));
    } catch (_e) {
      return [];
    }
  }

  function saveScanFolders(folders) {
    const clean = (Array.isArray(folders) ? folders : [])
      .filter((f) => f && typeof f.path === "string" && f.path.trim() !== "")
      .map((f, idx) => ({
        id: String(f.id || generateId()),
        name: String(f.name || getBaseName(f.path) || `Folder ${idx + 1}`).trim(),
        path: String(f.path).trim(),
      }));
    setPref("scanFolders", JSON.stringify(clean));
    return clean;
  }

  function getConfig() {
    return {
      folders: getFolders(),
      defaultFolderId: String(getPref("defaultFolderId", "") || ""),
      customStoragePath: String(getPref("customStoragePath", "") || "").trim(),
      prefix: String(getPref("prefix", "fullText_@") ?? ""),
      nameTemplate: String(getPref("nameTemplate", "{{citationKey}}") ?? ""),
      suffix: String(getPref("suffix", "") ?? ""),
      extension: String(getPref("extension", ".md") ?? ".md").trim(),
      spaceReplacement: String(getPref("spaceReplacement", "_") ?? "_"),
      caseTransform: String(getPref("caseTransform", "none") || "none"),
      stripAccents: Boolean(getPref("stripAccents", false)),
      maxLength: Math.max(10, Math.min(240, parseInt(getPref("maxLength", 100), 10) || 100)),
      collapseSeparators: Boolean(getPref("collapseSeparators", true)),
      collisionMode: String(getPref("collisionMode", "overwrite") || "overwrite"),
      missingCitekeyFallback: String(getPref("missingCitekeyFallback", "skip") || "skip"),
      includeAttachmentDirect: Boolean(getPref("includeAttachmentDirect", true)),
      autoIndexIfMissing: Boolean(getPref("autoIndexIfMissing", false)),
      prependFrontmatter: Boolean(getPref("prependFrontmatter", false)),
      yamlFields: getYamlFields(),
      yamlAuthorsFormat: String(getPref("yamlAuthorsFormat", "list_full") || "list_full"),
      yamlTagsFormat: String(getPref("yamlTagsFormat", "list") || "list"),
      yamlCitekeyAt: Boolean(getPref("yamlCitekeyAt", false)),
      yamlSkipEmpty: Boolean(getPref("yamlSkipEmpty", true)),
      yamlExtra: String(getPref("yamlExtra", "") ?? ""),
      yamlAfterHeader: String(getPref("yamlAfterHeader", "") ?? ""),
      copyToClipboard: Boolean(getPref("copyToClipboard", true)),
      clipboardTemplate: String(getPref("clipboardTemplate", "{{parentKey}},{{citationKey}},{{attachmentKey}}") ?? ""),
      showNotification: Boolean(getPref("showNotification", true)),
      scanFolders: getScanFolders(),
      scanIncludeSubfolders: Boolean(getPref("scanIncludeSubfolders", true)),
      scanExtensions: String(getPref("scanExtensions", ".md") || ".md").trim(),
      scanTagName: String(getPref("scanTagName", "fulltext") ?? "").trim(),
      scanMatchYaml: Boolean(getPref("scanMatchYaml", false)),
      scanMatchFilename: Boolean(getPref("scanMatchFilename", true)),
      scanSkipAlreadyTagged: Boolean(getPref("scanSkipAlreadyTagged", true)),
      scanRemoveMissingTag: Boolean(getPref("scanRemoveMissingTag", true)),
      tagOnExport: Boolean(getPref("tagOnExport", false)),
    };
  }

  function getDefaultFolder() {
    const folders = getFolders();
    if (folders.length === 0) return null;
    const defaultId = String(getPref("defaultFolderId", "") || "");
    return folders.find((f) => f.id === defaultId) || folders[0];
  }

  function getFolderById(folderId) {
    return getFolders().find((f) => f.id === folderId) || null;
  }

  function generateId() {
    return "f_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7);
  }

  function getBaseName(dirPath) {
    if (!dirPath) return "";
    const normalized = String(dirPath).replace(/[\\/]+$/, "");
    const parts = normalized.split(/[\\/]/);
    return parts[parts.length - 1] || normalized;
  }

  function stripExtension(name) {
    return String(name || "").replace(/\.[^.]+$/, "");
  }

  function normalizeExtension(ext) {
    const trimmed = String(ext || "").trim();
    if (!trimmed) return "";
    const clean = trimmed.replace(/[<>:"/\\|?*\x00-\x1F\s]/g, "");
    if (!clean) return "";
    return clean.startsWith(".") ? clean : "." + clean;
  }

  function removeDiacritics(str) {
    return String(str || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }

  function sanitizeSegment(raw, opts = {}) {
    let value = String(raw ?? "");
    if (opts.stripAccents) {
      value = removeDiacritics(value);
    }

    const sep = opts.spaceReplacement !== undefined ? opts.spaceReplacement : "_";
    value = value.replace(/[<>:"/\\|?*\x00-\x1F]/g, sep === " " ? " " : (sep || "_"));

    if (sep !== " ") {
      value = value.replace(/\s+/g, sep);
    } else {
      value = value.replace(/\s+/g, " ");
    }

    if (opts.collapseSeparators !== false) {
      if (sep === "_") {
        value = value.replace(/_{2,}/g, "_");
      } else if (sep === "-") {
        value = value.replace(/-{2,}/g, "-");
      } else if (sep === " ") {
        value = value.replace(/ {2,}/g, " ");
      }
    }

    if (opts.caseTransform === "lower") {
      value = value.toLowerCase();
    } else if (opts.caseTransform === "upper") {
      value = value.toUpperCase();
    }

    value = value.replace(/[. ]+$/g, "");
    return value;
  }

  function applyFieldModifier(value, modifier) {
    let out = String(value ?? "");
    if (!modifier) return out;

    const parts = modifier.split("|").filter(Boolean);
    for (const part of parts) {
      const m = part.trim();
      if (/^\d+$/.test(m)) {
        const limit = parseInt(m, 10);
        if (limit > 0) out = out.slice(0, limit);
      } else if (m === "lower") {
        out = out.toLowerCase();
      } else if (m === "upper") {
        out = out.toUpperCase();
      } else if (m === "ascii") {
        out = removeDiacritics(out);
      } else if (m === "slug") {
        out = removeDiacritics(out)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "");
      }
    }
    return out;
  }

  function renderTemplate(template, data, rawMode = false) {
    const src = String(template ?? "");
    return src.replace(/\{\{\s*([a-zA-Z0-9_]+)(?:\s*:\s*(\d+))?(?:\s*\|\s*([^}]+))?\s*\}\}/g, (_match, key, maxLen, mods) => {
      let val = data && data[key] !== undefined && data[key] !== null ? String(data[key]) : "";
      if (maxLen) {
        val = val.slice(0, parseInt(maxLen, 10));
      }
      if (mods) {
        val = applyFieldModifier(val, mods);
      }
      return rawMode ? val : val.trim();
    });
  }

  function buildOutputFileName(data, config, collisionSuffix = "") {
    const template = config.nameTemplate || "{{citationKey}}";
    const renderedCore = renderTemplate(template, data, false);
    const baseRaw = `${config.prefix || ""}${renderedCore}${config.suffix || ""}${collisionSuffix || ""}`;
    let base = sanitizeSegment(baseRaw, config);

    if (!base) {
      base = sanitizeSegment(data.itemKey || data.attachmentKey || "fulltext", config) || "fulltext";
    }

    if (config.maxLength > 0 && base.length > config.maxLength) {
      base = base.slice(0, config.maxLength).replace(/[. _-]+$/g, "");
    }
    if (!base) {
      base = "fulltext";
    }

    const ext = normalizeExtension(config.extension);
    return base + ext;
  }

  function buildSubfolderSegments(data, folderSubTemplate, config) {
    const rawTemplate = String(folderSubTemplate || "").trim();
    if (!rawTemplate) return [];

    const rawParts = rawTemplate.split(/[\\/]+/).filter(Boolean);
    const segments = [];
    for (const part of rawParts) {
      const rendered = renderTemplate(part, data, false);
      const clean = sanitizeSegment(rendered, {
        ...config,
        caseTransform: config.caseTransform,
      }).replace(/^\.+$/g, "").trim();
      if (clean && clean !== "." && clean !== "..") {
        segments.push(clean);
      }
    }
    return segments;
  }

  function formatDateYMD(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, "0");
    const d = String(dateObj.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function formatTimestamp(dateObj) {
    const h = String(dateObj.getHours()).padStart(2, "0");
    const mi = String(dateObj.getMinutes()).padStart(2, "0");
    const s = String(dateObj.getSeconds()).padStart(2, "0");
    return `${formatDateYMD(dateObj)}_${h}${mi}${s}`;
  }

  function safeGetField(item, fieldName) {
    try {
      const val = item.getField(fieldName);
      return val === undefined || val === null ? "" : String(val).trim();
    } catch (_e) {
      return "";
    }
  }

  function getCitationKey(item) {
    try {
      if (typeof Zotero.BetterBibTeX !== "undefined" && Zotero.BetterBibTeX.KeyManager) {
        const entry = Zotero.BetterBibTeX.KeyManager.get(item.id);
        if (entry && entry.citationKey) {
          return String(entry.citationKey).trim();
        }
      }
    } catch (_e) {
      // Fallback to native field
    }

    const nativeKey = safeGetField(item, "citationKey");
    if (nativeKey) return nativeKey;

    const extra = safeGetField(item, "extra");
    if (extra) {
      const match = extra.match(/^Citation Key:\s*(.+)$/im);
      if (match && match[1]) {
        return match[1].trim();
      }
    }

    return "";
  }

  function getPrimaryCreators(item) {
    try {
      const creators = item.getCreators() || [];
      const primary = creators.filter((c) => {
        const typeName = Zotero.CreatorTypes.getName(c.creatorTypeID);
        return typeName === "author" || typeName === "editor" || typeName === "inventor" || typeName === "creator";
      });
      return primary.length > 0 ? primary : creators;
    } catch (_e) {
      return [];
    }
  }

  function getItemYear(item) {
    const rawDate = safeGetField(item, "date");
    if (!rawDate) return "";
    try {
      const parsed = Zotero.Date.strToDate(rawDate);
      if (parsed && parsed.year) return String(parsed.year);
    } catch (_e) {
      // fallback regex
    }
    const match = rawDate.match(/\b(1[5-9]\d{2}|20\d{2}|2100)\b/);
    return match ? match[1] : "";
  }

  function getItemDateISO(item) {
    const rawDate = safeGetField(item, "date");
    if (!rawDate) return "";
    try {
      const parsed = Zotero.Date.strToDate(rawDate);
      if (parsed && parsed.year) {
        const y = String(parsed.year).padStart(4, "0");
        if (parsed.month !== undefined && parsed.month !== null) {
          const m = String(parsed.month + 1).padStart(2, "0");
          if (parsed.day !== undefined && parsed.day !== null) {
            const d = String(parsed.day).padStart(2, "0");
            return `${y}-${m}-${d}`;
          }
          return `${y}-${m}`;
        }
        return y;
      }
    } catch (_e) {
      // fallback
    }
    return rawDate;
  }

  function getCollectionsInfo(item, activeCollectionID) {
    try {
      const colIDs = item.getCollections ? item.getCollections() : [];
      if (!colIDs || colIDs.length === 0) return { primary: "", list: [] };
      const list = colIDs
        .map((id) => {
          const col = Zotero.Collections.get(id);
          return col ? col.name : "";
        })
        .filter(Boolean);
      const preferredID = activeCollectionID && colIDs.includes(activeCollectionID) ? activeCollectionID : colIDs[0];
      const preferredCol = Zotero.Collections.get(preferredID);
      return {
        primary: preferredCol ? preferredCol.name : list[0] || "",
        list,
      };
    } catch (_e) {
      return { primary: "", list: [] };
    }
  }

  function getLibraryName(item) {
    try {
      const lib = Zotero.Libraries.get(item.libraryID);
      return lib ? lib.name : "";
    } catch (_e) {
      return "";
    }
  }

  function getZoteroItemLink(item, kind) {
    try {
      if (!item || !item.key) return "";
      const lib = Zotero.Libraries.get(item.libraryID);
      const prefix = lib && lib.libraryType === "group" ? `groups/${lib.id}` : "library";
      const action = kind === "pdf" ? "open-pdf" : "select";
      return `zotero://${action}/${prefix}/items/${item.key}`;
    } catch (_e) {
      return item && item.key ? `zotero://${kind === "pdf" ? "open-pdf" : "select"}/library/items/${item.key}` : "";
    }
  }

  function getTagsList(item) {
    try {
      const tags = item.getTags ? item.getTags() : [];
      return tags.map((t) => (t.tag || "").trim()).filter(Boolean);
    } catch (_e) {
      return [];
    }
  }

  function extractItemMetadata(item, attachment, index, activeCollectionID, config) {
    const now = new Date();
    const rawCitekey = getCitationKey(item);
    let citationKey = rawCitekey;

    if (!citationKey) {
      if (config.missingCitekeyFallback === "itemKey") {
        citationKey = item.key;
      } else if (config.missingCitekeyFallback === "title") {
        citationKey = (safeGetField(item, "shortTitle") || safeGetField(item, "title") || item.key).slice(0, 40);
      }
    }

    const creatorObjs = getPrimaryCreators(item);
    const creatorsLast = creatorObjs
      .map((c) => (c.lastName || c.name || c.firstName || "").trim())
      .filter(Boolean);
    const creatorsFull = creatorObjs
      .map((c) => {
        if (c.firstName && c.lastName) return `${c.firstName} ${c.lastName}`.trim();
        return (c.lastName || c.name || c.firstName || "").trim();
      })
      .filter(Boolean);
    const creatorsLastFirst = creatorObjs
      .map((c) => {
        if (c.firstName && c.lastName) return `${c.lastName}, ${c.firstName}`.trim();
        return (c.lastName || c.name || c.firstName || "").trim();
      })
      .filter(Boolean);

    const firstAuthor = creatorsLast[0] || "";
    const authors = creatorsLast.slice(0, 3).join(" ");
    let authorsEtAl = firstAuthor;
    if (creatorsLast.length === 2) {
      authorsEtAl = `${creatorsLast[0]} and ${creatorsLast[1]}`;
    } else if (creatorsLast.length >= 3) {
      authorsEtAl = `${creatorsLast[0]} et al`;
    }

    const title = safeGetField(item, "title");
    const shortTitle = safeGetField(item, "shortTitle") || title.slice(0, 40);
    const publicationTitle =
      safeGetField(item, "publicationTitle") ||
      safeGetField(item, "bookTitle") ||
      safeGetField(item, "proceedingsTitle") ||
      safeGetField(item, "conferenceName") ||
      safeGetField(item, "websiteTitle") ||
      safeGetField(item, "blogTitle") ||
      "";

    let itemType = "";
    try {
      itemType = Zotero.ItemTypes.getName(item.itemTypeID) || "";
    } catch (_e) {
      itemType = "";
    }

    const attTitle = attachment ? stripExtension(safeGetField(attachment, "title") || attachment.key) : "";
    let attFilename = "";
    if (attachment) {
      try {
        attFilename = stripExtension(attachment.attachmentFilename || "");
      } catch (_e) {
        attFilename = "";
      }
    }

    const colInfo = getCollectionsInfo(item, activeCollectionID);
    const tagsList = getTagsList(item);

    return {
      _hasCitekey: Boolean(rawCitekey),
      _rawCitationKey: rawCitekey,
      citationKey,
      itemKey: item.key,
      parentKey: item.key,
      attachmentKey: attachment ? attachment.key : "",
      doi: safeGetField(item, "DOI"),
      url: safeGetField(item, "url"),
      isbn: safeGetField(item, "ISBN"),
      issn: safeGetField(item, "ISSN"),
      abstract: safeGetField(item, "abstractNote"),
      firstAuthor,
      authors,
      authorsEtAl,
      creatorsFull,
      creatorsLastFirst,
      creatorsLast,
      year: getItemYear(item),
      date: getItemDateISO(item),
      exportDate: formatDateYMD(now),
      exportTimestamp: formatTimestamp(now),
      title,
      shortTitle,
      publicationTitle,
      journal: publicationTitle,
      journalAbbreviation: safeGetField(item, "journalAbbreviation"),
      volume: safeGetField(item, "volume"),
      issue: safeGetField(item, "issue"),
      pages: safeGetField(item, "pages"),
      publisher: safeGetField(item, "publisher") || safeGetField(item, "institution") || safeGetField(item, "university"),
      edition: safeGetField(item, "edition"),
      language: safeGetField(item, "language"),
      itemType,
      collection: colInfo.primary,
      collectionsList: colInfo.list,
      tags: tagsList.slice(0, 5).join(" "),
      tagsList,
      libraryName: getLibraryName(item),
      attachmentTitle: attTitle,
      attachmentFilename: attFilename,
      zoteroLink: getZoteroItemLink(item, "select"),
      pdfLink: attachment ? getZoteroItemLink(attachment, "pdf") : "",
      index: String(index),
    };
  }

  function yamlQuote(val) {
    const str = String(val ?? "").replace(/\r?\n/g, " ").trim();
    return JSON.stringify(str);
  }

  function formatYamlAuthors(data, format) {
    switch (format) {
      case "list_last_first":
        return { isList: true, values: data.creatorsLastFirst || [] };
      case "list_last":
        return { isList: true, values: data.creatorsLast || [] };
      case "text_full":
        return { isList: false, value: (data.creatorsFull || []).join(", ") };
      case "text_last_first":
        return { isList: false, value: (data.creatorsLastFirst || []).join("; ") };
      case "text_last":
        return { isList: false, value: (data.creatorsLast || []).join(", ") };
      case "list_full":
      default:
        return { isList: true, values: data.creatorsFull || [] };
    }
  }

  function buildFrontmatter(data, config) {
    const fields = config.yamlFields || DEFAULT_YAML_FIELDS;
    const skipEmpty = config.yamlSkipEmpty !== false;
    const lines = ["---"];

    const pushScalar = (key, value) => {
      const str = value === undefined || value === null ? "" : String(value).trim();
      if (skipEmpty && !str) return;
      lines.push(`${key}: ${yamlQuote(str)}`);
    };

    const pushList = (key, values, inline = false) => {
      const clean = (Array.isArray(values) ? values : []).map((v) => String(v || "").trim()).filter(Boolean);
      if (skipEmpty && clean.length === 0) return;
      if (clean.length === 0) {
        lines.push(`${key}: []`);
        return;
      }
      if (inline) {
        lines.push(`${key}: [${clean.map((v) => yamlQuote(v)).join(", ")}]`);
      } else {
        lines.push(`${key}:`);
        for (const v of clean) {
          lines.push(`  - ${yamlQuote(v)}`);
        }
      }
    };

    if (fields.title) pushScalar("title", data.title);
    if (fields.citationKey) {
      const ck = data.citationKey ? (config.yamlCitekeyAt ? `@${data.citationKey}` : data.citationKey) : "";
      pushScalar("citationKey", ck);
    }
    if (fields.authors) {
      const fmt = formatYamlAuthors(data, config.yamlAuthorsFormat || "list_full");
      if (fmt.isList) {
        pushList("authors", fmt.values, false);
      } else {
        pushScalar("authors", fmt.value);
      }
    }
    if (fields.year) pushScalar("year", data.year);
    if (fields.date) pushScalar("date", data.date);
    if (fields.publicationTitle) pushScalar("publicationTitle", data.publicationTitle);
    if (fields.volume) pushScalar("volume", data.volume);
    if (fields.issue) pushScalar("issue", data.issue);
    if (fields.pages) pushScalar("pages", data.pages);
    if (fields.publisher) pushScalar("publisher", data.publisher);
    if (fields.doi) pushScalar("doi", data.doi);
    if (fields.url) pushScalar("url", data.url);
    if (fields.isbn) pushScalar("isbn", data.isbn);
    if (fields.issn) pushScalar("issn", data.issn);
    if (fields.itemType) pushScalar("itemType", data.itemType);
    if (fields.language) pushScalar("language", data.language);
    if (fields.collections) pushList("collections", data.collectionsList || (data.collection ? [data.collection] : []), false);
    if (fields.tags) {
      const inlineTags = config.yamlTagsFormat === "inline";
      pushList("tags", data.tagsList || [], inlineTags);
    }
    if (fields.abstract) pushScalar("abstract", data.abstract);
    if (fields.itemKey) pushScalar("itemKey", data.itemKey);
    if (fields.attachmentKey) pushScalar("attachmentKey", data.attachmentKey);
    if (fields.zoteroLink) pushScalar("zoteroLink", data.zoteroLink);
    if (fields.pdfLink) pushScalar("pdfLink", data.pdfLink);
    if (fields.exported) pushScalar("exported", data.exportTimestamp);

    const extraRaw = String(config.yamlExtra || "").trim();
    if (extraRaw) {
      const extraLines = extraRaw.split(/\r?\n/);
      for (const rawLine of extraLines) {
        const rendered = renderTemplate(rawLine, data, true).trimEnd();
        if (rendered.trim()) {
          lines.push(rendered);
        }
      }
    }

    lines.push("---");
    lines.push("");

    const afterRaw = String(config.yamlAfterHeader || "").trim();
    if (afterRaw) {
      lines.push(renderTemplate(afterRaw, data, true));
      lines.push("");
    }

    return lines.join("\n") + "\n";
  }

  function resolveTargets(selectedItems, config) {
    const targets = [];
    const seenAttachmentIDs = new Set();

    for (const item of selectedItems || []) {
      if (!item || item instanceof Zotero.Collection) continue;

      if (item.isRegularItem && item.isRegularItem()) {
        const attachmentIDs = item.getAttachments ? item.getAttachments() : [];
        let pdfIndex = 0;
        for (const attID of attachmentIDs) {
          const att = Zotero.Items.get(attID);
          if (att && att.isPDFAttachment && att.isPDFAttachment()) {
            pdfIndex += 1;
            if (!seenAttachmentIDs.has(att.id)) {
              seenAttachmentIDs.add(att.id);
              targets.push({ parentItem: item, attachment: att, index: pdfIndex });
            }
          }
        }
      } else if (config.includeAttachmentDirect && item.isPDFAttachment && item.isPDFAttachment()) {
        const parentItem = item.parentID ? Zotero.Items.get(item.parentID) : item;
        if (parentItem && !seenAttachmentIDs.has(item.id)) {
          seenAttachmentIDs.add(item.id);
          targets.push({ parentItem, attachment: item, index: 1 });
        }
      }
    }

    return targets;
  }

  async function ensureDirectory(dirPath) {
    try {
      await IOUtils.makeDirectory(dirPath, { createAncestors: true, ignoreExisting: true });
      return true;
    } catch (_e) {
      try {
        const dir = Components.classes["@mozilla.org/file/local;1"].createInstance(
          Components.interfaces.nsIFile
        );
        dir.initWithPath(dirPath);
        if (!dir.exists()) {
          dir.create(Components.interfaces.nsIFile.DIRECTORY_TYPE, 0o755);
        }
        return true;
      } catch (err) {
        Zotero.logError(err);
        return false;
      }
    }
  }

  async function findCacheFilePath(attachment, config) {
    if (config.customStoragePath) {
      const customPath = PathUtils.join(config.customStoragePath, attachment.key, ".zotero-ft-cache");
      try {
        if (await IOUtils.exists(customPath)) {
          return customPath;
        }
      } catch (_e) {
        // continue
      }
    }

    try {
      const cacheFile = Zotero.Fulltext.getItemCacheFile(attachment);
      if (cacheFile && cacheFile.path && (await IOUtils.exists(cacheFile.path))) {
        return cacheFile.path;
      }
    } catch (_e) {
      // continue
    }

    try {
      const defaultPath = PathUtils.join(Zotero.DataDirectory.dir, "storage", attachment.key, ".zotero-ft-cache");
      if (await IOUtils.exists(defaultPath)) {
        return defaultPath;
      }
    } catch (_e) {
      // not found
    }

    return null;
  }

  function extractPickedPath(fileResult) {
    if (!fileResult) return null;
    if (typeof fileResult === "string") return fileResult;
    if (typeof fileResult.path === "string") return fileResult.path;
    return null;
  }

  async function pickFolder(win, title) {
    const mainWin = Zotero.getMainWindow();
    const targetWin = (win && win.browsingContext ? win : null) || mainWin;
    const dialogTitle = title || "Select destination folder";

    try {
      const { FilePicker } = ChromeUtils.importESModule("chrome://zotero/content/modules/filePicker.mjs");
      const fp = new FilePicker();
      fp.init(targetWin, dialogTitle, fp.modeGetFolder);
      const rv = await fp.show();
      if (rv === fp.returnOK || rv === fp.returnReplace) {
        return extractPickedPath(fp.file);
      }
      return null;
    } catch (err1) {
      Zotero.logError(err1);
    }

    try {
      const fp = Components.classes["@mozilla.org/filepicker;1"].createInstance(
        Components.interfaces.nsIFilePicker
      );
      fp.init(mainWin.browsingContext || mainWin, dialogTitle, fp.modeGetFolder);
      const rv = await new Promise((resolve) => fp.open(resolve));
      if (rv === fp.returnOK || rv === fp.returnReplace) {
        return extractPickedPath(fp.file);
      }
    } catch (err2) {
      Zotero.logError(err2);
    }

    return null;
  }

  function showToast(title, lines, iconType = "default") {
    try {
      const pw = new Zotero.ProgressWindow({ closeOnClick: true });
      pw.changeHeadline(title);
      const iconPath =
        iconType === "error"
          ? "chrome://zotero/skin/cross.png"
          : iconType === "warn"
            ? "chrome://zotero/skin/warning.png"
            : "chrome://zotero/skin/tick.png";
      for (const line of lines) {
        if (line) {
          pw.addLines([line], [iconPath]);
        }
      }
      pw.show();
      pw.startCloseTimer(4500);
    } catch (_e) {
      Zotero.debug(`[FullText Exporter] ${title}: ${lines.join(" | ")}`);
    }
  }

  async function resolveUniqueDestination(destDir, data, config, usedPaths) {
    let fileName = buildOutputFileName(data, config, "");
    let destPath = PathUtils.join(destDir, fileName);

    const exists = async (p) => usedPaths.has(p.toLowerCase()) || (await IOUtils.exists(p));

    if (config.collisionMode === "overwrite") {
      return { destPath, fileName, skipped: false };
    }

    if (!(await exists(destPath))) {
      return { destPath, fileName, skipped: false };
    }

    if (config.collisionMode === "skip") {
      return { destPath, fileName, skipped: true };
    }

    if (config.collisionMode === "append_attachmentKey" && data.attachmentKey) {
      fileName = buildOutputFileName(data, config, `_${data.attachmentKey}`);
      destPath = PathUtils.join(destDir, fileName);
      if (!(await exists(destPath))) {
        return { destPath, fileName, skipped: false };
      }
    }

    let counter = 2;
    while (counter < 1000) {
      fileName = buildOutputFileName(data, config, `_${counter}`);
      destPath = PathUtils.join(destDir, fileName);
      if (!(await exists(destPath))) {
        return { destPath, fileName, skipped: false };
      }
      counter += 1;
    }

    return { destPath, fileName, skipped: true };
  }

  async function exportItems(options = {}) {
    const config = getConfig();
    const win = options.window || Zotero.getMainWindow();
    const zoteroPane = win && win.ZoteroPane ? win.ZoteroPane : Zotero.getActiveZoteroPane();

    let items = options.items;
    if (!items && zoteroPane) {
      items = zoteroPane.getSelectedItems();
    }

    if (!items || items.length === 0) {
      if (config.showNotification) {
        showToast("FullText Exporter", ["No items selected."], "warn");
      }
      return { exported: 0, missing: 0, skipped: 0, errors: 0 };
    }

    let folderPath = options.folderPath || "";
    let folderName = options.folderName || "";
    let folderSubTemplate = options.folderSubfolderTemplate || "";

    if (!folderPath) {
      const def = getDefaultFolder();
      if (def) {
        folderPath = def.path;
        folderName = def.name;
        folderSubTemplate = def.subfolderTemplate || "";
      } else {
        const picked = await pickFolder(win, "Select folder to export fullText");
        if (!picked) {
          return { cancelled: true, exported: 0, missing: 0, skipped: 0, errors: 0 };
        }
        folderPath = picked;
        folderName = getBaseName(picked);
      }
    }

    const targets = resolveTargets(items, config);
    if (targets.length === 0) {
      if (config.showNotification) {
        showToast("FullText Exporter", ["No PDF attachments found in selected items."], "warn");
      }
      return { exported: 0, missing: 0, skipped: 0, errors: 0 };
    }

    let activeCollectionID = null;
    try {
      const selCol = zoteroPane ? zoteroPane.getSelectedCollection() : null;
      if (selCol) activeCollectionID = selCol.id;
    } catch (_e) {
      activeCollectionID = null;
    }

    if (!(await ensureDirectory(folderPath))) {
      if (config.showNotification) {
        showToast("FullText Exporter", [`Could not create folder: ${folderPath}`], "error");
      }
      return { exported: 0, missing: 0, skipped: 0, errors: 1 };
    }

    const clipboardLines = [];
    const usedPaths = new Set();
    const exportedParentItems = new Map();
    let exported = 0;
    let missing = 0;
    let skipped = 0;
    let errors = 0;
    let skippedNoCitekey = 0;

    for (const target of targets) {
      const data = extractItemMetadata(
        target.parentItem,
        target.attachment,
        target.index,
        activeCollectionID,
        config
      );

      if (!data._hasCitekey && config.missingCitekeyFallback === "skip") {
        skippedNoCitekey += 1;
        continue;
      }

      const clipLine = renderTemplate(config.clipboardTemplate, data, true);
      if (clipLine && !clipboardLines.includes(clipLine)) {
        clipboardLines.push(clipLine);
      }

      let cachePath = await findCacheFilePath(target.attachment, config);
      if (!cachePath && config.autoIndexIfMissing) {
        try {
          await Zotero.Fulltext.indexItems([target.attachment.id], { forceReindex: false });
          cachePath = await findCacheFilePath(target.attachment, config);
        } catch (err) {
          Zotero.logError(err);
        }
      }

      if (!cachePath) {
        missing += 1;
        continue;
      }

      try {
        const subSegments = buildSubfolderSegments(data, folderSubTemplate, config);
        const destDir = subSegments.length > 0 ? PathUtils.join(folderPath, ...subSegments) : folderPath;
        if (!(await ensureDirectory(destDir))) {
          errors += 1;
          continue;
        }

        const resolved = await resolveUniqueDestination(destDir, data, config, usedPaths);
        if (resolved.skipped) {
          skipped += 1;
          continue;
        }

        if (config.prependFrontmatter) {
          const content = await IOUtils.readUTF8(cachePath);
          const finalContent = buildFrontmatter(data, config) + content;
          await IOUtils.writeUTF8(resolved.destPath, finalContent);
        } else {
          await IOUtils.copy(cachePath, resolved.destPath);
        }

        usedPaths.add(resolved.destPath.toLowerCase());
        if (target.parentItem && target.parentItem.id) {
          exportedParentItems.set(target.parentItem.id, target.parentItem);
        }
        exported += 1;
      } catch (err) {
        Zotero.logError(err);
        errors += 1;
      }
    }

    if (config.tagOnExport && config.scanTagName && exportedParentItems.size > 0) {
      const tagToAdd = config.scanTagName;
      try {
        await Zotero.DB.executeTransaction(async function () {
          for (const parentItem of exportedParentItems.values()) {
            if (parentItem.hasTag && !parentItem.hasTag(tagToAdd)) {
              parentItem.addTag(tagToAdd);
              await parentItem.save();
            }
          }
        });
      } catch (err) {
        Zotero.logError(err);
      }
    }

    if (config.copyToClipboard && clipboardLines.length > 0) {
      try {
        Zotero.Utilities.Internal.copyTextToClipboard(clipboardLines.join("\r\n"));
      } catch (err) {
        Zotero.logError(err);
      }
    }

    if (config.showNotification) {
      const lines = [];
      const destLabel = folderName ? `${folderName} (${folderPath})` : folderPath;
      if (exported > 0) {
        lines.push(`${exported} file(s) exported to ${destLabel}`);
      }
      if (skipped > 0) {
        lines.push(`${skipped} skipped (already existed)`);
      }
      if (skippedNoCitekey > 0) {
        lines.push(`${skippedNoCitekey} skipped (missing citation key)`);
      }
      if (missing > 0) {
        lines.push(`${missing} PDF(s) missing .zotero-ft-cache (check indexing)`);
      }
      if (errors > 0) {
        lines.push(`${errors} error(s) while copying (check Zotero Error Console)`);
      }
      if (config.copyToClipboard && clipboardLines.length > 0) {
        lines.push(`${clipboardLines.length} line(s) copied to clipboard`);
      }
      const tone = errors > 0 ? "error" : exported === 0 ? "warn" : "default";
      showToast("FullText Exporter", lines.length > 0 ? lines : ["No changes."], tone);
    }

    return { exported, missing, skipped, skippedNoCitekey, errors, clipboardCount: clipboardLines.length };
  }

  function normalizeScanExtensions(rawExt) {
    const parts = String(rawExt || ".md")
      .split(/[,\s;]+/)
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
      .map((s) => (s.startsWith(".") ? s : "." + s));
    return parts.length > 0 ? Array.from(new Set(parts)) : [".md"];
  }

  function unquoteYamlValue(raw) {
    let v = String(raw ?? "").trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      try {
        if (v.startsWith('"')) return JSON.parse(v);
      } catch (_e) {
        // fallback strip
      }
      v = v.slice(1, -1);
    }
    return v.trim();
  }

  function parseFrontmatterKeys(text) {
    const out = {
      itemKey: "",
      attachmentKey: "",
      citationKey: "",
      doi: "",
    };
    const src = String(text || "").replace(/^\uFEFF/, "");
    if (!src.startsWith("---")) return out;

    const endMatch = src.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
    if (!endMatch) return out;

    const block = endMatch[1];
    const lines = block.split(/\r?\n/);
    for (const line of lines) {
      const m = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.+?)\s*$/);
      if (!m) continue;
      const key = m[1].toLowerCase();
      const val = unquoteYamlValue(m[2]);
      if (!val) continue;

      if ((key === "itemkey" || key === "parentkey" || key === "zoterokey") && !out.itemKey) {
        out.itemKey = val.toUpperCase();
      } else if (key === "zoterolink" && !out.itemKey) {
        const lm = val.match(/\/items\/([A-Z0-9]{8})\b/i);
        if (lm) out.itemKey = lm[1].toUpperCase();
      } else if (key === "attachmentkey" && !out.attachmentKey) {
        out.attachmentKey = val.toUpperCase();
      } else if (key === "pdflink" && !out.attachmentKey) {
        const pm = val.match(/\/items\/([A-Z0-9]{8})\b/i);
        if (pm) out.attachmentKey = pm[1].toUpperCase();
      } else if ((key === "citationkey" || key === "citekey" || key === "citation_key") && !out.citationKey) {
        out.citationKey = val.replace(/^@+/, "").trim();
      } else if (key === "doi" && !out.doi) {
        out.doi = val.replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, "").trim().toLowerCase();
      }
    }
    return out;
  }

  function extractCandidateKeysFromFileName(fileName, config) {
    const base = stripExtension(fileName);
    const bases = new Set();
    const citekeys = new Set();
    const itemKeys = new Set();

    const addCandidate = (raw) => {
      const s = String(raw || "").trim();
      if (!s) return;
      bases.add(s.toLowerCase());
      const withoutCol = s.replace(/_\d+$/, "").trim();
      if (withoutCol) {
        const cleanCk = withoutCol.replace(/^@+/, "").trim();
        if (cleanCk) citekeys.add(cleanCk.toLowerCase());
        if (/^[A-Z0-9]{8}$/i.test(cleanCk)) itemKeys.add(cleanCk.toUpperCase());
      }
    };

    addCandidate(base);

    let stripped = base;
    const prefixClean = sanitizeSegment(config.prefix || "", config);
    const suffixClean = sanitizeSegment(config.suffix || "", config);
    if (prefixClean && stripped.toLowerCase().startsWith(prefixClean.toLowerCase())) {
      stripped = stripped.slice(prefixClean.length);
    }
    if (suffixClean && stripped.toLowerCase().endsWith(suffixClean.toLowerCase())) {
      stripped = stripped.slice(0, stripped.length - suffixClean.length);
    }
    addCandidate(stripped);

    if (config.prefix && base.toLowerCase().startsWith(config.prefix.toLowerCase())) {
      let s2 = base.slice(config.prefix.length);
      if (config.suffix && s2.toLowerCase().endsWith(config.suffix.toLowerCase())) {
        s2 = s2.slice(0, s2.length - config.suffix.length);
      }
      addCandidate(s2);
    }

    const atMatches = base.matchAll(/@([A-Za-z0-9_.:-]+)/g);
    for (const m of atMatches) {
      if (m[1]) {
        const cleaned = m[1].replace(/[._-]+$/, "").replace(/_\d+$/, "");
        if (cleaned) citekeys.add(cleaned.toLowerCase());
      }
    }

    return { bases: Array.from(bases), citekeys: Array.from(citekeys), itemKeys: Array.from(itemKeys) };
  }

  async function readFileHeadText(filePath, maxBytes = 4096) {
    try {
      const bytes = await IOUtils.read(filePath, { maxBytes });
      const decoder = new TextDecoder("utf-8", { fatal: false });
      return decoder.decode(bytes);
    } catch (_e) {
      return "";
    }
  }

  async function collectMarkdownFiles(rootDir, includeSubfolders, extensions) {
    const results = [];
    const visitedDirs = new Set();
    const stack = [{ dir: rootDir, depth: 0 }];
    const MAX_DEPTH = 25;

    while (stack.length > 0) {
      const current = stack.pop();
      const normKey = current.dir.replace(/[\\/]+$/, "").toLowerCase();
      if (visitedDirs.has(normKey)) continue;
      visitedDirs.add(normKey);

      let children = [];
      try {
        children = await IOUtils.getChildren(current.dir);
      } catch (err) {
        Zotero.logError(err);
        continue;
      }

      for (const childPath of children) {
        let info = null;
        try {
          info = await IOUtils.stat(childPath);
        } catch (_e) {
          continue;
        }
        if (!info) continue;

        if (info.type === "directory") {
          if (includeSubfolders && current.depth < MAX_DEPTH) {
            stack.push({ dir: childPath, depth: current.depth + 1 });
          }
        } else if (info.type === "regular") {
          const name = getBaseName(childPath);
          const lower = name.toLowerCase();
          if (extensions.some((ext) => lower.endsWith(ext))) {
            const rel = childPath.startsWith(rootDir)
              ? childPath.slice(rootDir.length).replace(/^[\\/]+/, "")
              : name;
            results.push({ path: childPath, name, relPath: rel, rootDir });
          }
        }
      }
    }

    return results;
  }

  function pushMapArray(map, key, item) {
    if (!key) return;
    if (!map.has(key)) {
      map.set(key, [item]);
    } else {
      const arr = map.get(key);
      if (!arr.some((x) => x.id === item.id)) {
        arr.push(item);
      }
    }
  }

  async function buildLibraryIndex(config, matchFilename) {
    const byItemKey = new Map();
    const byAttachmentKey = new Map();
    const byCitekey = new Map();
    const byDoi = new Map();
    const byOutputBase = new Map();
    const allRegularItems = [];

    const libraries = Zotero.Libraries.getAll ? Zotero.Libraries.getAll() : [];
    const libIDs = libraries.length > 0 ? libraries.map((l) => l.libraryID) : [Zotero.Libraries.userLibraryID];

    for (const libID of libIDs) {
      let items = [];
      try {
        items = await Zotero.Items.getAll(libID, true, false);
      } catch (_e) {
        continue;
      }

      for (const item of items) {
        if (!item || item.deleted) continue;
        if (item.isRegularItem && item.isRegularItem()) {
          allRegularItems.push(item);
          if (item.key) {
            byItemKey.set(item.key.toUpperCase(), item);
          }

          const ck = getCitationKey(item);
          if (ck) {
            pushMapArray(byCitekey, ck.toLowerCase(), item);
            const sanitizedCk = sanitizeSegment(ck, config).toLowerCase();
            if (sanitizedCk && sanitizedCk !== ck.toLowerCase()) {
              pushMapArray(byCitekey, sanitizedCk, item);
            }
          }

          const doi = safeGetField(item, "DOI").replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, "").trim().toLowerCase();
          if (doi) {
            pushMapArray(byDoi, doi, item);
          }

          if (item.getAttachments) {
            const attIDs = item.getAttachments();
            for (const attID of attIDs) {
              const att = Zotero.Items.get(attID);
              if (att && att.key) {
                byAttachmentKey.set(att.key.toUpperCase(), item);
              }
            }
          }

          if (matchFilename && config.nameTemplate && config.nameTemplate.trim() !== "{{citationKey}}") {
            const meta = extractItemMetadata(item, null, 1, null, config);
            if (meta._hasCitekey || config.missingCitekeyFallback !== "skip") {
              const baseName = stripExtension(buildOutputFileName(meta, config, "")).toLowerCase();
              if (baseName) {
                pushMapArray(byOutputBase, baseName, item);
              }
            }
          }
        }
      }
    }

    return { byItemKey, byAttachmentKey, byCitekey, byDoi, byOutputBase, allRegularItems };
  }

  function matchFileToItems(fileInfo, yamlKeys, index, config, opts) {
    if (opts.matchYaml && yamlKeys) {
      if (yamlKeys.itemKey && index.byItemKey.has(yamlKeys.itemKey)) {
        return { items: [index.byItemKey.get(yamlKeys.itemKey)], reason: "yaml:itemKey" };
      }
      if (yamlKeys.attachmentKey && index.byAttachmentKey.has(yamlKeys.attachmentKey)) {
        return { items: [index.byAttachmentKey.get(yamlKeys.attachmentKey)], reason: "yaml:attachmentKey" };
      }
      if (yamlKeys.citationKey) {
        const ckLower = yamlKeys.citationKey.toLowerCase();
        if (index.byCitekey.has(ckLower)) {
          return { items: index.byCitekey.get(ckLower), reason: "yaml:citationKey" };
        }
      }
      if (yamlKeys.doi && index.byDoi.has(yamlKeys.doi)) {
        return { items: index.byDoi.get(yamlKeys.doi), reason: "yaml:doi" };
      }
    }

    if (opts.matchFilename) {
      const cands = extractCandidateKeysFromFileName(fileInfo.name, config);

      for (const b of cands.bases) {
        const cleanB = b.replace(/_\d+$/, "");
        if (index.byOutputBase.has(b)) {
          return { items: index.byOutputBase.get(b), reason: "filename:template" };
        }
        if (cleanB !== b && index.byOutputBase.has(cleanB)) {
          return { items: index.byOutputBase.get(cleanB), reason: "filename:template" };
        }
      }

      for (const ck of cands.citekeys) {
        if (index.byCitekey.has(ck)) {
          return { items: index.byCitekey.get(ck), reason: "filename:citationKey" };
        }
        const sanitizedCk = sanitizeSegment(ck, config).toLowerCase();
        if (index.byCitekey.has(sanitizedCk)) {
          return { items: index.byCitekey.get(sanitizedCk), reason: "filename:citationKey" };
        }
      }

      for (const ik of cands.itemKeys) {
        if (index.byItemKey.has(ik)) {
          return { items: [index.byItemKey.get(ik)], reason: "filename:itemKey" };
        }
      }
    }

    return { items: [], reason: "unmatched" };
  }

  function resolveScanFolders(config, options) {
    if (Array.isArray(options.folderPaths) && options.folderPaths.length > 0) {
      return Array.from(new Set(options.folderPaths.filter(Boolean)));
    }
    return config.scanFolders.map((f) => f.path).filter(Boolean);
  }

  async function scanAndTagFolders(options = {}) {
    const config = getConfig();
    const dryRun = Boolean(options.dryRun);
    const includeSubfolders = options.includeSubfolders !== undefined ? Boolean(options.includeSubfolders) : config.scanIncludeSubfolders;
    const extensions = normalizeScanExtensions(options.extensions !== undefined ? options.extensions : config.scanExtensions);
    const tagName = String(options.tagName !== undefined ? options.tagName : config.scanTagName).trim();
    const matchYaml = options.matchYaml !== undefined ? Boolean(options.matchYaml) : config.scanMatchYaml;
    const matchFilename = options.matchFilename !== undefined ? Boolean(options.matchFilename) : config.scanMatchFilename;
    const skipAlreadyTagged = options.skipAlreadyTagged !== undefined ? Boolean(options.skipAlreadyTagged) : config.scanSkipAlreadyTagged;
    const removeMissingTag = options.removeMissingTag !== undefined ? Boolean(options.removeMissingTag) : config.scanRemoveMissingTag;
    const notify = Boolean(options.notify);

    const folderPaths = resolveScanFolders(config, options);
    if (folderPaths.length === 0) {
      const msg = "No folders selected to scan. Add at least one folder in the Scan section.";
      if (notify) showToast("FullText Exporter", [msg], "warn");
      return { ok: false, message: msg, totalFiles: 0, matchedFiles: 0, uniqueItems: 0, alreadyTagged: 0, toTag: 0, toRemove: 0, tagged: 0, removed: 0, unmatchedFiles: [] };
    }

    if (!dryRun && !tagName) {
      const msg = "Please specify a tag name before syncing tags.";
      if (notify) showToast("FullText Exporter", [msg], "warn");
      return { ok: false, message: msg, totalFiles: 0, matchedFiles: 0, uniqueItems: 0, alreadyTagged: 0, toTag: 0, toRemove: 0, tagged: 0, removed: 0, unmatchedFiles: [] };
    }

    const allFiles = [];
    const seenPaths = new Set();
    const missingFolders = [];
    for (const dir of folderPaths) {
      let exists = false;
      try {
        exists = await IOUtils.exists(dir);
      } catch (_e) {
        exists = false;
      }
      if (!exists) {
        missingFolders.push(dir);
        continue;
      }
      const found = await collectMarkdownFiles(dir, includeSubfolders, extensions);
      for (const f of found) {
        const key = f.path.toLowerCase();
        if (!seenPaths.has(key)) {
          seenPaths.add(key);
          allFiles.push(f);
        }
      }
    }

    const foldersScanned = folderPaths.length - missingFolders.length;
    if (foldersScanned === 0) {
      const msg = "None of the specified scan folders could be accessed. No tags were changed.";
      if (notify) showToast("FullText Exporter", [msg], "error");
      return { ok: false, message: msg, foldersScanned: 0, missingFolders, totalFiles: 0, matchedFiles: 0, uniqueItems: 0, alreadyTagged: 0, toTag: 0, toRemove: 0, tagged: 0, removed: 0, unmatchedFiles: [] };
    }

    const index = await buildLibraryIndex(config, matchFilename);

    const matchedItemsMap = new Map();
    const unmatchedFiles = [];
    let matchedFiles = 0;

    for (const fileInfo of allFiles) {
      let yamlKeys = null;
      if (matchYaml) {
        const head = await readFileHeadText(fileInfo.path, 4096);
        yamlKeys = parseFrontmatterKeys(head);
      }
      const res = matchFileToItems(fileInfo, yamlKeys, index, config, { matchYaml, matchFilename });
      if (res.items.length > 0) {
        matchedFiles += 1;
        for (const item of res.items) {
          matchedItemsMap.set(item.id, item);
        }
      } else {
        unmatchedFiles.push(fileInfo.relPath || fileInfo.name);
      }
    }

    let alreadyTagged = 0;
    const itemsToTag = [];
    for (const item of matchedItemsMap.values()) {
      const hasTag = tagName && item.hasTag ? item.hasTag(tagName) : false;
      if (hasTag) {
        alreadyTagged += 1;
        if (!skipAlreadyTagged) {
          itemsToTag.push(item);
        }
      } else if (tagName) {
        itemsToTag.push(item);
      }
    }

    const itemsToRemove = [];
    if (removeMissingTag && tagName) {
      for (const item of index.allRegularItems) {
        if (!matchedItemsMap.has(item.id) && item.hasTag && item.hasTag(tagName)) {
          itemsToRemove.push(item);
        }
      }
    }

    let tagged = 0;
    let removed = 0;
    let errors = 0;

    if (!dryRun && tagName && (itemsToTag.length > 0 || itemsToRemove.length > 0)) {
      try {
        await Zotero.DB.executeTransaction(async function () {
          for (const item of itemsToTag) {
            if (item.hasTag && !item.hasTag(tagName)) {
              item.addTag(tagName);
              await item.save();
              tagged += 1;
            }
          }
          for (const item of itemsToRemove) {
            if (item.hasTag && item.hasTag(tagName)) {
              item.removeTag(tagName);
              await item.save();
              removed += 1;
            }
          }
        });
      } catch (err) {
        Zotero.logError(err);
        errors += 1;
      }
    }

    const result = {
      ok: errors === 0,
      dryRun,
      tagName,
      foldersScanned,
      missingFolders,
      totalFiles: allFiles.length,
      matchedFiles,
      uniqueItems: matchedItemsMap.size,
      alreadyTagged,
      toTag: itemsToTag.filter((it) => !(it.hasTag && tagName && it.hasTag(tagName))).length,
      toRemove: itemsToRemove.length,
      tagged,
      removed,
      unmatchedFiles,
      errors,
    };

    if (notify) {
      const lines = [
        `${result.totalFiles} file(s) found · ${result.uniqueItems} matched item(s)`,
      ];
      if (!dryRun) {
        lines.push(`${result.tagged} tagged with "${tagName}"`);
        if (result.removed > 0) lines.push(`Tag removed from ${result.removed} item(s) without a matching file`);
      }
      if (result.unmatchedFiles.length > 0) {
        lines.push(`${result.unmatchedFiles.length} unmatched file(s)`);
      }
      if (missingFolders.length > 0) {
        lines.push(`${missingFolders.length} folder(s) not found`);
      }
      showToast("FullText Exporter — Scan", lines, errors > 0 ? "error" : "default");
    }

    return result;
  }

  function openPreferences(win) {
    const targetWin = win || Zotero.getMainWindow();
    try {
      if (targetWin && typeof targetWin.ZoteroPane?.openPreferences === "function") {
        targetWin.ZoteroPane.openPreferences(PLUGIN_ID);
        return;
      }
      if (typeof Zotero.Utilities.Internal.openPreferences === "function") {
        Zotero.Utilities.Internal.openPreferences(PLUGIN_ID);
        return;
      }
      targetWin.openDialog(
        "chrome://zotero/content/preferences/preferences.xhtml",
        "zotero-prefs",
        "chrome,titlebar,toolbar,centerscreen",
        { pane: PLUGIN_ID }
      );
    } catch (err) {
      Zotero.logError(err);
    }
  }

  return {
    PLUGIN_ID,
    PREF_PREFIX,
    TEMPLATE_FIELDS,
    YAML_FIELD_DEFS,
    DEFAULT_YAML_FIELDS,
    SAMPLE_DATA,
    getPref,
    setPref,
    getYamlFields,
    saveYamlFields,
    getConfig,
    getFolders,
    saveFolders,
    getScanFolders,
    saveScanFolders,
    getDefaultFolder,
    getFolderById,
    generateId,
    getBaseName,
    normalizeExtension,
    sanitizeSegment,
    renderTemplate,
    buildOutputFileName,
    buildSubfolderSegments,
    buildFrontmatter,
    parseFrontmatterKeys,
    extractCandidateKeysFromFileName,
    scanAndTagFolders,
    pickFolder,
    exportItems,
    openPreferences,
  };
})();
