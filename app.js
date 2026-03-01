/* app.js — Iran Defense Model Dashboard */
(function () {
  'use strict';

  /* ============================================
     THEME TOGGLE
     ============================================ */
  const toggle = document.querySelector('[data-theme-toggle]');
  const root = document.documentElement;
  // Default to dark for this military dashboard
  let theme = 'dark';
  root.setAttribute('data-theme', theme);

  if (toggle) {
    updateToggleIcon();
    toggle.addEventListener('click', () => {
      theme = theme === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', theme);
      toggle.setAttribute('aria-label', `Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`);
      updateToggleIcon();
      updateChartColors();
    });
  }

  function updateToggleIcon() {
    if (!toggle) return;
    toggle.innerHTML = theme === 'dark'
      ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>'
      : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
  }

  /* ============================================
     HELPERS
     ============================================ */
  function fmt(n) {
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(1) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(0) + 'K';
    return '$' + n.toFixed(0);
  }

  function numFmt(n) {
    return n.toLocaleString('en-US');
  }

  function getCS() {
    return getComputedStyle(root);
  }

  function getCSSColor(varName) {
    return getCS().getPropertyValue(varName).trim();
  }

  /* ============================================
     SLIDER BINDINGS
     ============================================ */
  const sliders = {
    drones:           { el: 'sl-drones',           val: 'val-drones',           fmt: v => numFmt(+v) },
    missiles:         { el: 'sl-missiles',          val: 'val-missiles',          fmt: v => numFmt(+v) },
    waves:            { el: 'sl-waves',             val: 'val-waves',             fmt: v => v },
    droneIntercept:   { el: 'sl-droneIntercept',    val: 'val-droneIntercept',    fmt: v => v + '%' },
    missileIntercept: { el: 'sl-missileIntercept',  val: 'val-missileIntercept',  fmt: v => v + '%' },
    droneReplenish:   { el: 'sl-droneReplenish',    val: 'val-droneReplenish',    fmt: v => numFmt(+v) },
    missileReplenish: { el: 'sl-missileReplenish',  val: 'val-missileReplenish',  fmt: v => numFmt(+v) },
    interceptors:     { el: 'sl-interceptors',      val: 'val-interceptors',      fmt: v => numFmt(+v) },
    intPerDrone:      { el: 'sl-intPerDrone',        val: 'val-intPerDrone',        fmt: v => (v / 10).toFixed(1) },
    intPerMissile:    { el: 'sl-intPerMissile',      val: 'val-intPerMissile',      fmt: v => (v / 10).toFixed(1) },
    intProduction:    { el: 'sl-intProduction',      val: 'val-intProduction',      fmt: v => numFmt(+v) },
    ironBeam:         { el: 'sl-ironBeam',           val: 'val-ironBeam',           fmt: v => v },
    ironBeamKills:    { el: 'sl-ironBeamKills',      val: 'val-ironBeamKills',      fmt: v => v },
    ew:               { el: 'sl-ew',                 val: 'val-ew',                 fmt: v => v + '%' },
  };

  // Wire up all sliders
  Object.keys(sliders).forEach(key => {
    const s = sliders[key];
    const el = document.getElementById(s.el);
    const valEl = document.getElementById(s.val);
    if (!el || !valEl) return;
    s.input = el;
    s.display = valEl;
    valEl.textContent = s.fmt(el.value);
    el.addEventListener('input', () => {
      valEl.textContent = s.fmt(el.value);
      runSimulation();
    });
  });

  function getVal(key) {
    const el = sliders[key]?.input;
    return el ? +el.value : 0;
  }

  function setVal(key, value) {
    const s = sliders[key];
    if (!s || !s.input) return;
    s.input.value = value;
    s.display.textContent = s.fmt(value);
  }

  /* ============================================
     SCENARIOS
     ============================================ */
  const scenarios = {
    april2024: {
      drones: 170, missiles: 120, waves: 1, droneIntercept: 99, missileIntercept: 86,
      droneReplenish: 300, missileReplenish: 100,
      interceptors: 5000, intPerDrone: 12, intPerMissile: 20, intProduction: 250,
      ironBeam: 0, ironBeamKills: 15, ew: 5
    },
    october2024: {
      drones: 0, missiles: 200, waves: 1, droneIntercept: 50, missileIntercept: 50,
      droneReplenish: 300, missileReplenish: 100,
      interceptors: 5000, intPerDrone: 12, intPerMissile: 20, intProduction: 250,
      ironBeam: 0, ironBeamKills: 15, ew: 0
    },
    risinglion: {
      drones: 1000, missiles: 525, waves: 12, droneIntercept: 99, missileIntercept: 86,
      droneReplenish: 400, missileReplenish: 100,
      interceptors: 6000, intPerDrone: 12, intPerMissile: 20, intProduction: 250,
      ironBeam: 2, ironBeamKills: 15, ew: 10
    },
    gulfstorm: {
      // Current conflict: Iran hitting 5+ Gulf bases + Israel simultaneously
      // 80K fleet, ~2,700/day split across theaters, lower per-theater intercept
      // Defenders split across Al Udeid, Al Dhafra, Ali Al Salem, Isa AB, Nevatim
      drones: 2700, missiles: 150, waves: 30, droneIntercept: 70, missileIntercept: 65,
      droneReplenish: 500, missileReplenish: 100,
      interceptors: 5000, intPerDrone: 12, intPerMissile: 20, intProduction: 250,
      ironBeam: 1, ironBeamKills: 15, ew: 8
    },
    saturation: {
      // Sustained high-volume campaign: 5,000 drones/wave, 20 waves = 100K drones
      drones: 5000, missiles: 200, waves: 20, droneIntercept: 75, missileIntercept: 70,
      droneReplenish: 500, missileReplenish: 100,
      interceptors: 5000, intPerDrone: 12, intPerMissile: 20, intProduction: 300,
      ironBeam: 2, ironBeamKills: 20, ew: 10
    },
    fullarsenal: {
      // Full 80,000-drone arsenal deployed: ~2,700/day for 30 days = 81,000
      // Plus all remaining ballistic missiles
      // Multi-theater, degraded intercept from overload + split forces
      drones: 10000, missiles: 500, waves: 30, droneIntercept: 65, missileIntercept: 60,
      droneReplenish: 500, missileReplenish: 100,
      interceptors: 7000, intPerDrone: 12, intPerMissile: 20, intProduction: 300,
      ironBeam: 2, ironBeamKills: 20, ew: 5
    }
  };

  document.querySelectorAll('.scenario-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.scenario;
      const sc = scenarios[key];
      if (!sc) return;

      // Update active state
      document.querySelectorAll('.scenario-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      // Set all sliders
      Object.keys(sc).forEach(k => setVal(k, sc[k]));
      runSimulation();
    });
  });

  /* ============================================
     SIMULATION ENGINE
     ============================================ */
  let attritionChart = null;

  function runSimulation() {
    const dronesPerWave = getVal('drones');
    const missilesPerWave = getVal('missiles');
    const totalWaves = getVal('waves');
    const droneInterceptRate = getVal('droneIntercept') / 100;
    const missileInterceptRate = getVal('missileIntercept') / 100;
    const startInterceptors = getVal('interceptors');
    const intPerDrone = getVal('intPerDrone') / 10;
    const intPerMissile = getVal('intPerMissile') / 10;
    const monthlyIntProduction = getVal('intProduction');
    const ironBeamSystems = getVal('ironBeam');
    const ironBeamKillsPerDay = getVal('ironBeamKills');
    const ewPct = getVal('ew') / 100;

    const dailyIntProduction = monthlyIntProduction / 30;
    const ironBeamDailyKills = ironBeamSystems * ironBeamKillsPerDay;

    // Determine wave days (spread waves evenly)
    const waveDays = [];
    if (totalWaves === 1) {
      waveDays.push(1);
    } else {
      for (let i = 0; i < totalWaves; i++) {
        waveDays.push(Math.round(1 + (i * 29) / (totalWaves - 1)));
      }
    }
    const waveSet = new Set(waveDays);

    // Day-by-day simulation
    const days = [];
    let cumLaunched = 0;
    let cumIntercepted = 0;
    let cumThrough = 0;
    let cumIntProduced = 0;
    let interceptorsRemaining = startInterceptors;
    let depletionDay = null;
    let totalIntUsed = 0;

    for (let day = 1; day <= 30; day++) {
      let dayDrones = 0;
      let dayMissiles = 0;

      if (waveSet.has(day)) {
        dayDrones = dronesPerWave;
        dayMissiles = missilesPerWave;
      }

      // EW diverts some drones before they need intercepting
      const ewDiverted = Math.floor(dayDrones * ewPct);
      const dronesNeedingIntercept = dayDrones - ewDiverted;

      // Iron Beam handles some drones (prioritize drones)
      const ironBeamHandled = Math.min(ironBeamDailyKills, dronesNeedingIntercept);
      const dronesForMissileDefense = dronesNeedingIntercept - ironBeamHandled;

      // Calculate interceptors needed
      const intNeededForDrones = Math.ceil(dronesForMissileDefense * droneInterceptRate * intPerDrone);
      const intNeededForMissiles = Math.ceil(dayMissiles * missileInterceptRate * intPerMissile);
      let intNeeded = intNeededForDrones + intNeededForMissiles;

      // Production replenishment (happens each day)
      interceptorsRemaining += dailyIntProduction;
      cumIntProduced += dailyIntProduction;

      // Can we fire enough interceptors?
      let intActuallyUsed = Math.min(intNeeded, Math.max(0, interceptorsRemaining));
      interceptorsRemaining -= intActuallyUsed;
      totalIntUsed += intActuallyUsed;

      // Calculate intercepts
      let dronesIntercepted, missilesIntercepted;

      if (intNeeded > 0 && intActuallyUsed < intNeeded) {
        // Partial interception — proportional
        const ratio = intActuallyUsed / intNeeded;
        dronesIntercepted = Math.floor(dronesForMissileDefense * droneInterceptRate * ratio);
        missilesIntercepted = Math.floor(dayMissiles * missileInterceptRate * ratio);
      } else {
        dronesIntercepted = Math.floor(dronesForMissileDefense * droneInterceptRate);
        missilesIntercepted = Math.floor(dayMissiles * missileInterceptRate);
      }

      // Add Iron Beam kills + EW diverted to intercepted count
      const totalDayIntercepted = dronesIntercepted + missilesIntercepted + ironBeamHandled + ewDiverted;
      const totalDayLaunched = dayDrones + dayMissiles;
      const dayThrough = Math.max(0, totalDayLaunched - totalDayIntercepted);

      cumLaunched += totalDayLaunched;
      cumIntercepted += totalDayIntercepted;
      cumThrough += dayThrough;

      if (interceptorsRemaining <= 0 && depletionDay === null) {
        depletionDay = day;
      }

      days.push({
        day,
        cumLaunched,
        interceptorsRemaining: Math.max(0, interceptorsRemaining),
        cumThrough,
        cumIntProduced,
      });
    }

    // Update chart
    updateAttritionChart(days, depletionDay);

    // Update summary stats
    const penetrationRate = cumLaunched > 0 ? ((cumThrough / cumLaunched) * 100) : 0;
    const avgInterceptCost = 800000; // $800K weighted average
    const avgDroneCost = 35000;
    const avgMissileCost = 200000;
    const totalDefenseCost = totalIntUsed * avgInterceptCost;
    const totalDronesLaunched = dronesPerWave * totalWaves;
    const totalMissilesLaunched = missilesPerWave * totalWaves;
    const totalAttackCost = totalDronesLaunched * avgDroneCost + totalMissilesLaunched * avgMissileCost;
    const exchangeRatio = totalAttackCost > 0 ? (totalDefenseCost / totalAttackCost) : 0;

    document.getElementById('out-launched').textContent = numFmt(cumLaunched);
    document.getElementById('out-intercepted').textContent = numFmt(cumIntercepted);
    document.getElementById('out-through').textContent = numFmt(cumThrough);
    document.getElementById('out-penetration').textContent = penetrationRate.toFixed(1) + '%';

    const depEl = document.getElementById('out-depletion');
    if (depletionDay !== null) {
      depEl.textContent = 'Day ' + depletionDay;
      depEl.className = 'output-stat__value output-stat__value--threat';
    } else {
      depEl.textContent = 'Sufficient';
      depEl.className = 'output-stat__value output-stat__value--ok';
    }

    document.getElementById('out-defenseCost').textContent = fmt(totalDefenseCost);
    document.getElementById('out-attackCost').textContent = fmt(totalAttackCost);
    document.getElementById('out-exchangeRatio').textContent = exchangeRatio >= 1
      ? exchangeRatio.toFixed(1) + ':1 (defender)'
      : '1:' + (1 / Math.max(exchangeRatio, 0.001)).toFixed(1) + ' (attacker)';

    // Magazine warning
    const warning = document.getElementById('magazineWarning');
    const warningText = document.getElementById('magazineWarningText');
    if (depletionDay !== null) {
      warning.classList.add('visible');
      warningText.textContent = `MAGAZINE DEPTH CRISIS — Interceptors depleted on Day ${depletionDay}`;
    } else {
      warning.classList.remove('visible');
    }
  }

  /* ============================================
     ATTRITION CHART
     ============================================ */
  function getChartColors() {
    const cs = getCS();
    return {
      text: getCSSColor('--color-text'),
      textMuted: getCSSColor('--color-text-muted'),
      textFaint: getCSSColor('--color-text-faint'),
      grid: getCSSColor('--color-divider'),
      red: getCSSColor('--color-threat'),
      blue: getCSSColor('--color-blue'),
      orange: getCSSColor('--color-orange'),
      green: getCSSColor('--color-success'),
      surface: getCSSColor('--color-surface'),
    };
  }

  function updateAttritionChart(days, depletionDay) {
    const ctx = document.getElementById('attritionChart');
    if (!ctx) return;

    const c = getChartColors();
    const labels = days.map(d => 'Day ' + d.day);

    const data = {
      labels,
      datasets: [
        {
          label: 'Cumulative Weapons Launched',
          data: days.map(d => d.cumLaunched),
          borderColor: c.red,
          backgroundColor: c.red + '18',
          fill: false,
          tension: 0.3,
          pointRadius: 0,
          pointHoverRadius: 4,
          borderWidth: 2,
        },
        {
          label: 'Interceptors Remaining',
          data: days.map(d => d.interceptorsRemaining),
          borderColor: c.blue,
          backgroundColor: c.blue + '18',
          fill: false,
          tension: 0.3,
          pointRadius: 0,
          pointHoverRadius: 4,
          borderWidth: 2,
        },
        {
          label: 'Weapons Getting Through',
          data: days.map(d => d.cumThrough),
          borderColor: c.orange,
          backgroundColor: c.orange + '18',
          fill: true,
          tension: 0.3,
          pointRadius: 0,
          pointHoverRadius: 4,
          borderWidth: 2,
        },
        {
          label: 'Interceptor Production',
          data: days.map(d => d.cumIntProduced),
          borderColor: c.green,
          backgroundColor: c.green + '18',
          fill: false,
          tension: 0.3,
          pointRadius: 0,
          pointHoverRadius: 4,
          borderWidth: 1.5,
          borderDash: [5, 3],
        },
      ]
    };

    const annotations = {};
    if (depletionDay !== null) {
      annotations.magazineCrisis = {
        type: 'line',
        xMin: depletionDay - 1,
        xMax: depletionDay - 1,
        borderColor: c.red,
        borderWidth: 2,
        borderDash: [6, 3],
        label: {
          display: true,
          content: 'MAGAZINE CRISIS',
          position: 'start',
          color: c.red,
          font: { family: "'IBM Plex Mono', monospace", size: 10, weight: '600' },
          backgroundColor: 'transparent',
        }
      };
    }

    const options = {
      responsive: true,
      maintainAspectRatio: false,
      interaction: {
        mode: 'index',
        intersect: false,
      },
      plugins: {
        legend: {
          display: true,
          position: 'top',
          align: 'start',
          labels: {
            color: c.textMuted,
            font: { family: "'IBM Plex Mono', monospace", size: 11 },
            boxWidth: 12,
            boxHeight: 2,
            padding: 16,
            usePointStyle: false,
          }
        },
        tooltip: {
          backgroundColor: c.surface,
          titleColor: c.text,
          bodyColor: c.textMuted,
          borderColor: c.grid,
          borderWidth: 1,
          titleFont: { family: "'IBM Plex Mono', monospace", size: 11, weight: '600' },
          bodyFont: { family: "'IBM Plex Mono', monospace", size: 11 },
          padding: 12,
          displayColors: true,
          callbacks: {
            label: function(ctx) {
              return ' ' + ctx.dataset.label + ': ' + numFmt(ctx.raw);
            }
          }
        },
        annotation: {
          annotations: annotations
        },
      },
      scales: {
        x: {
          grid: { color: c.grid + '40', lineWidth: 0.5 },
          ticks: {
            color: c.textFaint,
            font: { family: "'IBM Plex Mono', monospace", size: 10 },
            maxTicksLimit: 15,
          }
        },
        y: {
          grid: { color: c.grid + '40', lineWidth: 0.5 },
          ticks: {
            color: c.textFaint,
            font: { family: "'IBM Plex Mono', monospace", size: 10 },
            callback: v => numFmt(v),
          }
        }
      }
    };

    if (attritionChart) {
      attritionChart.data = data;
      attritionChart.options = options;
      attritionChart.update('none');
    } else {
      attritionChart = new Chart(ctx, { type: 'line', data, options });
    }
  }

  /* ============================================
     COST ASYMMETRY CHART
     ============================================ */
  let costChart = null;

  function buildCostChart() {
    const ctx = document.getElementById('costChart');
    if (!ctx) return;

    const c = getChartColors();

    const systems = [
      { name: 'Iron Beam (laser)', cost: 3.5, color: '#3fb950' },
      { name: 'C-RAM', cost: 8100, color: c.blue },
      { name: 'Iron Dome (Tamir)', cost: 45000, color: c.blue },
      { name: 'Coyote', cost: 100000, color: c.blue },
      { name: 'David\'s Sling', cost: 700000, color: c.orange },
      { name: 'AMRAAM (aircraft)', cost: 1000000, color: c.orange },
      { name: 'SM-2', cost: 2100000, color: c.red },
      { name: 'Arrow-3', cost: 2500000, color: c.red },
      { name: 'Patriot PAC-3', cost: 3870000, color: c.red },
      { name: 'SM-6', cost: 4300000, color: c.red },
      { name: 'THAAD', cost: 15000000, color: '#f778ba' },
      { name: 'SM-3 Block IIA', cost: 36000000, color: '#f778ba' },
    ];

    const data = {
      labels: systems.map(s => s.name),
      datasets: [{
        label: 'Cost per Intercept ($)',
        data: systems.map(s => s.cost),
        backgroundColor: systems.map(s => s.color + '80'),
        borderColor: systems.map(s => s.color),
        borderWidth: 1,
        barThickness: 20,
      }]
    };

    const options = {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: c.surface,
          titleColor: c.text,
          bodyColor: c.textMuted,
          borderColor: c.grid,
          borderWidth: 1,
          titleFont: { family: "'IBM Plex Mono', monospace", size: 11, weight: '600' },
          bodyFont: { family: "'IBM Plex Mono', monospace", size: 11 },
          padding: 12,
          callbacks: {
            label: function(ctx) {
              return ' Cost: ' + fmt(ctx.raw);
            }
          }
        },
        annotation: {
          annotations: {
            droneCostLine: {
              type: 'line',
              xMin: 35000,
              xMax: 35000,
              borderColor: '#e3b341',
              borderWidth: 2,
              borderDash: [6, 3],
              label: {
                display: true,
                content: 'Iranian Drone Cost ($35K)',
                position: 'start',
                color: '#e3b341',
                font: { family: "'IBM Plex Mono', monospace", size: 10, weight: '600' },
                backgroundColor: 'transparent',
              }
            }
          }
        }
      },
      scales: {
        x: {
          type: 'logarithmic',
          grid: { color: c.grid + '40', lineWidth: 0.5 },
          ticks: {
            color: c.textFaint,
            font: { family: "'IBM Plex Mono', monospace", size: 10 },
            callback: function(val) {
              if (val >= 1000000) return '$' + (val / 1000000) + 'M';
              if (val >= 1000) return '$' + (val / 1000) + 'K';
              return '$' + val;
            }
          },
          title: {
            display: true,
            text: 'Cost per Intercept (log scale, USD)',
            color: c.textMuted,
            font: { family: "'IBM Plex Mono', monospace", size: 10 },
          }
        },
        y: {
          grid: { display: false },
          ticks: {
            color: c.textMuted,
            font: { family: "'IBM Plex Mono', monospace", size: 11 },
          }
        }
      }
    };

    if (costChart) {
      costChart.destroy();
    }
    costChart = new Chart(ctx, { type: 'bar', data, options });
  }

  /* ============================================
     STOCKPILE CHART
     ============================================ */
  let stockpileChart = null;

  function buildStockpileChart() {
    const ctx = document.getElementById('stockpileChart');
    if (!ctx) return;

    const c = getChartColors();

    const systems = ['THAAD', 'SM-3', 'SM-6', 'Arrow', 'Iron Dome\n(Tamir)', 'PAC-3'];
    const preConflict =  [534,  506,   448,    300,   3000,   4000];
    const used =         [150,  155,   280,    180,   800,    200];
    const remaining =    [384,  351,   168,    120,   2200,   3800];
    const replenishYrs = [5,    6,     4,      8,     1,      2];

    const data = {
      labels: systems,
      datasets: [
        {
          label: 'Remaining (est.)',
          data: remaining,
          backgroundColor: c.blue + 'aa',
          borderColor: c.blue,
          borderWidth: 1,
        },
        {
          label: 'Used/Depleted',
          data: used,
          backgroundColor: c.red + '60',
          borderColor: c.red,
          borderWidth: 1,
        },
      ]
    };

    const options = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: true,
          position: 'top',
          align: 'start',
          labels: {
            color: c.textMuted,
            font: { family: "'IBM Plex Mono', monospace", size: 11 },
            boxWidth: 12,
            boxHeight: 12,
            padding: 16,
          }
        },
        tooltip: {
          backgroundColor: c.surface,
          titleColor: c.text,
          bodyColor: c.textMuted,
          borderColor: c.grid,
          borderWidth: 1,
          titleFont: { family: "'IBM Plex Mono', monospace", size: 11, weight: '600' },
          bodyFont: { family: "'IBM Plex Mono', monospace", size: 11 },
          padding: 12,
          callbacks: {
            afterBody: function(tooltipItems) {
              const idx = tooltipItems[0].dataIndex;
              return 'Replenishment: ~' + replenishYrs[idx] + ' years';
            }
          }
        },
      },
      scales: {
        x: {
          stacked: true,
          grid: { display: false },
          ticks: {
            color: c.textMuted,
            font: { family: "'IBM Plex Mono', monospace", size: 11 },
          }
        },
        y: {
          stacked: true,
          grid: { color: c.grid + '40', lineWidth: 0.5 },
          ticks: {
            color: c.textFaint,
            font: { family: "'IBM Plex Mono', monospace", size: 10 },
            callback: v => numFmt(v),
          },
          title: {
            display: true,
            text: 'Units',
            color: c.textMuted,
            font: { family: "'IBM Plex Mono', monospace", size: 10 },
          }
        }
      }
    };

    if (stockpileChart) {
      stockpileChart.destroy();
    }
    stockpileChart = new Chart(ctx, { type: 'bar', data, options });
  }

  /* ============================================
     COLOR UPDATE ON THEME SWITCH
     ============================================ */
  function updateChartColors() {
    // Delay to allow CSS to apply
    requestAnimationFrame(() => {
      buildCostChart();
      buildStockpileChart();
      runSimulation();
    });
  }

  /* ============================================
     INITIALIZATION
     ============================================ */
  function waitForChartJS() {
    if (typeof Chart !== 'undefined') {
      init();
    } else {
      setTimeout(waitForChartJS, 50);
    }
  }

  function init() {
    // Register annotation plugin if loaded
    if (typeof window.chartjsPluginAnnotation !== 'undefined') {
      Chart.register(window.chartjsPluginAnnotation);
    } else if (typeof ChartjsPluginAnnotation !== 'undefined') {
      Chart.register(ChartjsPluginAnnotation);
    }
    // Also try the global 'chartjsPluginAnnotation'
    try {
      const annotPlugin = window['chartjs-plugin-annotation'];
      if (annotPlugin) Chart.register(annotPlugin);
    } catch(e) {}

    runSimulation();
    buildCostChart();
    buildStockpileChart();
  }

  // Wait for Chart.js to load (deferred script)
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', waitForChartJS);
  } else {
    waitForChartJS();
  }

})();
