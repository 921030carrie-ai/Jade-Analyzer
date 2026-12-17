let rulesData = null;
let currentStepIndex = 0;
const selectedAnswers = {};
const uploadedPhotos = {};

function showView(viewId) {
  ["home-area", "photo-mode-area", "quiz-area", "result-area"].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (id === viewId) {
      el.classList.remove("hidden");
    } else {
      el.classList.add("hidden");
    }
  });
}

async function loadRulesIfNeeded() {
  if (rulesData) return true;
  try {
    const res = await fetch("./data/jade_rules.json?v=2");
    if (!res.ok) throw new Error("無法讀取 jade_rules.json");
    rulesData = await res.json();
    return true;
  } catch (err) {
    alert("題目資料載入失敗，請確認 data/jade_rules.json 路徑是否正確。");
    console.error(err);
    return false;
  }
}

function init() {
  // 確保一進入頁面就停留在純二選一首頁
  showView("home-area");

  const photoBtn = document.getElementById("mode-photo-btn");
  const quizBtn = document.getElementById("mode-quiz-btn");

  if (photoBtn) {
    photoBtn.addEventListener("click", () => {
      openPhotoMode(null, "");
    });
  }

  if (quizBtn) {
    quizBtn.addEventListener("click", async () => {
      const ok = await loadRulesIfNeeded();
      if (!ok) return;
      currentStepIndex = 0;
      renderStep();
    });
  }
}

/* =========================
   模式一：單獨拍照／選照片分析
   ========================= */
function openPhotoMode(existingDataUrl = null, analysisHtml = "") {
  showView("photo-mode-area");
  const area = document.getElementById("photo-mode-area");

  const previewSection = existingDataUrl
    ? `
      <div class="photo-preview-wrap">
        <img id="standalone-img" src="${existingDataUrl}" alt="待分析玉石照片" class="photo-preview" />
        <div>
          <button id="run-analysis-btn" type="button">開始初步分析</button>
          <button id="clear-standalone-btn" type="button" class="secondary-btn">重選照片</button>
        </div>
      </div>
    `
    : `<p class="photo-hint">請先拍照或從電腦／相簿選擇一張和闐玉照片（建議在自然光下拍攝）。</p>`;

  area.innerHTML = `
    <section class="card">
      <h2>拍照／選照片快速分析</h2>
      <p class="guide">本模式會在你的瀏覽器本機端分析照片的明暗、色調偏暖／偏黃綠與飽和度特徵，提供初步的產地傾向參考；照片不會上傳到外部伺服器。</p>

      <div class="photo-box">
        <div class="photo-header">
          <strong>匯入照片</strong>
          <div class="btn-group">
            <label class="camera-btn">
              開啟相機拍照
              <input id="standalone-camera-input" type="file" accept="image/*" capture="environment" hidden />
            </label>
            <label class="camera-btn alt">
              從相簿／電腦選圖
              <input id="standalone-file-input" type="file" accept="image/*" hidden />
            </label>
          </div>
        </div>
        ${previewSection}
      </div>

      ${analysisHtml}

      <div class="actions">
        <button id="photo-back-home-btn" type="button" class="secondary-btn">返回首頁</button>
        <button id="switch-to-quiz-btn" type="button">改用 5 步問題排查</button>
      </div>
    </section>
  `;

  const handleFile = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      openPhotoMode(reader.result, "");
    };
    reader.readAsDataURL(file);
  };

  document.getElementById("standalone-camera-input").addEventListener("change", handleFile);
  document.getElementById("standalone-file-input").addEventListener("change", handleFile);

  const clearBtn = document.getElementById("clear-standalone-btn");
  if (clearBtn) {
    clearBtn.addEventListener("click", () => openPhotoMode(null, ""));
  }

  const runBtn = document.getElementById("run-analysis-btn");
  if (runBtn) {
    runBtn.addEventListener("click", () => analyzeImageWithCanvas(existingDataUrl));
  }

  document.getElementById("photo-back-home-btn").addEventListener("click", () => showView("home-area"));
  document.getElementById("switch-to-quiz-btn").addEventListener("click", async () => {
    const ok = await loadRulesIfNeeded();
    if (!ok) return;
    currentStepIndex = 0;
    renderStep();
  });
}

function analyzeImageWithCanvas(dataUrl) {
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement("canvas");
    const size = 120;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, size, size);
    const { data } = ctx.getImageData(0, 0, size, size);

    let rSum = 0, gSum = 0, bSum = 0, satSum = 0, lumSum = 0;
    const count = size * size;

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      rSum += r;
      gSum += g;
      bSum += b;

      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const sat = max === 0 ? 0 : (max - min) / max;
      satSum += sat;
      lumSum += 0.299 * r + 0.587 * g + 0.114 * b;
    }

    const rAvg = Math.round(rSum / count);
    const gAvg = Math.round(gSum / count);
    const bAvg = Math.round(bSum / count);
    const satAvg = Math.round((satSum / count) * 100);
    const lumAvg = Math.round(lumSum / count);

    let guessTitle = "";
    let guessDetail = "";
    let riskNote = "";

    if (gAvg > bAvg + 15 && rAvg > bAvg + 10) {
      guessTitle = "色調偏黃綠／暖黃（留意韓料或帶黃沁皮色）";
      guessDetail = "照片整體黃綠成分較高。若為無皮色白玉卻明顯發黃綠且偏蠟質光澤，需留意韓料（硬度約 5.5、密度較低）的可能。";
    } else if (lumAvg > 185 && satAvg < 12) {
      guessTitle = "高白低飽和（留意俄料瓷白感或青海料透白）";
      guessDetail = "畫面亮度高且偏冷白／瓷白。建議切換自然光對比是否生硬死白（俄料）或偏半透明水透（青海料）。";
    } else if (rAvg >= gAvg && gAvg >= bAvg && satAvg <= 25) {
      guessTitle = "柔和暖白調（較貼近新疆料奶白氣質）";
      guessDetail = "畫面呈溫潤微暖的淺色調，初步與新疆料的奶白油脂氣質相符，但仍需以實物上手糯感為準。";
    } else {
      guessTitle = "混合色調／受背景光線影響較大";
      guessDetail = "照片可能受到環境燈光、背景布色或皮色反光影響，無法單純以平均色調歸類產地。";
    }

    if (satAvg > 32) {
      riskNote = `<div class="result-box risk-high"><h3>皮色／染色提醒</h3><p>照片中偵測到較高飽和度色塊（平均飽和度 ${satAvg}%）。若這是籽料皮色，請特別留意顏色是否過於豔麗單一、或裂隙處是否有色素堆積，並建議手盤確認皮色處是否吃油。</p></div>`;
    } else {
      riskNote = `<div class="result-box risk-normal"><h3>皮色／染色提醒</h3><p>照片整體飽和度偏低，未見大面積高豔麗染色色塊。若要確認假籽料（滾筒＋酸洗假毛孔），仍建議實際檢查毛孔觸感是否發乾澀手。</p></div>`;
    }

    const analysisHtml = `
      <div class="result-box">
        <h3>初步影像分析結果</h3>
        <div class="metrics-row">
          <span class="metric-pill">平均 RGB：(${rAvg}, ${gAvg}, ${bAvg})</span>
          <span class="metric-pill">平均亮度：${lumAvg} / 255</span>
          <span class="metric-pill">平均飽和度：${satAvg}%</span>
        </div>
        <p><strong>${guessTitle}</strong></p>
        <p>${guessDetail}</p>
        <div class="disclaimer">
          提醒：手機照片會受燈光、白平衡與背景影響，純前端影像分析僅作初步參考。建議點下方「<strong>改用 5 步問題排查</strong>」，搭配弱光 45° 斜射與上手盤玩結果一起確認。
        </div>
      </div>
      ${riskNote}
    `;

    openPhotoMode(dataUrl, analysisHtml);
  };
  img.src = dataUrl;
}

/* =========================
   模式二：5 步點選問題排查
   ========================= */
function renderStep() {
  showView("quiz-area");
  const quizArea = document.getElementById("quiz-area");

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
    <div class="card">
      <div class="progress">第 ${currentStepIndex + 1} / ${rulesData.steps.length} 步</div>
      <h2>${step.title}</h2>
      <p class="guide">${step.guide}</p>

      <div class="options">${optionsHtml}</div>

      <div class="photo-box">
        <div class="photo-header">
          <strong>本步放入照片（選填）</strong>
          <label class="camera-btn alt">
            選擇照片
            <input id="photo-input" type="file" accept="image/*" hidden />
          </label>
        </div>
        ${photoPreviewHtml}
      </div>

      <div class="actions">
        <button id="quiz-home-btn" type="button" class="secondary-btn">返回首頁</button>
        ${currentStepIndex > 0 ? `<button id="prev-btn" type="button" class="secondary-btn">上一題</button>` : ""}
        <button id="next-btn" type="button">${
          currentStepIndex === rulesData.steps.length - 1 ? "查看分析結果" : "下一步"
        }</button>
      </div>
    </div>
  `;

  document.getElementById("quiz-home-btn").addEventListener("click", () => showView("home-area"));

  document.getElementById("photo-input").addEventListener("change", (e) => {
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
  showView("result-area");
  const resultArea = document.getElementById("result-area");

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
    <div class="card">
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
        <button id="result-home-btn" type="button" class="secondary-btn">返回首頁</button>
        <button id="restart-btn" type="button">重新分析另一件</button>
      </div>
    </div>
  `;

  document.getElementById("result-home-btn").addEventListener("click", () => showView("home-area"));
  document.getElementById("restart-btn").addEventListener("click", () => {
    currentStepIndex = 0;
    Object.keys(selectedAnswers).forEach((k) => delete selectedAnswers[k]);
    Object.keys(uploadedPhotos).forEach((k) => delete uploadedPhotos[k]);
    renderStep();
  });
}

init();
