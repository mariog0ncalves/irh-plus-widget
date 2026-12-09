/*
 * Runs in the page's own JS world (manifest "world": "MAIN") so it can see the
 * responses the iRH app receives. It only reads the time-entries and
 * attendances responses and forwards them to the content scripts; requests are
 * never changed or created.
 */
(function () {
  var FORWARDED = [
    { type: "time-entries", url: /\/attendances\/time-entries(\?|$)/ },
    { type: "attendances", url: /\/employees\/[^/]+\/attendances(\?|$)/ },
  ];

  function typeOf(url) {
    var match = FORWARDED.find(function (f) {
      return f.url.test(url || "");
    });
    return match ? match.type : null;
  }

  function forward(url, payload) {
    var type = typeOf(url);
    if (!type || !payload) return;
    window.postMessage(
      { source: "irh-plus-widget", type: type, payload: payload },
      location.origin,
    );
  }

  var originalFetch = window.fetch;
  window.fetch = function () {
    return originalFetch.apply(this, arguments).then(function (response) {
      if (typeOf(response.url)) {
        response
          .clone()
          .json()
          .then(function (payload) {
            forward(response.url, payload);
          })
          .catch(function () {});
      }
      return response;
    });
  };

  var originalSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function () {
    var xhr = this;
    xhr.addEventListener("load", function () {
      if (!typeOf(xhr.responseURL)) return;
      if (xhr.responseType === "json")
        return forward(xhr.responseURL, xhr.response);
      if (xhr.responseType !== "" && xhr.responseType !== "text") return;
      try {
        forward(xhr.responseURL, JSON.parse(xhr.responseText));
      } catch (e) {
        /* not JSON (e.g. an error page) */
      }
    });
    return originalSend.apply(this, arguments);
  };
})();
