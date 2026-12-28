// ===== 상태 =====
const MAX_LIVES = 3;
const ADMIN_MODE_CLICKS = 5;  // 배지 연속 클릭 횟수
const ADMIN_MODE_TIMEOUT = 2000;  // 클릭 간격 타임아웃 (ms)

const State = {
  currentStep: 'input',  // 'input' | 'play' | 'summary'
  quizzes: [],           // API에서 받은 퀴즈 배열
  currentIndex: 0,       // 현재 문제 인덱스
  answers: [],           // { selected: 번호, isCorrect: bool }
  answered: false,       // 현재 문제 답변 여부
  selectedOption: null,  // 키보드 선택 대기 중인 보기 인덱스 (1-4 선택 후 Enter 확정 전)
  selectedAnswerText: null,  // 선택된 보기의 텍스트 (채운 답안 표시용)
  livesLost: 0,          // 잃어버린 목숨 수 (0부터 시작)
  adminMode: false,      // 관리자 모드 (문제 스킵 가능)
  badgeClickCount: 0,    // 배지 연속 클릭 횟수
  lastBadgeClickTime: 0, // 마지막 배지 클릭 시간
};

// ===== DOM 참조 =====
const $ = (id) => document.getElementById(id);

const dom = {
  stepInput: $('step-input'),
  stepPlay: $('step-play'),
  stepSummary: $('step-summary'),
  promptLog: $('prompt-log'),
  inputStatus: $('input-status'),
  makeQuizBtn: $('make-quiz-btn'),
  progressFill: $('progress-fill'),
  progressLabel: $('progress-label'),
  quizQuestion: $('quiz-question'),
  quizOptions: $('quiz-options'),
  quizFeedback: $('quiz-feedback'),
  playStatus: $('play-status'),
  nextBtn: $('next-btn'),
  backBtn: $('back-btn'),
  resultHero: $('result-hero'),
  resultSunflower: $('result-sunflower'),
  resultWiltedSprout: $('result-wilted-sprout'),
  resultText: $('result-text'),
  keywordList: $('keyword-list'),
  keywordChips: $('keyword-chips'),
  searchNote: $('search-note'),
  retryBtn: $('retry-btn'),
  newInputBtn: $('new-input-btn'),
  loading: $('loading'),
  livesStatus: $('lives-status'),
  quizCard: $('quiz-card'),
  gameover: $('gameover'),
  gameoverRetry: $('gameover-retry'),
  gameoverInput: $('gameover-input'),
};

dom.livesIcons = Array.prototype.slice.call(document.querySelectorAll('.lives__icon'));

// ===== 효과음 (외부 파일 없이 Web Audio로 생성) =====
const Sound = {
  ctx: null,
  muted: false,

  ensure() {
    if (this.muted) return null;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!this.ctx) {
      try {
        this.ctx = new Ctx();
      } catch (error) {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  },

  tone(freq, delay, duration, type, gain, endFreq) {
    const ctx = this.ensure();
    if (!ctx) return;

    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();

    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, start + duration);

    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(gain || 0.08, start + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  },

  correct() {
    this.tone(659.25, 0, 0.13, 'triangle', 0.08);
    this.tone(880, 0.09, 0.16, 'triangle', 0.075);
    this.tone(1318.5, 0.19, 0.22, 'sine', 0.055);
  },

  warning() {
    this.tone(220, 0, 0.18, 'sawtooth', 0.045, 140);
    this.tone(180, 0.16, 0.22, 'square', 0.03, 120);
  }
};

// ===== 시작 로딩: 새싹이 자라난 뒤 입력 화면으로 넘어간다 =====
const loading = dom.loading;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const LOADING_MS = reduceMotion ? 250 : 1800;
const LOADING_FADE_MS = 300;
const stage = document.querySelector('.stage');

if (stage) stage.inert = true;

function dismissLoading() {
  if (!loading || loading.hidden) return;
  loading.classList.add('is-leaving');
  window.setTimeout(() => {
    loading.hidden = true;
    if (stage) {
      stage.inert = false;
      stage.classList.add('is-visible');
    }
    if (dom.makeQuizBtn) dom.makeQuizBtn.focus({ preventScroll: true });
  }, LOADING_FADE_MS);
}

if (document.readyState === 'complete') {
  window.setTimeout(dismissLoading, LOADING_MS);
} else {
  window.addEventListener('load', () => window.setTimeout(dismissLoading, LOADING_MS), { once: true });
}

// ===== 단계 전환 =====
function showStep(step) {
  State.currentStep = step;
  dom.stepInput.hidden = (step !== 'input');
  dom.stepPlay.hidden = (step !== 'play');
  dom.stepSummary.hidden = (step !== 'summary');
  if (dom.gameover) dom.gameover.hidden = true;
  if (dom.nextBtn) dom.nextBtn.disabled = false;
}

// ===== 목숨 =====
function updateLives(animateIndex) {
  dom.livesIcons.forEach((icon, index) => {
    const lost = index < State.livesLost;
    icon.classList.toggle('is-gone', lost);
    icon.classList.toggle('is-alive', !lost);
  });

  if (typeof animateIndex === 'number') {
    const icon = dom.livesIcons[animateIndex];
    icon.classList.remove('is-gone');
    void icon.offsetWidth;
    icon.classList.add('is-gone');
  }

  const remaining = MAX_LIVES - State.livesLost;
  dom.livesStatus.textContent = remaining === MAX_LIVES
    ? `목숨 ${remaining}개`
    : `목숨이 하나 줄었어요. 남은 목숨 ${remaining}개`;
}

function resetLives() {
  State.livesLost = 0;
  dom.livesIcons.forEach((icon) => {
    icon.classList.remove('is-gone', 'is-alive');
    void icon.offsetWidth;
    icon.classList.add('is-coming');
    void icon.offsetWidth;
    icon.classList.remove('is-coming');
    icon.classList.add('is-alive');
  });
  updateLives();
}

function burstCorrectLeaves(container) {
  const colors = ['#58cc02', '#46b30a', '#ffc800'];

  for (let i = 0; i < 6; i++) {
    const leaf = document.createElement('span');
    leaf.className = 'correct-leaf';
    leaf.style.background = colors[i % colors.length];

    // 위로(negative Y) + 좌우로 흩어짐
    const angle = -Math.PI / 2 + (Math.PI * 2 * i) / 6 - Math.PI / 3;
    const distance = 50 + (i % 3) * 18;
    leaf.style.setProperty('--dx', `${Math.cos(angle) * distance}px`);
    leaf.style.setProperty('--dy', `${Math.sin(angle) * distance}px`);
    leaf.style.setProperty('--r', `${Math.random() * 180 - 90}deg`);
    leaf.style.animationDelay = `${i * 40}ms`;

    container.appendChild(leaf);
    window.setTimeout(() => leaf.remove(), 1100);
  }
}

function showXMark(container) {
  const existing = container.querySelector('.x-mark');
  if (existing) existing.remove();

  const mark = document.createElement('span');
  mark.className = 'x-mark';
  mark.innerHTML = '<span class="x-mark-line"></span><span class="x-mark-line"></span>';
  container.appendChild(mark);
  window.setTimeout(() => mark.remove(), 700);
}

function showGameOver() {
  if (State.currentStep !== 'play' || State.livesLost < MAX_LIVES) return;
  dom.gameover.hidden = false;
  dom.gameoverRetry.focus();
}

// ===== 기본 AI 퀴즈 (관리자 모드용) =====
const DEFAULT_QUIZZES = [
  {
    question: 'Solar Mini 4.5는 어떤 규모의 모델인가요?',
    options: ['1억 파라미터 미만의 소형 모델', '10억~100억 파라미터 규모의 경량 모델', '1000억 이상의 대형 모델', '파라미터 수가 공개되지 않은 모델'],
    answer_index: 0,
    explanation: 'Solar Mini 4.5는 10억~100억 파라미터 규모의 경량 모델로, 빠른 응답 속도와 효율적인 연산이 특징이에요.',
    search_keyword: 'Solar Mini 4.5 파라미터 규모',
  },
  {
    question: '프롬프트 로그 기반 퀴즈 생성의 핵심 장점은 무엇인가요?',
    options: ['사용자의 실제 작업 내용을 반영한 맞춤형 퀴즈 제공', '인터넷 연결 없이 오프라인에서 작동', '모든 언어를 자동으로 번역', '이미지 인식 기능 포함'],
    answer_index: 0,
    explanation: '사용자가 AI 도구에서 실제로 작업한 프롬프트를 기반으로 퀴즈를 생성하므로, 개인의 학습 내용과 직결된 맞춤형 학습이 가능해요.',
    search_keyword: '프롬프트 로그 기반 학습',
  },
  {
    question: 'Solar 자동 감옥 잠금(Solar Auto Jailbreak Lock)의 주요 기능은?',
    options: ['악성 프롬프트나 jailbreak 시도를 자동으로 탐지하고 차단', '사용자 계정의 비밀번호를 자동 변경', '퀴즈 점수를 자동으로 암호화', '모델 응답 속도를 자동으로 조정'],
    answer_index: 0,
    explanation: 'Solar Auto Jailbreak Lock은 모델이 유해한 콘텐츠나 우회 시도를 생성할 때 자동으로 탐지하고 잠금하여 안전한 AI 사용을 보장해요.',
    search_keyword: 'Solar Auto Jailbreak Lock 보안',
  },
  {
    question: '새싹 링고에서 퀴즈를 틀리면 어떤 일이 발생하나요?',
    options: ['목숨이 하나씩 줄어들고 정답 위치를 알려줌', '바로 게임 오버가 됨', '점수가 영구적으로 감소함', '다른 문제로 자동으로 넘어감'],
    answer_index: 0,
    explanation: '새싹 링고는 듀오링고식 게임화 요소를 적용해서, 오답을 선택하면 목숨이 줄어들고 정답 보기를 초록색으로 표시해 학습 기회를 제공해요.',
    search_keyword: '새싹 링고 게임화 학습',
  },
];

// ===== Step 1 → Step 2: 퀴즈 생성 =====
dom.makeQuizBtn.addEventListener('click', async () => {
  // 관리자 모드: 입력 없이 기본 AI 퀴즈 4문제 즉시 생성
  if (State.adminMode) {
    dom.makeQuizBtn.disabled = true;
    dom.makeQuizBtn.innerHTML = '<span class="spinner"></span>퀴즈 만드는 중...';
    dom.inputStatus.textContent = '관리자 모드: 기본 AI 퀴즈 4문제를 생성해요.';
    dom.inputStatus.className = 'status status-input success';

    await window.setTimeout(() => {
      State.quizzes = DEFAULT_QUIZZES;
      State.currentIndex = 0;
      State.answers = new Array(State.quizzes.length).fill(null);
      State.answered = false;
      resetLives();
      showStep('play');
      renderQuiz();
    }, 500);

    dom.makeQuizBtn.disabled = false;
    dom.makeQuizBtn.textContent = '오늘의 퀴즈 만들기';
    return;
  }

  const text = dom.promptLog.value.trim();

  // 1차 룰 기반 검증: 20자 미만이면 API 호출 없이 경고
  if (text.length < 20) {
    dom.inputStatus.textContent = '프롬프트 내용을 조금 더 붙여넣어 주세요 (최소 20자).';
    dom.inputStatus.className = 'status status-input error';
    return;
  }

  dom.inputStatus.textContent = '';
  dom.makeQuizBtn.disabled = true;
  dom.makeQuizBtn.innerHTML = '<span class="spinner"></span>퀴즈 만드는 중...';

  try {
    const res = await fetch('/api/quiz', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt_log: text }),
    });

    const data = await res.json().catch(() => ({}));

    // Solar API 콘텐츠 검증 실패: AI/교육 기술 관련 내용이 아닌 경우
    if (data.valid === false) {
      dom.inputStatus.textContent = data.error || 'AI 또는 교육 기술 관련 내용이 아니에요. 다시 입력해 주세요.';
      dom.inputStatus.className = 'status status-input error';
      return;
    }

    if (!res.ok) {
      throw new Error(data.error || '퀴즈 생성에 실패했습니다.');
    }

    if (!data.quizzes || !Array.isArray(data.quizzes) || data.quizzes.length === 0) {
      throw new Error('퀴즈 데이터를 받지 못했습니다.');
    }

    State.quizzes = data.quizzes;
    State.currentIndex = 0;
    State.answers = new Array(State.quizzes.length).fill(null);
    State.answered = false;
    resetLives();

    showStep('play');
    renderQuiz();
  } catch (err) {
    dom.inputStatus.textContent = err.message;
    dom.inputStatus.className = 'status status-input error';
  } finally {
    dom.makeQuizBtn.disabled = false;
    dom.makeQuizBtn.textContent = '오늘의 퀴즈 만들기';
  }
});

// ===== Step 2: 퀴즈 렌더링 및 채점 =====
function renderQuiz() {
  const quiz = State.quizzes[State.currentIndex];
  if (!quiz) return;

  // 이전 문제의 정답/오답 표시와 잎 이펙트를 새 문제 기준으로 초기화한다.
  dom.quizCard.classList.remove('is-correct', 'is-wrong');
  dom.quizCard.querySelectorAll('.leaf-burst').forEach((leaf) => leaf.remove());
  dom.nextBtn.disabled = false;

  // 진행 바
  const total = State.quizzes.length;
  const idx = State.currentIndex;
  const pct = ((idx) / total) * 100;
  dom.progressFill.style.width = pct + '%';
  dom.progressLabel.textContent = (idx + 1) + ' / ' + total;

  // 질문
  dom.quizQuestion.textContent = quiz.question;

  // 보기 (4지선다)
  const labels = ['①', '②', '③', '④'];
  dom.quizOptions.innerHTML = '';
  quiz.options.forEach((opt, i) => {
    const btn = document.createElement('button');
    btn.className = 'option-btn';
    btn.innerHTML = '<span class="option-label">' + labels[i] + '</span>' + opt;
    btn.dataset.index = i;
    btn.addEventListener('click', () => handleAnswer(i));
    dom.quizOptions.appendChild(btn);
  });

  // 피드백 초기화
  dom.quizFeedback.hidden = true;
  dom.quizFeedback.className = 'quiz-feedback';
  dom.quizStatus = null;

  // 다음/이전 버튼 텍스트 및 상태
  const isLast = (idx === total - 1);
  dom.nextBtn.textContent = isLast ? '결과 보기 →' : '다음 문제 →';
  dom.backBtn.disabled = (idx === 0);
  dom.backBtn.textContent = (idx === 0) ? '← 첫 문제' : '← 이전 문제';

  // 키보드 선택 상태 및 채운 답안 표시 초기화 (새 문제 렌더링 시)
  State.selectedOption = null;
  State.selectedAnswerText = null;
  updateFilledAnswerDisplay();

  // 기존 답변 상태 복원 (다음/이전 이동 대비)
  const existing = State.answers[idx];
  if (existing) {
    State.answered = true;
    showFeedback(existing);
  } else {
    State.answered = false;
  }
}

function handleAnswer(selectedIndex) {
  if (State.answered) return;

  const quiz = State.quizzes[State.currentIndex];
  const isCorrect = (selectedIndex === quiz.answer_index);

  State.answers[State.currentIndex] = {
    selected: selectedIndex,
    isCorrect: isCorrect,
  };

  // 보기 버튼 초기화: 모든 버튼 비활성화 해제 (다른 답 선택 가능하게)
  const buttons = dom.quizOptions.querySelectorAll('.option-btn');
  buttons.forEach((btn) => {
    btn.disabled = false;
    btn.classList.remove('correct', 'wrong', 'selected');
  });

  if (isCorrect) {
    State.answered = true; // 정답일 때만 답변 완료로 설정

    // 정답 보기에 초록 표시 + 카드 애니메이션 + 효과음 + 잎
    buttons[quiz.answer_index].classList.add('correct');
    dom.quizCard.classList.remove('is-correct', 'is-wrong');
    void dom.quizCard.offsetWidth;
    dom.quizCard.classList.add('is-correct');
    showFeedback({ isCorrect: true });
    Sound.correct();
    burstCorrectLeaves(dom.quizCard);
    dom.livesIcons.forEach((icon) => {
      if (!icon.classList.contains('is-gone')) {
        icon.classList.remove('is-alive');
        void icon.offsetWidth;
        icon.classList.add('is-heartbeat');
        window.setTimeout(() => {
          icon.classList.remove('is-heartbeat');
          icon.classList.add('is-alive');
        }, 620);
      }
    });
  } else {
    // 오답: 목숨 감소 + 정답 보기 초록 표시 + 카드 쉐이크 + x-mark + 오답 피드백
    // State.answered는 false로 유지 → 다른 답 선택 가능
    State.livesLost += 1;
    updateLives(State.livesLost - 1);
    Sound.warning();

    // 정답 보기를 초록색으로 표시 (정답 위치 알려주기)
    buttons[quiz.answer_index].classList.add('correct');

    // 카드 쉐이크 + x-mark
    dom.quizCard.classList.remove('is-correct', 'is-wrong');
    void dom.quizCard.offsetWidth;
    dom.quizCard.classList.add('is-wrong');
    showXMark(dom.quizCard);
    showFeedback({ isCorrect: false });

    // 현재 선택한 버튼만 비활성화, 다른 버튼은 활성화 (다른 답 선택 가능)
    buttons.forEach((btn, i) => {
      if (i === selectedIndex) {
        btn.disabled = true;
        btn.classList.add('wrong');
      } else {
        btn.disabled = false;
      }
    });

    // 채운 답안 표시 초기화 (새 선택 가능하게)
    State.selectedOption = null;
    State.selectedAnswerText = null;
    updateFilledAnswerDisplay();

    if (State.livesLost >= MAX_LIVES) {
      dom.nextBtn.disabled = true;
      window.setTimeout(showGameOver, 1200);
    }
  }
}

function showFeedback(result) {
  const quiz = State.quizzes[State.currentIndex];
  const fb = dom.quizFeedback;
  fb.hidden = false;

  if (result.isCorrect) {
    fb.className = 'quiz-feedback correct';
    fb.innerHTML =
      '<span class="feedback-label">정답이에요!</span>' +
      '<div class="explanation">' + escapeHtml(quiz.explanation) + '</div>';
  } else {
    fb.className = 'quiz-feedback wrong';
    fb.innerHTML =
      '<span class="feedback-label">틀렸어요</span>' +
      '<div class="explanation">정답은 "' + escapeHtml(quiz.options[quiz.answer_index]) + '"이에요. 다른 답을 선택해 보세요.</div>';
  }
}

// ===== 이전 문제 버튼 =====
dom.backBtn.addEventListener('click', () => {
  if (State.currentIndex > 0) {
    State.currentIndex--;
    State.answered = false;
    renderQuiz();
  }
});

// ===== Step 2 → Step 3: 결과 보기 / 다음 문제 =====
dom.nextBtn.addEventListener('click', () => {
  const total = State.quizzes.length;

  if (State.currentIndex < total - 1) {
    // 관리자 모드: 답변 없이 다음 문제로 스킵 가능
    if (State.adminMode && !State.answered) {
      // 스킵 효과: 틀린 것으로 기록 (목숨 미차감 — 관리자 모드 스킵은 패널티 없음)
      State.answers[State.currentIndex] = {
        selected: -1,
        isCorrect: false,
        skipped: true,
      };
      Sound.warning();
    }

    // 다음 문제로
    State.currentIndex++;
    State.answered = false;
    renderQuiz();
  } else {
    // 결과 화면으로
    showSummary();
  }
});

// ===== Step 3: 결과 요약 =====
function showSummary() {
  showStep('summary');

  const total = State.quizzes.length;
  const correctCount = State.answers.filter(a => a && a.isCorrect).length;
  const skippedCount = State.answers.filter(a => a && a.skipped).length;
  const pct = Math.round((correctCount / total) * 100);

  // 점수 표시: 25/50/75/100점 구간으로 표현
  let score;
  if (pct === 100) score = 100;
  else if (pct >= 75) score = 75;
  else if (pct >= 50) score = 50;
  else score = 25;

  // 히어로 텍스트
  const heroText = dom.resultText;
  if (score === 100) {
    heroText.innerHTML =
      '<div class="score-number">' + score + '점</div>' +
      '<div class="score-label">만점! 🎉</div>' +
      '<div class="score-sub">완벽해요! 오늘의 퀴즈를 모두 맞혔어요.</div>';
  } else if (score === 75) {
    heroText.innerHTML =
      '<div class="score-number">' + score + '점</div>' +
      '<div class="score-label">잘했어요!</div>' +
      '<div class="score-sub">조금만 더 공부하면 완벽해요.</div>';
  } else if (score === 50) {
    heroText.innerHTML =
      '<div class="score-number">' + score + '점</div>' +
      '<div class="score-label">괜찮아요!</div>' +
      '<div class="score-sub">절반 맞혔어요. 다시 한번 도전해 보세요.</div>';
  } else {
    heroText.innerHTML =
      '<div class="score-number">' + score + '점</div>' +
      '<div class="score-label">조금 더 공부해 볼까요?</div>' +
      '<div class="score-sub">틀린 문제를 다시 확인해 보세요.</div>';
  }

  // 50점 이상: 해바라기, 50점 미만: 시든 새싹
  const sunflower = dom.resultSunflower;
  const wilted = dom.resultWiltedSprout;
  if (score >= 50) {
    sunflower.hidden = false;
    wilted.hidden = true;
    void sunflower.offsetWidth;
  } else {
    sunflower.hidden = true;
    wilted.hidden = false;
    void wilted.offsetWidth;
  }

  // 핵심 키워드 요약 ( 틀린 문제 위주, 없으면 전체)
  const targetQuizzes = State.quizzes.filter((q, i) => {
    const a = State.answers[i];
    return !a || !a.isCorrect;
  });
  if (targetQuizzes.length === 0) {
    // 모두 맞힘 → 전체 문제 키워드 표시
    dom.keywordList.innerHTML = State.quizzes.map(q =>
      '<li>' + escapeHtml(q.question) + ' — ' + escapeHtml(q.explanation) + '</li>'
    ).join('');
  } else {
    dom.keywordList.innerHTML = targetQuizzes.map(q =>
      '<li>' + escapeHtml(q.question) + ' — ' + escapeHtml(q.explanation) + '</li>'
    ).join('');
  }

  // 검색 추천 키워드
  const keywords = State.quizzes
    .map(q => q.search_keyword)
    .filter(Boolean)
    .map(s => s.trim())
    .filter(s => s.length > 0);

  if (keywords.length > 0) {
    dom.keywordChips.innerHTML = keywords.map(k =>
      '<span class="keyword-chip">' + escapeHtml(k) + '</span>'
    ).join('');
    dom.searchNote.textContent = '위의 키워드를 공식 문서나 기술 블로그에서 검색해 보세요.';
  } else {
    dom.keywordChips.innerHTML = '<span class="keyword-chip empty">검색 추천 키워드가 없어요.</span>';
    dom.searchNote.textContent = 'AI가 생성한 검색 키워드입니다. 필요하면 공식 문서에서 관련 개념을 찾아보세요.';
  }

  // 관리자 모드에서 스킵한 문제 수 표시
  if (skippedCount > 0) {
    dom.searchNote.textContent = `${skippedCount}문제는 관리자 모드에서 스킵했어요.`;
  }
}

// ===== 다시 풀기 / 새 입력 =====
dom.retryBtn.addEventListener('click', () => {
  // 같은 퀴즈 다시 풀기
  State.currentIndex = 0;
  State.answers = new Array(State.quizzes.length).fill(null);
  State.answered = false;
  State.selectedOption = null;
  resetLives();
  showStep('play');
  renderQuiz();
});

dom.newInputBtn.addEventListener('click', () => {
  // 초기화 후 입력 화면으로
  State.quizzes = [];
  State.currentIndex = 0;
  State.answers = [];
  State.answered = false;
  State.selectedOption = null;
  resetLives();
  dom.promptLog.value = '';
  dom.inputStatus.textContent = '';
  dom.inputStatus.className = 'status status-input';
  showStep('input');
  dom.makeQuizBtn.focus();
});

// ===== 목숨 0: 게임 오버 =====
dom.gameoverRetry.addEventListener('click', () => {
  State.currentIndex = 0;
  State.answers = new Array(State.quizzes.length).fill(null);
  State.answered = false;
  State.selectedOption = null;
  resetLives();
  showStep('play');
  renderQuiz();
});

dom.gameoverInput.addEventListener('click', () => {
  State.quizzes = [];
  State.currentIndex = 0;
  State.answers = [];
  State.answered = false;
  State.selectedOption = null;
  resetLives();
  dom.promptLog.value = '';
  dom.inputStatus.textContent = '';
  dom.inputStatus.className = 'status status-input';
  showStep('input');
  dom.makeQuizBtn.focus();
});

// ===== 키보드: 1-4 선택, ↑↓ 이동, Enter 확정 =====
document.addEventListener('keydown', (e) => {
  if (State.currentStep !== 'play') return;
  if (!dom.gameover.hidden) return;
  const key = e.key;

  if (key >= '1' && key <= '4' && !State.answered) {
    // 1-4: 보기 선택 (하이라이트만, 즉시 답변 아님)
    const idx = parseInt(key, 10) - 1;
    selectOption(idx);
    e.preventDefault();
  } else if ((key === 'ArrowUp' || key === 'ArrowDown') && State.selectedOption !== null && !State.answered) {
    // ↑↓: 선택된 보기 위/아래로 이동
    const total = State.quizzes[State.currentIndex].options.length;
    if (key === 'ArrowUp') {
      const newIdx = Math.max(0, State.selectedOption - 1);
      selectOption(newIdx);
    } else if (key === 'ArrowDown') {
      const newIdx = Math.min(total - 1, State.selectedOption + 1);
      selectOption(newIdx);
    }
    e.preventDefault();
  } else if (key === 'Enter' && !State.answered && State.selectedOption !== null) {
    // Enter: 선택된 보기로 답변 확정
    handleAnswer(State.selectedOption);
    e.preventDefault();
  } else if (key === 'Enter' && State.answered) {
    // Enter: 정답 후 다음 문제로 이동
    dom.nextBtn.click();
    e.preventDefault();
  }
});

function selectOption(index) {
  State.selectedOption = index;
  State.selectedAnswerText = State.quizzes[State.currentIndex].options[index];
  // 보기 버튼에 선택 스타일 적용
  const buttons = dom.quizOptions.querySelectorAll('.option-btn');
  buttons.forEach((btn, i) => {
    btn.classList.toggle('selected', i === index);
  });
  // 채운 답안 표시 업데이트
  updateFilledAnswerDisplay();
}

function updateFilledAnswerDisplay() {
  if (State.selectedOption !== null && State.selectedAnswerText) {
    dom.filledAnswer.hidden = false;
    dom.filledAnswerText.textContent = State.selectedAnswerText;
  } else {
    dom.filledAnswer.hidden = true;
    dom.filledAnswerText.textContent = '';
  }
}

// ===== SeSAClingo 로고 클릭: 로딩 애니메이션 후 첫 화면으로 =====
const logoBtn = document.getElementById('logo-btn');
if (logoBtn) {
  logoBtn.addEventListener('click', () => {
    goToInitialScreen();
  });
  logoBtn.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      goToInitialScreen();
    }
  });
}

function goToInitialScreen() {
  // 게임오버 모달 닫기
  if (dom.gameover) dom.gameover.hidden = true;

  // stage 숨기기
  if (stage) stage.classList.remove('is-visible');

  // 로딩 화면 다시 표시 + 애니메이션 재실행
  const loadingEl = dom.loading;
  if (loadingEl) {
    loadingEl.hidden = false;
    loadingEl.classList.remove('is-leaving');

    // SVG 애니메이션 재실행: 각 요소의 animation을 reset
    const sprouts = loadingEl.querySelectorAll('.loading__sprout > *');
    sprouts.forEach(el => {
      el.style.animation = 'none';
      void el.offsetWidth;
      el.style.animation = '';
    });
    // 스프라이트 애니메이션도 리셋
    const sparks = loadingEl.querySelectorAll('.loading__spark');
    sparks.forEach(el => {
      el.style.animation = 'none';
      void el.offsetWidth;
      el.style.animation = '';
    });

    // 로딩 완료 후 입력 화면으로
    window.setTimeout(() => {
      dismissLoading();
      // 상태 초기화 후 입력 화면으로
      State.quizzes = [];
      State.currentIndex = 0;
      State.answers = [];
      State.answered = false;
      State.selectedOption = null;
      resetLives();
      dom.promptLog.value = '';
      dom.inputStatus.textContent = '';
      dom.inputStatus.className = 'status status-input';
      showStep('input');
      dom.makeQuizBtn.focus();
    }, LOADING_MS);
  } else {
    // 로딩 요소가 없으면 바로 입력 화면으로
    if (stage) stage.classList.add('is-visible');
    State.quizzes = [];
    State.currentIndex = 0;
    State.answers = [];
    State.answered = false;
    State.selectedOption = null;
    resetLives();
    dom.promptLog.value = '';
    dom.inputStatus.textContent = '';
    dom.inputStatus.className = 'status status-input';
    showStep('input');
    dom.makeQuizBtn.focus();
  }
}

// ===== 프롬프트 추천 토글 =====
const toggleBtn = document.getElementById('suggestions-toggle');
const suggestionsPanel = document.getElementById('prompt-suggestions');

if (toggleBtn && suggestionsPanel) {
  toggleBtn.addEventListener('click', () => {
    const isExpanded = toggleBtn.getAttribute('aria-expanded') === 'true';
    const newState = !isExpanded;
    toggleBtn.setAttribute('aria-expanded', String(newState));
    suggestionsPanel.classList.toggle('is-hidden', !newState);
  });
}

// ===== 관리자 모드: "by Solar Mini 4.5" 배지 5회 연속 클릭 =====
const badge = document.querySelector('.badge');
let adminModeIndicator = null;

function updateAdminModeIndicator() {
  if (!adminModeIndicator) {
    adminModeIndicator = document.createElement('div');
    adminModeIndicator.className = 'admin-mode-indicator';
    adminModeIndicator.textContent = '관리자 모드';
    adminModeIndicator.style.cssText = `
      position: fixed;
      top: 12px;
      right: 12px;
      background: var(--yellow);
      color: var(--ink);
      border: 2px solid var(--line);
      border-radius: 8px;
      padding: 6px 12px;
      font-size: 13px;
      font-weight: 900;
      z-index: 50;
      box-shadow: 0 3px 0 var(--line);
      opacity: 0;
      transform: translateY(-8px);
      transition: opacity 0.3s ease, transform 0.3s ease;
      cursor: pointer;
      pointer-events: auto;
    `;
    document.body.appendChild(adminModeIndicator);

    // 관리자 모드 표시기 클릭: 관리자 모드 해제 + 첫 화면으로
    adminModeIndicator.addEventListener('click', () => {
      State.adminMode = false;
      updateAdminModeIndicator();
      goToInitialScreen();
    });
  }

  if (State.adminMode) {
    adminModeIndicator.style.opacity = '1';
    adminModeIndicator.style.transform = 'translateY(0)';
  } else {
    adminModeIndicator.style.opacity = '0';
    adminModeIndicator.style.transform = 'translateY(-8px)';
  }
}

function handleBadgeClick() {
  const now = Date.now();

  // 연속 클릭 간격이 타임아웃을 초과하면 카운트 초기화
  if (now - State.lastBadgeClickTime > ADMIN_MODE_TIMEOUT) {
    State.badgeClickCount = 0;
  }

  State.badgeClickCount++;
  State.lastBadgeClickTime = now;

  // 클릭 횟수 표시 (배지에 임시 피드백)
  badge.style.transform = 'scale(0.95)';
  window.setTimeout(() => {
    badge.style.transform = '';
  }, 100);

  // 5회 연속 클릭 시 관리자 모드 진입
  if (State.badgeClickCount >= ADMIN_MODE_CLICKS) {
    State.adminMode = true;
    State.badgeClickCount = 0;
    updateAdminModeIndicator();
    badge.textContent = '관리자 모드 활성화';
    badge.style.background = '#e53935';
    badge.style.color = '#ffffff';

    // 3초 후 원래 상태로 복귀 (관리자 모드 유지)
    window.setTimeout(() => {
      badge.textContent = 'by Solar Mini 4.5';
      badge.style.background = '';
      badge.style.color = '';
    }, 3000);
  }
}

if (badge) {
  badge.addEventListener('click', handleBadgeClick);
  badge.style.cursor = 'pointer';
  badge.setAttribute('title', '5회 연속 클릭하면 관리자 모드가 활성화됩니다');
}

// ===== 프롬프트 추천 버튼 — 복사 기능 =====
document.querySelectorAll('.suggestion-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const promptText = btn.dataset.prompt;
    if (!promptText) return;

    // 클립보드에 복사
    navigator.clipboard.writeText(promptText).then(() => {
      // 복사 성공 피드백
      btn.classList.add('copied');
      const copyEl = btn.querySelector('.suggestion-copy');
      const originalText = copyEl.textContent;
      copyEl.textContent = '복사 완료!';
      setTimeout(() => {
        btn.classList.remove('copied');
        copyEl.textContent = originalText;
      }, 1500);
    }).catch(() => {
      // 클립보드 API 실패 시 textarea에 채우기
      dom.promptLog.value = promptText;
      dom.promptLog.focus();
      // 실패 피드백
      btn.classList.add('copied');
      const copyEl = btn.querySelector('.suggestion-copy');
      const originalText = copyEl.textContent;
      copyEl.textContent = '입력됨';
      setTimeout(() => {
        btn.classList.remove('copied');
        copyEl.textContent = originalText;
      }, 1500);
    });
  });
});

// ===== 유틸리티 =====
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}
