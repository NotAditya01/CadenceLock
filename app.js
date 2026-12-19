const $ = (id) => document.getElementById(id);
const input = $("phrase");
const storageKey = "cadence.profile.v1";
const times = [];
const takes = [];
const historyRows = [];
let firstPhrase = "";
let profile = null;
let busy = false;

function message(text, error = false) {
  $("feedback").classList.toggle("bad", error);
  $("feedback").textContent = text;
}

function loadProfile() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (!saved) return;
    if (
      !Array.isArray(saved.gaps) ||
      !saved.gaps.length ||
      saved.gaps.length > 47 ||
      !saved.gaps.every((gap) => Number.isFinite(gap) && gap >= 0) ||
      !/^[a-f0-9]{64}$/.test(saved.digest) ||
      typeof saved.salt !== "string"
    ) {
      message("Invalid profile. Save three new takes to replace it.", true);
      return;
    }
    profile = saved;
  } catch {
    message(
      "Could not read this browser’s storage. Check your settings.",
      true,
    );
  }
}

async function digest(phrase, salt) {
  const bytes = new TextEncoder().encode(salt + phrase);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

function updateStage() {
  $("reset").hidden = !profile && !takes.length;
  $("track").hidden = !!profile;
  $("step").textContent = profile
    ? "Verification"
    : "Take " + (takes.length + 1) + " of 3";
  [...$("track").children].forEach((bar, i) => {
    bar.className =
      i < takes.length ? "done" : i === takes.length ? "active" : "";
  });
  $("phase").textContent = profile ? "02 / Verification" : "01 / Enrollment";
  $("heading").textContent = profile
    ? "Match your rhythm."
    : "Teach it your rhythm.";
  $("hint").textContent = profile
    ? "Repeat your phrase at the pace you used before."
    : "Type the same phrase three times at your usual pace.";
  $("label").textContent = profile ? "Your phrase" : "Practice phrase";
  $("action").textContent = profile
    ? "Unlock"
    : takes.length === 2
      ? "Finish setup"
      : "Save take";
  input.placeholder =
    profile || takes.length ? "Repeat your phrase" : "Type a phrase";
}

function draw(actual) {
  const expected = profile
    ? profile.gaps
    : takes.length
      ? averageProfile(takes)
      : [];
  const max = Math.max(
    100,
    Math.ceil(Math.max(0, ...expected, ...actual) / 100) * 100,
  );
  const plot = $("plot");
  const count = Math.max(expected.length, actual.length);
  $("scale").textContent = count ? max + " ms max" : "milliseconds";
  $("count").textContent =
    actual.length + (actual.length === 1 ? " gap" : " gaps");
  $("mean").textContent =
    "Average " + (actual.length ? Math.round(mean(actual)) + " ms" : "–");
  $("pace").textContent =
    "Last gap " + (actual.length ? Math.round(actual.at(-1)) + " ms" : "–");
  while (plot.children.length > count) plot.lastChild.remove();
  const describe = (gap) =>
    gap === undefined ? "none" : Math.round(gap) + " ms";
  for (let i = 0; i < count; i++) {
    let pair = plot.children[i];
    if (!pair) {
      pair = document.createElement("div");
      pair.className = "pair";
      pair.setAttribute("role", "img");
      pair.innerHTML = "<i></i><i></i><span></span>";
      pair.lastChild.textContent = i + 1;
      plot.append(pair);
    }
    pair.title =
      "Gap " +
      (i + 1) +
      ", expected " +
      describe(expected[i]) +
      ", typed " +
      describe(actual[i]);
    pair.setAttribute("aria-label", pair.title);
    [expected[i], actual[i]].forEach((gap, j) => {
      pair.children[j].style.setProperty(
        "--size",
        gap === undefined ? "0%" : Math.max(1, (100 * gap) / max) + "%",
      );
    });
  }
  plot.scrollLeft = Math.max(
    0,
    (plot.children[actual.length - 1]?.offsetLeft || 0) - plot.clientWidth + 40,
  );
}

function clearTake(keepPlot = false) {
  times.length = 0;
  input.value = "";
  if (!keepPlot) draw([]);
  message("");
  input.focus();
}

function handleKey(event) {
  const key = event.key;
  if (key === "Tab") return;
  if (busy || event.repeat) {
    event.preventDefault();
    return;
  }
  if (key === "Enter") {
    event.preventDefault();
    $("entry").requestSubmit();
    return;
  }
  if (
    key === "Escape" ||
    (key === "Backspace" &&
      input.selectionEnd === input.value.length &&
      input.selectionStart === 0 &&
      input.value.length)
  ) {
    event.preventDefault();
    clearTake();
    return;
  }
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (key !== "Backspace" && (key.length !== 1 || event.isComposing)) return;
  const now = performance.now();
  event.preventDefault();
  if (key === "Backspace") {
    input.value = input.value.slice(0, -1);
    times.pop();
  } else {
    if (times.length >= 48)
      return message("Keep the phrase under 49 characters.", true);
    times.push(now);
    input.value += key;
  }
  input.setSelectionRange(times.length, times.length);
  input.scrollLeft = input.scrollWidth;
  message("");
  draw(intervals(times));
}

input.addEventListener("keydown", handleKey);
for (const name of ["paste", "drop", "cut", "beforeinput"]) {
  input.addEventListener(name, (event) => {
    event.preventDefault();
    message("Type each key yourself. Use Backspace to correct it.", true);
  });
}
input.addEventListener("input", () => {
  clearTake();
  message("Use a physical keyboard so each key can be timed.", true);
});

function recordAttempt(score, passed, normalized) {
  historyRows.unshift({ score, passed, normalized });
  historyRows.length = Math.min(historyRows.length, 5);
  $("empty").hidden = true;
  $("total").textContent = historyRows.length + " / 5";
  $("log").replaceChildren(
    ...historyRows.map((attempt) => {
      const item = document.createElement("li");
      item.className = attempt.passed ? "row" : "row denied";
      const result = document.createElement("b");
      result.textContent = attempt.passed ? "Unlocked" : "Denied";
      const mode = document.createElement("span");
      mode.textContent = attempt.normalized ? "Normalized" : "Strict";
      const value = document.createElement("strong");
      value.textContent = attempt.score + "%";
      item.append(result, mode, value);
      return item;
    }),
  );
}

$("entry").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (busy) return;
  const phrase = input.value;
  if (times.length < 2 || !phrase.trim() || times.length !== phrase.length) {
    message("Type at least two characters, including a non-space key.", true);
    input.focus();
    return;
  }
  const gaps = intervals(times);
  busy = true;
  try {
    if (profile) {
      const normalized =
        document.querySelector("[name=mode]:checked").value === "relative";
      const minimum = 100 - Number($("tolerance").value);
      const score = similarity(profile.gaps, gaps, normalized);
      const matches = (await digest(phrase, profile.salt)) === profile.digest;
      const passed = matches && score >= minimum;
      recordAttempt(score, passed, normalized);
      clearTake(true);
      message(
        (passed ? "Unlocked" : "Denied") +
          " · " +
          score +
          "% rhythm match. " +
          (!matches
            ? "The phrase differs."
            : passed
              ? ""
              : "You needed " + minimum + "%."),
        !passed,
      );
    } else if (takes.length && phrase !== firstPhrase) {
      clearTake();
      message(
        "That phrase differs from your first take. Try this take again.",
        true,
      );
    } else if (takes.length < 2) {
      firstPhrase = phrase;
      takes.push(gaps);
      clearTake();
      message("Take " + takes.length + " saved. Repeat the same phrase.");
    } else {
      const salt = crypto.randomUUID();
      const next = {
        salt,
        digest: await digest(phrase, salt),
        gaps: averageProfile([...takes, gaps]),
      };
      localStorage.setItem(storageKey, JSON.stringify(next));
      profile = next;
      firstPhrase = "";
      takes.length = 0;
      clearTake();
      message("Profile saved. Try unlocking it now.");
    }
    updateStage();
  } catch {
    message(
      "Use HTTPS or localhost and allow browser storage, then retry.",
      true,
    );
  } finally {
    busy = false;
  }
});

$("reset").onclick = () => {
  if (
    busy ||
    !confirm("Remove this typing profile and all takes from this browser?")
  )
    return;
  try {
    localStorage.removeItem(storageKey);
  } catch {
    return message(
      "Could not remove the profile. Check browser storage.",
      true,
    );
  }
  location.reload();
};
$("clear").onclick = () => clearTake();
$("help").onclick = () => $("guide").showModal();
$("show").onclick = () => {
  const show = input.type === "password";
  input.type = show ? "text" : "password";
  $("show").setAttribute("aria-pressed", String(show));
  $("slash").style.display = show ? "none" : "";
  input.focus();
};
$("tolerance").oninput = (event) => {
  const value = Number(event.target.value);
  $("percent").textContent = value + "%";
  $("minimum").textContent = 100 - value + "% similarity needed to unlock.";
};
document.querySelectorAll("[name=mode]").forEach((radio) => {
  radio.onchange = () => {
    $("explain").textContent =
      radio.value === "relative"
        ? "Adjust for speed from two gaps onward."
        : "Compare each gap in milliseconds.";
  };
});
loadProfile();
updateStage();
draw([]);
