const state = {
  months: 60,
  scenario: "base",
  compounding: "effective",
  instruments: [
    { id: "fd", name: "FD", amount: 2000000, min: 0.065, base: 0.065, max: 0.065, category: "FD", taxCategory: "FD" },
    { id: "iciciShort", name: "ICICI Prudential Short Term Fund Direct Plan Growth", amount: 200000, min: 0.08, base: 0.08, max: 0.08, category: "Debt", taxCategory: "Debt" },
    { id: "edelweissBond", name: "Edelweiss Financial Services Limited (bond)", amount: 400000, min: 0.096, base: 0.096, max: 0.096, category: "Debt", taxCategory: "Debt" },
    { id: "invescoArb", name: "Invesco India Arbitrage Fund Direct Growth", amount: 400000, min: 0.07, base: 0.07, max: 0.07, category: "Arbitrage", taxCategory: "Arbitrage" },
    { id: "iciciMulti", name: "ICICI Prudential Multi Asset Fund Direct Growth", amount: 400000, min: 0.05, base: 0.125, max: 0.20, category: "MultiAsset", taxCategory: "Equity" },
    { id: "motilalValue", name: "Motilal Oswal BSE Enhanced Value Index Fund Direct Growth", amount: 200000, min: 0.05, base: 0.175, max: 0.30, category: "Equity", taxCategory: "Equity" },
    { id: "iciciGold", name: "ICICI Prudential Gold ETF FoF Direct Growth", amount: 300000, min: 0.05, base: 0.10, max: 0.15, category: "Gold", taxCategory: "PreciousMetals" },
    { id: "hdfcSilver", name: "HDFC Silver ETF FoF Direct Growth", amount: 100000, min: 0.05, base: 0.10, max: 0.15, category: "Silver", taxCategory: "PreciousMetals" }
  ],
  tax: {
    Equity: 0.10,
    Debt: 0.20,
    Arbitrage: 0.10,
    PreciousMetals: 0.15,
    MultiAsset: 0.10,
    FD: 0.0
  },
  bondFailure: {
    fails: false,
    month: 24,
    partialPct: 0
  },
  crashes: [
    { severity: "none", pct: 0, month: 12, scope: "allExceptFD" },
    { severity: "none", pct: 0, month: 36, scope: "allExceptFD" }
  ],
  perYearRates: {
    Equity: [null, null, null, null, null],
    Gold: [null, null, null, null, null],
    Silver: [null, null, null, null, null]
  }
};

function currency(n) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);
}

function readControls() {
  state.scenario = document.getElementById("scenario").value;
  state.compounding = document.getElementById("compounding").value;
  state.months = parseInt(document.getElementById("months").value, 10);
  const bfSel = document.getElementById("bond-fails").value;
  state.bondFailure.fails = bfSel === "yes";
  state.bondFailure.month = parseInt(document.getElementById("bond-fail-month").value || "24", 10);
  state.bondFailure.partialPct = parseFloat(document.getElementById("bond-partial").value || "0");
  const crashASeverity = document.getElementById("crashA-severity").value;
  const crashAMonth = parseInt(document.getElementById("crashA-month").value || "12", 10);
  const crashAScope = document.getElementById("crashA-scope").value;
  state.crashes[0].severity = crashASeverity;
  state.crashes[0].pct = crashASeverity === "none" ? 0 : parseFloat(crashASeverity);
  state.crashes[0].month = crashAMonth;
  state.crashes[0].scope = crashAScope;
  const crashBSeverity = document.getElementById("crashB-severity").value;
  const crashBMonth = parseInt(document.getElementById("crashB-month").value || "36", 10);
  const crashBScope = document.getElementById("crashB-scope").value;
  state.crashes[1].severity = crashBSeverity;
  state.crashes[1].pct = crashBSeverity === "none" ? 0 : parseFloat(crashBSeverity);
  state.crashes[1].month = crashBMonth;
  state.crashes[1].scope = crashBScope;
  const taxInputs = document.querySelectorAll("[data-tax-cat]");
  taxInputs.forEach(i => {
    const cat = i.getAttribute("data-tax-cat");
    state.tax[cat] = parseFloat(i.value) / 100;
  });
  function readFive(prefix) {
    const v1 = document.getElementById(prefix + "-y1")?.value;
    const v2 = document.getElementById(prefix + "-y2")?.value;
    const v3 = document.getElementById(prefix + "-y3")?.value;
    const v4 = document.getElementById(prefix + "-y4")?.value;
    const v5 = document.getElementById(prefix + "-y5")?.value;
    return [v1, v2, v3, v4, v5].map(v => {
      const n = parseFloat(v);
      return isNaN(n) ? null : n / 100;
    });
  }
  state.perYearRates.Equity = readFive("eq");
  state.perYearRates.Gold = readFive("gold");
  state.perYearRates.Silver = readFive("silver");
  const rows = document.querySelectorAll("#instruments-table tbody tr");
  rows.forEach((row, idx) => {
    const name = row.querySelector("[data-field='name']").value;
    const amount = parseFloat(row.querySelector("[data-field='amount']").value);
    const min = parseFloat(row.querySelector("[data-field='min']").value) / 100;
    const base = parseFloat(row.querySelector("[data-field='base']").value) / 100;
    const max = parseFloat(row.querySelector("[data-field='max']").value) / 100;
    const category = row.querySelector("[data-field='category']").value;
    const taxCategory = row.querySelector("[data-field='taxCategory']").value;
    state.instruments[idx].name = name;
    state.instruments[idx].amount = amount;
    state.instruments[idx].min = min;
    state.instruments[idx].base = base;
    state.instruments[idx].max = max;
    state.instruments[idx].category = category;
    state.instruments[idx].taxCategory = taxCategory;
  });
}

function monthlyRate(annual) {
  if (state.compounding === "effective") return Math.pow(1 + annual, 1 / 12) - 1;
  return annual / 12;
}

function selectedAnnual(inst) {
  const s = state.scenario;
  const scenarioRate = s === "conservative" ? inst.min : s === "aggressive" ? inst.max : inst.base;
  return scenarioRate;
}

function crashApplies(inst, scope) {
  if (scope === "allExceptFD") return inst.category !== "FD";
  if (scope === "excludeArbitrage") return inst.category !== "FD" && inst.category !== "Arbitrage";
  if (scope === "equityMulti") return inst.category === "Equity" || inst.category === "MultiAsset";
  if (scope === "preciousMetals") return inst.category === "Gold" || inst.category === "Silver" || inst.taxCategory === "PreciousMetals";
  return false;
}

function simulate() {
  const months = state.months;
  const labels = Array.from({ length: months }, (_, i) => `M${i + 1}`);
  const perInstrumentSeries = state.instruments.map(inst => {
    let values = new Array(months).fill(0);
    let v = inst.amount;
    let failed = false;
    for (let m = 1; m <= months; m++) {
      const yearIdx = Math.min(Math.ceil(m / 12) - 1, 4);
      let ann = selectedAnnual(inst);
      if (inst.category === "Equity" && state.perYearRates.Equity[yearIdx] != null) ann = state.perYearRates.Equity[yearIdx];
      if (inst.category === "Gold" && state.perYearRates.Gold[yearIdx] != null) ann = state.perYearRates.Gold[yearIdx];
      if (inst.category === "Silver" && state.perYearRates.Silver[yearIdx] != null) ann = state.perYearRates.Silver[yearIdx];
      const mRate = monthlyRate(ann);
      if (failed) {
        v = v * (state.bondFailure.partialPct > 0 ? (1 + mRate) : 1);
      } else {
        v = v * (1 + mRate);
      }
      state.crashes.forEach(c => {
        if (c.pct !== 0 && m === c.month && crashApplies(inst, c.scope)) {
          v = v * (1 + c.pct);
        }
      });
      if (inst.id === "edelweissBond" && state.bondFailure.fails && m === state.bondFailure.month) {
        if (state.bondFailure.partialPct <= 0) {
          v = 0;
          failed = true;
        } else {
          v = v * (state.bondFailure.partialPct / 100);
          failed = true;
        }
      }
      values[m - 1] = v;
      if (failed && state.bondFailure.partialPct <= 0) values[m - 1] = 0;
    }
    return values;
  });
  const totals = perInstrumentSeries[0].map((_, i) => {
    let sum = 0;
    perInstrumentSeries.forEach(series => sum += series[i]);
    return sum;
  });
  const fdIdx = state.instruments.findIndex(i => i.id === "fd");
  const fdSeries = perInstrumentSeries[fdIdx];
  const othersSeries = perInstrumentSeries
    .filter((_, idx) => idx !== fdIdx)
    .reduce((acc, s) => acc.map((v, i) => v + s[i]), new Array(months).fill(0));
  const finalValues = state.instruments.map((inst, idx) => perInstrumentSeries[idx][months - 1]);
  const taxes = finalValues.map((final, idx) => {
    const inst = state.instruments[idx];
    const gain = Math.max(final - inst.amount, 0);
    const rate = state.tax[inst.taxCategory] ?? 0;
    return gain * rate;
  });
  const totalTax = taxes.reduce((a, b) => a + b, 0);
  const grossFinal = totals[months - 1];
  const netFinal = grossFinal - totalTax;
  const makeZeroSeries = () => new Array(months).fill(0);
  const debtSeries = makeZeroSeries();
  const arbitrageSeries = makeZeroSeries();
  const equitySeries = makeZeroSeries();
  const multiSeries = makeZeroSeries();
  const goldSeries = makeZeroSeries();
  const silverSeries = makeZeroSeries();
  state.instruments.forEach((inst, idx) => {
    const s = perInstrumentSeries[idx];
    if (inst.category === "Debt") s.forEach((v, i) => debtSeries[i] += v);
    if (inst.category === "Arbitrage") s.forEach((v, i) => arbitrageSeries[i] += v);
    if (inst.category === "Equity") s.forEach((v, i) => equitySeries[i] += v);
    if (inst.category === "MultiAsset") s.forEach((v, i) => multiSeries[i] += v);
    if (inst.category === "Gold") s.forEach((v, i) => goldSeries[i] += v);
    if (inst.category === "Silver") s.forEach((v, i) => silverSeries[i] += v);
  });
  const preciousMetalsSeries = goldSeries.map((v, i) => v + silverSeries[i]);
  const othersInitial = state.instruments.filter(i => i.id !== "fd").reduce((sum, i) => sum + i.amount, 0);
  const othersFinal = othersSeries[months - 1];
  const years = months / 12;
  const othersCAGR = othersInitial > 0 && years > 0 ? Math.pow(othersFinal / othersInitial, 1 / years) - 1 : 0;
  return { labels, fdSeries, othersSeries, debtSeries, arbitrageSeries, equitySeries, multiSeries, goldSeries, silverSeries, preciousMetalsSeries, grossFinal, netFinal, totalTax, othersCAGR };
}

function renderInstrumentsTable() {
  const tbody = document.querySelector("#instruments-table tbody");
  tbody.innerHTML = "";
  state.instruments.forEach(inst => {
    const tr = document.createElement("tr");
    const tdName = document.createElement("td");
    const nameInput = document.createElement("input");
    nameInput.type = "text";
    nameInput.value = inst.name;
    nameInput.setAttribute("data-field", "name");
    tdName.appendChild(nameInput);
    const tdAmount = document.createElement("td");
    const amountInput = document.createElement("input");
    amountInput.type = "number";
    amountInput.value = inst.amount;
    amountInput.min = "0";
    amountInput.setAttribute("data-field", "amount");
    tdAmount.appendChild(amountInput);
    const tdMin = document.createElement("td");
    const minInput = document.createElement("input");
    minInput.type = "number";
    minInput.value = (inst.min * 100).toFixed(2);
    minInput.step = "0.01";
    minInput.setAttribute("data-field", "min");
    tdMin.appendChild(minInput);
    const tdBase = document.createElement("td");
    const baseInput = document.createElement("input");
    baseInput.type = "number";
    baseInput.value = (inst.base * 100).toFixed(2);
    baseInput.step = "0.01";
    baseInput.setAttribute("data-field", "base");
    tdBase.appendChild(baseInput);
    const tdMax = document.createElement("td");
    const maxInput = document.createElement("input");
    maxInput.type = "number";
    maxInput.value = (inst.max * 100).toFixed(2);
    maxInput.step = "0.01";
    maxInput.setAttribute("data-field", "max");
    tdMax.appendChild(maxInput);
    const tdCat = document.createElement("td");
    const catSel = document.createElement("select");
    ["FD","Debt","Arbitrage","Equity","MultiAsset","Gold","Silver","PreciousMetals"].forEach(c => {
      const o = document.createElement("option");
      o.value = c;
      o.textContent = c;
      if (inst.category === c) o.selected = true;
      catSel.appendChild(o);
    });
    catSel.setAttribute("data-field", "category");
    tdCat.appendChild(catSel);
    const tdTax = document.createElement("td");
    const taxSel = document.createElement("select");
    ["FD","Debt","Arbitrage","Equity","MultiAsset","PreciousMetals"].forEach(c => {
      const o = document.createElement("option");
      o.value = c;
      o.textContent = c;
      if (inst.taxCategory === c) o.selected = true;
      taxSel.appendChild(o);
    });
    taxSel.setAttribute("data-field", "taxCategory");
    tdTax.appendChild(taxSel);
    tr.appendChild(tdName);
    tr.appendChild(tdAmount);
    tr.appendChild(tdMin);
    tr.appendChild(tdBase);
    tr.appendChild(tdMax);
    tr.appendChild(tdCat);
    tr.appendChild(tdTax);
    tbody.appendChild(tr);
  });
}

function renderBaselinesEditor() {
  const container = document.getElementById("baseline-editor");
  container.innerHTML = "";
  ["FD","Debt","Arbitrage","Equity","MultiAsset","Gold","Silver","PreciousMetals"].forEach(cat => {
    const div = document.createElement("div");
    const label = document.createElement("label");
    label.textContent = `${cat} baseline annual %`;
    const input = document.createElement("input");
    input.type = "number";
    input.step = "0.01";
    input.value = ((state.baselines[cat] ?? 0) * 100).toFixed(2);
    input.setAttribute("data-baseline-cat", cat);
    div.appendChild(label);
    div.appendChild(input);
    container.appendChild(div);
  });
}

function renderTaxEditor() {
  const container = document.getElementById("tax-editor");
  container.innerHTML = "";
  ["FD","Debt","Arbitrage","Equity","MultiAsset","PreciousMetals"].forEach(cat => {
    const div = document.createElement("div");
    const label = document.createElement("label");
    label.textContent = `${cat} LTCG rate %`;
    const input = document.createElement("input");
    input.type = "number";
    input.step = "0.01";
    input.value = ((state.tax[cat] ?? 0) * 100).toFixed(2);
    input.setAttribute("data-tax-cat", cat);
    div.appendChild(label);
    div.appendChild(input);
    container.appendChild(div);
  });
}

let fdOthersChart;

function palette(i) {
  const colors = [
    "#60a5fa", "#34d399", "#f59e0b", "#ef4444", "#a78bfa", "#22d3ee", "#fb7185", "#93c5fd"
  ];
  return colors[i % colors.length];
}

function buildFdCompareChart(ctx, labels, fdSeries, otherSeries, otherLabel) {
  return new Chart(ctx, {
    type: "line",
    data: {
      labels,
      datasets: [
        { label: "FD (20L)", data: fdSeries, borderColor: "#34d399", backgroundColor: "rgba(52,211,153,0.2)", tension: 0.2 },
        { label: otherLabel, data: otherSeries, borderColor: "#ef4444", backgroundColor: "rgba(239,68,68,0.2)", tension: 0.2 }
      ]
    },
    options: { responsive: true, interaction: { mode: "index", intersect: false }, plugins: { legend: { display: true } }, scales: { y: { ticks: { callback: v => currency(v) } } } }
  });
}

function simulateUsing(local) {
  const months = local.months;
  const labels = Array.from({ length: months }, (_, i) => `M${i + 1}`);
  function mRate(annual) {
    return local.compounding === "effective" ? Math.pow(1 + annual, 1 / 12) - 1 : annual / 12;
  }
  function selAnnual(inst) {
    const s = local.scenario;
    const scenarioRate = s === "conservative" ? inst.min : s === "aggressive" ? inst.max : inst.base;
    return scenarioRate;
  }
  function applies(inst, scope) {
    if (scope === "allExceptFD") return inst.category !== "FD";
    if (scope === "excludeArbitrage") return inst.category !== "FD" && inst.category !== "Arbitrage";
    if (scope === "equityMulti") return inst.category === "Equity" || inst.category === "MultiAsset";
    if (scope === "preciousMetals") return inst.category === "Gold" || inst.category === "Silver" || inst.taxCategory === "PreciousMetals";
    return false;
  }
  const perInstrumentSeries = local.instruments.map(inst => {
    let values = new Array(months).fill(0);
    let v = inst.amount;
    let failed = false;
    for (let m = 1; m <= months; m++) {
      const yearIdx = Math.min(Math.ceil(m / 12) - 1, 4);
      let ann = selAnnual(inst);
      if (inst.category === "Equity" && local.perYearRates?.Equity?.[yearIdx] != null) ann = local.perYearRates.Equity[yearIdx];
      if (inst.category === "Gold" && local.perYearRates?.Gold?.[yearIdx] != null) ann = local.perYearRates.Gold[yearIdx];
      if (inst.category === "Silver" && local.perYearRates?.Silver?.[yearIdx] != null) ann = local.perYearRates.Silver[yearIdx];
      const mr = mRate(ann);
      v = failed ? v * (local.bondFailure.partialPct > 0 ? (1 + mr) : 1) : v * (1 + mr);
      local.crashes.forEach(c => {
        if (c.pct !== 0 && m === c.month && applies(inst, c.scope)) v = v * (1 + c.pct);
      });
      if (inst.id === "edelweissBond" && local.bondFailure.fails && m === local.bondFailure.month) {
        if (local.bondFailure.partialPct <= 0) { v = 0; failed = true; }
        else { v = v * (local.bondFailure.partialPct / 100); failed = true; }
      }
      values[m - 1] = failed && local.bondFailure.partialPct <= 0 ? 0 : v;
    }
    return values;
  });
  const fdIdx = local.instruments.findIndex(i => i.id === "fd");
  const fdSeries = perInstrumentSeries[fdIdx];
  const othersSeries = perInstrumentSeries
    .filter((_, idx) => idx !== fdIdx)
    .reduce((acc, s) => acc.map((v, i) => v + s[i]), new Array(months).fill(0));
  return { labels, fdSeries, othersSeries };
}

function fdScenarioPresets() {
  return [
    { title: "Base, No Crash, Bond OK", overrides: { scenario: "base", crashes: [{ pct: 0, month: 12, scope: "allExceptFD" }, { pct: 0, month: 36, scope: "allExceptFD" }], bondFailure: { fails: false, month: 24, partialPct: 0 } } },
    { title: "Base, No Crash, Bond OK", overrides: { scenario: "base", crashes: [{ pct: 0, month: 12, scope: "allExceptFD" }, { pct: 0, month: 36, scope: "allExceptFD" }], bondFailure: { fails: false, month: 24, partialPct: 0 } } },
    { title: "Base, No Crash, Bond OK", overrides: { scenario: "base", crashes: [{ pct: 0, month: 12, scope: "allExceptFD" }, { pct: 0, month: 36, scope: "allExceptFD" }], bondFailure: { fails: false, month: 24, partialPct: 0 } } },
    { title: "Conservative, Mild @12 ex-FD, Bond OK", overrides: { scenario: "conservative", crashes: [{ pct: -0.10, month: 12, scope: "allExceptFD" }], bondFailure: { fails: false, month: 24, partialPct: 0 } } },
    { title: "Base, Moderate @24 Eq+Multi, Bond OK", overrides: { scenario: "base", crashes: [{ pct: -0.25, month: 24, scope: "equityMulti" }], bondFailure: { fails: false, month: 24, partialPct: 0 } } },
    { title: "Aggressive, Severe @36 excl. Arb, Bond OK", overrides: { scenario: "aggressive", crashes: [{ pct: -0.40, month: 36, scope: "excludeArbitrage" }], bondFailure: { fails: false, month: 24, partialPct: 0 } } },
    { title: "Base, Mild @18 PM only, Bond OK", overrides: { scenario: "base", crashes: [{ pct: -0.10, month: 18, scope: "preciousMetals" }], bondFailure: { fails: false, month: 24, partialPct: 0 } } },
    { title: "Base, No Crash, Bond Fails @24", overrides: { scenario: "base", crashes: [], bondFailure: { fails: true, month: 24, partialPct: 0 } } },
    { title: "Base, Mild @12 ex-FD, Bond Fails", overrides: { scenario: "base", crashes: [{ pct: -0.10, month: 12, scope: "allExceptFD" }], bondFailure: { fails: true, month: 24, partialPct: 0 } } },
    { title: "Base, Moderate @24 Eq+Multi, Bond 30% rec", overrides: { scenario: "base", crashes: [{ pct: -0.25, month: 24, scope: "equityMulti" }], bondFailure: { fails: true, month: 24, partialPct: 30 } } },
    { title: "Aggressive, Severe @36 excl. Arb, Bond 30%", overrides: { scenario: "aggressive", crashes: [{ pct: -0.40, month: 36, scope: "excludeArbitrage" }], bondFailure: { fails: true, month: 24, partialPct: 30 } } },
    { title: "Conservative, Mild @12 ex-FD, Bond OK", overrides: { scenario: "conservative", crashes: [{ pct: -0.10, month: 12, scope: "allExceptFD" }], bondFailure: { fails: false, month: 24, partialPct: 0 } } }
  ];
}

function renderFdGallery() {
  const container = document.getElementById("fd-gallery");
  if (!container) return;
  container.innerHTML = "";
  const presets = fdScenarioPresets().filter(p => {
    const bf = p.overrides && p.overrides.bondFailure;
    if (!bf) return true;
    const fails = !!bf.fails;
    const partial = (bf.partialPct ?? 0) > 0;
    return !(fails || partial);
  });
  presets.forEach((p, idx) => {
    const local = {
      ...state,
      scenario: p.overrides.scenario ?? state.scenario,
      compounding: state.compounding,
      months: state.months,
      instruments: state.instruments,
      crashes: p.overrides.crashes ?? state.crashes,
      bondFailure: p.overrides.bondFailure ?? state.bondFailure
    };
    local.perYearRates = state.perYearRates;
    const sim = simulateUsing(local);
    const card = document.createElement("div");
    card.className = "chart-card";
    const title = document.createElement("h3");
    title.textContent = p.title;
    const canvas = document.createElement("canvas");
    card.appendChild(title);
    card.appendChild(canvas);
    const summary = document.createElement("div");
    summary.className = "summary";
    function pctStr(x) { return `${(x * 100).toFixed(2)}%`; }
    function sevName(pct) {
      const a = Math.abs(pct);
      if (a >= 0.40) return "Severe";
      if (a >= 0.25) return "Moderate";
      if (a >= 0.10) return "Mild";
      return "Custom";
    }
    function scopeName(scope) {
      if (scope === "allExceptFD") return "All market assets (ex-FD)";
      if (scope === "excludeArbitrage") return "All ex-FD and ex-Arbitrage";
      if (scope === "equityMulti") return "Equity + Multi-asset only";
      if (scope === "preciousMetals") return "Precious metals only";
      return "Custom scope";
    }
    const others = sim.othersSeries;
    const fd = sim.fdSeries;
    let worstMoM = 0, worstMoMMonth = null;
    for (let i = 1; i < others.length; i++) {
      const chg = (others[i] - others[i - 1]) / others[i - 1];
      if (chg < worstMoM) { worstMoM = chg; worstMoMMonth = i + 1; }
    }
    const finalDeltaINR = others[others.length - 1] - fd[fd.length - 1];
    const finalDeltaPct = fd[fd.length - 1] > 0 ? (others[others.length - 1] / fd[fd.length - 1] - 1) : 0;
    const ul = document.createElement("ul");
    const liScenario = document.createElement("li");
    liScenario.textContent = `Scenario: ${local.scenario}`;
    const liBond = document.createElement("li");
    liBond.textContent = `Bond: OK`;
    const liCrashes = document.createElement("li");
    if (local.crashes && local.crashes.length > 0) {
      const applied = local.crashes.filter(c => c.pct !== 0);
      if (applied.length === 0) {
        liCrashes.textContent = "Crashes: None";
      } else {
        liCrashes.textContent = `Crashes: ` + applied.map(c => `${sevName(c.pct)} ${pctStr(c.pct)} at M${c.month} on ${scopeName(c.scope)}`).join("; ");
      }
    } else {
      liCrashes.textContent = "Crashes: None";
    }
    const liFdNote = document.createElement("li");
    liFdNote.textContent = "FD unaffected by crash shocks";
    const liCagr = document.createElement("li");
    // compute CAGR for this local sim
    const initOthers = state.instruments.filter(i => i.id !== "fd").reduce((sum, i) => sum + i.amount, 0);
    const years = local.months / 12;
    const othersCagr = initOthers > 0 && years > 0 ? Math.pow(others[others.length - 1] / initOthers, 1 / years) - 1 : 0;
    liCagr.textContent = `Others effective CAGR: ${pctStr(othersCagr)}`;
    const liRatesHeader = document.createElement("li");
    const catData = {};
    state.instruments.filter(i => i.category !== "FD").forEach(inst => {
      const r = (function() {
        const s = local.scenario;
        const scenarioRate = s === "conservative" ? inst.min : s === "aggressive" ? inst.max : inst.base;
        return scenarioRate;
      })();
      const cat = inst.category;
      if (!catData[cat]) catData[cat] = { amt: 0, wsum: 0 };
      catData[cat].amt += inst.amount;
      catData[cat].wsum += inst.amount * r;
    });
    const totalOthersAmt = Object.values(catData).reduce((s, v) => s + v.amt, 0);
    const othersBlendedRate = totalOthersAmt > 0 ? Object.values(catData).reduce((s, v) => s + v.wsum, 0) / totalOthersAmt : 0;
    liRatesHeader.textContent = `Others blended annual rate (weighted): ${pctStr(othersBlendedRate)}`;
    const liPYEquity = document.createElement("li");
    const liPYGold = document.createElement("li");
    const liPYSilver = document.createElement("li");
    function arrStr(a) { return a.map(v => v == null ? "-" : pctStr(v)).join(", "); }
    liPYEquity.textContent = `Equity Y1–Y5: ${arrStr(state.perYearRates.Equity)}`;
    liPYGold.textContent = `Gold Y1–Y5: ${arrStr(state.perYearRates.Gold)}`;
    liPYSilver.textContent = `Silver Y1–Y5: ${arrStr(state.perYearRates.Silver)}`;
    const liWorst = document.createElement("li");
    liWorst.textContent = worstMoMMonth ? `Worst Others month-over-month fall: ${pctStr(worstMoM)} at M${worstMoMMonth}` : "Worst Others month-over-month fall: None";
    const liFinal = document.createElement("li");
    liFinal.textContent = `Final outcome vs FD: ${currency(finalDeltaINR)} (${pctStr(finalDeltaPct)})`;
    ul.appendChild(liScenario);
    ul.appendChild(liBond);
    ul.appendChild(liCrashes);
    ul.appendChild(liFdNote);
    ul.appendChild(liCagr);
    ul.appendChild(liRatesHeader);
    ul.appendChild(liPYEquity);
    ul.appendChild(liPYGold);
    ul.appendChild(liPYSilver);
    Object.keys(catData).forEach(cat => {
      const v = catData[cat];
      const w = totalOthersAmt > 0 ? v.amt / totalOthersAmt : 0;
      const r = v.amt > 0 ? v.wsum / v.amt : 0;
      const liCat = document.createElement("li");
      liCat.textContent = `${cat}: weight ${pctStr(w)}, blended annual rate ${pctStr(r)}`;
      ul.appendChild(liCat);
    });
    ul.appendChild(liWorst);
    ul.appendChild(liFinal);
    summary.appendChild(ul);
    card.appendChild(summary);
    container.appendChild(card);
    const ctx = canvas.getContext("2d");
    buildFdCompareChart(ctx, sim.labels, sim.fdSeries, sim.othersSeries, "Others");
  });
}
function renderCharts(sim) {
  const ctxFdOthers = document.getElementById("fd-vs-others-chart").getContext("2d");
  if (fdOthersChart) fdOthersChart.destroy();
  fdOthersChart = buildFdCompareChart(ctxFdOthers, sim.labels, sim.fdSeries, sim.othersSeries, "Others (20L)");
  document.getElementById("total-tax").textContent = currency(sim.totalTax);
  document.getElementById("net-after-tax").textContent = currency(sim.netFinal);
  const oc = document.getElementById("others-cagr");
  if (oc) oc.textContent = `${(sim.othersCAGR * 100).toFixed(2)}%`;
}

function initControls() {
  document.getElementById("scenario").value = state.scenario;
  document.getElementById("compounding").value = state.compounding;
  document.getElementById("months").value = String(state.months);
  document.getElementById("bond-fails").value = state.bondFailure.fails ? "yes" : "no";
  document.getElementById("bond-fail-month").value = String(state.bondFailure.month);
  document.getElementById("bond-partial").value = String(state.bondFailure.partialPct);
  const setFive = (prefix, arr) => {
    const ids = ["y1","y2","y3","y4","y5"];
    ids.forEach((id, idx) => {
      const el = document.getElementById(prefix + "-" + id);
      if (el) el.value = arr[idx] == null ? "" : (arr[idx] * 100).toFixed(2);
    });
  };
  setFive("eq", state.perYearRates.Equity);
  setFive("gold", state.perYearRates.Gold);
  setFive("silver", state.perYearRates.Silver);
}

function bootstrap() {
  initControls();
  renderInstrumentsTable();
  renderTaxEditor();
  const runBtn = document.getElementById("run-sim");
  runBtn.addEventListener("click", () => {
    readControls();
    const sim = simulate();
    renderCharts(sim);
    renderFdGallery();
  });
  const initialSim = simulate();
  renderCharts(initialSim);
  renderFdGallery();
}

document.addEventListener("DOMContentLoaded", bootstrap);
