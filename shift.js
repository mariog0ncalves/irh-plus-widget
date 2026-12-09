(function () {
  if ("Notification" in window && Notification.permission === "default") {
    Notification.requestPermission();
  }

  var U = window.STPUtils;
  var notificationSent = false;

  var DEFAULT_EXPECTED_SECONDS = 7 * 3600 + 40 * 60;

  /*
   * Today's punches from the iRH API, forwarded by api-hook.js. The dashboard
   * requests `time-entries?filter[date]=<today>`; the body is
   * { success, data: { results: [ { date, schedule, intervals: [...] } ] } }.
   * Each punch is kept as its exact instant (`occurred_at_utc`, with seconds),
   * so every duration is a plain difference of instants: no rounding to the
   * minute and no timezone/midnight issues.
   */
  var apiDay = null; // { date, expectedSeconds, pairs: [{ entrada: ms, saida: ms|null }] }

  window.addEventListener("message", function (event) {
    var data = event.data;
    if (
      event.source !== window ||
      event.origin !== location.origin ||
      !data ||
      data.source !== "irh-plus-widget" ||
      data.type !== "time-entries"
    )
      return;
    var body = data.payload.data || data.payload;
    var today = U.todayISO();
    var day = (body.results || []).find(function (result) {
      return result.date === today;
    });
    if (!day) return;
    var minWorkMinutes = day.schedule && day.schedule.min_work_minutes;
    apiDay = {
      date: today,
      expectedSeconds: minWorkMinutes
        ? minWorkMinutes * 60
        : DEFAULT_EXPECTED_SECONDS,
      pairs: (day.intervals || [])
        .filter(function (interval) {
          return interval.clock_in;
        })
        .map(function (interval) {
          return {
            entrada: Date.parse(interval.clock_in.occurred_at_utc),
            saida: interval.clock_out
              ? Date.parse(interval.clock_out.occurred_at_utc)
              : null,
          };
        }),
    };
  });

  /* Dashboard "Picagens de hoje" (HH:MM only): each row is an Entrada/Saída pair; an open pair has Saída "--:--". */
  function pairsFromDashboard(table) {
    var midnight = new Date().setHours(0, 0, 0, 0);
    function toInstant(cell) {
      var seconds = U.parseClock(cell.textContent);
      return seconds === null ? null : midnight + seconds * 1000;
    }
    return table.rows
      .map(function (cells) {
        return {
          entrada: toInstant(cells[table.cols.entrada]),
          saida: toInstant(cells[table.cols.saida]),
        };
      })
      .filter(function (pair) {
        return pair.entrada !== null;
      });
  }

  /*
   * Prefer the API (exact seconds) while it still describes what the table
   * shows; if a new punch appears in the table first, use the table until the
   * API is fetched again.
   */
  function dashboardSource(table) {
    var htmlPairs = pairsFromDashboard(table);
    if (
      apiDay &&
      apiDay.date === U.todayISO() &&
      apiDay.pairs.length === htmlPairs.length
    )
      return apiDay;
    return { pairs: htmlPairs, expectedSeconds: DEFAULT_EXPECTED_SECONDS };
  }

  /** Worked time in ms: closed intervals + the open one up to `now`. */
  function workedMs(pairs, now) {
    return pairs.reduce(function (total, pair) {
      return (
        total +
        Math.max(0, (pair.saida === null ? now : pair.saida) - pair.entrada)
      );
    }, 0);
  }

  /** Instant -> local wall clock "HH:MM:SS". */
  function clockOf(ms) {
    var d = new Date(ms);
    return U.formatTime(
      d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds(),
    );
  }

  function buildStatusHTML(remainingSeconds, estimatedExitMs) {
    var t = U.getTheme();

    if (remainingSeconds > 0) {
      var estimatedExitTimeString = clockOf(estimatedExitMs);
      return {
        accentColor: t.warning,
        html:
          U.metricHTML(
            "Tempo restante",
            U.formatTime(remainingSeconds),
            t.warning,
          ) + U.metricHTML("Saída estimada", estimatedExitTimeString),
      };
    }

    if (
      !notificationSent &&
      "Notification" in window &&
      Notification.permission === "granted"
    ) {
      var n = new Notification("Turno completo", {
        body: "Já completaste as 7h40 de trabalho.",
        icon: location.origin + "/favicon.ico",
      });
      n.onclick = function () {
        window.focus();
      };
    }
    notificationSent = true;

    return {
      accentColor: t.success,
      html: U.metricHTML(
        "Tempo excedido",
        "+" + U.formatTime(Math.abs(remainingSeconds)),
        t.success,
      ),
    };
  }

  function renderBody(source) {
    var now = Date.now();
    var totalExpectedSeconds = source.expectedSeconds;
    var worked = workedMs(source.pairs, now);
    var totalSeconds = Math.floor(worked / 1000);
    var remainingSeconds = totalExpectedSeconds - totalSeconds;
    /* With an open interval this equals last entrada + (expected - closed intervals): fixed to the second. */
    var estimatedExitMs = now + (totalExpectedSeconds * 1000 - worked);
    var status = buildStatusHTML(remainingSeconds, estimatedExitMs);
    var progressPercent = Math.min(
      100,
      Math.round((totalSeconds / totalExpectedSeconds) * 100),
    );

    return (
      U.metricHTML(
        "Horas cumpridas",
        U.formatTime(totalSeconds),
        null,
        U.progressHTML(progressPercent, status.accentColor),
      ) + status.html
    );
  }

  U.registerPanel({
    id: "shift-timer-panel",
    prefix: "stp",
    title: "Turno",
    detect: function (root) {
      var dashboard = U.findTable(root, {
        entrada: /^entrada$/i,
        saida: /^saída$/i,
        horas: /^horas cumpridas$/i,
      });
      return dashboard && dashboardSource(dashboard);
    },
    renderBody: renderBody,
  });
})();
