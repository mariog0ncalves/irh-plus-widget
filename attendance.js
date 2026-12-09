(function () {
  var U = window.STPUtils;

  /*
   * Overtime is not calculated here: the iRH applies its own rules and reports
   * each day's overtime, so rule changes on their side need no change here.
   * API: `overtime_seconds` per day (exact). Table fallback: rows tagged
   * "Horas Extra" -> Horas Cumpridas - 7h40 (minute precision).
   */
  var MIN_WORK_SECONDS = 7 * 3600 + 40 * 60;

  /* Days of the attendances page from the iRH API, forwarded by api-hook.js. */
  var apiDays = null;

  window.addEventListener("message", function (event) {
    var data = event.data;
    if (
      event.source !== window ||
      event.origin !== location.origin ||
      !data ||
      data.source !== "irh-plus-widget" ||
      data.type !== "attendances"
    )
      return;
    var body = data.payload.data || data.payload;
    if (!Array.isArray(body.results)) return;
    apiDays = body.results.map(function (day) {
      return {
        date: day.date,
        incomplete: !!day.state && day.state.code === "INCOMPLETE",
        overtimeSeconds: day.overtime_seconds || 0,
      };
    });
  });

  /* Estado text is the state plus optional tags, e.g. "IncompletoAusência", "CompletoHoras Extra". */
  function daysFromTable(table) {
    return table.rows.map(function (cells) {
      var estado = cells[table.cols.estado].textContent.trim();
      var worked = U.parseDuration(cells[table.cols.horas].textContent);
      var dmy = /(\d{2})-(\d{2})-(\d{4})/.exec(
        cells[table.cols.data].textContent,
      );
      return {
        date: dmy ? dmy[3] + "-" + dmy[2] + "-" + dmy[1] : "",
        incomplete: /^incompleto/i.test(estado),
        overtimeSeconds:
          /horas extra/i.test(estado) && worked !== null
            ? Math.max(0, worked - MIN_WORK_SECONDS)
            : 0,
      };
    });
  }

  /* Use the API while it describes the table shown (same number of days). */
  function attendanceDays(table) {
    return apiDays && apiDays.length === table.rows.length
      ? apiDays
      : daysFromTable(table);
  }

  /* Today is still in progress, so it is never counted as a day to justify. */
  function calculateData(days) {
    var horasExtraSeconds = 0;
    var nIncompleto = 0;
    var today = U.todayISO();

    days.forEach(function (day) {
      if (day.incomplete && day.date !== today) nIncompleto++;
      horasExtraSeconds += day.overtimeSeconds;
    });

    return { horasExtraSeconds: horasExtraSeconds, nIncompleto: nIncompleto };
  }

  function renderBody(table) {
    var data = calculateData(attendanceDays(table));
    var t = U.getTheme();

    return (
      U.metricHTML(
        "Horas extra acumuladas",
        U.formatTime(data.horasExtraSeconds),
        t.success,
      ) +
      U.metricHTML(
        "Dias por justificar",
        data.nIncompleto,
        data.nIncompleto > 0 ? t.danger : t.success,
      )
    );
  }

  U.registerPanel({
    id: "assiduidade-panel",
    prefix: "ass",
    title: "Assiduidade",
    detect: function (root) {
      return U.findTable(root, {
        data: /^data$/i,
        horas: /^horas cumpridas$/i,
        estado: /^estado$/i,
      });
    },
    renderBody: renderBody,
  });
})();
