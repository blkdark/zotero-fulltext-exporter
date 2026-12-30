// Default preferences for FullText Exporter (Zotero 7–11)
// Saved export destination folders as JSON: [{ "id": "...", "name": "...", "path": "...", "subfolderTemplate": "" }]
pref("extensions.zotero.fulltext-exporter.folders", "[]");
pref("extensions.zotero.fulltext-exporter.defaultFolderId", "");

// Custom Zotero storage path (empty = auto-detect)
pref("extensions.zotero.fulltext-exporter.customStoragePath", "");

// Filename settings
pref("extensions.zotero.fulltext-exporter.prefix", "fullText_@");
pref("extensions.zotero.fulltext-exporter.nameTemplate", "{{citationKey}}");
pref("extensions.zotero.fulltext-exporter.suffix", "");
pref("extensions.zotero.fulltext-exporter.extension", ".md");

// Sanitization and formatting
pref("extensions.zotero.fulltext-exporter.spaceReplacement", "_");
pref("extensions.zotero.fulltext-exporter.caseTransform", "none");
pref("extensions.zotero.fulltext-exporter.stripAccents", false);
pref("extensions.zotero.fulltext-exporter.maxLength", 100);
pref("extensions.zotero.fulltext-exporter.collapseSeparators", true);

// Export behavior
pref("extensions.zotero.fulltext-exporter.collisionMode", "overwrite");
pref("extensions.zotero.fulltext-exporter.missingCitekeyFallback", "skip");
pref("extensions.zotero.fulltext-exporter.includeAttachmentDirect", true);
pref("extensions.zotero.fulltext-exporter.autoIndexIfMissing", false);

// YAML frontmatter
pref("extensions.zotero.fulltext-exporter.prependFrontmatter", false);
pref("extensions.zotero.fulltext-exporter.yamlFields", "{\"title\":true,\"citationKey\":true,\"authors\":true,\"year\":true,\"date\":false,\"publicationTitle\":true,\"volume\":false,\"issue\":false,\"pages\":false,\"publisher\":false,\"doi\":true,\"url\":false,\"isbn\":false,\"issn\":false,\"itemType\":true,\"language\":false,\"collections\":false,\"tags\":true,\"abstract\":false,\"itemKey\":true,\"attachmentKey\":true,\"zoteroLink\":true,\"pdfLink\":true,\"exported\":true}");
pref("extensions.zotero.fulltext-exporter.yamlAuthorsFormat", "list_full");
pref("extensions.zotero.fulltext-exporter.yamlTagsFormat", "list");
pref("extensions.zotero.fulltext-exporter.yamlCitekeyAt", false);
pref("extensions.zotero.fulltext-exporter.yamlSkipEmpty", true);
pref("extensions.zotero.fulltext-exporter.yamlExtra", "");
pref("extensions.zotero.fulltext-exporter.yamlAfterHeader", "");

// Clipboard
pref("extensions.zotero.fulltext-exporter.copyToClipboard", true);
pref("extensions.zotero.fulltext-exporter.clipboardTemplate", "{{parentKey}},{{citationKey}},{{attachmentKey}}");

// Scan Markdown folders & tag syncing (independent from destination folders)
pref("extensions.zotero.fulltext-exporter.scanFolders", "[]");
pref("extensions.zotero.fulltext-exporter.scanIncludeSubfolders", true);
pref("extensions.zotero.fulltext-exporter.scanExtensions", ".md");
pref("extensions.zotero.fulltext-exporter.scanTagName", "fulltext");
pref("extensions.zotero.fulltext-exporter.scanMatchYaml", false);
pref("extensions.zotero.fulltext-exporter.scanMatchFilename", true);
pref("extensions.zotero.fulltext-exporter.scanSkipAlreadyTagged", true);
pref("extensions.zotero.fulltext-exporter.scanRemoveMissingTag", true);
pref("extensions.zotero.fulltext-exporter.tagOnExport", false);

// Notifications
pref("extensions.zotero.fulltext-exporter.showNotification", true);
