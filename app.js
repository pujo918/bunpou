// ==========================================================
// BUNPOU MASTER QUIZ — APP LOGIC
// Handles state management, UI events, quiz flow, and scoring
// ==========================================================

document.addEventListener('DOMContentLoaded', () => {
  // Inject Hide Furigana styles dynamically
  const furiganaStyle = document.createElement('style');
  furiganaStyle.innerHTML = `
    body.hide-furigana .question-furigana-text,
    body.hide-furigana .ex-furigana,
    body.hide-furigana .mondai-furigana,
    body.hide-furigana .corr-furigana {
      display: none !important;
    }
  `;
  document.head.appendChild(furiganaStyle);

  // App State
  const state = {
    selectedBabs: new Set(),
    questionCount: '10',
    quizMode: 'ordered', // 'ordered' or 'random'
    queue: [],
    currentIndex: 0,
    userAnswers: [], // Array of { questionId, selectedIndex, isCorrect, timeSpent }
    startTime: null,
    questionStartTime: null,
    timerInterval: null,
    timeSpentSeconds: 0,
    furiganaEnabled: true,
    theme: 'dark'
  };

  // DOM Elements
  const el = {
    // Screens
    screenDashboard: document.getElementById('screen-dashboard'),
    screenQuiz: document.getElementById('screen-quiz'),
    screenResult: document.getElementById('screen-result'),

    // Toggles
    toggleFurigana: document.getElementById('toggle-furigana'),
    toggleTheme: document.getElementById('toggle-theme'),

    // Dashboard
    totalQuestionsBadge: document.getElementById('total-questions-badge'),
    countButtons: document.querySelectorAll('.count-btn'),
    radioCards: document.querySelectorAll('.radio-card'),
    babListContainer: document.getElementById('bab-list-container'),
    selectAllBabBtn: document.getElementById('select-all-bab'),
    startQuizBtn: document.getElementById('start-quiz-btn'),

    // Quiz Screen
    questionIndex: document.getElementById('question-index'),
    quizTimer: document.getElementById('quiz-timer'),
    progressFill: document.getElementById('progress-fill'),
    questionBabBadge: document.getElementById('question-bab-badge'),
    questionNo: document.getElementById('question-no'),
    questionText: document.getElementById('question-text'),
    questionFurigana: document.getElementById('question-furigana'),
    questionTranslation: document.getElementById('question-translation'),
    quizChoices: document.getElementById('quiz-choices'),
    submitAnswerBtn: document.getElementById('submit-answer-btn'),
    nextQuestionBtn: document.getElementById('next-question-btn'),
    explanationSidebar: document.getElementById('explanation-sidebar'),
    explanationVerdict: document.getElementById('explanation-verdict'),
    explanationContent: document.getElementById('explanation-content'),

    // Result Screen
    scorePercentage: document.getElementById('score-percentage'),
    scoreFraction: document.getElementById('score-fraction'),
    scoreCircle: document.getElementById('score-circle'),
    resTimeSpent: document.getElementById('res-time-spent'),
    resAccuracy: document.getElementById('res-accuracy'),
    resSpeed: document.getElementById('res-speed'),
    retryFailedBtn: document.getElementById('retry-failed-btn'),
    restartQuizBtn: document.getElementById('restart-quiz-btn'),
    correctionList: document.getElementById('correction-list')
  };

  // Make sure we have questions
  if (typeof questions === 'undefined' || !Array.isArray(questions)) {
    console.error("Questions database not loaded!");
    return;
  }

  el.totalQuestionsBadge.textContent = questions.length;

  // Initialize App
  initTheme();
  initFurigana();
  buildBabList();
  setupEventListeners();

  // --- Theme & Furigana ---
  function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'dark';
    state.theme = savedTheme;
    document.documentElement.setAttribute('data-theme', savedTheme);
    el.toggleTheme.innerHTML = savedTheme === 'dark' ? '🌙' : '☀️';
  }

  function toggleTheme() {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', state.theme);
    el.toggleTheme.innerHTML = state.theme === 'dark' ? '🌙' : '☀️';
    localStorage.setItem('theme', state.theme);
  }

  function initFurigana() {
    const savedFurigana = localStorage.getItem('furigana') !== 'false';
    state.furiganaEnabled = savedFurigana;
    updateFuriganaUI();
  }

  function toggleFurigana() {
    state.furiganaEnabled = !state.furiganaEnabled;
    updateFuriganaUI();
    localStorage.setItem('furigana', state.furiganaEnabled);
  }

  function updateFuriganaUI() {
    if (state.furiganaEnabled) {
      document.body.classList.remove('hide-furigana');
      el.toggleFurigana.innerHTML = `<span class="btn-icon">あ</span><span class="btn-text">Furigana: ON</span>`;
      el.toggleFurigana.style.borderColor = 'var(--primary)';
    } else {
      document.body.classList.add('hide-furigana');
      el.toggleFurigana.innerHTML = `<span class="btn-icon">あ</span><span class="btn-text">Furigana: OFF</span>`;
      el.toggleFurigana.style.borderColor = 'var(--border-color)';
    }
  }

  // Helper to extract the group key (e.g. "BAB 25" from "BAB 25 — ...")
  function getBabGroupKey(babStr) {
    if (!babStr) return '';
    const parts = babStr.split(' — ');
    return parts[0].replace(/&amp;/g, '&').trim();
  }

  // Helper to extract the first numeric prefix of the group key for sorting
  function getBabNumber(groupKey) {
    const match = groupKey.match(/\d+/);
    return match ? parseInt(match[0], 10) : 999;
  }

  // --- Dashboard Setup ---
  function buildBabList() {
    // Group unique keys
    const uniqueGroups = [...new Set(questions.map(q => getBabGroupKey(q.bab)))];
    
    // Sort numerically first, then alphabetically
    uniqueGroups.sort((a, b) => {
      const numA = getBabNumber(a);
      const numB = getBabNumber(b);
      if (numA !== numB) {
        return numA - numB;
      }
      return a.localeCompare(b);
    });
    
    el.babListContainer.innerHTML = '';
    state.selectedBabs.clear();
    
    uniqueGroups.forEach((groupName, index) => {
      // Create element
      const item = document.createElement('label');
      item.className = 'bab-item checked';
      item.innerHTML = `
        <input type="checkbox" value="${groupName}" checked>
        <span title="${groupName}">${groupName}</span>
      `;
      
      const checkbox = item.querySelector('input');
      state.selectedBabs.add(groupName);

      checkbox.addEventListener('change', () => {
        if (checkbox.checked) {
          state.selectedBabs.add(groupName);
          item.classList.add('checked');
        } else {
          state.selectedBabs.delete(groupName);
          item.classList.remove('checked');
        }
      });

      el.babListContainer.appendChild(item);
    });
  }

  function setupEventListeners() {
    // Toggles
    el.toggleTheme.addEventListener('click', toggleTheme);
    el.toggleFurigana.addEventListener('click', toggleFurigana);

    // Count Buttons
    el.countButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        el.countButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.questionCount = btn.getAttribute('data-count');
      });
    });

    // Mode Radio Cards
    el.radioCards.forEach(card => {
      const input = card.querySelector('input');
      card.addEventListener('click', () => {
        el.radioCards.forEach(c => c.classList.remove('active'));
        card.classList.add('active');
        input.checked = true;
        state.quizMode = input.value;
      });
    });

    // Select All Babs
    el.selectAllBabBtn.addEventListener('click', () => {
      const checkboxes = el.babListContainer.querySelectorAll('input');
      const allChecked = Array.from(checkboxes).every(cb => cb.checked);
      
      checkboxes.forEach(cb => {
        cb.checked = !allChecked;
        const parent = cb.closest('.bab-item');
        if (!allChecked) {
          state.selectedBabs.add(cb.value);
          parent.classList.add('checked');
        } else {
          state.selectedBabs.delete(cb.value);
          parent.classList.remove('checked');
        }
      });
      
      el.selectAllBabBtn.textContent = allChecked ? 'Pilih Semua' : 'Hapus Semua';
    });

    // Start Quiz
    el.startQuizBtn.addEventListener('click', startQuiz);

    // Submit & Next Question
    el.submitAnswerBtn.addEventListener('click', submitAnswer);
    el.nextQuestionBtn.addEventListener('click', nextQuestion);

    // Result actions
    el.restartQuizBtn.addEventListener('click', showDashboard);
    el.retryFailedBtn.addEventListener('click', retryFailedQuestions);
  }

  // --- Quiz Flow ---
  function showScreen(screenId) {
    [el.screenDashboard, el.screenQuiz, el.screenResult].forEach(screen => {
      screen.classList.remove('active');
    });
    
    setTimeout(() => {
      const activeScreen = document.getElementById(screenId);
      activeScreen.classList.add('active');
      window.scrollTo(0, 0);
    }, 150);
  }

  function startQuiz() {
    // Filter questions based on selected Babs
    let filtered = questions.filter(q => state.selectedBabs.has(getBabGroupKey(q.bab)));
    
    if (filtered.length === 0) {
      alert("Harap pilih minimal satu bab untuk memulai!");
      return;
    }

    // Sort or Shuffle
    if (state.quizMode === 'random') {
      filtered = shuffleArray([...filtered]);
    }

    // Limit count
    let count = filtered.length;
    if (state.questionCount !== 'all') {
      count = Math.min(parseInt(state.questionCount), filtered.length);
    }
    
    state.queue = filtered.slice(0, count);
    state.currentIndex = 0;
    state.userAnswers = [];
    state.timeSpentSeconds = 0;
    state.startTime = Date.now();
    
    // Start Timer
    clearInterval(state.timerInterval);
    state.timerInterval = setInterval(updateTimer, 1000);
    
    showScreen('screen-quiz');
    loadQuestion(0);
  }

  function updateTimer() {
    state.timeSpentSeconds = Math.floor((Date.now() - state.startTime) / 1000);
    const mins = String(Math.floor(state.timeSpentSeconds / 60)).padStart(2, '0');
    const secs = String(state.timeSpentSeconds % 60).padStart(2, '0');
    el.quizTimer.textContent = `${mins}:${secs}`;
  }

  function loadQuestion(index) {
    state.currentIndex = index;
    state.questionStartTime = Date.now();
    const q = state.queue[index];

    // Reset components
    el.explanationSidebar.classList.add('hidden');
    el.submitAnswerBtn.classList.remove('hidden');
    el.submitAnswerBtn.classList.add('disabled');
    el.submitAnswerBtn.disabled = true;
    el.nextQuestionBtn.classList.add('hidden');

    // Headers & Counter
    el.questionIndex.textContent = `Soal ${index + 1} dari ${state.queue.length}`;
    el.questionNo.textContent = `Soal ${q.id}`;
    el.questionBabBadge.textContent = q.bab.split(' — ')[0] + ' — ' + q.bab.split(' — ')[1].split(' (')[0];
    
    // Progress
    const progressPct = ((index) / state.queue.length) * 100;
    el.progressFill.style.width = `${progressPct}%`;

    // Question content
    el.questionText.textContent = q.question;
    el.questionFurigana.textContent = q.furigana || '';
    
    if (q.translation) {
      el.questionTranslation.innerHTML = `<strong>Terjemahan:</strong> ${q.translation}`;
      el.questionTranslation.classList.remove('hidden');
    } else {
      el.questionTranslation.classList.add('hidden');
    }

    // Choices
    el.quizChoices.innerHTML = '';
    
    // Let's keep a record of choice elements
    state.selectedChoiceIndex = null;

    q.choices.forEach((choice, cIndex) => {
      const btn = document.createElement('button');
      btn.className = 'choice-btn';
      
      const indicator = document.createElement('span');
      indicator.className = 'choice-indicator';
      indicator.textContent = String.fromCharCode(65 + cIndex); // A, B, C, D
      
      const textSpan = document.createElement('span');
      textSpan.className = 'choice-text';
      textSpan.textContent = choice.text;

      btn.appendChild(indicator);
      btn.appendChild(textSpan);

      btn.addEventListener('click', () => {
        if (btn.classList.contains('locked')) return;
        
        // Remove previous selection
        const prev = el.quizChoices.querySelector('.choice-btn.selected');
        if (prev) prev.classList.remove('selected');

        btn.classList.add('selected');
        state.selectedChoiceIndex = cIndex;
        
        // Enable submit button
        el.submitAnswerBtn.classList.remove('disabled');
        el.submitAnswerBtn.disabled = false;
      });

      el.quizChoices.appendChild(btn);
    });
  }

  function submitAnswer() {
    if (state.selectedChoiceIndex === null) return;
    
    const q = state.queue[state.currentIndex];
    const userChoice = q.choices[state.selectedChoiceIndex];
    const isCorrect = userChoice.isCorrect;
    const timeSpent = Math.floor((Date.now() - state.questionStartTime) / 1000);
    
    // Save answer
    state.userAnswers.push({
      questionId: q.id,
      question: q,
      selectedIndex: state.selectedChoiceIndex,
      isCorrect: isCorrect,
      timeSpent: timeSpent
    });

    // Lock choices and highlight
    const choiceButtons = el.quizChoices.querySelectorAll('.choice-btn');
    choiceButtons.forEach((btn, cIndex) => {
      btn.classList.add('locked');
      
      const isThisChoiceCorrect = q.choices[cIndex].isCorrect;
      
      if (isThisChoiceCorrect) {
        btn.classList.add('correct');
      } else if (cIndex === state.selectedChoiceIndex) {
        btn.classList.add('wrong');
      }
    });

    // Show explanation panel
    el.explanationVerdict.className = 'verdict-banner ' + (isCorrect ? 'correct' : 'wrong');
    el.explanationVerdict.innerHTML = isCorrect 
      ? '🎉 Jawaban Anda BENAR!' 
      : `❌ Jawaban Anda SALAH! Jawaban benar: <strong>${q.answer}</strong>`;
      
    el.explanationContent.innerHTML = q.explanation;
    el.explanationSidebar.classList.remove('hidden');

    // Swap buttons
    el.submitAnswerBtn.classList.add('hidden');
    el.nextQuestionBtn.classList.remove('hidden');
    
    // Scroll explanation into view on mobile
    if (window.innerWidth <= 992) {
      el.explanationSidebar.scrollIntoView({ behavior: 'smooth' });
    }
  }

  function nextQuestion() {
    const nextIndex = state.currentIndex + 1;
    if (nextIndex < state.queue.length) {
      loadQuestion(nextIndex);
      // Scroll back up
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      finishQuiz();
    }
  }

  function finishQuiz() {
    clearInterval(state.timerInterval);
    
    // Calculate Score
    const correctCount = state.userAnswers.filter(a => a.isCorrect).length;
    const totalCount = state.queue.length;
    const scorePct = Math.round((correctCount / totalCount) * 100);
    
    // Update Score Circle SVG
    // stroke-dasharray formula: (percent / 100) * circumference
    // circumference = 2 * pi * r = 2 * 3.1415 * 15.9155 = 100 (which is why r=15.9155 is used!)
    el.scoreCircle.setAttribute('stroke-dasharray', `${scorePct}, 100`);
    
    // Colors for circle depending on score
    if (scorePct >= 80) el.scoreCircle.style.stroke = 'var(--success)';
    else if (scorePct >= 50) el.scoreCircle.style.stroke = 'var(--accent)';
    else el.scoreCircle.style.stroke = 'var(--danger)';

    el.scorePercentage.textContent = `${scorePct}%`;
    el.scoreFraction.textContent = `${correctCount} / ${totalCount} Benar`;
    
    // Stats
    const mins = String(Math.floor(state.timeSpentSeconds / 60)).padStart(2, '0');
    const secs = String(state.timeSpentSeconds % 60).padStart(2, '0');
    el.resTimeSpent.textContent = `${mins}:${secs}`;
    el.resAccuracy.textContent = `${scorePct}%`;
    
    const avgSpeed = Math.round(state.timeSpentSeconds / totalCount);
    el.resSpeed.textContent = `${avgSpeed}s / soal`;

    // Handle Retry Failed Button
    const failedQuestions = state.userAnswers.filter(a => !a.isCorrect).map(a => a.question);
    if (failedQuestions.length > 0) {
      el.retryFailedBtn.classList.remove('hidden');
      // Save for retry trigger
      state.failedQuestions = failedQuestions;
    } else {
      el.retryFailedBtn.classList.add('hidden');
    }

    // Populate Detailed Review List
    buildCorrectionList();

    // Progress fill to 100%
    el.progressFill.style.width = '100%';

    showScreen('screen-result');
  }

  function buildCorrectionList() {
    el.correctionList.innerHTML = '';
    
    state.userAnswers.forEach((ans, index) => {
      const q = ans.question;
      const item = document.createElement('div');
      item.className = `correction-item ${ans.isCorrect ? 'corr-correct' : 'corr-wrong'}`;
      
      item.innerHTML = `
        <div class="correction-summary">
          <div class="corr-title-block">
            <span class="corr-status-badge">${ans.isCorrect ? '✅' : '❌'}</span>
            <span class="corr-jp-snippet">${q.question}</span>
            <span class="corr-bab-badge">${q.bab.split(' — ')[0]}</span>
          </div>
          <span class="corr-toggle-icon">▼</span>
        </div>
        <div class="correction-details">
          <div class="corr-furigana italic text-muted" style="font-size: 0.8rem; margin-bottom: 0.4rem;">
            Furigana: <span class="corr-furigana-text">${q.furigana || 'N/A'}</span>
          </div>
          <p class="text-muted" style="font-size: 0.85rem; margin-bottom: 0.5rem;">
            <strong>Terjemahan:</strong> ${q.translation || 'Tidak ada terjemahan.'}
          </p>
          <div class="corr-choices-review" style="margin-bottom: 0.75rem;">
            <strong>Pilihan Jawaban:</strong>
            <ul style="list-style: none; padding-left: 0.5rem; margin-top: 0.25rem; font-size: 0.85rem;">
              ${q.choices.map((c, ci) => {
                let prefix = '';
                let style = '';
                if (c.isCorrect) {
                  prefix = '🎯 ';
                  style = 'color: #10b981; font-weight: bold;';
                } else if (ci === ans.selectedIndex) {
                  prefix = '❌ ';
                  style = 'color: #ef4444; text-decoration: line-through;';
                }
                return `<li style="${style}">${prefix}${String.fromCharCode(65 + ci)}. ${c.text}</li>`;
              }).join('')}
            </ul>
          </div>
          <div class="corr-choice-badge ${ans.isCorrect ? 'correct' : 'wrong'}">
            Pilihan Anda: ${String.fromCharCode(65 + ans.selectedIndex)} (${q.choices[ans.selectedIndex].text})
          </div>
          <div class="corr-exp-html">
            <strong>Pembahasan:</strong>
            <div style="margin-top: 0.35rem;">${q.explanation}</div>
          </div>
        </div>
      `;

      const summary = item.querySelector('.correction-summary');
      summary.addEventListener('click', () => {
        item.classList.toggle('open');
      });

      el.correctionList.appendChild(item);
    });
  }

  function retryFailedQuestions() {
    if (!state.failedQuestions || state.failedQuestions.length === 0) return;
    
    // Set up quiz queue with failed questions
    state.queue = shuffleArray([...state.failedQuestions]);
    state.currentIndex = 0;
    state.userAnswers = [];
    state.timeSpentSeconds = 0;
    state.startTime = Date.now();
    
    clearInterval(state.timerInterval);
    state.timerInterval = setInterval(updateTimer, 1000);
    
    showScreen('screen-quiz');
    loadQuestion(0);
  }

  function showDashboard() {
    showScreen('screen-dashboard');
  }

  // --- Helper Functions ---
  function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }
});
