/* global Zotero, document, window, MutationObserver, setInterval, clearInterval, setTimeout */
"use strict";

(function () {
  const HTML_NS = "http://www.w3.org/1999/xhtml";

  const PRESETS = {
    citekey_at: {
      prefix: "fullText_@",
      nameTemplate: "{{citationKey}}",
      suffix: "",
      extension: ".md",
      spaceReplacement: "_",
      caseTransform: "none",
    },
    year_author_title: {
      prefix: "",
      nameTemplate: "{{year}} - {{firstAuthor}} - {{title:60}}",
      suffix: "",
      extension: ".md",
      spaceReplacement: " ",
      caseTransform: "none",
    },
    citekey_year: {
      prefix: "",
      nameTemplate: "{{citationKey}} ({{year}})",
      suffix: "_fullText",
      extension: ".md",
      spaceReplacement: "_",
      caseTransform: "none",
    },
    author_year_key: {
      prefix: "",
      nameTemplate: "{{firstAuthor}}_{{year}}_{{citationKey}}",
      suffix: "",
      extension: ".md",
      spaceReplacement: "_",
      caseTransform: "lower",
    },
  };

  let activeTemplateInputId = "zft-name-template";

  function $(id) {
    return document.getElementById(id);
  }

  function h(tag, attrs, text) {
    const el = document.createElementNS(HTML_NS, tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (k === "class") el.className = v;
        else if (k === "checked") el.checked = Boolean(v);
        else if (k === "disabled") el.disabled = Boolean(v);
        else if (v !== undefined && v !== null) el.setAttribute(k, String(v));
      }
    }
    if (text !== undefined && text !== null) {
      el.textContent = String(text);
    }
    return el;
  }

  function getZoteroRef() {
    if (typeof Zotero !== "undefined" && Zotero) return Zotero;
    if (typeof window !== "undefined" && window.Zotero) return window.Zotero;
    return null;
  }

  function getExporter() {
    const z = getZoteroRef();
    return z && z.FullTextExporter ? z.FullTextExporter : null;
  }

  function safeLog(err) {
    const z = getZoteroRef();
    if (z && typeof z.logError === "function") {
      z.logError(err);
    }
  }

  function dispatchInput(el) {
    try {
      el.dispatchEvent(new window.Event("input", { bubbles: true }));
    } catch (_e) {
      const ev = document.createEvent("Event");
      ev.initEvent("input", true, true);
      el.dispatchEvent(ev);
    }
  }

  function insertAtCursor(input, text) {
    if (!input) return;
    const start = typeof input.selectionStart === "number" ? input.selectionStart : input.value.length;
    const end = typeof input.selectionEnd === "number" ? input.selectionEnd : input.value.length;
    input.value = input.value.slice(0, start) + text + input.value.slice(end);
    const pos = start + text.length;
    try {
      input.focus();
      input.setSelectionRange(pos, pos);
    } catch (_e) {
      // ignore if unsupported
    }
    dispatchInput(input);
  }

  function clearChildren(el) {
    if (!el) return;
    while (el.firstChild) {
      el.firstChild.remove();
    }
  }

  function updateYamlVisibility() {
    const checkbox = $("zft-prepend-frontmatter");
    const panel = $("zft-yaml-options");
    if (!panel || !checkbox) return;
    if (checkbox.checked) {
      panel.removeAttribute("hidden");
    } else {
      panel.setAttribute("hidden", "hidden");
    }
  }

  function updateYamlPreview() {
    const exporter = getExporter();
    const pre = $("zft-yaml-preview");
    if (!exporter || !pre) return;

    const config = {
      yamlFields: exporter.getYamlFields(),
      yamlAuthorsFormat: $("zft-yaml-authors-format")?.value || "list_full",
      yamlTagsFormat: $("zft-yaml-tags-format")?.value || "list",
      yamlCitekeyAt: Boolean($("zft-yaml-citekey-at")?.checked),
      yamlSkipEmpty: Boolean($("zft-yaml-skip-empty")?.checked),
      yamlExtra: $("zft-yaml-extra")?.value ?? "",
      yamlAfterHeader: $("zft-yaml-after-header")?.value ?? "",
    };

    pre.textContent = exporter.buildFrontmatter(exporter.SAMPLE_DATA, config).trimEnd();
  }

  function updatePreview() {
    const exporter = getExporter();
    if (!exporter) return;

    const config = {
      prefix: $("zft-prefix")?.value ?? "",
      nameTemplate: $("zft-name-template")?.value ?? "",
      suffix: $("zft-suffix")?.value ?? "",
      extension: $("zft-extension")?.value ?? ".md",
      spaceReplacement: $("zft-space-replacement")?.value ?? "_",
      caseTransform: $("zft-case-transform")?.value ?? "none",
      stripAccents: Boolean($("zft-strip-accents")?.checked),
      collapseSeparators: Boolean($("zft-collapse-separators")?.checked),
      maxLength: Math.max(10, Math.min(240, parseInt($("zft-max-length")?.value, 10) || 100)),
    };

    const fileName = exporter.buildOutputFileName(exporter.SAMPLE_DATA, config, "");
    const previewFileEl = $("zft-preview-filename");
    if (previewFileEl) {
      previewFileEl.textContent = fileName;
    }

    const previewPathEl = $("zft-preview-path");
    if (previewPathEl) {
      const def = exporter.getDefaultFolder();
      const subSegments = exporter.buildSubfolderSegments(
        exporter.SAMPLE_DATA,
        def ? def.subfolderTemplate : "",
        config
      );
      if (def) {
        const subText = subSegments.length > 0 ? subSegments.join("\\") + "\\" : "";
        previewPathEl.textContent = `${def.path}\\${subText}${fileName}`;
      } else {
        previewPathEl.textContent = `<destination_folder>\\${fileName}`;
      }
    }

    const clipPreview = $("zft-clipboard-preview");
    if (clipPreview) {
      const clipTpl = $("zft-clipboard-template")?.value ?? "";
      const clipLine = exporter.renderTemplate(clipTpl, exporter.SAMPLE_DATA, true);
      clipPreview.textContent = clipLine ? `Example: ${clipLine}` : "";
    }
  }

  function renderFoldersList() {
    const exporter = getExporter();
    const container = $("zft-folders-list");
    if (!exporter || !container) return;

    clearChildren(container);

    const folders = exporter.getFolders();
    const defaultId = String(exporter.getPref("defaultFolderId", "") || "");

    if (folders.length === 0) {
      container.appendChild(
        h(
          "div",
          { class: "zft-empty-state" },
          'No destination folders added yet. Click "+ Add folder…" to save your Obsidian folder or other paths.'
        )
      );
      return;
    }

    folders.forEach((folder, idx) => {
      const isDefault = folder.id === defaultId || (!defaultId && idx === 0);

      const card = h("div", { class: "zft-folder-card" + (isDefault ? " is-default" : "") });

      const header = h("div", { class: "zft-folder-header" });

      const defaultBtn = h(
        "button",
        {
          type: "button",
          class: "zft-btn zft-btn-sm" + (isDefault ? " zft-btn-star-active" : ""),
          title: 'Use this folder when clicking "Export fullText"',
        },
        isDefault ? "★ Default" : "☆ Set default"
      );
      defaultBtn.addEventListener("click", () => {
        exporter.setPref("defaultFolderId", folder.id);
        renderFoldersList();
        updatePreview();
      });

      const nameInput = h("input", {
        type: "text",
        class: "zft-input zft-folder-name",
        placeholder: "Label (e.g., Obsidian Inbox)",
      });
      nameInput.value = folder.name;
      nameInput.addEventListener("change", () => {
        const list = exporter.getFolders();
        if (list[idx]) {
          list[idx].name = nameInput.value.trim() || exporter.getBaseName(list[idx].path) || `Folder ${idx + 1}`;
          exporter.saveFolders(list);
          renderFoldersList();
        }
      });

      const actions = h("div", { class: "zft-folder-actions" });

      const upBtn = h("button", { type: "button", class: "zft-btn zft-btn-sm", title: "Move up", disabled: idx === 0 }, "↑");
      upBtn.addEventListener("click", () => {
        const list = exporter.getFolders();
        if (idx > 0) {
          [list[idx - 1], list[idx]] = [list[idx], list[idx - 1]];
          exporter.saveFolders(list);
          renderFoldersList();
        }
      });

      const downBtn = h(
        "button",
        { type: "button", class: "zft-btn zft-btn-sm", title: "Move down", disabled: idx === folders.length - 1 },
        "↓"
      );
      downBtn.addEventListener("click", () => {
        const list = exporter.getFolders();
        if (idx < list.length - 1) {
          [list[idx + 1], list[idx]] = [list[idx], list[idx + 1]];
          exporter.saveFolders(list);
          renderFoldersList();
        }
      });

      const delBtn = h("button", { type: "button", class: "zft-btn zft-btn-sm zft-btn-danger" }, "Remove");
      delBtn.addEventListener("click", () => {
        const list = exporter.getFolders().filter((f) => f.id !== folder.id);
        exporter.saveFolders(list);
        renderFoldersList();
        updatePreview();
      });

      actions.appendChild(upBtn);
      actions.appendChild(downBtn);
      actions.appendChild(delBtn);

      header.appendChild(defaultBtn);
      header.appendChild(nameInput);
      header.appendChild(actions);

      const pathRow = h("div", { class: "zft-input-group" });
      const pathInput = h("input", {
        type: "text",
        class: "zft-input zft-mono",
        placeholder: "Absolute folder path",
      });
      pathInput.value = folder.path;
      pathInput.addEventListener("change", () => {
        const list = exporter.getFolders();
        if (list[idx]) {
          list[idx].path = pathInput.value.trim();
          exporter.saveFolders(list);
          updatePreview();
        }
      });

      const browseBtn = h("button", { type: "button", class: "zft-btn zft-btn-sm" }, "Browse…");
      browseBtn.addEventListener("click", async () => {
        try {
          const picked = await exporter.pickFolder(window, `Select path for "${folder.name}"`);
          if (picked) {
            const list = exporter.getFolders();
            if (list[idx]) {
              list[idx].path = picked;
              exporter.saveFolders(list);
              renderFoldersList();
              updatePreview();
            }
          }
        } catch (err) {
          safeLog(err);
        }
      });

      pathRow.appendChild(pathInput);
      pathRow.appendChild(browseBtn);

      const subRow = h("div", { class: "zft-folder-subrow" });
      subRow.appendChild(h("span", { class: "zft-hint-inline" }, "Optional subfolder:"));
      const subInput = h("input", {
        type: "text",
        class: "zft-input zft-mono zft-input-sm",
        placeholder: "e.g., {{year}}/{{collection}}",
      });
      subInput.value = folder.subfolderTemplate || "";
      subInput.addEventListener("input", () => {
        const list = exporter.getFolders();
        if (list[idx]) {
          list[idx].subfolderTemplate = subInput.value.trim();
          exporter.saveFolders(list);
          updatePreview();
        }
      });
      subRow.appendChild(subInput);

      card.appendChild(header);
      card.appendChild(pathRow);
      card.appendChild(subRow);
      container.appendChild(card);
    });
  }

  function renderScanFoldersList() {
    const exporter = getExporter();
    const container = $("zft-scan-folders-list");
    if (!exporter || !container) return;

    clearChildren(container);

    const folders = exporter.getScanFolders();

    if (folders.length === 0) {
      container.appendChild(
        h(
          "div",
          { class: "zft-empty-state" },
          'No scan folders added yet. Click "+ Add folder to scan…" to select one or more folders to inspect.'
        )
      );
      return;
    }

    folders.forEach((folder, idx) => {
      const card = h("div", { class: "zft-folder-card" });

      const header = h("div", { class: "zft-folder-header" });

      const nameInput = h("input", {
        type: "text",
        class: "zft-input zft-folder-name",
        placeholder: "Label (e.g., Literature Notes)",
      });
      nameInput.value = folder.name;
      nameInput.addEventListener("change", () => {
        const list = exporter.getScanFolders();
        if (list[idx]) {
          list[idx].name = nameInput.value.trim() || exporter.getBaseName(list[idx].path) || `Folder ${idx + 1}`;
          exporter.saveScanFolders(list);
          renderScanFoldersList();
        }
      });

      const actions = h("div", { class: "zft-folder-actions" });

      const upBtn = h("button", { type: "button", class: "zft-btn zft-btn-sm", title: "Move up", disabled: idx === 0 }, "↑");
      upBtn.addEventListener("click", () => {
        const list = exporter.getScanFolders();
        if (idx > 0) {
          [list[idx - 1], list[idx]] = [list[idx], list[idx - 1]];
          exporter.saveScanFolders(list);
          renderScanFoldersList();
        }
      });

      const downBtn = h(
        "button",
        { type: "button", class: "zft-btn zft-btn-sm", title: "Move down", disabled: idx === folders.length - 1 },
        "↓"
      );
      downBtn.addEventListener("click", () => {
        const list = exporter.getScanFolders();
        if (idx < list.length - 1) {
          [list[idx + 1], list[idx]] = [list[idx], list[idx + 1]];
          exporter.saveScanFolders(list);
          renderScanFoldersList();
        }
      });

      const delBtn = h("button", { type: "button", class: "zft-btn zft-btn-sm zft-btn-danger" }, "Remove");
      delBtn.addEventListener("click", () => {
        const list = exporter.getScanFolders().filter((f) => f.id !== folder.id);
        exporter.saveScanFolders(list);
        renderScanFoldersList();
      });

      actions.appendChild(upBtn);
      actions.appendChild(downBtn);
      actions.appendChild(delBtn);

      header.appendChild(nameInput);
      header.appendChild(actions);

      const pathRow = h("div", { class: "zft-input-group" });
      const pathInput = h("input", {
        type: "text",
        class: "zft-input zft-mono",
        placeholder: "Absolute folder path",
      });
      pathInput.value = folder.path;
      pathInput.addEventListener("change", () => {
        const list = exporter.getScanFolders();
        if (list[idx]) {
          list[idx].path = pathInput.value.trim();
          exporter.saveScanFolders(list);
        }
      });

      const browseBtn = h("button", { type: "button", class: "zft-btn zft-btn-sm" }, "Browse…");
      browseBtn.addEventListener("click", async () => {
        try {
          const picked = await exporter.pickFolder(window, `Select scan path for "${folder.name}"`);
          if (picked) {
            const list = exporter.getScanFolders();
            if (list[idx]) {
              list[idx].path = picked;
              exporter.saveScanFolders(list);
              renderScanFoldersList();
            }
          }
        } catch (err) {
          safeLog(err);
        }
      });

      pathRow.appendChild(pathInput);
      pathRow.appendChild(browseBtn);

      card.appendChild(header);
      card.appendChild(pathRow);
      container.appendChild(card);
    });
  }

  function renderScanResults(res, isLoading = false) {
    const box = $("zft-scan-results");
    if (!box) return;
    box.removeAttribute("hidden");
    clearChildren(box);

    if (isLoading) {
      box.appendChild(h("div", { class: "zft-hint" }, "Scanning folders, subfolders, and Zotero library…"));
      return;
    }

    if (!res) return;

    if (!res.ok && res.message) {
      box.appendChild(h("div", { class: "zft-scan-warn" }, res.message));
      return;
    }

    const stats = h("div", { class: "zft-scan-stats" });
    const addStat = (label, value) => {
      const pill = h("div", { class: "zft-stat-pill" });
      pill.appendChild(h("span", { class: "zft-stat-num" }, String(value)));
      pill.appendChild(h("span", { class: "zft-stat-label" }, label));
      stats.appendChild(pill);
    };

    addStat("Files", res.totalFiles);
    addStat("Matched", res.uniqueItems);
    addStat("Already tagged", res.alreadyTagged);
    if (res.dryRun) {
      addStat("To tag", res.toTag);
      if (res.toRemove > 0) addStat("To remove", res.toRemove);
    } else {
      addStat("Tagged", res.tagged);
      if (res.removed > 0) addStat("Removed", res.removed);
    }
    addStat("Unmatched", res.unmatchedFiles ? res.unmatchedFiles.length : 0);
    box.appendChild(stats);

    const summary = res.dryRun
      ? `Dry run completed across ${res.foldersScanned} folder(s). No items were modified.`
      : `Tag sync completed for "${res.tagName}" across ${res.foldersScanned} folder(s).`;
    box.appendChild(h("div", { class: "zft-hint" }, summary));

    if (res.missingFolders && res.missingFolders.length > 0) {
      box.appendChild(
        h(
          "div",
          { class: "zft-scan-warn" },
          `${res.missingFolders.length} folder(s) not found: ${res.missingFolders.join(", ")}`
        )
      );
    }

    if (res.unmatchedFiles && res.unmatchedFiles.length > 0) {
      const details = h("details", { class: "zft-scan-unmatched" });
      details.appendChild(
        h("summary", null, `Show unmatched files (${res.unmatchedFiles.length})`)
      );
      const list = h("ul", { class: "zft-unmatched-list" });
      const shown = res.unmatchedFiles.slice(0, 100);
      for (const relPath of shown) {
        list.appendChild(h("li", { class: "zft-mono" }, relPath));
      }
      if (res.unmatchedFiles.length > 100) {
        list.appendChild(h("li", null, `… and ${res.unmatchedFiles.length - 100} more file(s).`));
      }
      details.appendChild(list);
      box.appendChild(details);
    }
  }

  function renderTokenPalette() {
    const exporter = getExporter();
    const container = $("zft-token-palette");
    if (!exporter || !container) return;

    clearChildren(container);

    const groups = new Map();
    for (const field of exporter.TEMPLATE_FIELDS) {
      if (!groups.has(field.group)) groups.set(field.group, []);
      groups.get(field.group).push(field);
    }

    for (const [groupName, fields] of groups.entries()) {
      const row = h("div", { class: "zft-token-group" });
      row.appendChild(h("span", { class: "zft-token-group-name" }, groupName + ":"));

      for (const field of fields) {
        const chip = h(
          "button",
          {
            type: "button",
            class: "zft-chip",
            title: `${field.desc} — e.g., ${field.sample}`,
          },
          `{{${field.token}}}`
        );
        chip.addEventListener("click", () => {
          const target = $(activeTemplateInputId) || $("zft-name-template");
          insertAtCursor(target, `{{${field.token}}}`);
        });
        row.appendChild(chip);
      }

      container.appendChild(row);
    }
  }

  function renderYamlFieldsGrid() {
    const exporter = getExporter();
    const grid = $("zft-yaml-fields-grid");
    if (!exporter || !grid) return;

    clearChildren(grid);
    const current = exporter.getYamlFields();

    for (const def of exporter.YAML_FIELD_DEFS) {
      const label = h("label", { class: "zft-check zft-check-sm" });
      const cb = h("input", {
        type: "checkbox",
        "data-yaml-field": def.key,
        checked: Boolean(current[def.key]),
      });
      cb.addEventListener("change", () => {
        const updated = exporter.getYamlFields();
        updated[def.key] = Boolean(cb.checked);
        exporter.saveYamlFields(updated);
        updateYamlPreview();
      });
      label.appendChild(cb);
      label.appendChild(h("span", null, def.label));
      grid.appendChild(label);
    }
  }

  function renderFieldsTable() {
    const exporter = getExporter();
    const wrap = $("zft-fields-table-wrap");
    if (!exporter || !wrap) return;

    clearChildren(wrap);

    const table = h("table", { class: "zft-fields-table" });
    const thead = h("thead");
    const headRow = h("tr");
    for (const label of ["Category", "Token", "Description", "Example"]) {
      headRow.appendChild(h("th", null, label));
    }
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = h("tbody");
    for (const field of exporter.TEMPLATE_FIELDS) {
      const tr = h("tr");
      tr.appendChild(h("td", null, field.group));

      const tdToken = h("td");
      tdToken.appendChild(h("code", null, `{{${field.token}}}`));
      tr.appendChild(tdToken);

      tr.appendChild(h("td", null, field.desc));
      tr.appendChild(h("td", { class: "zft-mono" }, field.sample));
      tbody.appendChild(tr);
    }

    table.appendChild(tbody);
    wrap.appendChild(table);
  }

  function bindTextPref(id, prefKey, onUpdate) {
    const exporter = getExporter();
    const el = $(id);
    if (!exporter || !el) return;
    el.value = String(exporter.getPref(prefKey, "") ?? "");
    el.addEventListener("input", () => {
      exporter.setPref(prefKey, el.value);
      if (onUpdate) onUpdate();
    });
  }

  function bindSelectPref(id, prefKey, onUpdate) {
    const exporter = getExporter();
    const el = $(id);
    if (!exporter || !el) return;
    el.value = String(exporter.getPref(prefKey, "") ?? "");
    el.addEventListener("change", () => {
      exporter.setPref(prefKey, el.value);
      if (onUpdate) onUpdate();
    });
  }

  function bindNumberPref(id, prefKey, minVal, maxVal, fallback, onUpdate) {
    const exporter = getExporter();
    const el = $(id);
    if (!exporter || !el) return;
    el.value = String(exporter.getPref(prefKey, fallback));
    el.addEventListener("input", () => {
      const parsed = parseInt(el.value, 10);
      if (!Number.isNaN(parsed)) {
        const clamped = Math.max(minVal, Math.min(maxVal, parsed));
        exporter.setPref(prefKey, clamped);
        if (onUpdate) onUpdate();
      }
    });
  }

  function bindCheckboxPref(id, prefKey, onUpdate) {
    const exporter = getExporter();
    const el = $(id);
    if (!exporter || !el) return;
    el.checked = Boolean(exporter.getPref(prefKey, false));
    el.addEventListener("change", () => {
      exporter.setPref(prefKey, Boolean(el.checked));
      if (onUpdate) onUpdate();
    });
  }

  function init() {
    const root = $("zft-prefs-root");
    const exporter = getExporter();
    if (!root || !exporter) return false;
    if (root.getAttribute("data-zft-init") === "1") return true;
    root.setAttribute("data-zft-init", "1");

    try {
      renderFoldersList();
    } catch (err) {
      safeLog(err);
    }

    $("zft-btn-add-folder")?.addEventListener("click", async () => {
      try {
        const picked = await exporter.pickFolder(window, "Add destination folder");
        if (!picked) return;
        const list = exporter.getFolders();
        const newFolder = {
          id: exporter.generateId(),
          name: exporter.getBaseName(picked) || `Folder ${list.length + 1}`,
          path: picked,
          subfolderTemplate: "",
        };
        list.push(newFolder);
        exporter.saveFolders(list);
        if (list.length === 1) {
          exporter.setPref("defaultFolderId", newFolder.id);
        }
        renderFoldersList();
        updatePreview();
      } catch (err) {
        safeLog(err);
      }
    });

    $("zft-btn-add-blank-folder")?.addEventListener("click", () => {
      const list = exporter.getFolders();
      const newFolder = {
        id: exporter.generateId(),
        name: `Folder ${list.length + 1}`,
        path: "C:\\",
        subfolderTemplate: "",
      };
      list.push(newFolder);
      exporter.saveFolders(list);
      renderFoldersList();
      updatePreview();
    });

    bindTextPref("zft-custom-storage", "customStoragePath", null);
    $("zft-btn-browse-storage")?.addEventListener("click", async () => {
      try {
        const picked = await exporter.pickFolder(window, "Select Zotero storage folder");
        if (picked) {
          const input = $("zft-custom-storage");
          if (input) {
            input.value = picked;
            exporter.setPref("customStoragePath", picked);
          }
        }
      } catch (err) {
        safeLog(err);
      }
    });
    $("zft-btn-clear-storage")?.addEventListener("click", () => {
      const input = $("zft-custom-storage");
      if (input) {
        input.value = "";
        exporter.setPref("customStoragePath", "");
      }
    });

    bindTextPref("zft-prefix", "prefix", updatePreview);
    bindTextPref("zft-name-template", "nameTemplate", updatePreview);
    bindTextPref("zft-suffix", "suffix", updatePreview);
    bindTextPref("zft-extension", "extension", updatePreview);

    bindSelectPref("zft-space-replacement", "spaceReplacement", updatePreview);
    bindSelectPref("zft-case-transform", "caseTransform", updatePreview);
    bindNumberPref("zft-max-length", "maxLength", 10, 240, 100, updatePreview);
    bindCheckboxPref("zft-strip-accents", "stripAccents", updatePreview);
    bindCheckboxPref("zft-collapse-separators", "collapseSeparators", updatePreview);

    for (const id of [
      "zft-prefix",
      "zft-name-template",
      "zft-suffix",
      "zft-clipboard-template",
      "zft-yaml-extra",
      "zft-yaml-after-header",
    ]) {
      $(id)?.addEventListener("focus", () => {
        activeTemplateInputId = id;
      });
    }

    const presetButtons = root.querySelectorAll(".zft-preset");
    for (const btn of presetButtons) {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-preset");
        const preset = PRESETS[key];
        if (!preset) return;
        $("zft-prefix").value = preset.prefix;
        $("zft-name-template").value = preset.nameTemplate;
        $("zft-suffix").value = preset.suffix;
        $("zft-extension").value = preset.extension;
        $("zft-space-replacement").value = preset.spaceReplacement;
        $("zft-case-transform").value = preset.caseTransform;

        exporter.setPref("prefix", preset.prefix);
        exporter.setPref("nameTemplate", preset.nameTemplate);
        exporter.setPref("suffix", preset.suffix);
        exporter.setPref("extension", preset.extension);
        exporter.setPref("spaceReplacement", preset.spaceReplacement);
        exporter.setPref("caseTransform", preset.caseTransform);
        updatePreview();
      });
    }

    bindSelectPref("zft-collision-mode", "collisionMode", null);
    const collisionEl = $("zft-collision-mode");
    if (collisionEl && collisionEl.value !== "overwrite" && collisionEl.value !== "skip") {
      collisionEl.value = "overwrite";
      exporter.setPref("collisionMode", "overwrite");
    }
    bindSelectPref("zft-missing-citekey", "missingCitekeyFallback", null);
    bindCheckboxPref("zft-include-attachment-direct", "includeAttachmentDirect", null);
    bindCheckboxPref("zft-auto-index", "autoIndexIfMissing", null);
    bindCheckboxPref("zft-show-notification", "showNotification", null);
    bindCheckboxPref("zft-copy-clipboard", "copyToClipboard", null);
    bindTextPref("zft-clipboard-template", "clipboardTemplate", updatePreview);

    bindCheckboxPref("zft-prepend-frontmatter", "prependFrontmatter", () => {
      updateYamlVisibility();
      updateYamlPreview();
    });
    bindSelectPref("zft-yaml-authors-format", "yamlAuthorsFormat", updateYamlPreview);
    bindSelectPref("zft-yaml-tags-format", "yamlTagsFormat", updateYamlPreview);
    bindCheckboxPref("zft-yaml-citekey-at", "yamlCitekeyAt", updateYamlPreview);
    bindCheckboxPref("zft-yaml-skip-empty", "yamlSkipEmpty", updateYamlPreview);
    bindTextPref("zft-yaml-extra", "yamlExtra", updateYamlPreview);
    bindTextPref("zft-yaml-after-header", "yamlAfterHeader", updateYamlPreview);

    const applyYamlPreset = (mode) => {
      const updated = {};
      for (const def of exporter.YAML_FIELD_DEFS) {
        if (mode === "all") updated[def.key] = true;
        else if (mode === "none") updated[def.key] = false;
        else updated[def.key] = def.default;
      }
      exporter.saveYamlFields(updated);
      renderYamlFieldsGrid();
      updateYamlPreview();
    };

    $("zft-yaml-preset-basic")?.addEventListener("click", () => applyYamlPreset("basic"));
    $("zft-yaml-preset-all")?.addEventListener("click", () => applyYamlPreset("all"));
    $("zft-yaml-preset-none")?.addEventListener("click", () => applyYamlPreset("none"));

    // Independent Scan & Tag folders
    try {
      renderScanFoldersList();
    } catch (err) {
      safeLog(err);
    }

    $("zft-btn-add-scan-folder")?.addEventListener("click", async () => {
      try {
        const picked = await exporter.pickFolder(window, "Add folder to scan");
        if (!picked) return;
        const list = exporter.getScanFolders();
        list.push({
          id: exporter.generateId(),
          name: exporter.getBaseName(picked) || `Folder ${list.length + 1}`,
          path: picked,
        });
        exporter.saveScanFolders(list);
        renderScanFoldersList();
      } catch (err) {
        safeLog(err);
      }
    });

    $("zft-btn-add-blank-scan-folder")?.addEventListener("click", () => {
      const list = exporter.getScanFolders();
      list.push({
        id: exporter.generateId(),
        name: `Folder ${list.length + 1}`,
        path: "C:\\",
      });
      exporter.saveScanFolders(list);
      renderScanFoldersList();
    });

    bindTextPref("zft-scan-tag", "scanTagName", null);
    bindTextPref("zft-scan-extensions", "scanExtensions", null);
    bindCheckboxPref("zft-scan-subfolders", "scanIncludeSubfolders", null);
    bindCheckboxPref("zft-scan-match-yaml", "scanMatchYaml", null);
    bindCheckboxPref("zft-scan-match-filename", "scanMatchFilename", null);
    bindCheckboxPref("zft-scan-skip-tagged", "scanSkipAlreadyTagged", null);
    bindCheckboxPref("zft-scan-remove-missing", "scanRemoveMissingTag", null);
    bindCheckboxPref("zft-tag-on-export", "tagOnExport", null);

    const runScan = async (dryRun) => {
      const btnPrev = $("zft-btn-scan-preview");
      const btnApply = $("zft-btn-scan-apply");
      if (btnPrev) btnPrev.disabled = true;
      if (btnApply) btnApply.disabled = true;
      renderScanResults(null, true);
      try {
        const res = await exporter.scanAndTagFolders({
          window,
          dryRun,
          tagName: $("zft-scan-tag")?.value ?? "",
          extensions: $("zft-scan-extensions")?.value ?? ".md",
          includeSubfolders: Boolean($("zft-scan-subfolders")?.checked),
          matchYaml: Boolean($("zft-scan-match-yaml")?.checked),
          matchFilename: Boolean($("zft-scan-match-filename")?.checked),
          skipAlreadyTagged: Boolean($("zft-scan-skip-tagged")?.checked),
          removeMissingTag: Boolean($("zft-scan-remove-missing")?.checked),
          notify: !dryRun,
        });
        renderScanResults(res, false);
      } catch (err) {
        safeLog(err);
        renderScanResults({ ok: false, message: "Scan error: " + err.message }, false);
      } finally {
        if (btnPrev) btnPrev.disabled = false;
        if (btnApply) btnApply.disabled = false;
      }
    };

    $("zft-btn-scan-preview")?.addEventListener("click", () => runScan(true));
    $("zft-btn-scan-apply")?.addEventListener("click", () => runScan(false));

    try {
      renderTokenPalette();
    } catch (err) {
      safeLog(err);
    }
    try {
      renderYamlFieldsGrid();
    } catch (err) {
      safeLog(err);
    }
    try {
      renderFieldsTable();
    } catch (err) {
      safeLog(err);
    }

    updateYamlVisibility();
    updateYamlPreview();
    updatePreview();
    return true;
  }

  function scheduleInit() {
    if (init()) return;

    let observer = null;
    let timer = null;

    const cleanup = () => {
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    };

    const attempt = () => {
      if (init()) cleanup();
    };

    if (typeof MutationObserver !== "undefined" && document.documentElement) {
      observer = new MutationObserver(attempt);
      observer.observe(document.documentElement, { childList: true, subtree: true });
    }

    document.addEventListener("DOMContentLoaded", attempt, { once: true });
    window.addEventListener("load", attempt, { once: true });

    timer = setInterval(attempt, 100);
    setTimeout(cleanup, 10000);
  }

  scheduleInit();
})();
