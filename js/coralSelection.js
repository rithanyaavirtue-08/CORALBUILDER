(function (global) {
  "use strict";

  const CoralBuilder = (global.CoralBuilder = global.CoralBuilder || {});
  const Config = CoralBuilder.Config;

  function buildCoralIconSvg(item) {
    const p = item.primaryColor;
    const a = item.accentColor;

    switch (item.id) {
      case "brain":
        return `
          <svg viewBox="0 0 40 34" class="coral-icon" aria-hidden="true">
            <path d="M5 29 C5 14, 13 6, 20 6 C27 6, 35 14, 35 29 Z" fill="${p}" />
            <path d="M9 24 Q14 20 19 24 T31 24" fill="none" stroke="${a}" stroke-width="2.1" stroke-linecap="round" />
            <path d="M11 18 Q16 14 21 18 T29 18" fill="none" stroke="${a}" stroke-width="2.1" stroke-linecap="round" />
            <path d="M15 12 Q20 9 25 12" fill="none" stroke="${a}" stroke-width="2.1" stroke-linecap="round" />
          </svg>`;
      case "staghorn":
        return `
          <svg viewBox="0 0 40 34" class="coral-icon" aria-hidden="true">
            <path d="M20 30 L20 11 M20 22 L11 14 L8 9 M20 19 L29 12 L32 8 M15 18 L14 10" fill="none" stroke="${p}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" />
            <circle cx="20" cy="10" r="2.3" fill="${a}" />
            <circle cx="8" cy="8.5" r="2.1" fill="${a}" />
            <circle cx="32" cy="7.5" r="2.1" fill="${a}" />
            <circle cx="14" cy="9.5" r="2" fill="${a}" />
          </svg>`;
      case "mushroom":
        return `
          <svg viewBox="0 0 40 34" class="coral-icon" aria-hidden="true">
            <rect x="16.5" y="19" width="7" height="11" rx="3" fill="${a}" />
            <path d="M6 21 C6 10, 13 6, 20 6 C27 6, 34 10, 34 21 Z" fill="${p}" />
            <circle cx="14" cy="14" r="2" fill="${a}" opacity="0.85" />
            <circle cx="22" cy="11.5" r="1.7" fill="${a}" opacity="0.85" />
            <circle cx="26.5" cy="16" r="1.6" fill="${a}" opacity="0.85" />
          </svg>`;
      case "seaFan":
        return `
          <svg viewBox="0 0 40 34" class="coral-icon" aria-hidden="true">
            <path d="M20 30 L20 9 M20 28 Q13 18 9 11 M20 28 Q27 18 31 11 M20 26 Q16 17 14 9 M20 26 Q24 17 26 9" fill="none" stroke="${p}" stroke-width="2" stroke-linecap="round" />
            <path d="M12 16 Q20 12 28 16 M14 21 Q20 18 26 21" fill="none" stroke="${a}" stroke-width="1.3" opacity="0.8" />
            <circle cx="9" cy="11" r="1.6" fill="${a}" />
            <circle cx="14" cy="9" r="1.6" fill="${a}" />
            <circle cx="20" cy="8.5" r="1.7" fill="${a}" />
            <circle cx="26" cy="9" r="1.6" fill="${a}" />
            <circle cx="31" cy="11" r="1.6" fill="${a}" />
          </svg>`;
      case "table":
        return `
          <svg viewBox="0 0 40 34" class="coral-icon" aria-hidden="true">
            <rect x="17.5" y="19" width="5" height="11" rx="2" fill="#18877e" />
            <ellipse cx="20" cy="19" rx="14" ry="4.5" fill="${p}" />
            <ellipse cx="20" cy="17.8" rx="13" ry="3.2" fill="${a}" opacity="0.85" />
            <ellipse cx="22" cy="12" rx="9" ry="2.8" fill="${p}" />
            <ellipse cx="22" cy="11.2" rx="8" ry="2" fill="${a}" opacity="0.9" />
          </svg>`;
      default:
        return "";
    }
  }

  class CoralSelection {
    constructor(options = {}) {
      this.catalog = (options.catalog || Config.coralCatalog || []).map((entry) => ({
        ...entry,
      }));
      this.panelEl = options.panelEl || null;
      this.onSelect = options.onSelect || null;
      this.onInventoryChange = options.onInventoryChange || null;
      this.onCardPointerDown = options.onCardPointerDown || null;

      this.counts = new Map();
      for (const item of this.catalog) {
        this.counts.set(item.id, Math.max(0, item.initialCount || 0));
      }

      this.selectedId = this.catalog.length > 0 ? this.catalog[0].id : null;
      this._cardButtons = new Map();

      if (this.panelEl) {
        this.renderPanel();
      }
    }

    getItems() {
      return this.catalog.map((item) => ({
        ...item,
        count: this.counts.get(item.id) || 0,
        selected: item.id === this.selectedId,
      }));
    }

    getSelected() {
      if (!this.selectedId) return null;
      const item = this.catalog.find((entry) => entry.id === this.selectedId);
      if (!item) return null;
      return {
        ...item,
        count: this.counts.get(item.id) || 0,
        selected: true,
      };
    }

    getCount(id) {
      return this.counts.get(id) || 0;
    }

    getTotalRemaining() {
      let total = 0;
      for (const count of this.counts.values()) {
        total += count;
      }
      return total;
    }

    getInventorySummary() {
      const bySpecies = {};
      let totalRemaining = 0;
      for (const item of this.catalog) {
        const count = this.counts.get(item.id) || 0;
        bySpecies[item.id] = count;
        totalRemaining += count;
      }
      return { totalRemaining, bySpecies };
    }

    select(id) {
      const target = this.catalog.find((entry) => entry.id === id);
      if (!target) return false;

      this.selectedId = target.id;
      this.updatePanelState();

      if (this.onSelect) {
        this.onSelect(this.getSelected());
      }
      return true;
    }

    selectByHotkey(key) {
      const normalized = String(key);
      const match = this.catalog.find((entry) => entry.hotkey === normalized);
      if (!match) return false;
      return this.select(match.id);
    }

    consumeById(id) {
      if (!id) return false;
      const current = this.getCount(id);
      if (current <= 0) return false;

      this.counts.set(id, current - 1);
      this.updatePanelState();

      if (this.onInventoryChange) {
        this.onInventoryChange(this.getItems());
      }
      return true;
    }

    resetCounts(countsMap = null) {
      for (const item of this.catalog) {
        const nextCount =
          countsMap && countsMap[item.id] !== undefined
            ? countsMap[item.id]
            : item.initialCount || 0;
        this.counts.set(item.id, Math.max(0, nextCount));
      }
      if (this.catalog.length > 0) {
        this.selectedId = this.catalog[0].id;
      }
      this.updatePanelState();
      if (this.onInventoryChange) {
        this.onInventoryChange(this.getItems());
      }
      if (this.onSelect) {
        this.onSelect(this.getSelected());
      }
    }

    consumeSelected() {
      return this.consumeById(this.selectedId);
    }

    addCount(id, amount = 1) {
      if (!this.counts.has(id) || amount <= 0) return false;
      this.counts.set(id, this.getCount(id) + amount);
      this.updatePanelState();

      if (this.onInventoryChange) {
        this.onInventoryChange(this.getItems());
      }
      return true;
    }

    resetCounts(countsMap = null) {
      for (const item of this.catalog) {
        const nextCount =
          countsMap && countsMap[item.id] !== undefined
            ? countsMap[item.id]
            : item.initialCount || 0;
        this.counts.set(item.id, Math.max(0, nextCount));
      }
      if (this.catalog.length > 0) {
        this.selectedId = this.catalog[0].id;
      }
      this.updatePanelState();
      if (this.onInventoryChange) {
        this.onInventoryChange(this.getItems());
      }
      if (this.onSelect) {
        this.onSelect(this.getSelected());
      }
    }

    renderPanel() {
      if (!this.panelEl) return;

      this.panelEl.innerHTML = "";
      this._cardButtons.clear();

      for (const item of this.getItems()) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "coral-card";
        btn.dataset.coralId = item.id;
        btn.style.setProperty("--coral-primary", item.primaryColor);
        btn.style.setProperty("--coral-accent", item.accentColor);

        btn.innerHTML = `
          <span class="coral-hotkey">${item.hotkey}</span>
          <span class="coral-icon-wrap">${buildCoralIconSvg(item)}</span>
          <span class="coral-name">${item.shortName}</span>
          <span class="coral-count" data-role="count"></span>
        `;

        btn.addEventListener("pointerdown", (event) => {
          if (this.onCardPointerDown) {
            this.onCardPointerDown(item.id, event);
          }
        });

        btn.addEventListener("click", () => {
          this.select(item.id);
        });

        this.panelEl.appendChild(btn);
        this._cardButtons.set(item.id, btn);
      }

      this.updatePanelState();
    }

    updatePanelState() {
      if (!this.panelEl) return;

      for (const item of this.getItems()) {
        const btn = this._cardButtons.get(item.id);
        if (!btn) continue;

        btn.classList.toggle("is-selected", item.selected);
        btn.classList.toggle("is-empty", item.count <= 0);
        btn.setAttribute("aria-pressed", String(item.selected));
        btn.setAttribute(
          "aria-label",
          `${item.name} — ${item.count} available`
        );

        const countEl = btn.querySelector('[data-role="count"]');
        if (countEl) {
          countEl.textContent = `${item.count} avail`;
        }
      }
    }
  }

  CoralBuilder.CoralSelection = CoralSelection;
})(window);
