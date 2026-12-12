// Minimal standalone runtime for the dashboard: loads public JSON datasets,
// runs calculations, and draws each [data-draw] element.
(function () {
  const DATASETS = ['target', 'forecast', 'deadlines', 'milestones', 'logical_points', 'proj_assumptions',
    'threshold_history', 'crqc_gap', 'readiness', 'qbi_teams', 'at_risk', 'ai_cryptanalysis'];
  const store = {}, calcs = {}, draws = {}, dataCbs = [];
  let ready = false;
  const run = (n) => document.querySelectorAll('[data-draw="' + n + '"]').forEach((el) => {
    try { draws[n](el); } catch (e) { console.error('draw ' + n, e); }
  });
  window.dash = {
    colors: ['#2f6fbf', '#d0731f', '#7b5cc4', '#2a9d8f', '#c2417a', '#7a8b2e'],
    data: (id) => store[id] || {status: 'loading'},
    calc: (name, spec) => { calcs[name] = spec; },
    draw: (name, fn) => { if (fn) draws[name] = fn; if (ready && draws[name]) run(name); },
    onData: (cb) => { dataCbs.push(cb); if (ready) cb(); }
  };
  async function load() {
    await Promise.all(DATASETS.map(async (id) => {
      try {
        const r = await fetch('data/' + id + '.json', {cache: 'no-cache'});
        if (!r.ok) throw new Error(r.status);
        store[id] = {status: 'ok', data: await r.json()};
      } catch (e) { store[id] = {status: 'error'}; }
    }));
    Object.entries(calcs).forEach(([name, spec]) => {
      const ins = spec.inputs.map((i) => store[i] || {status: 'error'});
      if (ins.some((s) => s.status !== 'ok')) { store[name] = {status: 'error'}; return; }
      try { store[name] = {status: 'ok', data: spec.fn(...ins.map((s) => s.data))}; } catch (e) { store[name] = {status: 'error'}; }
    });
    ready = true;
    dataCbs.forEach((cb) => cb());
    Object.keys(draws).forEach(run);
  }
  let t;
  window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { if (ready) ['projectionChart', 'timelineChart'].forEach(run); }, 200); });
  document.addEventListener('DOMContentLoaded', load);
})();
