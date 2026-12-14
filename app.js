"use strict";

(() => {
  const STORAGE_KEY = "rekenracers-v1";
  const TABLES = Array.from({ length: 10 }, (_, index) => index + 1);
  const CARS = [
    { name: "Nova Sprint", color: "#f16a79", image: "nova-sprint" },
    { name: "Vortex GT", color: "#4b7ce8", image: "vortex-gt" },
    { name: "Corsa Reale", color: "#35af91", image: "corsa-reale" },
    { name: "Aurelia V8", color: "#e5aa4b", image: "aurelia-v8" },
    { name: "Rosso 40", color: "#cf4d5e", image: "rosso-40" },
    { name: "Hexa Apex", color: "#8b68d8", image: "hexa-apex" },
    { name: "Avvento R", color: "#e77e54", image: "avvento-r" },
    { name: "Silvermark S", color: "#7d91a9", image: "silvermark-s" },
    { name: "Nordwind 900", color: "#45a5c5", image: "nordwind-900" },
    { name: "Palazzo P", color: "#34383d", image: "palazzo-p" },
    { name: "Falcon GT", color: "#6171d8", image: "falcon-gt" },
    { name: "Velora RS", color: "#2e83b7", image: "velora-rs" },
    { name: "Ionblade GT", color: "#b94d82", image: "ionblade-gt" },
    { name: "Orion RS", color: "#ffffff", image: "orion-rs", controls: ["rotate"] },
    { name: "Voltaro GT", color: "#488f87", image: "voltaro-gt", controls: ["lights", "rotate"] },
    { name: "Orion Azure", color: "#80b5f0", image: "orion-azure", controls: ["rotate"] },
    { name: "Voltaro R", color: "#d15c43", image: "voltaro-r", controls: ["lights", "rotate"] }
  ];
  const PARTS = [
    { name: "motor", image: "engine.png" }, { name: "wiel", image: "wheel.png" },
    { name: "motorkap", image: "hood.png" }, { name: "deur", image: "door.png" },
    { name: "zijraam", image: "window.png" }, { name: "carrosserie", image: "body.png" },
    { name: "achterwiel", image: "wheel-rear.png" }, { name: "koplamp", image: "headlight.png" },
    { name: "voorruit", image: "windshield.png" }, { name: "spoiler", image: "spoiler.png" }
  ];

  const defaultData = () => ({
    settings: {
      seconds: 7,
      advanceMode: "auto",
      sequence: "ordered",
      showTimer: false,
      carBackgrounds: {}
    },
    practice: { mode: "single", lastTable: 1, selectedTables: [1] },
    progression: { completedTables: [], cars: {}, mixedCars: [] },
    session: null
  });

  function loadData() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return defaultData();
      const parsed = JSON.parse(saved);
      return {
        settings: {
          seconds: validSeconds(parsed.settings?.seconds),
          advanceMode: parsed.settings?.advanceMode === "manual" ? "manual" : "auto",
          sequence: parsed.settings?.sequence === "random" ? "random" : "ordered",
          showTimer: parsed.settings?.showTimer === true,
          carBackgrounds: parsed.settings?.carBackgrounds && typeof parsed.settings.carBackgrounds === "object"
            ? Object.fromEntries(Object.entries(parsed.settings.carBackgrounds).filter(([key, value]) =>
              /^\d+$/.test(key) && ["garage", "showroom", "night", "off"].includes(value)))
            : {}
        },
        practice: {
          mode: parsed.practice?.mode === "mixed" ? "mixed" : "single",
          lastTable: TABLES.includes(parsed.practice?.lastTable) ? parsed.practice.lastTable : 1,
          selectedTables: validSelectedTables(parsed.practice?.selectedTables)
        },
        progression: {
          completedTables: Array.isArray(parsed.progression?.completedTables)
            ? parsed.progression.completedTables.filter((table) => TABLES.includes(table))
            : [],
          cars: parsed.progression?.cars && typeof parsed.progression.cars === "object"
            ? Object.fromEntries(Object.entries(parsed.progression.cars).filter(([table, index]) =>
              TABLES.includes(Number(table)) && Number.isInteger(index) && index >= 0 && index < CARS.length))
            : {},
          mixedCars: Array.isArray(parsed.progression?.mixedCars)
            ? parsed.progression.mixedCars.filter((index) => Number.isInteger(index) && index >= 0 && index < CARS.length)
            : []
        },
        session: isValidSession(parsed.session) ? parsed.session : null
      };
    } catch (error) {
      console.error("Opgeslagen voortgang kon niet worden gelezen.", error);
      return defaultData();
    }
  }

  function validSeconds(seconds) {
    return Number.isInteger(seconds) && seconds >= 3 && seconds <= 15 ? seconds : 7;
  }

  function validSelectedTables(tables) {
    if (!Array.isArray(tables)) return [1];
    const validTables = [...new Set(tables.filter((table) => TABLES.includes(table)))].sort((a, b) => a - b);
    return validTables.length ? validTables : [1];
  }

  function isValidSession(session) {
    return session && ["active", "complete", "failed"].includes(session.status) &&
      Array.isArray(session.questions) && session.questions.length === 10 &&
      Number.isInteger(session.index) && session.index >= 0 && session.index <= 10 &&
      Number.isInteger(session.correct) && session.correct >= 0 && session.correct <= 10 &&
      ["single", "mixed"].includes(session.mode) &&
      Array.isArray(session.tables) && session.tables.length > 0 &&
      session.tables.every((table) => TABLES.includes(table)) &&
      (session.mode !== "single" || session.tables.length === 1) &&
      session.questions.every((question) => question &&
        TABLES.includes(question.table) && Number.isInteger(question.factor) &&
        question.factor >= 1 && question.factor <= 10) &&
      (session.feedback === null || (session.feedback &&
        typeof session.feedback.correct === "boolean" &&
        Number.isInteger(session.feedback.answer) &&
        typeof session.feedback.timedOut === "boolean")) &&
      Number.isFinite(session.deadline) &&
      (session.carIndex === undefined || (Number.isInteger(session.carIndex) &&
        session.carIndex >= 0 && session.carIndex < CARS.length));
  }

  let data = loadData();
  let mode = data.practice.mode;
  let selectedTables = validSelectedTables(data.practice.selectedTables);
  let sequence = data.settings.sequence;
  let focusedGarageIndex = null;
  let activeViewer = null;
  let intervalId = null;
  let toastId = null;

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const tablePicker = $("#table-picker");
  const sessionPanel = $("#session-panel");
  const startButton = $("#start-button");
  const timeSelect = $("#time-select");
  const advanceSelect = $("#advance-select");
  const timerDisplaySelect = $("#timer-display-select");

  function disposeActiveViewer() {
    if (activeViewer) CarViewer.dispose(activeViewer);
    activeViewer = null;
    $("#hero-car img").hidden = false;
  }

  function createActiveViewer(container, car, index, options) {
    disposeActiveViewer();
    activeViewer = CarViewer.create(container, car, index, options);
    if (activeViewer && container.id === "hero-car") $("#hero-car img").hidden = true;
    return activeViewer;
  }

  function renderPracticeViewer(assemble = false) {
    if (!$("#practice-view").classList.contains("active")) return;
    const resultScene = $(".completed-car", sessionPanel);
    const session = data.session;
    if (resultScene && session && Number.isInteger(session.carIndex)) {
      if (activeViewer?.container !== resultScene) {
        createActiveViewer(resultScene, CARS[session.carIndex], session.carIndex, { rotate: true, assemble });
      }
    } else {
      const hero = $("#hero-car");
      if (activeViewer?.container !== hero) createActiveViewer(hero, CARS[0], 0, { rotate: true });
    }
  }

  function saveData() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (error) {
      console.error("Voortgang kon niet worden opgeslagen.", error);
      showToast("Opslaan is niet gelukt. Controleer de opslagruimte van je browser.");
    }
  }

  function savePracticeSelection() {
    data.practice = {
      mode,
      lastTable: mode === "single" ? selectedTables[0] : data.practice.lastTable,
      selectedTables: [...selectedTables]
    };
    data.settings.sequence = sequence;
    saveData();
  }

  function showToast(message) {
    const toast = $("#toast");
    toast.textContent = message;
    toast.classList.add("visible");
    window.clearTimeout(toastId);
    toastId = window.setTimeout(() => toast.classList.remove("visible"), 2800);
  }

  function renderTablePicker() {
    tablePicker.innerHTML = "";
    TABLES.forEach((table) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "table-option";
      button.textContent = `${table}×`;
      button.dataset.table = String(table);
      button.setAttribute("aria-pressed", String(selectedTables.includes(table)));
      if (selectedTables.includes(table)) button.classList.add("selected");
      if (data.progression.completedTables.includes(table)) {
        button.classList.add("completed");
        button.title = `Tafel van ${table} is voltooid`;
      }
      button.addEventListener("click", () => toggleTable(table));
      tablePicker.append(button);
    });
    updateSetup();
  }

  function toggleTable(table) {
    if (mode === "single") {
      selectedTables = [table];
    } else if (selectedTables.includes(table)) {
      if (selectedTables.length === 1) {
        showToast("Kies minstens één tafel voor je mix.");
        return;
      }
      selectedTables = selectedTables.filter((item) => item !== table);
    } else {
      selectedTables = [...selectedTables, table].sort((a, b) => a - b);
    }
    data.practice.lastTable = mode === "single" ? table : selectedTables[selectedTables.length - 1];
    savePracticeSelection();
    renderTablePicker();
    $(`[data-table="${table}"]`, tablePicker).focus({ preventScroll: true });
  }

  function updateSetup() {
    $("#table-instruction").textContent = mode === "single" ? "KIES JE TAFEL" : "KIES JE TAFELS";
    $("#table-heading").textContent = mode === "single" ? "Welke tafel wil je oefenen?" : "Welke tafels wil je oefenen?";
    $("#selection-hint").textContent = mode === "single"
      ? "Kies 1 tafel"
      : selectedTables.length < 2 ? "Kies nog 1 tafel" : `${selectedTables.length} tafels gekozen`;
    $("#single-options").hidden = mode !== "single";
    $("#time-summary").textContent = `${data.settings.seconds} seconden`;
  }

  function renderStats() {
    $("#tables-completed").textContent = String(data.progression.completedTables.length);
    const uniqueCars = new Set([
      ...Object.values(data.progression.cars),
      ...data.progression.mixedCars
    ]);
    const carCount = uniqueCars.size;
    $("#cars-collected").textContent = String(carCount);
    $("#garage-count").textContent = String(carCount);
  }

  function showView(name) {
    disposeActiveViewer();
    $$(".view").forEach((view) => {
      const selected = view.id === `${name}-view`;
      view.classList.toggle("active", selected);
      view.hidden = !selected;
    });
    $$(".nav-button[data-view]").forEach((button) => button.classList.toggle("active", button.dataset.view === name));
    if (name === "garage") renderGarage();
    if (name === "practice") renderPracticeViewer();
    if (name === "settings") {
      timeSelect.value = String(data.settings.seconds);
      advanceSelect.value = data.settings.advanceMode;
      timerDisplaySelect.value = data.settings.showTimer ? "on" : "off";
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function setGarageFocus(index) {
    focusedGarageIndex = index;
    renderGarage();
    window.dispatchEvent(new Event("resize"));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function updateChoiceButtons() {
    $$(".mode-button").forEach((button) => {
      const selected = button.dataset.mode === mode;
      button.classList.toggle("selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
    $$(".sequence-button").forEach((button) => {
      const selected = button.dataset.sequence === sequence;
      button.classList.toggle("selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
  }

  function shuffled(items) {
    const result = [...items];
    for (let index = result.length - 1; index > 0; index -= 1) {
      const target = Math.floor(Math.random() * (index + 1));
      [result[index], result[target]] = [result[target], result[index]];
    }
    return result;
  }

  function createQuestions() {
    if (mode === "single") {
      const factors = sequence === "ordered" ? TABLES : shuffled(TABLES);
      return factors.map((factor) => ({ table: selectedTables[0], factor }));
    }
    return Array.from({ length: 10 }, () => ({
      table: selectedTables[Math.floor(Math.random() * selectedTables.length)],
      factor: Math.floor(Math.random() * 10) + 1
    }));
  }

  function startSession() {
    if (selectedTables.length < (mode === "mixed" ? 2 : 1)) {
      showToast("Kies minstens twee tafels voor een gemengde oefening.");
      return;
    }
    window.clearInterval(intervalId);
    data.session = {
      status: "active",
      mode,
      tables: [...selectedTables],
      questions: createQuestions(),
      index: 0,
      correct: 0,
      feedback: null,
      deadline: Date.now() + data.settings.seconds * 1000
    };
    saveData();
    renderSession();
    sessionPanel.scrollIntoView({ behavior: "smooth", block: "center" });
    focusAnswer();
  }

  function currentQuestion() {
    return data.session.questions[data.session.index];
  }

  function focusAnswer() {
    const input = $(".answer-input", sessionPanel);
    if (input) input.focus({ preventScroll: true });
  }

  function renderParts() {
    return `<span class="parts-list" aria-label="${data.session.correct} van 10 onderdelen verdiend">${
      Array.from({ length: 10 }, (_, index) =>
        `<span class="part-dot${index < data.session.correct ? " earned" : ""}" title="${PARTS[index].name}" aria-label="${PARTS[index].name}${index < data.session.correct ? " verdiend" : ""}"><img src="./assets/parts/${PARTS[index].image}" alt="" loading="lazy"></span>`
      ).join("")
    }</span>`;
  }

  function renderSession() {
    window.clearInterval(intervalId);
    const session = data.session;
    if (!session) {
      sessionPanel.hidden = true;
      sessionPanel.innerHTML = "";
      renderPracticeViewer();
      return;
    }
    sessionPanel.hidden = false;
    if (session.status === "complete" || session.status === "failed") {
      renderSessionResult();
      return;
    }
    if (session.index >= session.questions.length) {
      finishSession();
      return;
    }
    const question = currentQuestion();
    const mixed = session.mode === "mixed";
    sessionPanel.innerHTML = `
      <div class="session-top">
        <div><p class="eyebrow">${mixed ? "GEMENGDE RACE" : `TAFEL VAN ${question.table}`}</p>
          <h3>Geef maar gas!</h3></div>
        <div class="session-counter">Som ${session.index + 1} van 10</div>
        <span class="timer-pill" id="timer-pill" aria-live="off" hidden></span>
      </div>
      <div class="question-card">
        <div class="question-label">${mixed ? `TAFEL VAN ${question.table}` : "LOS DE SOM OP"}</div>
        <div class="question-equation">${question.table} <span>×</span> ${question.factor} <span>=</span> ?</div>
        <form class="answer-form" id="answer-form">
          <label class="visually-hidden" for="answer-input">Jouw antwoord</label>
          <input id="answer-input" class="answer-input" type="text" inputmode="decimal" pattern="[0-9]*[.]?[0-9]*" autocomplete="off" required>
          <button class="button button-primary answer-submit" type="submit">Controleer <span aria-hidden="true">→</span></button>
        </form>
      </div>
      <div class="feedback-slot"></div>
      <div class="session-meta"><span>Auto-onderdelen</span>${renderParts()}</div>`;
    renderPracticeViewer();
    $("#answer-form", sessionPanel).addEventListener("submit", (event) => {
      event.preventDefault();
      const input = $("#answer-input", sessionPanel);
      if (!input.value.trim()) {
        input.reportValidity();
        return;
      }
      const normalized = input.value.trim().replace(/[,.]+$/, "").replace(",", ".");
      submitAnswer(normalized === "" ? null : Number(normalized));
    });
    if (session.feedback) {
      renderFeedback();
      return;
    }
    if (Date.now() >= session.deadline) {
      submitAnswer(null);
      return;
    }
    updateTimer();
    intervalId = window.setInterval(updateTimer, 200);
  }

  function updateTimer() {
    const session = data.session;
    const pill = $("#timer-pill", sessionPanel);
    if (!session || session.status !== "active" || session.feedback || !pill) return;
    const remaining = Math.max(0, Math.ceil((session.deadline - Date.now()) / 1000));
    pill.hidden = !data.settings.showTimer;
    pill.textContent = `◷ ${remaining} sec`;
    pill.classList.toggle("urgent", data.settings.showTimer && remaining <= 3);
    if (remaining <= 0) submitAnswer(null);
  }

  function submitAnswer(value) {
    const session = data.session;
    if (!session || session.status !== "active" || session.feedback) return;
    window.clearInterval(intervalId);
    if (Date.now() >= session.deadline) value = null;
    const question = currentQuestion();
    const answer = question.table * question.factor;
    const correct = value === answer;
    if (correct) session.correct += 1;
    session.feedback = { correct, answer, timedOut: value === null };
    saveData();
    if (data.settings.advanceMode === "auto") {
      const feedback = { ...session.feedback, table: question.table, factor: question.factor };
      nextQuestion();
      const slot = $(".feedback-slot", sessionPanel);
      if (slot) {
        slot.innerHTML = feedbackMarkup(feedback, `${feedback.table} × ${feedback.factor} = ${feedback.answer}. `);
      } else {
        showToast(feedbackText(feedback));
      }
    } else {
      renderFeedback();
    }
  }

  function feedbackText(feedback) {
    return feedback.correct
      ? "Helemaal goed! Lekker gerekend!"
      : feedback.timedOut
        ? `De tijd is om! Het juiste antwoord is ${feedback.answer}.`
        : `Bijna! Het juiste antwoord is ${feedback.answer}.`;
  }

  function feedbackMarkup(feedback, prefix = "") {
    return `<div class="feedback ${feedback.correct ? "correct" : "incorrect"}" role="status">
      <span aria-hidden="true">${feedback.correct ? "✓" : feedback.timedOut ? "◷" : "↻"}</span>${prefix}${feedbackText(feedback)}
    </div>`;
  }

  function renderFeedback() {
    const session = data.session;
    const feedback = session.feedback;
    const slot = $(".feedback-slot", sessionPanel);
    slot.innerHTML = `
      ${feedbackMarkup(feedback)}
      <div class="next-row"><button id="next-button" class="button button-primary" type="button">Volgende <span aria-hidden="true">→</span></button></div>`;
    const meta = $(".session-meta", sessionPanel);
    if (meta) meta.innerHTML = `<span>Auto-onderdelen</span>${renderParts()}`;
    $("#next-button", sessionPanel).addEventListener("click", nextQuestion);
    $("#next-button", sessionPanel).focus();
  }

  function nextQuestion() {
    const session = data.session;
    if (!session || !session.feedback) return;
    session.index += 1;
    session.feedback = null;
    if (session.index === session.questions.length) {
      finishSession();
      return;
    }
    session.deadline = Date.now() + data.settings.seconds * 1000;
    saveData();
    const question = currentQuestion();
    const mixed = session.mode === "mixed";
    $(".session-top .eyebrow", sessionPanel).textContent = mixed ? "GEMENGDE RACE" : `TAFEL VAN ${question.table}`;
    $(".session-counter", sessionPanel).textContent = `Som ${session.index + 1} van 10`;
    $(".question-label", sessionPanel).textContent = mixed ? `TAFEL VAN ${question.table}` : "LOS DE SOM OP";
    $(".question-equation", sessionPanel).innerHTML = `${question.table} <span>×</span> ${question.factor} <span>=</span> ?`;
    $(".answer-input", sessionPanel).value = "";
    $(".feedback-slot", sessionPanel).innerHTML = "";
    $(".session-meta", sessionPanel).innerHTML = `<span>Auto-onderdelen</span>${renderParts()}`;
    updateTimer();
    intervalId = window.setInterval(updateTimer, 200);
    focusAnswer();
  }

  function timesEarned(carIndex) {
    return Object.values(data.progression.cars).filter((index) => index === carIndex).length +
      data.progression.mixedCars.filter((index) => index === carIndex).length;
  }

  function trophyFor(count) {
    if (count >= 5) return { icon: "👑", label: "Legende!" };
    if (count === 4) return { icon: "💎", label: "Superster!" };
    if (count === 3) return { icon: "🏆", label: "Hattrick!" };
    return { icon: "🔥", label: "Dubbel verdiend!" };
  }

  function finishSession() {
    const session = data.session;
    if (!session) return;
    window.clearInterval(intervalId);
    if (session.correct === 10) {
      session.status = "complete";
      if (session.mode === "single") {
        const table = session.tables[0];
        if (!data.progression.completedTables.includes(table)) {
          data.progression.completedTables.push(table);
          data.progression.completedTables.sort((a, b) => a - b);
        }
        if (!Number.isInteger(data.progression.cars[String(table)])) {
          session.carIndex = Math.floor(Math.random() * CARS.length);
          data.progression.cars[String(table)] = session.carIndex;
          session.rewardEarned = true;
        } else {
          session.carIndex = Number(data.progression.cars[String(table)]);
          session.rewardEarned = false;
        }
      } else {
        session.carIndex = Math.floor(Math.random() * CARS.length);
        session.rewardEarned = true;
        data.progression.mixedCars.push(session.carIndex);
      }
      if (session.rewardEarned) session.earnedCount = timesEarned(session.carIndex);
    } else {
      session.status = "failed";
    }
    saveData();
    renderStats();
    renderTablePicker();
    renderSessionResult();
  }

  function renderSessionResult() {
    const session = data.session;
    const succeeded = session.status === "complete";
    const car = succeeded && Number.isInteger(session.carIndex) ? CARS[session.carIndex] : null;
    const earnedCount = car ? session.earnedCount ?? timesEarned(session.carIndex) : 0;
    const resultTitle = succeeded ? "Wat een topprestatie!" : "Deze auto is nog niet af";
    const resultMessage = succeeded
      ? session.rewardEarned && car
        ? earnedCount > 1
          ? `Je hebt alle 10 sommen goed! ${car.name} stond al in je garage — nu heb je hem ${earnedCount}× verdiend. ${trophyFor(earnedCount).icon} ${trophyFor(earnedCount).label}`
          : `Je hebt alle 10 sommen goed! ${car.name} is toegevoegd aan je garage.`
        : session.mode === "single"
          ? `Tafel ${session.tables[0]} was al voltooid — je hebt hem opnieuw foutloos geoefend.`
          : "Je hebt alle 10 sommen goed!"
      : `Je had ${session.correct} van de 10 sommen goed. De onderdelen zijn weer opgeborgen. Probeer het nog eens!`;
    sessionPanel.innerHTML = `
      <div class="session-result">
        <div class="result-emoji${succeeded ? "" : " retry"}" aria-hidden="true">${succeeded ? "🏁" : session.mode === "mixed" ? "💪" : "🔧"}</div>
        <p class="eyebrow">${succeeded ? "RACE VOLTOOID" : "NIEUWE RONDE"}</p>
        <h3>${resultTitle}</h3>
        <p>${resultMessage}</p>
        ${succeeded && car ? `<div class="result-car"><div class="car-scene completed-car"></div></div>` : ""}
        <button id="retry-button" class="button button-primary" type="button">${succeeded ? "Nog een race" : "Probeer opnieuw"} <span aria-hidden="true">→</span></button>
      </div>`;
    renderPracticeViewer(true);
    $("#retry-button", sessionPanel).addEventListener("click", () => {
      data.session = null;
      saveData();
      renderSession();
      startSession();
    });
    renderStats();
  }

  function renderGarage() {
    disposeActiveViewer();
    const content = $("#garage-content");
    const grouped = new Map();
    Object.entries(data.progression.cars).forEach(([table, carIndex]) => {
      if (!CARS[carIndex]) return;
      if (!grouped.has(carIndex)) grouped.set(carIndex, { carIndex, tables: [], mixedCount: 0 });
      grouped.get(carIndex).tables.push(Number(table));
    });
    data.progression.mixedCars.forEach((carIndex) => {
      if (!CARS[carIndex]) return;
      if (!grouped.has(carIndex)) grouped.set(carIndex, { carIndex, tables: [], mixedCount: 0 });
      grouped.get(carIndex).mixedCount += 1;
    });
    const owned = Array.from(grouped.values()).map((entry, index) => ({
      ...entry,
      tables: entry.tables.sort((a, b) => a - b),
      count: entry.tables.length + entry.mixedCount,
      car: CARS[entry.carIndex],
      garageIndex: index
    })).sort((a, b) => a.carIndex - b.carIndex);
    if (!owned.length) {
      content.innerHTML = `
        <div class="garage-empty">
          <div class="empty-garage-icon" aria-hidden="true">🏎️</div>
          <h2>Je garage is nog leeg</h2>
          <p>Reken alle 10 sommen goed en verdien je eerste auto!</p>
          <button class="button button-primary" id="garage-practice" type="button">Naar oefenen <span aria-hidden="true">→</span></button>
        </div>`;
      $("#garage-practice").addEventListener("click", () => showView("practice"));
    } else {
      const displayed = focusedGarageIndex === null
        ? owned
        : owned.filter((entry) => entry.garageIndex === focusedGarageIndex);
      const backgroundFor = (garageIndex) => data.settings.carBackgrounds[String(garageIndex)] || "garage";
      const earnedInfo = ({ tables, mixedCount, count }) => {
        const chips = [
          ...tables.map((table) => `<li>Tafel ${table}</li>`),
          ...(mixedCount ? [`<li>Door elkaar${mixedCount > 1 ? ` ×${mixedCount}` : ""}</li>`] : [])
        ].join("");
        return `<p>${count > 1 ? `${count}× verdiend met:` : "Verdiend met:"}</p><ul class="earned-chips">${chips}</ul>`;
      };
      const trophyBadge = (count) => {
        if (count < 2) return "";
        const trophy = trophyFor(count);
        return `<span class="earned-trophy tier-${Math.min(count, 5)}" title="${count}× verdiend"><span aria-hidden="true">${trophy.icon}</span> ${count}× <small>${trophy.label}</small></span>`;
      };
      const toolbar = focusedGarageIndex === null ? "" : `
        <div id="garage-focus-toolbar" class="garage-focus-toolbar">
          <button id="garage-show-all" class="button button-quiet" type="button">← Terug naar alle auto's</button>
          <span>Groot model</span>
        </div>`;
      content.innerHTML = `${toolbar}<div class="garage-grid${focusedGarageIndex === null ? "" : " garage-grid-focused"}">${displayed.map((entry) => {
        const { car, carIndex, garageIndex, count } = entry;
        if (focusedGarageIndex === null) {
          return `
            <article class="garage-car-card" data-garage-index="${garageIndex}">
              <button class="garage-photo-button" type="button" data-show-car="${garageIndex}" aria-label="${car.name} groot tonen">
                <img class="garage-photo" src="./assets/cars/${car.image}.jpg?v=2" alt="${car.name}">
                ${trophyBadge(count)}
              </button>
              <div class="garage-card-copy"><div><h2>${car.name}</h2>${earnedInfo(entry)}</div><span class="car-badge">#${String(garageIndex + 1).padStart(2, "0")}</span></div>
            </article>`;
        }
        return `
          <article class="garage-car-card garage-car-card-focused" data-garage-index="${garageIndex}">
            <div class="garage-car-stage bg-${backgroundFor(garageIndex)}" style="--stage-accent: ${car.color}">
              <div class="car-scene garage-scene" data-car-index="${carIndex}"></div>
              ${trophyBadge(count)}
            </div>
            <div class="garage-card-copy"><div><h2>${car.name}</h2>${earnedInfo(entry)}</div><span class="car-badge">#${String(garageIndex + 1).padStart(2, "0")}</span></div>
            <p class="car-hint">${car.controls ? "Veeg over de auto om te draaien." : "Veeg over de auto om te draaien. Tik op een deur of de motorkap om die te openen."}</p>
            <div class="car-controls" aria-label="Bediening van ${car.name}">
              ${!car.controls || car.controls.includes("door") ? '<button class="car-control" type="button" data-car-action="door" aria-pressed="false">Open deuren</button>' : ""}
              ${!car.controls || car.controls.includes("hood") ? '<button class="car-control" type="button" data-car-action="hood" aria-pressed="false">Open motorkap</button>' : ""}
              ${!car.controls || car.controls.includes("lights") ? '<button class="car-control" type="button" data-car-action="lights" aria-pressed="false">Lichten aan</button>' : ""}
              ${!car.controls || car.controls.includes("indicators") ? '<button class="car-control" type="button" data-car-action="indicators" aria-pressed="false">Knipperlichten aan</button>' : ""}
              <button class="car-control" type="button" data-car-action="rotate" aria-pressed="false">Draai auto</button>
              <label class="garage-background-control">
                <span>Achtergrond</span>
                <select data-background-car="${garageIndex}">
                  <option value="garage"${backgroundFor(garageIndex) === "garage" ? " selected" : ""}>Racegarage</option>
                  <option value="showroom"${backgroundFor(garageIndex) === "showroom" ? " selected" : ""}>Showroom</option>
                  <option value="night"${backgroundFor(garageIndex) === "night" ? " selected" : ""}>Nachtrace</option>
                  <option value="off"${backgroundFor(garageIndex) === "off" ? " selected" : ""}>Uit</option>
                </select>
              </label>
            </div>
          </article>`;
      }).join("")}</div>`;
      if (focusedGarageIndex === null) {
        $$(".garage-photo-button", content).forEach((button) => {
          button.addEventListener("click", () => setGarageFocus(Number(button.dataset.showCar)));
        });
      } else {
        $("#garage-show-all", content)?.addEventListener("click", () => setGarageFocus(null));
      }
      $$(".garage-car-card", content).forEach((card) => {
        const scene = $(".car-scene", card);
        if (!scene) return;
        const index = Number(scene.dataset.carIndex);
        const backgroundSelect = $(".garage-background-control select", card);
        if (!backgroundSelect) return;
        const garageIndex = backgroundSelect.dataset.backgroundCar;
        const viewer = createActiveViewer(scene, CARS[index], index, {
          interactive: true,
          showroom: backgroundFor(garageIndex) !== "off",
          showroomMode: backgroundFor(garageIndex),
          onAction: (action, forced) => {
            const button = $(`[data-car-action="${action}"]`, card);
            if (forced === undefined || (button.getAttribute("aria-pressed") === "true") !== forced) button.click();
          }
        });
        backgroundSelect.addEventListener("change", () => {
          data.settings.carBackgrounds[backgroundSelect.dataset.backgroundCar] = backgroundSelect.value;
          saveData();
          renderGarage();
        });
        $$(".car-control", card).forEach((button) => button.addEventListener("click", () => {
          if (button.dataset.showCar !== undefined) {
            const garageIndex = Number(button.dataset.showCar);
            setGarageFocus(focusedGarageIndex === garageIndex ? null : garageIndex);
            return;
          }
          const action = button.dataset.carAction;
          if (!action) return;
          const on = button.getAttribute("aria-pressed") !== "true";
          button.setAttribute("aria-pressed", String(on));
          button.textContent = controlLabel(action, on);
          CarViewer.setAction(viewer, action, on);
        }));
      });
    }
    if (focusedGarageIndex === null) {
      const catalog = CARS.map((car, index) => `
        <div class="catalog-card"><div class="catalog-swatch"><img src="./assets/cars/${car.image}.jpg?v=2" alt="${car.name}"></div>
        <div><strong>${car.name}</strong><small>${(() => {
          const entry = owned.find((item) => item.carIndex === index);
          if (!entry) return "Nog te verdienen";
          return entry.count > 1 ? `${trophyFor(entry.count).icon} ${entry.count}× in je verzameling` : "In je verzameling";
        })()}</small></div></div>`).join("");
      content.insertAdjacentHTML("beforeend", `
        <h2 class="catalog-title">De hele racefamilie</h2>
        <p class="catalog-subtitle">Ontdek ${CARS.length} uitvoeringen van zes verschillende sportauto's.</p>
        <div class="catalog-grid">${catalog}</div>`);
    }
  }

  function controlLabel(action, active) {
    const labels = {
      door: ["Open deuren", "Sluit deuren"],
      hood: ["Open motorkap", "Sluit motorkap"],
      lights: ["Lichten aan", "Lichten uit"],
      indicators: ["Knipperlichten aan", "Knipperlichten uit"],
      rotate: ["Draai auto", "Stop draaien"]
    };
    return labels[action][Number(active)];
  }

  function resetProgress() {
    if (!window.confirm("Weet je zeker dat je de voortgang van alle tafels wilt wissen?")) return;
    data.progression.completedTables = [];
    saveData();
    renderStats();
    renderTablePicker();
    showToast("De voortgang per tafel is gewist.");
  }

  function resetSettings() {
    if (!window.confirm("De standaardinstellingen worden hersteld. Doorgaan?")) return;
    data.settings = { seconds: 7, advanceMode: "auto", sequence: "ordered", showTimer: false, carBackgrounds: {} };
    timeSelect.value = "7";
    advanceSelect.value = "auto";
    timerDisplaySelect.value = "off";
    timerDisplaySelect.value = "off";
    sequence = "ordered";
    updateChoiceButtons();
    saveData();
    updateSetup();
    showToast("De instellingen zijn hersteld.");
  }

  function resetRewards() {
    if (!window.confirm("Weet je zeker dat je alle verzamelde auto's en beloningen wilt wissen?")) return;
    data.progression.cars = {};
    data.progression.mixedCars = [];
    saveData();
    renderStats();
    renderTablePicker();
    showToast("Je verzameling en beloningen zijn gewist.");
  }

  function resetSession() {
    if (!data.session) {
      showToast("Er is geen lopende oefening om te wissen.");
      return;
    }
    if (!window.confirm("Je lopende oefening en onderdelen worden gewist. Doorgaan?")) return;
    window.clearInterval(intervalId);
    data.session = null;
    saveData();
    renderSession();
    showToast("De lopende oefening is gewist.");
  }

  function resetAll() {
    if (!window.confirm("Alles wissen? Je instellingen, voortgang, beloningen en auto's worden verwijderd.")) return;
    window.clearInterval(intervalId);
    data = defaultData();
    saveData();
    selectedTables = [...data.practice.selectedTables];
    sequence = data.settings.sequence;
    mode = data.practice.mode;
    updateChoiceButtons();
    timeSelect.value = "7";
    advanceSelect.value = "auto";
    timerDisplaySelect.value = "off";
    renderTablePicker();
    renderStats();
    renderSession();
    showToast("Alle gegevens zijn gewist.");
  }

  function restoreSession() {
    if (!data.session) return;
    mode = data.session.mode;
    selectedTables = [...data.session.tables];
    updateChoiceButtons();
    renderTablePicker();
    renderSession();
    if (data.session.status === "active" && !data.session.feedback) {
      if (Date.now() >= data.session.deadline) submitAnswer(null);
      else focusAnswer();
    }
  }

  $(".brand").addEventListener("click", (event) => {
    event.preventDefault();
    showView("practice");
  });
  $$(".nav-button[data-view]").forEach((button) => button.addEventListener("click", () => showView(button.dataset.view)));
  $$(".mode-button").forEach((button) => button.addEventListener("click", () => {
    mode = button.dataset.mode;
    selectedTables = mode === "single"
      ? [data.practice.lastTable || selectedTables[0] || 1]
      : validSelectedTables([...selectedTables, data.practice.lastTable || selectedTables[0] || 1]);
    savePracticeSelection();
    updateChoiceButtons();
    renderTablePicker();
  }));
  $$(".sequence-button").forEach((button) => button.addEventListener("click", () => {
    sequence = button.dataset.sequence;
    savePracticeSelection();
    updateChoiceButtons();
  }));
  startButton.addEventListener("click", startSession);
  timeSelect.addEventListener("change", () => {
    data.settings.seconds = validSeconds(Number(timeSelect.value));
    saveData();
    updateSetup();
  });
  advanceSelect.addEventListener("change", () => {
    data.settings.advanceMode = advanceSelect.value === "manual" ? "manual" : "auto";
    saveData();
  });
  timerDisplaySelect.addEventListener("change", () => {
    data.settings.showTimer = timerDisplaySelect.value === "on";
    saveData();
    updateTimer();
  });
  $("#reset-progress").addEventListener("click", resetProgress);
  $("#reset-settings").addEventListener("click", resetSettings);
  $("#reset-rewards").addEventListener("click", resetRewards);
  $("#reset-session").addEventListener("click", resetSession);
  $("#reset-all").addEventListener("click", resetAll);

  renderStats();
  renderPracticeViewer();
  timeSelect.value = String(data.settings.seconds);
  advanceSelect.value = data.settings.advanceMode;
  timerDisplaySelect.value = data.settings.showTimer ? "on" : "off";
  renderTablePicker();
  restoreSession();
})();
