<p align="center">
    <img width="128px" height="128px" src="icons/ico.png">
</p>

# ⏱ iRH+ Widget — Your Work Companion!

**Never lose track of your work hours again!** iRH+ Widget is a sleek browser extension for the [iRH](https://irh.pt) platform that gives you real-time dashboards for your **shift timer** and **attendance overview** — right on the page!

---

## 🚀 Features

### 🕐 Shift Panel (Dashboard "Picagens de hoje")

- **Live Shift Timer** — Instantly see how many hours you've clocked today, updated every second.
- **Time Remaining** — Know exactly how much time is left before your shift is complete (the schedule's required time from the iRH, 7h40 by default).
- **Estimated Exit Time** — Get a real-time estimate of when you can head home. 🎉
- **Overtime Tracking** — Already past your shift? The counter flips to show how much extra time you've put in.
- **Progress Bar** — A visual indicator of your shift completion at a glance.
- **Desktop Notifications** — Get notified when your shift is complete.
- **Live DOM Updates** — The panel detects new clock entries ("Registar picagem") instantly, no page refresh needed.

### 📊 Attendance Panel (`/attendances` tab)

- **Extra Hours Tracker** — Sums the overtime the iRH itself reports per day (`overtime_seconds`; in the table, the days tagged "Horas Extra"), so it follows the iRH rules automatically.
- **Incomplete Days Counter** — Shows how many days are marked "Incompleto" and need justification (today is ignored, as it is still in progress).
- **Auto-updates on Search** — Panel refreshes automatically when the date filter or the page of the table changes.

### ⚙️ Shared Settings (both panels)

- **Dark / Light Theme** — Toggle via the ⋮ settings menu; persisted in localStorage.
- **Horizontal / Vertical Layout** — Compact bar (default) or stacked card; persisted in localStorage.
- **Auto Refresh Session** — Optional 1-hour auto-reload with a snackbar notification before refreshing.
- **Blends with iRH** — Uses the new iRH palette and the page font.
- **Cross-Browser Support** — Works on **Chrome 111+** (Manifest V3) and **Firefox 128+** (Manifest V2).

---

## 📸 How It Works

Once installed, open the new iRH (`https://<company>.irh.pt`). It is a single-page app with tabs, so the widget watches the **active tab** and shows the matching panel:

| Tab            | Panel          | What it shows                                          |
| -------------- | -------------- | ------------------------------------------------------ |
| `/dashboard`   | 🕐 Turno       | Hours worked, time remaining, estimated exit, overtime |
| `/attendances` | 📊 Assiduidade | Extra hours accumulated, days pending justification    |

A floating panel appears in the bottom-right corner. Click **⋮** to access the settings menu.

The table only shows `HH:MM`, so `api-hook.js` (running in the page) also reads the `attendances/time-entries?filter[date]=<today>` response the dashboard already requests. Every punch is taken as its exact instant (`occurred_at_utc`, to the second) and the required time comes from the schedule (`min_work_minutes`). Worked time, time remaining and estimated exit are differences of those instants, so they match the iRH's own `time_worked` to the second. Until that response is captured, or if the table shows a newer punch than it, the panel falls back to the table (minute precision).

The Assiduidade panel likewise reads the `employees/<id>/attendances?...` response of the listed page (`overtime_seconds` and `state.code` per day), falling back to the table.

---

## 🛠 Installation

### Firefox (Developer Edition Only)

1. Download `irh-plus-widget-firefox-vX.Y.Z.xpi` from the latest [release](https://github.com/mariog0ncalves/irh-plus-widget/releases/latest).
2. Open Firefox and go to `about:config`.
3. Swap flag `xpinstall.signatures.required` to `false`.
4. Open Firefox and go to `about:addons`.
5. Click the gear icon → **Install Add-on From File…**
6. Select the `.xpi` file — done!

### Chrome

1. Download `irh-plus-widget-chrome-vX.Y.Z.zip` from the latest [release](https://github.com/mariog0ncalves/irh-plus-widget/releases/latest) and unzip it (or clone this repo and run `npm run build:chrome`).
2. Open Chrome and navigate to `chrome://extensions`.
3. Enable **Developer mode** (top right).
4. Click **Load unpacked** and select the extracted (or project) folder.

---

## 📦 Build from Scratch Scripts

Requires a POSIX shell with `zip` (e.g. Git Bash / WSL on Windows). The version in the file name comes from `package.json`; keep it in sync with both manifests.

```bash
# Prepare manifest + package irh-plus-widget-chrome-v<version>.zip
npm run build:chrome

# Prepare manifest + package irh-plus-widget-firefox-v<version>.xpi
npm run build:firefox
```

---

## 🧑‍💻 Author

Made with ❤️ by **fire.bolas@irh.pt**

---

## 📄 License

ISC
