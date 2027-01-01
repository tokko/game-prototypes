// GPU time of the last finished frames, in milliseconds; null where the browser does not tell.
export function createTimer(gl) {
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const waiting = [];
  const free = [];
  let running = null;
  let last = null;

  function collect() {
    while (waiting.length) {
      const query = waiting[0];
      if (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) return;
      waiting.shift();
      if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) {
        const ms = gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6;
        last = last === null ? ms : last * 0.9 + ms * 0.1;
      }
      free.push(query);
    }
  }

  return {
    get ms() { return last; },
    begin() {
      if (!ext) return;
      collect();
      if (waiting.length > 6) return;
      running = free.pop() ?? gl.createQuery();
      gl.beginQuery(ext.TIME_ELAPSED_EXT, running);
    },
    end() {
      if (!running) return;
      gl.endQuery(ext.TIME_ELAPSED_EXT);
      waiting.push(running);
      running = null;
    },
  };
}
