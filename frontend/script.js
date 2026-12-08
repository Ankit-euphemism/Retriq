/* Page interactions for file selection, question submission, and answer rendering. */
const fileInput = document.getElementById("pdfFile");
const fileChip = document.getElementById("fileChip");
const fileMeta = document.getElementById("fileMeta");
const fileSize = document.getElementById("fileSize");
const removeFileBtn = document.getElementById("removeFile");
const dropzone = document.getElementById("dropzone");
const output = document.getElementById("output");
const statusBadge = document.getElementById("statusBadge");
const submitBtn = document.getElementById("submitBtn");
const btnIcon = document.getElementById("btnIcon");
const btnSpinner = document.getElementById("btnSpinner");
const btnLabel = document.getElementById("btnLabel");
const questionsInput = document.getElementById("questionsInput");

/* ---------- Helpers ---------- */

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatBytes(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(2) + " MB";
}

function setStatus(text, tone) {
  if (!text) {
    statusBadge.classList.add("hidden");
    return;
  }
  statusBadge.textContent = text;
  statusBadge.classList.remove("hidden");
  statusBadge.className =
    "rounded-full border px-2.5 py-1 font-mono text-[11px] " +
    (tone === "error"
      ? "border-red-400/30 bg-red-400/10 text-red-300"
      : tone === "success"
        ? "border-accent/30 bg-accent/10 text-accent"
        : "border-border bg-surface text-muted");
}

function setLoading(isLoading) {
  submitBtn.disabled = isLoading;
  btnIcon.classList.toggle("hidden", isLoading);
  btnSpinner.classList.toggle("hidden", !isLoading);
  btnLabel.textContent = isLoading ? "Analyzing document…" : "Ask ClauseIQ";
}

/* ---------- File selection ---------- */

function showFile(file) {
  if (!file) {
    fileChip.classList.add("hidden");
    fileChip.classList.remove("flex");
    return;
  }
  fileMeta.textContent = file.name;
  fileSize.textContent = formatBytes(file.size);
  fileChip.classList.remove("hidden");
  fileChip.classList.add("flex");
}

fileInput.addEventListener("change", () => showFile(fileInput.files[0]));

removeFileBtn.addEventListener("click", () => {
  fileInput.value = "";
  showFile(null);
});

/* Drag & drop */
["dragenter", "dragover"].forEach((evt) =>
  dropzone.addEventListener(evt, (e) => {
    e.preventDefault();
    dropzone.classList.add("dragover");
  }),
);
["dragleave", "drop"].forEach((evt) =>
  dropzone.addEventListener(evt, (e) => {
    e.preventDefault();
    dropzone.classList.remove("dragover");
  }),
);
dropzone.addEventListener("drop", (e) => {
  const file = e.dataTransfer.files && e.dataTransfer.files[0];
  if (!file) return;
  const ok = /\.(pdf|docx)$/i.test(file.name);
  if (!ok) {
    setStatus("Only PDF or DOCX files are supported", "error");
    return;
  }
  const dt = new DataTransfer();
  dt.items.add(file);
  fileInput.files = dt.files;
  showFile(file);
  setStatus("");
});

/* Sample question chips */
document.querySelectorAll(".sample-q").forEach((btn) => {
  btn.addEventListener("click", () => {
    const current = questionsInput.value.trim();
    questionsInput.value = current
      ? current + "\n" + btn.textContent.trim()
      : btn.textContent.trim();
    questionsInput.focus();
  });
});

/* Ctrl/Cmd + Enter to submit */
questionsInput.addEventListener("keydown", (e) => {
  if (e.nativeEvent ? e.nativeEvent.isComposing : e.isComposing) return;
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
    e.preventDefault();
    submitQuery();
  }
});

/* ---------- Response rendering ---------- */

function renderPrimitive(value) {
  if (value === null) return '<span class="text-muted">null</span>';
  if (typeof value === "boolean") return `<span class="text-accent">${value}</span>`;
  if (typeof value === "number") return `<span class="text-amber-300">${value}</span>`;
  return `<span class="text-foreground">${escapeHtml(value)}</span>`;
}

function renderValue(value) {
  if (Array.isArray(value)) {
    if (!value.length) return '<p class="text-sm text-muted">No items returned.</p>';
    return `
      <ol class="grid gap-3">
        ${value
          .map(
            (item, index) => `
              <li class="fade-up rounded-xl border border-border bg-surface-raised p-4" style="animation-delay:${index * 60}ms">
                <p class="mb-2 font-mono text-[11px] font-semibold uppercase tracking-widest text-accent">Answer ${index + 1}</p>
                <div class="text-sm leading-relaxed">${renderNestedValue(item)}</div>
              </li>
            `,
          )
          .join("")}
      </ol>
    `;
  }

  if (value && typeof value === "object") {
    const entries = Object.entries(value);
    if (!entries.length) return '<p class="text-sm text-muted">No details returned.</p>';
    return `
      <div class="grid gap-3">
        ${entries
          .map(
            ([key, entryValue]) => `
              <div class="rounded-xl border border-border bg-surface-raised p-4">
                <p class="mb-2 font-mono text-[11px] font-semibold uppercase tracking-widest text-accent">${escapeHtml(key)}</p>
                <div class="text-sm leading-relaxed">${renderNestedValue(entryValue)}</div>
              </div>
            `,
          )
          .join("")}
      </div>
    `;
  }

  return `<p class="m-0 text-sm leading-relaxed">${renderPrimitive(value)}</p>`;
}

function renderNestedValue(value) {
  if (Array.isArray(value)) {
    if (!value.length) return '<p class="m-0 text-sm text-muted">No items returned.</p>';

    if (value.every((item) => typeof item !== "object" || item === null)) {
      return `
        <ul class="list-disc space-y-2 pl-5">
          ${value.map((item) => `<li class="leading-relaxed">${renderPrimitive(item)}</li>`).join("")}
        </ul>
      `;
    }

    return `
      <div class="grid gap-3">
        ${value
          .map(
            (item, index) => `
              <div class="rounded-lg border border-border bg-background/60 p-3">
                <p class="mb-2 font-mono text-[11px] font-semibold uppercase tracking-widest text-muted">Item ${index + 1}</p>
                ${renderNestedValue(item)}
              </div>
            `,
          )
          .join("")}
      </div>
    `;
  }

  if (value && typeof value === "object") {
    return `
      <dl class="grid gap-2">
        ${Object.entries(value)
          .map(
            ([key, entryValue]) => `
              <div class="grid gap-1 rounded-lg bg-background/60 p-3">
                <dt class="font-mono text-[11px] font-semibold uppercase tracking-widest text-muted">${escapeHtml(key)}</dt>
                <dd class="m-0 leading-relaxed">${renderNestedValue(entryValue)}</dd>
              </div>
            `,
          )
          .join("")}
      </dl>
    `;
  }

  if (typeof value === "string") {
    return `<p class="m-0 whitespace-pre-line leading-relaxed">${escapeHtml(value)}</p>`;
  }

  return renderPrimitive(value);
}

function renderResponse(data, questions) {
  if (!data || typeof data !== "object") {
    return `<p class="m-0 text-sm">${renderPrimitive(data)}</p>`;
  }

  if (Array.isArray(data.answers)) {
    return `
      <section class="grid gap-4">
        <ol class="grid gap-3" aria-label="Answers by question">
          ${data.answers
            .map(
              (answer, index) => `
                <li class="fade-up rounded-xl border border-border bg-surface-raised p-4" style="animation-delay:${index * 60}ms">
                  <div class="mb-4">
                    <p class="mb-1 font-mono text-[11px] font-semibold uppercase tracking-widest text-accent">Question ${index + 1}</p>
                    <p class="m-0 text-sm font-medium leading-relaxed">${escapeHtml(questions[index] || "")}</p>
                  </div>
                  <div>
                    <p class="mb-2 font-mono text-[11px] font-semibold uppercase tracking-widest text-muted">Answer</p>
                    ${renderNestedValue(answer)}
                  </div>
                </li>
              `,
            )
            .join("")}
        </ol>
        ${Object.entries(data)
          .filter(([key]) => key !== "answers")
          .map(
            ([key, value]) => `
              <div class="rounded-xl border border-border bg-surface-raised p-4">
                <p class="mb-3 font-mono text-[11px] font-semibold uppercase tracking-widest text-muted">${escapeHtml(key)}</p>
                ${renderValue(value)}
              </div>
            `,
          )
          .join("")}
      </section>
    `;
  }

  return renderValue(data);
}

function parseQuestions(raw) {
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed === "string") return parsed.trim() ? [parsed.trim()] : [];
    if (Array.isArray(parsed) && parsed.every((question) => typeof question === "string")) {
      return parsed.map((question) => question.trim()).filter(Boolean);
    }
    return null;
  } catch {
    return raw.split(/\r?\n/).map((question) => question.trim()).filter(Boolean);
  }
}

/* ---------- Submit ---------- */

async function submitQuery() {
  const questionsRaw = questionsInput.value.trim();
  const questions = parseQuestions(questionsRaw);

  if (!fileInput.files[0]) {
    setStatus("Upload a PDF or DOCX first", "error");
    dropzone.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }
  if (!questionsRaw || questions === null || !questions.length) {
    setStatus(
      questions === null ? "Questions must be plain text or a JSON array of strings" : "Type at least one question",
      "error",
    );
    questionsInput.focus();
    return;
  }

  const formData = new FormData();
  formData.append("file", fileInput.files[0]);
  formData.append("questions", JSON.stringify(questions));

  setLoading(true);
  setStatus("Processing…");
  output.innerHTML = `
    <div class="flex min-h-24 flex-col items-center justify-center gap-3 py-6 text-center">
      <svg class="spinner size-6 text-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true">
        <path d="M21 12a9 9 0 1 1-6.2-8.56" />
      </svg>
      <p class="text-sm text-muted">Reading your document and retrieving answers…</p>
    </div>
  `;

  try {
    const response = await fetch("http://127.0.0.1:8000/api/v1/query/upload", {
      method: "POST",
      body: formData,
      // DON'T set Content-Type header — browser sets multipart boundary automatically
    });

    const data = await response.json();
    output.innerHTML = renderResponse(data, questions);
    setStatus(response.ok ? "Done" : `HTTP ${response.status}`, response.ok ? "success" : "error");
  } catch (err) {
    output.innerHTML = `
      <div class="flex flex-col items-center gap-2 rounded-xl border border-red-400/25 bg-red-400/8 p-5 text-center">
        <p class="m-0 text-sm font-semibold text-red-300">Something went wrong</p>
        <p class="m-0 text-sm text-muted">${escapeHtml(err.message)}</p>
        <p class="m-0 text-xs text-muted">Check that the backend server is running, then try again.</p>
      </div>
    `;
    setStatus("Failed", "error");
  } finally {
    setLoading(false);
  }
}
