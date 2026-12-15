"use strict";
(() => {
  const $ = id => document.getElementById(id);
  const words = node => node.textContent.trim();
  const node = (tag, text, cls) => {
    const el = document.createElement(tag);
    el.textContent = text;
    if (cls) el.className = cls;
    return el;
  };
  const pad = n => String(n).padStart(2, "0");
  const spread = scores => Math.max(...scores) - Math.min(...scores);
  const buttons = id => [...$(id).querySelectorAll("button")];
  const press = (id, chosen) => buttons(id).forEach(b => b.setAttribute("aria-pressed", b === chosen));
  function switchModel(id, render) {
    for (const b of buttons(id)) b.onclick = () => {
      press(id, b);
      render(b.dataset.model);
    };
  }

  // The two fictional decisions use only the text already on this page.
  const source = words(document.querySelector("#excerpt blockquote")).slice(1, -1);
  const proposal = words($("evidence"));
  const interpretations = {
    Yes: "The walk has a time and a purpose. But “discussed” leaves open whether anyone made a plan.",
    No: "“Discussed” could mean they were brainstorming. Another reader might take the specific walk and timing as evidence of a plan.",
    Unsure: "There’s a specific action and a time. “Discussed” leaves it unclear whether the participant settled on that plan."
  };
  for (const b of buttons("call")) b.onclick = () => {
    press("call", b);
    $("excerpt").classList.add("marked");
    $("reading").textContent = interpretations[words(b)];
    $("continue").textContent = "See results";
    $("recall").textContent = "Your first reading was “" + words(b) + "”.";
  };

  // Repeat columns stay attached to the corresponding MCCs, including after filtering.
  let model = "haiku";
  let page = 0;
  const pageSize = 6;
  function renderGrid(announce = true) {
    const { scores, rows } = SCREEN[model];
    const visible = $("reveal").getAttribute("aria-expanded") === "true";
    const filtered = $("different").checked ? rows.filter(r => r[2] !== "1111") : rows;
    const start = page * pageSize;
    const stop = Math.min(filtered.length, start + pageSize);
    const mcc = scores.map(v => v.toFixed(3));
    mcc.forEach((s, i) => { $("scores").cells[i+1].textContent = s; });
    $("spread").lastElementChild.textContent = spread(scores).toFixed(4);
    $("decisions").hidden = $("browse").hidden = !visible;
    $("guide").hidden = visible;
    $("real-example").hidden = page !== 0 || (model === "luna" && $("different").checked);
    $("real-example").textContent = "01 × 1.4 · In the first study report, " +
      (model === "haiku" ? "only Haiku’s third run" : "all four Luna runs") +
      " marked action planning present.";
    $("reveal").querySelector("span").textContent = visible ? "Hide decisions" : "Reveal decisions";
    $("decisions").replaceChildren();
    if (visible) {
      const heading = $("decisions").insertRow();
      const key = node("th", "Report × technique", "key");
      key.colSpan = 5;
      heading.append(key);
      for (const [report, code, labels] of filtered.slice(start, stop)) {
        const tr = $("decisions").insertRow();
        const th = node("th", pad(report) + " × " + code);
        if (report === 1 && code === "1.4") tr.classList.add("example-row");
        th.scope = "row";
        tr.append(th);
        for (const label of labels) {
          const td = tr.insertCell();
          const yes = label === "1";
          const icon = node("span", yes ? "✓" : "–", yes ? "yes" : "no");
          icon.setAttribute("aria-hidden", "true");
          td.append(icon, node("span", yes ? "Present" : "Absent", "sr"));
        }
      }
      $("range").textContent = (start + 1) + "–" + stop + " of " + filtered.length + " pairs";
      $("prev").setAttribute("aria-disabled", page === 0);
      $("next").setAttribute("aria-disabled", stop === filtered.length);
    }
    if (visible && announce && $("grid").getBoundingClientRect().top < document.querySelector("header").offsetHeight) {
      $("grid").scrollIntoView({block:"start"});
    }
    const name = model === "haiku" ? "Haiku" : "Luna";
    if (announce) $("repeat-live").textContent = name + " MCC " + mcc.join(", ") + ". " +
      (visible ? $("range").textContent + " displayed." : "Decisions hidden.");
  }
  switchModel("repeat-model", m => {
    model = m;
    page = 0;
    renderGrid();
  });
  $("reveal").onclick = () => {
    const open = $("decisions").hidden;
    $("reveal").setAttribute("aria-expanded", open);
    renderGrid();
    // Keep the scores and labels together at short viewport heights.
    if ($("records").getBoundingClientRect().bottom > innerHeight ||
        $("records").getBoundingClientRect().top < document.querySelector("header").offsetHeight) {
      $("records").scrollIntoView({block: "start"});
    }
  };
  $("different").onchange = () => { page = 0; renderGrid(); };
  for (const id of ["prev","next"]) $(id).onclick = () => {
    if ($(id).getAttribute("aria-disabled") === "true") return;
    page += id === "prev" ? -1 : 1;
    renderGrid();
  };
  for (const m of ["Haiku", "Luna"]) {
    const scores = SCREEN[m.toLowerCase()].scores;
    $("precise").append(node("p", m + " · " + scores.map(s => s.toFixed(6)).join(", ") +
      " · Spread " + spread(scores).toFixed(6)));
  }
  renderGrid(false);

  // Select complete observed setups within the same model, in release ID order.
  const factors = [
    ["Instructions", "Find passages", "Decide every code"],
    ["Codebook division", "Whole", "Five parts"],
    ["Reasoning effort", "Low", "High"],
    ["Wording", "Original", "Paraphrased"],
    ["Code order", "Codebook order", "Fixed shuffle"]
  ];
  let workflow = "haiku";
  const selectors = [$("left"), $("right")];
  const list = new Intl.ListFormat("en", {type: "conjunction"});
  function compare() {
    const [a,b] = selectors.map(s => SCREEN[workflow].cells[Number(s.value)-1]);
    for (const s of selectors) {
      const other = selectors.find(x => x !== s);
      for (const opt of s.options) opt.disabled = opt.value === other.value;
    }
    $("settings").replaceChildren();
    function row(title, values, cls) {
      const tr = $("settings").insertRow();
      const th = node("th", title);
      th.scope = "row";
      tr.className = cls;
      tr.append(th, ...values.map(v => node("td", v)));
      return tr;
    }
    const scores = row("MCC", [a,b].map(c => c.mcc.toFixed(3)), "metric");
    [a,b].forEach((c,i) => scores.cells[i+1].append(node("small", c.n === 1 ? "1 run" : "4-run mean")));
    const changes = [];
    factors.forEach(([name,low,high], i) => {
      const changed = a.settings[i] !== b.settings[i];
      if (changed) changes.push(name.toLowerCase());
      row(name, [a,b].map(c => c.settings[i] === 1 ? high : low), changed ? "changed" : "");
    });
    const gap = b.mcc - a.mcc;
    const delta = Math.abs(gap) < 0.001
      ? "<0.001 MCC " + (gap > 0 ? "higher" : "lower")
      : (gap > 0 ? "+" : "−") + Math.abs(gap).toFixed(3) + " MCC";
    $("difference").textContent = delta + " · Changed " + list.format(changes) + ".";
    const missing = [a,b].map((c,i) => c.omitted ? "Setup " + pad(selectors[i].value) + " had " +
      c.omitted + " missing decision" + (c.omitted === 1 ? "" : "s") + "." : "").filter(Boolean);
    $("workflow-note").textContent = missing.join(" ") + (missing.length ? " See the counting notes under Stability." : "");
  }
  selectors.forEach((s,i) => {
    SCREEN.haiku.cells.forEach((_,j) => s.add(new Option(pad(j+1), j+1)));
    s.value = i ? "10" : "6";
    s.onchange = compare;
  });
  switchModel("workflow-model", m => { workflow = m; compare(); });
  compare();

  // An edit selects a different literal source span. Preserve the original proposal.
  const [accept, edit, reject, defer] = buttons("choices");
  const showEditor = open => {
    $("edit-panel").hidden = !open;
    edit.setAttribute("aria-expanded", open);
    if (open) $("edit").focus();
  };
  const previewEdit = () => { $("edit-quote").textContent = "“" + $("edit").value + "”"; };
  function review(action, span = proposal) {
    showEditor(false);
    $("verdict").textContent = action;
    $("reset").disabled = false;
    $("inspect").hidden = false;
    const pos = source.indexOf(span);
    const result = {Accepted:"Present", Edited:"Present, evidence changed", Rejected:"Proposal discarded", Deferred:"Unresolved"};
    $("record").replaceChildren();
    for (const [term, value] of [
      ["Original", "1.4 · Present"],
      ["Decision", action + " · " + result[action]],
      [action === "Edited" ? "Edited evidence" : "Proposed evidence", "“" + span + "”"],
      ["Source", "Fictional report, characters " + (pos+1) + "–" + (pos+span.length) + " (inclusive)"]
    ]) $("record").append(node("dt", term), node("dd", value));
    if (action === "Edited") {
      $("inspect").open = true;
      $("inspect").querySelector("summary").focus();
    }
  }
  accept.onclick = () => review("Accepted");
  edit.onclick = () => { previewEdit(); showEditor(true); };
  reject.onclick = () => review("Rejected");
  defer.onclick = () => review("Deferred");
  $("edit").onchange = previewEdit;
  $("apply").onclick = () => review("Edited", $("edit").value);
  $("cancel").onclick = () => { showEditor(false); edit.focus(); };
  $("reset").onclick = () => {
    showEditor(false);
    $("edit").selectedIndex = 0;
    $("edit-quote").textContent = "";
    $("verdict").textContent = "Awaiting review";
    $("inspect").open = false;
    $("inspect").hidden = true;
    $("record").replaceChildren();
    $("reset").disabled = true;
    accept.focus();
  };

  const links = [...document.querySelectorAll("nav a")];
  function updateProgress() {
    const current = $("methods").getBoundingClientRect().top < innerHeight * .45 ? null : links.filter(a => $(a.hash.slice(1)).getBoundingClientRect().top <= innerHeight * .35).pop();
    for (const a of links) {
      if (current === a) a.setAttribute("aria-current", "location");
      else a.removeAttribute("aria-current");
    }
  }
  addEventListener("scroll", updateProgress, {passive:true});
  addEventListener("resize", updateProgress);
  updateProgress();
})();
