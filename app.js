let rulesData = null;
let currentStepIndex = 0;
const selectedAnswers = {};
const uploadedPhotos = {};

async function init() {
  const res = await fetch("./data/jade_rules.json");
  rulesData = await res.json();
  renderStep();
}

function renderStep() {
  const quizArea = document.getElementById("quiz-area");
  const resultArea = document.getElementById("result-area");
  resultArea.classList.add("hidden");
  quizArea.classList.remove("hidden");

  const step = rulesData.steps[currentStepIndex];
  const savedChoice = selectedAnswers[step.id];
  const savedPhoto = uploadedPhotos[step.id];

  const optionsHtml = step.options
    .map((opt, idx) => {
      const checked = savedChoice === idx ? "checked" : "";
      return `
        <label class="option-card">
          <input type="radio" name="${step.id}" value="${idx}" ${checked} />
          <span>${opt.label}</span>
        </label>
      `;
    })
    .join("");

  const photoPreviewHtml = savedPhoto
    ? `
      <div class="photo-preview-wrap">
        <img src="${savedPhoto}" alt="${step.title} 放入的照片" class="photo-preview" />
        <button id="clear-photo-btn" type="button" class="secondary-btn">移除照片</button>
      </div>
    `
    : `<p class="photo-hint">可從電腦或相簿選擇一張照片放入，方便對照與留存。</p>`;

  quizArea.innerHTML = `
    <section class="card">
      <div class="progress">第 ${currentStepIndex + 1} / ${rulesData.steps.length} 步</div>
      <h2>${step.title}</h2>
      <p class="guide">${step.guide}</p>

      <div class="options">${optionsHtml}</div>

      <div class="photo-box">
        <div class="photo-header">
          <strong>本步放入照片（選填）</strong>
          <label class="camera-btn">
            選擇照片
            <input id="photo-input" type="file" accept="image/*" hidden />
          </label>
        </div>
        ${photoPreviewHtml}
      </div>

      <div class="actions">
        ${currentStepIndex > 0 ? `<button id="prev-btn" type="button" class="secondary-btn">上一題</button>` : ""}
        <button id="next-btn" type="button">${
          currentStepIndex === rulesData.steps.length - 1 ? "查看分析結果" : "下一步"
        }</button>
      </div>
    </section>
  `;

  const photoInput = document.getElementById("photo-input");
  photoInput.addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      uploadedPhotos[step.id] = reader.result;
      renderStep();
    };
    reader.readAsDataURL(file);
  });

  const clearPhotoBtn = document.getElementById("clear-photo-btn");
  if (clearPhotoBtn) {
    clearPhotoBtn.addEventListener("click", () => {
      delete uploadedPhotos[step.id];
      renderStep();
    });
  }

  if (currentStepIndex > 0) {
    document.getElementById("prev-btn").addEventListener("click", () => {
      currentStepIndex -= 1;
      renderStep();
    });
  }

  document.getElementById("next-btn").addEventListener("click", () => {
    const selected = document.querySelector(`input[name="${step.id}"]:checked`);
    if (!selected) {
      alert("請先選擇一項觀察結果再繼續。");
      return;
    }
    selectedAnswers[step.id] = Number(selected.value);

    if (currentStepIndex < rulesData.steps.length - 1) {
      currentStepIndex += 1;
      renderStep();
    } else {
      renderResult();
    }
  });
}

function renderResult() {
  const quizArea = document.getElementById("quiz-area");
  const resultArea = document.getElementById("result-area");
  quizArea.classList.add("hidden");
  resultArea.classList.remove("hidden");

  const totals = { xinjiang: 0, russia: 0, qinghai: 0, korea: 0 };

  ["step1", "step2", "step3"].forEach((stepId) => {
    const step = rulesData.steps.find((s) => s.id === stepId);
    const opt = step.options[selectedAnswers[stepId]];
    if (opt && opt.scores) {
      Object.keys(totals).forEach((key) => {
        totals[key] += opt.scores[key] || 0;
      });
    }
  });

  const sorted = Object.entries(totals).sort((a, b) => b[1] - a[1]);
  const topScore = sorted[0][1];
  const topOrigins = sorted.filter(([, score]) => score === topScore).map(([key]) => key);

  let fakeRiskScore = 0;
  const fakeNotes = [];

  ["step4", "step5"].forEach((stepId) => {
    const step = rulesData.steps.find((s) => s.id === stepId);
    const opt = step.options[selectedAnswers[stepId]];
    if (opt) {
      fakeRiskScore += opt.fakeScore || 0;
      if (opt.note) fakeNotes.push(`<li>${opt.note}</li>`);
    }
  });

  const isHighRisk = fakeRiskScore >= 2;
  const riskLabel = isHighRisk
    ? "高風險警示：需留意滾筒磨圓、酸洗／噴砂假毛孔或染色假籽料"
    : "風險較低：目前未觸發明顯造假紅旗，仍建議結合實物與整體結構綜合判斷";

  const originCardsHtml = topOrigins
    .map((key) => {
      const info = rulesData.origins[key];
      return `
        <div class="result-box">
          <h3>產地傾向：${info.name}（得分：${totals[key]}）</h3>
          <p>${info.summary}</p>
          <p class="tip"><strong>實操提醒：</strong>${info.tips}</p>
        </div>
      `;
    })
    .join("");

  const photosSummaryHtml = rulesData.steps
    .filter((s) => uploadedPhotos[s.id])
    .map(
      (s) => `
      <div class="photo-item">
        <img src="${uploadedPhotos[s.id]}" alt="${s.title}" class="photo-preview" />
        <span>${s.title}</span>
      </div>
    `
    )
    .join("");

  resultArea.innerHTML = `
    <section class="card">
      <h2>分析結果總覽</h2>
      ${originCardsHtml}

      <div class="result-box ${isHighRisk ? "risk-high" : "risk-normal"}">
        <h3>假籽料排查提示</h3>
        <p><strong>${riskLabel}</strong></p>
        <ul>${fakeNotes.join("")}</ul>
      </div>

      ${
        photosSummaryHtml
          ? `
        <div class="result-box">
          <h3>已放入的對照照片</h3>
          <div class="photo-gallery">${photosSummaryHtml}</div>
        </div>
      `
          : ""
      }

      <div class="actions">
        <button id="restart-btn" type="button">重新分析另一件</button>
      </div>
    </section>
  `;

  document.getElementById("restart-btn").addEventListener("click", () => {
    currentStepIndex = 0;
    Object.keys(selectedAnswers).forEach((k) => delete selectedAnswers[k]);
    Object.keys(uploadedPhotos).forEach((k) => delete uploadedPhotos[k]);
    renderStep();
  });
}

init();
