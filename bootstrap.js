/* global Zotero, Services, Components, ChromeUtils, IOUtils, PathUtils */
"use strict";

var chromeHandle = null;
var prefPaneID = null;
var pluginRootURI = null;
var pluginID = "fulltext-exporter@zotero.local";

const ELEMENT_IDS = {
  separator: "zft-exporter-separator",
  quickItem: "zft-exporter-quick",
  submenu: "zft-exporter-submenu",
  subpopup: "zft-exporter-subpopup",
  toolsScanItem: "zft-exporter-tools-scan",
  toolsItem: "zft-exporter-tools-prefs",
};

const POPUP_LISTENERS = new WeakMap();

function log(msg) {
  Zotero.debug(`[FullText Exporter] ${msg}`);
}

function hasExportableSelection(win) {
  try {
    const pane = win && win.ZoteroPane ? win.ZoteroPane : Zotero.getActiveZoteroPane();
    if (!pane) return false;
    const items = pane.getSelectedItems();
    if (!items || items.length === 0) return false;
    const exporter = Zotero.FullTextExporter;
    const includeDirect = exporter ? exporter.getConfig().includeAttachmentDirect : true;
    return items.some((item) => {
      if (!item || item instanceof Zotero.Collection) return false;
      if (item.isRegularItem && item.isRegularItem()) return true;
      if (includeDirect && item.isPDFAttachment && item.isPDFAttachment()) return true;
      return false;
    });
  } catch (_e) {
    return false;
  }
}

function populateSubmenu(doc, win, subpopup) {
  while (subpopup.firstChild) {
    subpopup.firstChild.remove();
  }

  const exporter = Zotero.FullTextExporter;
  if (!exporter) return;

  const folders = exporter.getFolders();
  const defaultFolder = exporter.getDefaultFolder();

  if (folders.length > 0) {
    for (const folder of folders) {
      const isDefault = defaultFolder && defaultFolder.id === folder.id;
      const item = doc.createXULElement("menuitem");
      item.setAttribute("label", isDefault ? `★ ${folder.name}` : folder.name);
      item.setAttribute("tooltiptext", folder.path);
      item.addEventListener("command", () => {
        exporter.exportItems({
          window: win,
          folderPath: folder.path,
          folderName: folder.name,
          folderSubfolderTemplate: folder.subfolderTemplate || "",
        });
      });
      subpopup.appendChild(item);
    }
  } else {
    const emptyItem = doc.createXULElement("menuitem");
    emptyItem.setAttribute("label", "(No saved folders)");
    emptyItem.setAttribute("disabled", "true");
    subpopup.appendChild(emptyItem);
  }

  subpopup.appendChild(doc.createXULElement("menuseparator"));

  const pickItem = doc.createXULElement("menuitem");
  pickItem.setAttribute("label", "Choose folder…");
  pickItem.addEventListener("command", async () => {
    const picked = await exporter.pickFolder(win, "Select folder to export fullText");
    if (picked) {
      await exporter.exportItems({
        window: win,
        folderPath: picked,
        folderName: exporter.getBaseName(picked),
      });
    }
  });
  subpopup.appendChild(pickItem);

  const prefsItem = doc.createXULElement("menuitem");
  prefsItem.setAttribute("label", "Configure FullText Exporter…");
  prefsItem.addEventListener("command", () => {
    exporter.openPreferences(win);
  });
  subpopup.appendChild(prefsItem);
}

function addToWindow(win) {
  if (!win || !win.document) return;
  const doc = win.document;

  const itemMenu = doc.getElementById("zotero-itemmenu");
  if (itemMenu && !doc.getElementById(ELEMENT_IDS.quickItem)) {
    const separator = doc.createXULElement("menuseparator");
    separator.id = ELEMENT_IDS.separator;

    const quickItem = doc.createXULElement("menuitem");
    quickItem.id = ELEMENT_IDS.quickItem;
    quickItem.setAttribute("label", "Export fullText");
    quickItem.setAttribute("class", "menuitem-iconic");
    quickItem.setAttribute("image", "chrome://fulltext-exporter/content/icons/icon-16.svg");
    quickItem.addEventListener("command", () => {
      if (Zotero.FullTextExporter) {
        Zotero.FullTextExporter.exportItems({ window: win });
      }
    });

    const submenu = doc.createXULElement("menu");
    submenu.id = ELEMENT_IDS.submenu;
    submenu.setAttribute("label", "Export fullText to…");
    submenu.setAttribute("class", "menu-iconic");
    submenu.setAttribute("image", "chrome://fulltext-exporter/content/icons/icon-16.svg");

    const subpopup = doc.createXULElement("menupopup");
    subpopup.id = ELEMENT_IDS.subpopup;
    submenu.appendChild(subpopup);

    const onItemMenuShowing = (event) => {
      if (event.target !== itemMenu) return;
      const visible = hasExportableSelection(win);
      separator.hidden = !visible;
      quickItem.hidden = !visible;
      submenu.hidden = !visible;

      if (visible && Zotero.FullTextExporter) {
        const def = Zotero.FullTextExporter.getDefaultFolder();
        if (def) {
          quickItem.setAttribute("label", `Export fullText → ${def.name}`);
          quickItem.setAttribute("tooltiptext", def.path);
        } else {
          quickItem.setAttribute("label", "Export fullText");
          quickItem.setAttribute("tooltiptext", "Prompts you to choose a destination folder");
        }
      }
    };

    const onSubpopupShowing = (event) => {
      if (event.target !== subpopup) return;
      populateSubmenu(doc, win, subpopup);
    };

    itemMenu.addEventListener("popupshowing", onItemMenuShowing);
    subpopup.addEventListener("popupshowing", onSubpopupShowing);
    POPUP_LISTENERS.set(itemMenu, onItemMenuShowing);

    itemMenu.appendChild(separator);
    itemMenu.appendChild(quickItem);
    itemMenu.appendChild(submenu);
  }

  const toolsPopup = doc.getElementById("menu_ToolsPopup");
  if (toolsPopup && !doc.getElementById(ELEMENT_IDS.toolsScanItem)) {
    const toolsScanItem = doc.createXULElement("menuitem");
    toolsScanItem.id = ELEMENT_IDS.toolsScanItem;
    toolsScanItem.setAttribute("label", "Scan .md folders and sync tag (FullText)");
    toolsScanItem.setAttribute("class", "menuitem-iconic");
    toolsScanItem.setAttribute("image", "chrome://fulltext-exporter/content/icons/icon-16.svg");
    toolsScanItem.addEventListener("command", () => {
      if (Zotero.FullTextExporter) {
        Zotero.FullTextExporter.scanAndTagFolders({
          window: win,
          dryRun: false,
          notify: true,
        });
      }
    });
    toolsPopup.appendChild(toolsScanItem);
  }
  if (toolsPopup && !doc.getElementById(ELEMENT_IDS.toolsItem)) {
    const toolsItem = doc.createXULElement("menuitem");
    toolsItem.id = ELEMENT_IDS.toolsItem;
    toolsItem.setAttribute("label", "Configure FullText Exporter…");
    toolsItem.setAttribute("class", "menuitem-iconic");
    toolsItem.setAttribute("image", "chrome://fulltext-exporter/content/icons/icon-16.svg");
    toolsItem.addEventListener("command", () => {
      if (Zotero.FullTextExporter) {
        Zotero.FullTextExporter.openPreferences(win);
      }
    });
    toolsPopup.appendChild(toolsItem);
  }
}

function removeFromWindow(win) {
  if (!win || !win.document) return;
  const doc = win.document;

  const itemMenu = doc.getElementById("zotero-itemmenu");
  if (itemMenu) {
    const listener = POPUP_LISTENERS.get(itemMenu);
    if (listener) {
      itemMenu.removeEventListener("popupshowing", listener);
      POPUP_LISTENERS.delete(itemMenu);
    }
  }

  for (const id of Object.values(ELEMENT_IDS)) {
    const el = doc.getElementById(id);
    if (el) {
      el.remove();
    }
  }
}

function install() {
  // Default preferences are loaded from prefs.js at the plugin root
}

async function startup({ id, version, rootURI }) {
  pluginID = id || pluginID;
  pluginRootURI = rootURI;
  log(`Starting v${version}`);

  const aomStartup = Components.classes["@mozilla.org/addons/addon-manager-startup;1"].getService(
    Components.interfaces.amIAddonManagerStartup
  );
  const manifestURI = Services.io.newURI(rootURI + "manifest.json");
  chromeHandle = aomStartup.registerChrome(manifestURI, [
    ["content", "fulltext-exporter", "chrome/content/"],
  ]);

  const exporterScope = {
    Zotero,
    Services,
    Components,
    ChromeUtils,
    IOUtils,
    PathUtils,
  };
  Services.scriptloader.loadSubScript("chrome://fulltext-exporter/content/exporter.js", exporterScope);
  Zotero.FullTextExporter = exporterScope.FullTextExporter;

  prefPaneID = Zotero.PreferencePanes.register({
    pluginID,
    src: "chrome://fulltext-exporter/content/preferences.xhtml",
    scripts: ["chrome://fulltext-exporter/content/preferences.js"],
    stylesheets: ["chrome://fulltext-exporter/content/preferences.css"],
    label: "FullText Exporter",
    image: "chrome://fulltext-exporter/content/icons/icon.svg",
  });

  const windows = Zotero.getMainWindows();
  for (const win of windows) {
    addToWindow(win);
  }
}

function onMainWindowLoad({ window }) {
  addToWindow(window);
}

function onMainWindowUnload({ window }) {
  removeFromWindow(window);
}

function shutdown() {
  log("Shutting down");

  for (const win of Zotero.getMainWindows()) {
    removeFromWindow(win);
  }

  if (prefPaneID && typeof Zotero.PreferencePanes.unregister === "function") {
    try {
      Zotero.PreferencePanes.unregister(prefPaneID);
    } catch (e) {
      log("Error unregistering pref pane: " + e.message);
    }
    prefPaneID = null;
  }

  if (chromeHandle) {
    chromeHandle.destruct();
    chromeHandle = null;
  }

  if (Zotero.FullTextExporter) {
    delete Zotero.FullTextExporter;
  }
}

function uninstall() {
  // Preferences are preserved in case of reinstall
}
