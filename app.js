const STORAGE_KEY = 'gz_test_kr_v1';

let state = {
  known: [],
  wrong: []
};

try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  if (Array.isArray(saved.known)) state.known = saved.known;
  if (Array.isArray(saved.wrong)) state.wrong = saved.wrong;
} catch {
  // ignore storage errors
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const knownCountEl = document.getElementById('known-count');
const wrongCountEl = document.getElementById('wrong-count');
const mistakesBadgeEl = document.getElementById('mistakes-badge');

function updateHeaderStats() {
  knownCountEl.textContent = state.known.length;
  wrongCountEl.textContent = state.wrong.length;
  mistakesBadgeEl.textContent = state.wrong.length;
}

// Tabs
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const t = btn.dataset.tab;
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b === btn));
    document.querySelectorAll('.panel').forEach(p => p.classList.toggle('active', p.id === `tab-${t}`));
  });
});

// ---------------- QUIZ MODE ----------------
const qProgressEl = document.getElementById('q-progress');
const qRefEl = document.getElementById('q-ref');
const qScoreEl = document.getElementById('q-score');
const qTextEl = document.getElementById('q-text');
const qOptionsEl = document.getElementById('q-options');
const qExplainEl = document.getElementById('q-explain');
const qFeedbackEl = document.getElementById('q-feedback');
const qKeywordsEl = document.getElementById('q-keywords');
const qNextBtn = document.getElementById('q-next');
const qRestartBtn = document.getElementById('q-restart');

let quiz = {
  scope: 'rand20',
  list: [],
  idx: 0,
  correct: 0,
  answered: false
};

function getQuizPool(scope) {
  if (scope === 'all') return [...GZ_QUESTIONS];
  if (scope === 'rand20') return shuffle(GZ_QUESTIONS).slice(0, 20);
  if (scope === 'mistakes') return GZ_QUESTIONS.filter(x => state.wrong.includes(x.id));
  const [a, b] = scope.split('-').map(Number);
  return GZ_QUESTIONS.filter(x => x.id >= a && x.id <= b);
}

function buildOptions(item) {
  // Pick 3 distractors of roughly similar answer length
  const others = GZ_QUESTIONS.filter(x => x.id !== item.id && x.a !== item.a);
  others.sort((x, y) => Math.abs(x.a.length - item.a.length) - Math.abs(y.a.length - item.a.length));
  const pool = shuffle(others.slice(0, 14)).slice(0, 3);
  return shuffle([item, ...pool]);
}

function startQuiz(scope = quiz.scope) {
  quiz.scope = scope;
  quiz.list = getQuizPool(scope);
  quiz.idx = 0;
  quiz.correct = 0;
  renderQuiz();
}

function renderQuiz() {
  qRestartBtn.classList.add('hidden');
  qNextBtn.classList.add('hidden');
  qExplainEl.classList.add('hidden');

  if (!quiz.list.length) {
    qProgressEl.textContent = 'Готово';
    qRefEl.textContent = '';
    qScoreEl.textContent = 'Ошибок нет';
    qTextEl.textContent = 'Список ошибок пуст! Выбери другой режим сверху.';
    qOptionsEl.innerHTML = '';
    return;
  }

  if (quiz.idx >= quiz.list.length) {
    const pct = Math.round((quiz.correct / quiz.list.length) * 100);
    qProgressEl.textContent = 'Результат';
    qRefEl.textContent = '';
    qScoreEl.textContent = `${quiz.correct} / ${quiz.list.length} (${pct}%)`;
    qTextEl.textContent = `Тест завершён! Правильных ответов: ${quiz.correct} из ${quiz.list.length} (${pct}%).`;
    qOptionsEl.innerHTML = '';
    qRestartBtn.classList.remove('hidden');
    return;
  }

  quiz.answered = false;
  const item = quiz.list[quiz.idx];
  qProgressEl.textContent = `Вопрос ${quiz.idx + 1} из ${quiz.list.length} (#${item.id})`;
  qRefEl.textContent = item.ref || '';
  qScoreEl.textContent = `Верно: ${quiz.correct}`;
  qTextEl.textContent = item.q;

  const opts = buildOptions(item);
  qOptionsEl.innerHTML = '';
  for (const opt of opts) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'opt-btn';
    btn.textContent = opt.a;
    btn.addEventListener('click', () => handleAnswer(btn, opt, item));
    qOptionsEl.appendChild(btn);
  }
}

function handleAnswer(btn, chosen, item) {
  if (quiz.answered) return;
  quiz.answered = true;
  const allBtns = qOptionsEl.querySelectorAll('.opt-btn');
  allBtns.forEach(b => (b.disabled = true));

  const isRight = chosen.id === item.id;
  if (isRight) {
    btn.classList.add('correct');
    quiz.correct += 1;
    if (!state.known.includes(item.id)) state.known.push(item.id);
    state.wrong = state.wrong.filter(id => id !== item.id);
    qFeedbackEl.textContent = '✅ Правильно!';
  } else {
    btn.classList.add('wrong');
    allBtns.forEach(b => {
      if (b.textContent === item.a) b.classList.add('correct');
    });
    if (!state.wrong.includes(item.id)) state.wrong.push(item.id);
    qFeedbackEl.textContent = '❌ Неверно — правильный вариант выделен зелёным.';
  }

  saveState();
  updateHeaderStats();
  qScoreEl.textContent = `Верно: ${quiz.correct}`;
  qKeywordsEl.textContent = item.kw ? `Ключевые слова: ${item.kw}` : '';
  qExplainEl.classList.remove('hidden');
  qNextBtn.classList.remove('hidden');
}

qNextBtn.addEventListener('click', () => {
  quiz.idx += 1;
  renderQuiz();
});

qRestartBtn.addEventListener('click', () => startQuiz(quiz.scope));

document.getElementById('quiz-scopes').addEventListener('click', e => {
  const btn = e.target.closest('.scope-btn');
  if (!btn) return;
  document.querySelectorAll('#quiz-scopes .scope-btn').forEach(b => b.classList.toggle('active', b === btn));
  startQuiz(btn.dataset.scope);
});

// ---------------- FLASHCARDS MODE ----------------
const fcAllBtn = document.getElementById('fc-all');
const fcUnlearnedBtn = document.getElementById('fc-unlearned');
const fcCounterEl = document.getElementById('fc-counter');
const fcNumEl = document.getElementById('fc-num');
const fcRefEl = document.getElementById('fc-ref');
const fcQuestionEl = document.getElementById('fc-question');
const fcAnswerWrapEl = document.getElementById('fc-answer-wrap');
const fcAnswerEl = document.getElementById('fc-answer');
const fcKeywordsEl = document.getElementById('fc-keywords');
const fcFlipBtn = document.getElementById('fc-flip');
const fcPrevBtn = document.getElementById('fc-prev');
const fcMarkBtn = document.getElementById('fc-mark');
const fcNextBtn = document.getElementById('fc-next');

let fc = { onlyUnlearned: false, idx: 0 };

function getFcList() {
  return fc.onlyUnlearned ? GZ_QUESTIONS.filter(x => !state.known.includes(x.id)) : GZ_QUESTIONS;
}

function renderFlashcard() {
  const list = getFcList();
  if (!list.length) {
    fcCounterEl.textContent = '0 / 0';
    fcNumEl.textContent = '🎉';
    fcRefEl.textContent = '';
    fcQuestionEl.textContent = 'Все 100 вопросов отмечены как изученные!';
    fcAnswerWrapEl.classList.add('hidden');
    fcFlipBtn.classList.add('hidden');
    return;
  }
  fcFlipBtn.classList.remove('hidden');
  if (fc.idx >= list.length) fc.idx = 0;
  if (fc.idx < 0) fc.idx = list.length - 1;
  const item = list[fc.idx];
  const isKnown = state.known.includes(item.id);
  fcCounterEl.textContent = `${fc.idx + 1} / ${list.length}`;
  fcNumEl.textContent = `Вопрос #${item.id}`;
  fcRefEl.textContent = item.ref || '';
  fcQuestionEl.textContent = item.q;
  fcAnswerEl.textContent = item.a;
  fcKeywordsEl.textContent = item.kw ? `Ключевые слова: ${item.kw}` : '';
  fcAnswerWrapEl.classList.add('hidden');
  fcFlipBtn.textContent = '👁️ Показать ответ';
  fcMarkBtn.textContent = isKnown ? '🔁 Повторить' : '✅ Знаю';
}

fcFlipBtn.addEventListener('click', () => {
  const hidden = fcAnswerWrapEl.classList.toggle('hidden');
  fcFlipBtn.textContent = hidden ? '👁️ Показать ответ' : '🙈 Скрыть ответ';
});

fcPrevBtn.addEventListener('click', () => { fc.idx -= 1; renderFlashcard(); });
fcNextBtn.addEventListener('click', () => { fc.idx += 1; renderFlashcard(); });

fcMarkBtn.addEventListener('click', () => {
  const list = getFcList();
  if (!list.length) return;
  const item = list[fc.idx];
  if (state.known.includes(item.id)) {
    state.known = state.known.filter(id => id !== item.id);
  } else {
    state.known.push(item.id);
    state.wrong = state.wrong.filter(id => id !== item.id);
  }
  saveState();
  updateHeaderStats();
  renderFlashcard();
});

fcAllBtn.addEventListener('click', () => {
  fc.onlyUnlearned = false;
  fc.idx = 0;
  fcAllBtn.classList.add('active');
  fcUnlearnedBtn.classList.remove('active');
  renderFlashcard();
});

fcUnlearnedBtn.addEventListener('click', () => {
  fc.onlyUnlearned = true;
  fc.idx = 0;
  fcUnlearnedBtn.classList.add('active');
  fcAllBtn.classList.remove('active');
  renderFlashcard();
});

// ---------------- CHEAT SHEET / SEARCH ----------------
const searchInput = document.getElementById('search-input');
const searchCount = document.getElementById('search-count');
const cheatList = document.getElementById('cheat-list');

function renderCheatList(query = '') {
  const q = query.trim().toLowerCase();
  const filtered = q
    ? GZ_QUESTIONS.filter(x =>
        `${x.id} ${x.q} ${x.a} ${x.kw} ${x.ref}`.toLowerCase().includes(q)
      )
    : GZ_QUESTIONS;
  searchCount.textContent = `Показано: ${filtered.length}`;
  cheatList.innerHTML = filtered
    .map(
      x => `
      <article class="cheat-item">
        <div class="card-meta">
          <span class="badge">Вопрос #${x.id}</span>
          ${x.ref ? `<span class="ref-badge">${x.ref}</span>` : ''}
        </div>
        <h3>${x.q}</h3>
        <p class="cheat-ans"><strong>Ответ:</strong> ${x.a}</p>
        ${x.kw ? `<div class="q-keywords">Ключевые слова: ${x.kw}</div>` : ''}
      </article>
    `
    )
    .join('');
}

searchInput.addEventListener('input', e => renderCheatList(e.target.value));

// Init
updateHeaderStats();
startQuiz('rand20');
renderFlashcard();
renderCheatList('');
