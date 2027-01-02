dash.calc('projection', {
  title: 'Projected logical qubits by scenario',
  description: 'Logical qubits grown from the base demo at each scenario\'s doubling time, quarterly to 2050. Illustrative, not a forecast.',
  inputs: ['proj_assumptions'],
  fn: (assumptions) => {
    const out = [];
    assumptions.forEach((a) => {
      const t0 = qdYear(a.base_date);
      for (let t = t0; t <= 2050; t += 0.25) {
        out.push({scenario: a.scenario, t: Math.round(t * 100) / 100, logical: Math.round(a.base_logical * Math.pow(2, (t - t0) * 12 / a.doubling_months))});
      }
    });
    return out;
  }
});

dash.calc('crossings', {
  title: 'Year each scenario reaches the logical qubits needed',
  description: 'Base year + doubling time x log2(qubits needed / base logical qubits), for the ECC-256 and RSA-2048 estimates.',
  inputs: ['proj_assumptions', 'target'],
  fn: (assumptions, target) => {
    const ecc = (target.find((r) => r.id === 'ecc256_logical') || {}).value;
    const rsa = (target.find((r) => r.id === 'rsa2048_logical') || {}).value;
    if (!ecc || !rsa) return [];
    return assumptions.map((a) => {
      const t0 = qdYear(a.base_date);
      const when = (n) => Math.floor(t0 + a.doubling_months / 12 * Math.log2(n / a.base_logical));
      return {scenario: a.scenario, doubling_months: a.doubling_months, ecc_year: when(ecc), rsa_year: when(rsa)};
    });
  }
});

dash.calc('qbi', {
  title: 'DARPA QBI Stage C teams',
  description: 'Number of organisations in DARPA QBI Stage C.',
  inputs: ['qbi_teams'],
  fn: (teams) => [{teams: teams.length}]
});

dash.onData(() => {
  document.querySelectorAll('.qd-sw').forEach((sw) => {
    if (sw.classList.contains('qd-sw-band')) sw.style.background = 'var(--cds-chart-muted)';
    else if (sw.classList.contains('qd-sw-line')) sw.style.background = 'var(--cds-chart-status-critical)';
    else if (sw.classList.contains('qd-sw-hollow')) sw.style.borderColor = dash.colors[+sw.getAttribute('data-c')] || dash.colors[0];
    else sw.style.background = dash.colors[+sw.getAttribute('data-c')] || dash.colors[0];
  });
});

document.querySelectorAll('#context').forEach((d) => d.addEventListener('toggle', () => { if (d.open) dash.draw('timelineChart'); }));

(function () {
  const LANES = ['Hardware', 'Attack cost', 'Standards & policy', 'Adoption'];
  const parse = (s) => { const [y, m] = String(s).split('-'); return new Date(Date.UTC(+y, (+m || 1) - 1, 15)); };
  const failed = (el, s) => { el.replaceChildren(); el.textContent = s.status === 'error' ? 'This chart failed to load.' : '—'; };
  const axisStyle = (g, h) => { g.select('.domain').remove(); g.selectAll('line').attr('stroke', 'var(--cds-chart-grid)').attr('y1', -h); };
  const link = (href, text) => { const u = qdSafeUrl(href); if (!u) return document.createTextNode(text); const a = document.createElement('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener'; a.textContent = text; return a; };
  const chip = (text, cls) => { const s = document.createElement('span'); s.className = 'qd-chip ' + cls; s.textContent = text; return s; };
  const tableFail = (tb, s, n) => { const tr = document.createElement('tr'); const td = document.createElement('td'); td.colSpan = n; td.textContent = s.status === 'error' ? 'This table failed to load.' : '—'; tr.appendChild(td); tb.appendChild(tr); };

  function simple(name, src, fn) {
    dash.draw(name, (el) => {
      const s = dash.data(src);
      if (s.status !== 'ok' || !s.data) { el.textContent = s.status === 'error' ? 'failed' : '—'; return; }
      el.textContent = fn(s.data);
    });
  }
  const row = (d, k, v) => (d || []).find((r) => r[k] === v);
  simple('ansFast', 'crossings', (d) => row(d, 'scenario', 'Fast')?.ecc_year ?? '—');
  simple('ansSlow', 'crossings', (d) => row(d, 'scenario', 'Slow')?.ecc_year ?? '—');
  simple('fcLo', 'forecast', (d) => row(d, 'horizon', 'Within 10 years')?.low ?? '—');
  simple('fcHi', 'forecast', (d) => row(d, 'horizon', 'Within 10 years')?.high ?? '—');
  simple('qbiCount', 'qbi', (d) => d[0] ? d[0].teams : '—');

  const gapClass = {Met: 'ok', Far: 'warn', 'Very far': 'bad'};
  dash.draw('gapRows', (tb) => {
    const s = dash.data('crqc_gap');
    tb.replaceChildren();
    if (s.status !== 'ok') return tableFail(tb, s, 5);
    s.data.forEach((r) => {
      const tr = document.createElement('tr');
      const c1 = document.createElement('td'); c1.className = 'qd-strong'; c1.textContent = r.dimension;
      const c2 = document.createElement('td'); c2.append(link(r.url, r.needed));
      const c3 = document.createElement('td'); c3.append(r.url2 ? link(r.url2, r.best) : document.createTextNode(r.best));
      if (r.note) { const n = document.createElement('div'); n.className = 'qd-muted'; n.textContent = r.note; c3.appendChild(n); }
      const c4 = document.createElement('td'); c4.textContent = r.who;
      const c5 = document.createElement('td'); c5.append(chip(r.status, gapClass[r.status] || ''));
      const g = document.createElement('div'); g.className = 'qd-muted'; g.textContent = r.gap; c5.appendChild(g);
      tr.append(c1, c2, c3, c4, c5); tb.appendChild(tr);
    });
  });

  const readyClass = {Ready: 'ok', Partial: 'warn', 'Not ready': 'bad'};
  dash.draw('readinessRows', (tb) => {
    const s = dash.data('readiness');
    tb.replaceChildren();
    if (s.status !== 'ok') return tableFail(tb, s, 7);
    s.data.forEach((r) => {
      const tr = document.createElement('tr');
      const c = (txt) => { const td = document.createElement('td'); td.textContent = txt; return td; };
      const u = document.createElement('td'); u.className = 'qd-strong'; u.append(link(r.url, r.use_case));
      const st = document.createElement('td'); st.append(chip(r.status, readyClass[r.status] || ''));
      const dep = document.createElement('td'); dep.append(r.url2 ? link(r.url2, r.deployment) : document.createTextNode(r.deployment));
      tr.append(u, c(r.protects), st, c(r.standard), c(r.protocol), c(r.products), dep);
      tb.appendChild(tr);
    });
  });

  dash.draw('deadlineRows', (tb) => {
    const s = dash.data('deadlines');
    tb.replaceChildren();
    if (s.status !== 'ok') return tableFail(tb, s, 3);
    s.data.forEach((r) => {
      const tr = document.createElement('tr');
      const a = document.createElement('td'); a.textContent = r.year;
      const b = document.createElement('td'); b.append(link(r.url, r.authority));
      const m = document.createElement('td'); m.textContent = r.milestone;
      tr.append(a, b, m); tb.appendChild(tr);
    });
  });

  dash.draw('atRiskRows', (tb) => {
    const s = dash.data('at_risk');
    tb.replaceChildren();
    if (s.status !== 'ok') return tableFail(tb, s, 5);
    s.data.forEach((r) => {
      const tr = document.createElement('tr');
      const c = (txt) => { const td = document.createElement('td'); td.textContent = txt; return td; };
      const a = document.createElement('td'); a.className = 'qd-strong'; a.textContent = r.algorithm;
      const safe = String(r.attack).startsWith('Grover');
      const v = document.createElement('td'); v.append(chip(safe ? 'Stays safe' : 'Breakable by a CRQC', safe ? 'ok' : 'bad'));
      const t = document.createElement('div'); t.className = 'qd-muted'; t.textContent = r.attack + '. ' + r.verdict; v.appendChild(t);
      const src = document.createElement('td'); src.append(link(r.url, r.source));
      tr.append(a, c(r.used_for), c(r.logical_needed == null ? '—' : qdFmt(r.logical_needed)), v, src);
      tb.appendChild(tr);
    });
  });

  const aiClass = {'Demonstrated': 'warn', 'No evidence': 'ok', 'Reported, not independently verified': 'bad'};
  dash.draw('aiRows', (tb) => {
    const s = dash.data('ai_cryptanalysis');
    tb.replaceChildren();
    if (s.status !== 'ok') return tableFail(tb, s, 5);
    s.data.forEach((r) => {
      const tr = document.createElement('tr');
      const c = (txt) => { const td = document.createElement('td'); td.textContent = txt; return td; };
      const a = document.createElement('td'); a.className = 'qd-strong'; a.textContent = r.area;
      const st = document.createElement('td'); st.append(chip(r.status, aiClass[r.status] || ''));
      const src = document.createElement('td'); src.append(link(r.url, r.source));
      if (r.url2) { src.append(document.createTextNode(' · ')); src.append(link(r.url2, 'more')); }
      tr.append(a, c(r.shown), st, c(r.breaks_math), src);
      tb.appendChild(tr);
    });
  });

  dash.draw('crossingRows', (tb) => {
    const s = dash.data('crossings');
    tb.replaceChildren();
    if (s.status !== 'ok') return tableFail(tb, s, 4);
    s.data.forEach((r) => {
      const tr = document.createElement('tr');
      [r.scenario, String(r.doubling_months), String(r.ecc_year), String(r.rsa_year)].forEach((v) => { const td = document.createElement('td'); td.textContent = v; tr.appendChild(td); });
      tb.appendChild(tr);
    });
  });

  dash.draw('projectionChart', (el) => {
    const P = dash.data('projection'), L = dash.data('logical_points'), T = dash.data('target'), C = dash.data('crossings'), TH = dash.data('threshold_history');
    const bad = [P, L, T].find((s) => s.status !== 'ok');
    if (bad) return failed(el, bad);
    el.replaceChildren();
    const W = el.clientWidth || 360, H = W < 480 ? 280 : 340, m = {t: 16, r: 22, b: 24, l: 40};
    const x = d3.scaleLinear().domain([2017, 2050]).range([m.l, W - m.r]);
    const y = d3.scaleLog().domain([0.8, 150000]).range([H - m.b, m.t]).clamp(true);
    const today = 2026 + 11 / 12;
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img')
      .attr('aria-label', 'Projection of error-corrected logical qubits from 2017 to 2050 on a log scale. Logical qubits needed to break RSA-2048 fell from 6,189 (2019) to 1,388 (2026), and for ECC-256 from 2,330 (2017) to 1,200 (2026). Demonstrations meeting a stricter bar (no discarded runs, real-time decoding) reach 8 by Dec 2026; weaker demos reach 48. Growth scenarios reach the qubit count needed between about 2034 and 2049.');
    svg.append('g').attr('transform', `translate(0,${H - m.b})`)
      .call(d3.axisBottom(x).ticks(W < 480 ? 4 : 7).tickFormat(d3.format('d')).tickSize(0)).call((g) => axisStyle(g, H - m.b - m.t));
    svg.append('g').attr('transform', `translate(${m.l},0)`)
      .call(d3.axisLeft(y).tickValues([1, 10, 100, 1000, 10000, 100000]).tickFormat(d3.format('~s')).tickSize(0))
      .call((g) => { g.select('.domain').remove(); g.selectAll('text').attr('dx', '-4'); g.selectAll('line').attr('stroke', 'var(--cds-chart-grid)').attr('x2', W - m.l - m.r).style('stroke-opacity', 0.6); });
    const by = (sc) => P.data.filter((r) => r.scenario === sc);
    const fast = by('Fast'), slow = by('Slow'), central = by('Central');
    const band = fast.map((f, i) => ({t: f.t, hi: f.logical, lo: (slow[i] || {}).logical || 1}));
    svg.append('path').datum(band).style('fill', 'var(--cds-chart-muted)').attr('opacity', 0.7)
      .attr('d', d3.area().x((r) => x(r.t)).y0((r) => y(r.lo)).y1((r) => y(Math.min(r.hi, 150000))));
    [fast, slow].forEach((rows) => svg.append('path').datum(rows).attr('fill', 'none').style('stroke', dash.colors[0]).attr('stroke-width', 1).attr('opacity', 0.5).attr('d', d3.line().x((r) => x(r.t)).y((r) => y(r.logical))));
    svg.append('path').datum(central).attr('fill', 'none').style('stroke', dash.colors[0]).attr('stroke-width', 2).attr('stroke-dasharray', '6 4').attr('d', d3.line().x((r) => x(r.t)).y((r) => y(r.logical)));
    const ecc = (T.data.find((r) => r.id === 'ecc256_logical') || {}).value, rsa = (T.data.find((r) => r.id === 'rsa2048_logical') || {}).value;
    [ecc, rsa].forEach((v) => v && svg.append('line').attr('x1', x(today)).attr('x2', W - m.r).attr('y1', y(v)).attr('y2', y(v)).style('stroke', 'var(--cds-chart-status-critical)').attr('stroke-width', 1.5));
    if (ecc && rsa) svg.append('text').attr('x', W - m.r - 2).attr('y', y(rsa) - 6).attr('text-anchor', 'end').style('fill', 'var(--color-fg)').text((W < 480 ? '' : 'Needed now: ') + 'ECC ≈' + qdFmt(ecc) + ' · RSA ≈' + qdFmt(rsa));
    const tip = qdTip(el);
    if (TH.status === 'ok') ['ECC-256', 'RSA-2048'].forEach((tg) => {
      const pts = TH.data.filter((r) => r.target === tg).map((r) => ({t: qdYear(r.date), v: r.logical, r})).sort((a, b) => a.t - b.t);
      if (!pts.length) return;
      const steps = pts.map((p) => ({t: p.t, v: p.v})).concat([{t: today, v: pts[pts.length - 1].v}]);
      svg.append('path').datum(steps).attr('fill', 'none').style('stroke', 'var(--cds-chart-status-critical)').attr('stroke-width', 1.5).attr('opacity', 0.55)
        .attr('d', d3.line().curve(d3.curveStepAfter).x((p) => x(p.t)).y((p) => y(p.v)));
      pts.forEach((p, i) => {
        svg.append('circle').attr('cx', x(p.t)).attr('cy', y(p.v)).attr('r', 3.5).style('fill', 'var(--cds-chart-status-critical)')
          .on('pointermove', (ev) => tip.show(ev, [tg + ' needs ' + qdFmt(p.v) + ' logical qubits', qdMonth(p.r.date) + ' · ' + p.r.who, p.r.note]))
          .on('pointerleave', () => tip.hide());
        if (i === 0) svg.append('text').attr('x', x(p.t) + 4).attr('y', y(p.v) - 6).style('fill', 'var(--color-fg)').text(tg + ' ' + qdFmt(p.v));
      });
    });
    svg.append('line').attr('x1', x(today)).attr('x2', x(today)).attr('y1', m.t).attr('y2', H - m.b).style('stroke', 'var(--cds-chart-reference)').attr('stroke-dasharray', '2 3');
    svg.append('text').attr('x', x(today) + 4).attr('y', H - m.b - 6).text('Today');
    if (C.status === 'ok' && ecc) C.data.forEach((c) => {
      const cx = x(c.ecc_year + 0.5);
      svg.append('circle').attr('cx', cx).attr('cy', y(ecc)).attr('r', 4).style('fill', 'var(--cds-chart-status-critical)')
        .on('pointermove', (ev) => tip.show(ev, [c.scenario + ' scenario reaches ECC-256 need ~' + c.ecc_year, 'RSA-2048 need ~' + c.rsa_year, 'Assumes doubling every ' + c.doubling_months + ' months']))
        .on('pointerleave', () => tip.hide());
      if (c.scenario === 'Central') svg.append('text').attr('x', cx).attr('y', y(ecc) + 16).attr('text-anchor', 'middle').style('fill', 'var(--color-fg)').text('~' + c.ecc_year);
    });
    L.data.forEach((p) => {
      const cx = x(qdYear(p.date)), cy = y(p.logical);
      const g = svg.append('g');
      if (p.kind === 'Meets stricter bar') g.append('circle').attr('cx', cx).attr('cy', cy).attr('r', 5.5).style('fill', dash.colors[1]);
      else if (p.kind === 'Weaker demo') g.append('circle').attr('cx', cx).attr('cy', cy).attr('r', 4.5).style('fill', 'var(--color-panel)').style('stroke', dash.colors[1]).attr('stroke-width', 2);
      else g.append('rect').attr('x', cx - 5).attr('y', cy - 5).attr('width', 10).attr('height', 10).style('fill', 'var(--color-panel)').style('stroke', dash.colors[2]).attr('stroke-width', 2);
      g.append('circle').attr('cx', cx).attr('cy', cy).attr('r', 13).attr('fill', 'transparent')
        .on('pointermove', (ev) => tip.show(ev, [p.who + ': ' + qdFmt(p.logical) + ' logical', qdMonth(p.date) + ' · ' + p.kind, p.note]))
        .on('pointerleave', () => tip.hide());
    });
  });

  dash.draw('timelineChart', (el) => {
    const s = dash.data('milestones');
    if (s.status !== 'ok' || !s.data.length) return failed(el, s);
    el.replaceChildren();
    const W = el.clientWidth || 360, laneH = 54, top = 4, left = 10, right = 10;
    const H = top + LANES.length * laneH + 24;
    const x = d3.scaleUtc().domain([new Date(Date.UTC(2019, 9, 1)), new Date(Date.UTC(2027, 0, 1))]).range([left, W - right]);
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img')
      .attr('aria-label', 'Timeline of quantum computing and post-quantum cryptography milestones from 2020 to 2026 in four tracks: hardware, attack cost, standards and policy, and adoption. Most milestones cluster after 2022.');
    svg.append('g').attr('transform', `translate(0,${H - 20})`)
      .call(d3.axisBottom(x).ticks(d3.utcYear.every(W < 420 ? 2 : 1)).tickFormat(d3.utcFormat('%Y')).tickSize(0))
      .call((g) => axisStyle(g, H - 24));
    const tip = qdTip(el);
    LANES.forEach((lane, i) => {
      const y0 = top + i * laneH;
      svg.append('text').attr('x', left).attr('y', y0 + 12).text(lane).style('fill', 'var(--color-fg)');
      svg.append('line').attr('x1', left).attr('x2', W - right).attr('y1', y0 + 34).attr('y2', y0 + 34).style('stroke', 'var(--cds-chart-grid)');
      const seen = {};
      s.data.filter((r) => r.lane === lane).forEach((r) => {
        const n = (seen[r.date] = (seen[r.date] || 0) + 1) - 1;
        svg.append('circle').attr('cx', Math.min(W - right - 6, x(parse(r.date)) + n * 7)).attr('cy', y0 + 34).attr('r', 6)
          .style('fill', dash.colors[i % dash.colors.length]).style('stroke', 'var(--color-panel)').attr('stroke-width', 1.5)
          .style('cursor', 'pointer')
          .on('pointermove', (ev) => tip.show(ev, [r.milestone, qdMonth(r.date) + ' · ' + r.lane, r.detail]))
          .on('pointerleave', () => tip.hide())
          .on('click', () => { const u = qdSafeUrl(r.url); if (u) window.open(u, '_blank', 'noopener'); });
      });
    });
  });
})();
