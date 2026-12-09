/* Shared utilities for iRH Shift Widget panels */
(function () {
  var isDarkMode =
    localStorage.getItem("stp-dark-mode") !== null
      ? localStorage.getItem("stp-dark-mode") === "true"
      : window.matchMedia &&
        window.matchMedia("(prefers-color-scheme: dark)").matches;
  var autoRefreshEnabled = localStorage.getItem("stp-auto-refresh") === "true";
  var autoRefreshTimer = null;
  var isVertical = localStorage.getItem("stp-layout") === "vertical";

  /* Palette of the new iRH (navy icons, green/red picagem badges, #1D1D1D text). */
  function getTheme() {
    return isDarkMode
      ? {
          panelBg: "#1E2630",
          text: "#F2F4F7",
          label: "#A9B3BE",
          primary: "#9CC3E6",
          track: "#2E3742",
          border: "#2E3742",
          shadow: "0 4px 16px rgba(0,0,0,0.4)",
          success: "#4CC3AE",
          danger: "#F08A7A",
          warning: "#E9A24B",
          themeName: "Escuro",
        }
      : {
          panelBg: "#FFFFFF",
          text: "#1D1D1D",
          label: "#535353",
          primary: "#082A47",
          track: "#E9EDF2",
          border: "#E1E5EA",
          shadow: "0 4px 16px rgba(8,42,71,0.12)",
          success: "#1B8676",
          danger: "#A1200F",
          warning: "#BB6802",
          themeName: "Claro",
        };
  }

  function pageFont() {
    return getComputedStyle(document.body).fontFamily;
  }

  /** One label/value block of the panel; `extra` is optional HTML under the value. */
  function metricHTML(label, value, color, extra) {
    var t = getTheme();
    return (
      '<div style="display:flex;flex-direction:column;justify-content:center;white-space:nowrap;' +
      (isVertical ? "padding:8px 0;border-top" : "padding:0 16px;border-left") +
      ":1px solid " +
      t.border +
      ';">' +
      '<span style="font-size:11px;color:' +
      t.label +
      ';">' +
      label +
      "</span>" +
      '<span style="font-size:16px;font-weight:600;font-variant-numeric:tabular-nums;color:' +
      (color || t.text) +
      ';">' +
      value +
      "</span>" +
      (extra || "") +
      "</div>"
    );
  }

  function progressHTML(percent, color) {
    return (
      '<div style="margin-top:4px;height:3px;border-radius:2px;background:' +
      getTheme().track +
      ';overflow:hidden;"><div style="height:100%;width:' +
      percent +
      "%;background:" +
      color +
      ';"></div></div>'
    );
  }

  /** Today as "yyyy-mm-dd" (the format of the API's `date`). */
  function todayISO() {
    var now = new Date();
    return (
      now.getFullYear() +
      "-" +
      String(now.getMonth() + 1).padStart(2, "0") +
      "-" +
      String(now.getDate()).padStart(2, "0")
    );
  }

  function formatTime(seconds) {
    var sign = seconds < 0 ? "-" : "";
    var abs = Math.abs(Math.floor(seconds));
    var h = Math.floor(abs / 3600);
    var m = Math.floor((abs % 3600) / 60);
    var s = abs % 60;
    return (
      sign +
      h.toString().padStart(2, "0") +
      ":" +
      m.toString().padStart(2, "0") +
      ":" +
      s.toString().padStart(2, "0")
    );
  }

  /** "08:09" / "08:09:30" -> seconds; anything else (e.g. "--:--") -> null */
  function parseClock(text) {
    var m = /(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(text || "");
    if (!m) return null;
    return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3] || 0);
  }

  /** "07h 40m" / "-01h 05m" / "07:40:00" -> seconds; anything else -> null */
  function parseDuration(text) {
    var m = /(-)?\s*(\d+)h\s*(\d+)m/.exec(text || "");
    if (m) return (m[1] ? -1 : 1) * (Number(m[2]) * 3600 + Number(m[3]) * 60);
    return parseClock(text);
  }

  /**
   * Find the first table inside `root` whose header contains every column described in `columns`.
   * @param {Element} root
   * @param {Object<string, RegExp>} columns - e.g. { entrada: /^entrada$/i }
   * @returns {{rows: HTMLTableCellElement[][], cols: Object<string, number>}|null}
   */
  function findTable(root, columns) {
    var tables = root.querySelectorAll("table");
    for (var i = 0; i < tables.length; i++) {
      var headers = Array.from(tables[i].querySelectorAll("thead th")).map(
        function (th) {
          return th.textContent.trim();
        },
      );
      var cols = {};
      var found = Object.keys(columns).every(function (key) {
        cols[key] = headers.findIndex(function (h) {
          return columns[key].test(h);
        });
        return cols[key] !== -1;
      });
      if (!found) continue;

      var rows = Array.from(tables[i].querySelectorAll("tbody tr")).map(
        function (tr) {
          return Array.from(tr.cells);
        },
      );
      return { rows: rows, cols: cols };
    }
    return null;
  }

  /** The new iRH is an SPA with tabs: return the tabpanel currently shown. */
  function getActiveTabPanel() {
    var tab = document.querySelector(
      '#mainContentTabs [role="tab"][aria-selected="true"]',
    );
    var panel =
      tab && document.getElementById(tab.id.replace("-tab-", "-tabpanel-"));
    if (panel) return panel;
    return (
      Array.from(document.querySelectorAll('[role="tabpanel"]')).find(
        function (p) {
          return p.offsetParent !== null;
        },
      ) || null
    );
  }

  /* Distance of the floating panel from the bottom-right corner of the page. */
  var PANEL_BOTTOM = 54;
  var PANEL_RIGHT = 30;

  function showSnackbar(message) {
    var t = getTheme();
    var panel = modules
      .map(function (mod) {
        return document.getElementById(mod.id);
      })
      .find(Boolean);
    var bottom = panel
      ? window.innerHeight - panel.getBoundingClientRect().top + 8
      : PANEL_BOTTOM;
    var snackbar = document.createElement("div");
    snackbar.id = "stp-snackbar";
    snackbar.textContent = message;
    snackbar.style.cssText =
      "position:fixed;bottom:" +
      bottom +
      "px;right:" +
      PANEL_RIGHT +
      "px;z-index:2147483647;" +
      "padding:10px 16px;border-radius:8px;border:1px solid " +
      t.border +
      ";background:" +
      t.panelBg +
      ";color:" +
      t.text +
      ";box-shadow:" +
      t.shadow +
      ";font-family:" +
      pageFont() +
      ";font-size:13px;font-weight:500;" +
      "opacity:0;transition:opacity 0.3s ease;";
    document.body.appendChild(snackbar);
    requestAnimationFrame(function () {
      snackbar.style.opacity = "1";
    });
    setTimeout(function () {
      snackbar.style.opacity = "0";
      setTimeout(function () {
        snackbar.remove();
      }, 300);
    }, 3000);
  }

  function startAutoRefresh() {
    if (autoRefreshTimer) clearInterval(autoRefreshTimer);
    autoRefreshTimer = setInterval(function () {
      showSnackbar("A atualizar sessão em 5 segundos...");
      setTimeout(function () {
        location.reload();
      }, 5000);
    }, 3600000);
  }

  function toggleAutoRefresh(renderCallback) {
    autoRefreshEnabled = !autoRefreshEnabled;
    localStorage.setItem("stp-auto-refresh", autoRefreshEnabled);
    if (autoRefreshEnabled) {
      startAutoRefresh();
    } else {
      if (autoRefreshTimer) {
        clearInterval(autoRefreshTimer);
        autoRefreshTimer = null;
      }
    }
    if (renderCallback) renderCallback();
  }

  if (autoRefreshEnabled) startAutoRefresh();

  function menuItemHTML(id, label, valueHTML) {
    return (
      '<div id="' +
      id +
      '" style="padding:8px 12px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:16px;font-size:13px;">' +
      "<span>" +
      label +
      "</span>" +
      valueHTML +
      "</div>"
    );
  }

  /**
   * Build a menu HTML string.
   * @param {string} prefix - ID prefix for element IDs (e.g. 'stp' or 'ass')
   */
  function buildMenuHTML(prefix) {
    var t = getTheme();
    var autoRefreshToggleBg = autoRefreshEnabled ? t.success : t.track;
    var autoRefreshTogglePos = autoRefreshEnabled ? "14px" : "2px";
    var labelStyle = '<span style="color:' + t.label + ';">';
    var separator =
      '<div style="border-top:1px solid ' + t.border + ';margin:2px 0;"></div>';

    return (
      '<div id="' +
      prefix +
      '-menu" style="position:absolute;right:0;' +
      (isVertical
        ? "top:100%;margin-top:4px"
        : "bottom:100%;margin-bottom:8px") +
      ";background:" +
      t.panelBg +
      ";border-radius:8px;box-shadow:" +
      t.shadow +
      ";padding:4px 0;min-width:200px;z-index:10;border:1px solid " +
      t.border +
      ";color:" +
      t.text +
      ';">' +
      menuItemHTML(
        prefix + "-menu-theme",
        "Tema",
        labelStyle + t.themeName + "</span>",
      ) +
      separator +
      menuItemHTML(
        prefix + "-menu-layout",
        "Layout",
        labelStyle + (isVertical ? "Vertical" : "Horizontal") + "</span>",
      ) +
      separator +
      menuItemHTML(
        prefix + "-menu-autorefresh",
        "Refrescar sessão",
        '<div style="width:28px;height:16px;border-radius:8px;background:' +
          autoRefreshToggleBg +
          ';position:relative;transition:background 0.2s;">' +
          '<div style="width:12px;height:12px;border-radius:50%;background:#fff;position:absolute;top:2px;left:' +
          autoRefreshTogglePos +
          ';transition:left 0.2s;"></div>' +
          "</div>",
      ) +
      "</div>"
    );
  }

  function buildTitleHTML(title) {
    return (
      '<div style="' +
      (isVertical ? "" : "padding-right:16px;") +
      "font-size:13px;font-weight:600;white-space:nowrap;color:" +
      getTheme().primary +
      ';">' +
      title +
      "</div>"
    );
  }

  var MENU_ICON =
    '<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><circle cx="8" cy="3.5" r="1.25"/><circle cx="8" cy="8" r="1.25"/><circle cx="8" cy="12.5" r="1.25"/></svg>';
  var CLOSE_ICON =
    '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round"><path d="M4 4l8 8M12 4l-8 8"/></svg>';

  /**
   * Settings/close buttons (and the settings menu when open).
   * @param {string} prefix - ID prefix
   * @param {boolean} menuOpen - Whether the menu is currently open
   */
  function buildActionsHTML(prefix, menuOpen) {
    var t = getTheme();
    var buttonStyle =
      'style="display:flex;cursor:pointer;padding:4px;border-radius:4px;color:' +
      t.label +
      ';"';
    return (
      '<div style="position:relative;display:flex;align-items:center;gap:2px;' +
      (isVertical
        ? ""
        : "align-self:stretch;padding-left:10px;border-left:1px solid " +
          t.border +
          ";") +
      '">' +
      '<span id="' +
      prefix +
      '-menu-btn" title="Definições" ' +
      buttonStyle +
      ">" +
      MENU_ICON +
      "</span>" +
      '<span id="' +
      prefix +
      '-close" title="Fechar" ' +
      buttonStyle +
      ">" +
      CLOSE_ICON +
      "</span>" +
      (menuOpen ? buildMenuHTML(prefix) : "") +
      "</div>"
    );
  }

  /**
   * Wire up the menu button, close button, theme toggle, and auto-refresh toggle.
   * @param {HTMLElement} panel - The panel element
   * @param {string} prefix - ID prefix
   * @param {object} state - Mutable state object with `menuOpen` property
   * @param {function} renderFn - Function to call to re-render: renderFn(panel)
   */
  function wireMenuEvents(panel, prefix, state, renderFn) {
    document
      .getElementById(prefix + "-close")
      .addEventListener("click", function () {
        if (autoRefreshTimer) clearInterval(autoRefreshTimer);
        state.dismissed = true;
        panel.remove();
      });

    document
      .getElementById(prefix + "-menu-btn")
      .addEventListener("click", function (e) {
        e.stopPropagation();
        state.menuOpen = !state.menuOpen;
        renderFn(panel);
      });

    if (state.menuOpen) {
      var menuThemeEl = document.getElementById(prefix + "-menu-theme");
      var menuLayoutEl = document.getElementById(prefix + "-menu-layout");
      var menuAutoRefreshEl = document.getElementById(
        prefix + "-menu-autorefresh",
      );

      if (menuThemeEl) {
        menuThemeEl.addEventListener("click", function (e) {
          e.stopPropagation();
          isDarkMode = !isDarkMode;
          localStorage.setItem("stp-dark-mode", isDarkMode);
          renderFn(panel);
        });
      }
      if (menuLayoutEl) {
        menuLayoutEl.addEventListener("click", function (e) {
          e.stopPropagation();
          isVertical = !isVertical;
          localStorage.setItem(
            "stp-layout",
            isVertical ? "vertical" : "horizontal",
          );
          renderFn(panel);
        });
      }
      if (menuAutoRefreshEl) {
        menuAutoRefreshEl.addEventListener("click", function (e) {
          e.stopPropagation();
          toggleAutoRefresh(function () {
            renderFn(panel);
          });
        });
      }

      document.addEventListener("click", function closeMenu() {
        state.menuOpen = false;
        renderFn(panel);
        document.removeEventListener("click", closeMenu);
      });
    }
  }

  /**
   * Create a floating panel and append it to the body.
   * @param {string} id - The panel element ID
   * @returns {HTMLElement}
   */
  function createPanel(id) {
    var existing = document.getElementById(id);
    if (existing) existing.remove();

    var panel = document.createElement("div");
    panel.id = id;
    panel.style.cssText =
      "position:fixed;bottom:" +
      PANEL_BOTTOM +
      "px;right:" +
      PANEL_RIGHT +
      "px;z-index:2147483647;" +
      "display:flex;box-sizing:border-box;" +
      "border-radius:8px;border:1px solid;line-height:1.3;";
    document.body.appendChild(panel);
    return panel;
  }

  /**
   * Apply theme colors, layout and the page font to a panel element.
   * @param {HTMLElement} panel
   */
  function applyPanelStyle(panel) {
    var t = getTheme();
    panel.style.background = t.panelBg;
    panel.style.borderColor = t.border;
    panel.style.boxShadow = t.shadow;
    panel.style.color = t.text;
    panel.style.fontFamily = pageFont();
    panel.style.flexDirection = isVertical ? "column" : "row";
    panel.style.alignItems = isVertical ? "stretch" : "center";
    panel.style.width = isVertical ? "240px" : "auto";
    panel.style.padding = isVertical
      ? "10px 12px 4px 16px"
      : "10px 12px 10px 16px";
  }

  /*
   * Panel modules. Each module registers:
   *   { id, prefix, title, detect(root) -> source|null, renderBody(source) -> html }
   * Every second the active tab is inspected; a module's panel is shown while
   * `detect` finds its data in the active tab and removed otherwise.
   */
  var modules = [];

  function registerPanel(mod) {
    mod.state = { menuOpen: false, dismissed: false };
    modules.push(mod);
  }

  function renderModule(mod, panel, source) {
    applyPanelStyle(panel);
    var title = buildTitleHTML(mod.title);
    var actions = buildActionsHTML(mod.prefix, mod.state.menuOpen);
    panel.innerHTML = isVertical
      ? '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">' +
        title +
        actions +
        "</div>" +
        mod.renderBody(source)
      : title + mod.renderBody(source) + actions;
    wireMenuEvents(panel, mod.prefix, mod.state, function () {
      renderModule(mod, panel, source);
    });
  }

  function tick() {
    var root = getActiveTabPanel();
    modules.forEach(function (mod) {
      var source = root && !mod.state.dismissed ? mod.detect(root) : null;
      var panel = document.getElementById(mod.id);
      if (!source) {
        if (panel) panel.remove();
        mod.state.menuOpen = false;
        return;
      }
      renderModule(mod, panel || createPanel(mod.id), source);
    });
  }

  setInterval(tick, 1000);

  window.STPUtils = {
    getTheme: getTheme,
    todayISO: todayISO,
    formatTime: formatTime,
    parseClock: parseClock,
    parseDuration: parseDuration,
    findTable: findTable,
    metricHTML: metricHTML,
    progressHTML: progressHTML,
    registerPanel: registerPanel,
  };
})();
