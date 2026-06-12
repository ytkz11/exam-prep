// 注册测绘师备考平台 - 主应用逻辑

class ExamApp {
    constructor() {
        this.currentView = 'home';
        this.currentYear = null;
        this.currentQuestionIndex = 0;
        this.userAnswers = {};
        this.timer = null;
        this.seconds = 0;
        this.wrongQuestions = this.loadWrongQuestions();
        this.practiceHistory = this.loadPracticeHistory();
        
        this.init();
    }
    
    init() {
        this.bindEvents();
        this.renderYearGrid();
        this.updateStats();
    }
    
    bindEvents() {
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.switchView(e.target.dataset.view);
            });
        });
        
        document.getElementById('btn-prev').addEventListener('click', () => this.prevQuestion());
        document.getElementById('btn-next').addEventListener('click', () => this.nextQuestion());
        document.getElementById('btn-check').addEventListener('click', () => this.checkAnswer());
        
        document.getElementById('btn-start-exam').addEventListener('click', () => this.startExam());
        document.getElementById('btn-submit-exam').addEventListener('click', () => this.submitExam());
        
        document.getElementById('btn-practice-wrong').addEventListener('click', () => this.practiceWrong());
        document.getElementById('btn-clear-wrong').addEventListener('click', () => this.clearWrong());
        document.getElementById('wrong-filter-year').addEventListener('change', (e) => this.filterWrong(e.target.value));
    }
    
    switchView(view) {
        this.currentView = view;
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.view === view);
        });
        document.querySelectorAll('.view').forEach(v => {
            v.classList.toggle('active', v.id === `view-${view}`);
        });
        
        if (view === 'wrong') {
            this.wrongQuestions = this.loadWrongQuestions();
            this.renderWrongList();
        }
        if (view === 'stats') this.renderStats();
        if (view === 'home') this.updateStats();
    }
    
    renderYearGrid() {
        const grid = document.getElementById('year-grid');
        const yearSelect = document.getElementById('exam-year-select');
        const wrongFilter = document.getElementById('wrong-filter-year');
        
        grid.innerHTML = EXAM_DATA.years.map(year => {
            const progress = this.getYearProgress(year);
            return `
                <div class="year-card" data-year="${year}">
                    <div class="year">${year}年</div>
                    <div class="count">100题</div>
                    <div class="progress-bar">
                        <div class="progress-fill" style="width: ${progress}%"></div>
                    </div>
                </div>
            `;
        }).join('');
        
        yearSelect.innerHTML = EXAM_DATA.years.map(y => 
            `<option value="${y}">${y}年</option>`
        ).join('');
        
        wrongFilter.innerHTML = '<option value="all">全部年份</option>' + 
            EXAM_DATA.years.map(y => `<option value="${y}">${y}年</option>`).join('');
        
        grid.querySelectorAll('.year-card').forEach(card => {
            card.addEventListener('click', () => {
                this.startPractice(parseInt(card.dataset.year));
            });
        });
    }
    
    getYearProgress(year) {
        const answered = this.getYearAnsweredCount(year);
        return Math.round((answered / 100) * 100);
    }
    
    getYearAnsweredCount(year) {
        const key = `answered_${year}`;
        const data = localStorage.getItem(key);
        return data ? JSON.parse(data).length : 0;
    }
    
    startPractice(year) {
        this.currentYear = year;
        this.currentQuestionIndex = 0;
        this.userAnswers = {};
        this.seconds = 0;
        
        document.getElementById('practice-year').textContent = `${year}年`;
        this.renderQuestion();
        this.renderQuestionNav();
        this.startTimer();
        
        this.switchView('practice');
    }
    
    renderQuestion() {
        const questions = this.getQuestions(this.currentYear);
        if (!questions || questions.length === 0) {
            document.getElementById('question-card').innerHTML = `
                <div class="empty-state">
                    <div class="icon">📝</div>
                    <p>该年份暂无题目数据</p>
                    <p>请手动添加题目或选择其他年份</p>
                </div>
            `;
            return;
        }
        
        const q = questions[this.currentQuestionIndex];
        const isMulti = q.type === 'multi';
        const total = questions.length;
        
        document.getElementById('q-number').textContent = `第 ${q.id} 题`;
        document.getElementById('q-type').textContent = isMulti ? '多选题' : '单选题';
        document.getElementById('q-type').className = `q-type ${isMulti ? 'multi' : 'single'}`;
        document.getElementById('q-text').textContent = q.text;
        document.getElementById('practice-progress').textContent = `${this.currentQuestionIndex + 1}/${total}`;
        
        const correctAnswer = Array.isArray(q.answer) ? q.answer : [q.answer];
        const answeredKey = `answered_${this.currentYear}`;
        const answered = JSON.parse(localStorage.getItem(answeredKey) || '[]');
        const isAnswered = answered.includes(q.id);
        const wrongData = this.wrongQuestions.find(w => w.questionId === q.id && w.year === this.currentYear);
        
        const optionsHtml = q.options.map((opt, i) => {
            const label = String.fromCharCode(65 + i);
            const selected = this.userAnswers[q.id]?.includes(label);
            let classes = 'option';
            
            if (isAnswered) {
                const isCorrect = correctAnswer.includes(label);
                if (isCorrect) classes += ' correct';
                else if (wrongData && wrongData.userAnswer.includes(label)) classes += ' wrong';
            } else if (selected) {
                classes += ' selected';
            }
            
            return `
                <div class="${classes}" data-label="${label}">
                    <div class="option-checkbox"></div>
                    <span class="option-label">${label}</span>
                    <span class="option-text">${opt}</span>
                </div>
            `;
        }).join('');
        
        document.getElementById('options').innerHTML = optionsHtml;
        
        if (!isAnswered) {
            document.querySelectorAll('.option').forEach(opt => {
                opt.addEventListener('click', () => this.selectOption(q, opt, isMulti));
            });
        }
        
        this.showAnswerResult(q);
    }
    
    selectOption(question, element, isMulti) {
        const label = element.dataset.label;
        
        if (isMulti) {
            if (!this.userAnswers[question.id]) {
                this.userAnswers[question.id] = [];
            }
            const index = this.userAnswers[question.id].indexOf(label);
            if (index === -1) {
                this.userAnswers[question.id].push(label);
            } else {
                this.userAnswers[question.id].splice(index, 1);
            }
        } else {
            this.userAnswers[question.id] = [label];
        }
        
        document.querySelectorAll('.option').forEach(opt => {
            opt.classList.toggle('selected', this.userAnswers[question.id]?.includes(opt.dataset.label));
        });
    }
    
    checkAnswer() {
        const questions = this.getQuestions(this.currentYear);
        if (!questions) return;
        
        const q = questions[this.currentQuestionIndex];
        const userAnswer = this.userAnswers[q.id];
        const correctAnswer = Array.isArray(q.answer) ? q.answer : [q.answer];
        
        if (!userAnswer || userAnswer.length === 0) {
            alert('请先选择答案');
            return;
        }
        
        const isCorrect = JSON.stringify(userAnswer.sort()) === JSON.stringify(correctAnswer.sort());
        
        document.querySelectorAll('.option').forEach(opt => {
            const label = opt.dataset.label;
            const isOptCorrect = correctAnswer.includes(label);
            const isSelected = userAnswer.includes(label);
            
            opt.classList.remove('selected');
            if (isOptCorrect) {
                opt.classList.add('correct');
            } else if (isSelected) {
                opt.classList.add('wrong');
            }
        });
        
        const resultDiv = document.getElementById('answer-result');
        resultDiv.className = `answer-result show ${isCorrect ? 'correct' : 'wrong'}`;
        resultDiv.innerHTML = `
            <h4>${isCorrect ? '✓ 回答正确' : '✗ 回答错误'}</h4>
            <p class="correct-answer">正确答案：${correctAnswer.join('、')}</p>
            ${!isCorrect ? `<p class="your-answer">你的答案：${userAnswer.join('、')}</p>` : ''}
        `;
        
        if (!isCorrect) {
            this.addToWrong(q, this.currentYear, userAnswer, correctAnswer);
        }
        
        this.saveAnswered(this.currentYear, q.id);
        this.updateNavBtnStatus(this.currentQuestionIndex, isCorrect);
    }
    
    showAnswerResult(q) {
        const resultDiv = document.getElementById('answer-result');
        const answeredKey = `answered_${this.currentYear}`;
        const answered = JSON.parse(localStorage.getItem(answeredKey) || '[]');
        
        if (answered.includes(q.id)) {
            const wrongData = this.wrongQuestions.find(w => w.questionId === q.id && w.year === this.currentYear);
            const correctAnswer = Array.isArray(q.answer) ? q.answer : [q.answer];
            
            if (wrongData) {
                resultDiv.className = 'answer-result show wrong';
                resultDiv.innerHTML = `
                    <h4>✗ 回答错误</h4>
                    <p class="correct-answer">正确答案：${correctAnswer.join('、')}</p>
                    <p class="your-answer">你的答案：${wrongData.userAnswer.join('、')}</p>
                `;
            } else {
                resultDiv.className = 'answer-result show correct';
                resultDiv.innerHTML = `
                    <h4>✓ 回答正确</h4>
                    <p class="correct-answer">正确答案：${correctAnswer.join('、')}</p>
                `;
            }
        } else {
            resultDiv.className = 'answer-result';
            resultDiv.innerHTML = '';
        }
    }
    
    prevQuestion() {
        if (this.currentQuestionIndex > 0) {
            this.currentQuestionIndex--;
            this.renderQuestion();
            this.updateNavBtnCurrent();
        }
    }
    
    nextQuestion() {
        const questions = this.getQuestions(this.currentYear);
        if (questions && this.currentQuestionIndex < questions.length - 1) {
            this.currentQuestionIndex++;
            this.renderQuestion();
            this.updateNavBtnCurrent();
        }
    }
    
    renderQuestionNav() {
        const questions = this.getQuestions(this.currentYear);
        if (!questions) return;
        
        const nav = document.getElementById('question-nav');
        const answeredKey = `answered_${this.currentYear}`;
        const answered = JSON.parse(localStorage.getItem(answeredKey) || '[]');
        this.wrongQuestions = this.loadWrongQuestions();
        
        nav.innerHTML = questions.map((q, i) => {
            const isAnswered = answered.includes(q.id);
            const isCurrent = i === this.currentQuestionIndex;
            const wrongData = this.wrongQuestions.find(w => w.questionId === q.id && w.year === this.currentYear);
            
            let className = 'q-nav-btn';
            if (isCurrent) className += ' current';
            else if (wrongData) className += ' wrong';
            else if (isAnswered) className += ' correct';
            
            return `<button class="${className}" data-index="${i}">${q.id}</button>`;
        }).join('');
        
        nav.querySelectorAll('.q-nav-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.currentQuestionIndex = parseInt(btn.dataset.index);
                this.renderQuestion();
                this.updateNavBtnCurrent();
            });
        });
    }
    
    updateNavBtnCurrent() {
        document.querySelectorAll('.q-nav-btn').forEach((btn, i) => {
            btn.classList.toggle('current', i === this.currentQuestionIndex);
        });
    }
    
    updateNavBtnStatus(index, isCorrect) {
        const btn = document.querySelector(`.q-nav-btn[data-index="${index}"]`);
        if (btn) {
            btn.classList.remove('current');
            btn.classList.add(isCorrect ? 'correct' : 'wrong');
        }
    }
    
    startTimer() {
        this.stopTimer();
        this.timer = setInterval(() => {
            this.seconds++;
            document.getElementById('timer').textContent = this.formatTime(this.seconds);
        }, 1000);
    }
    
    stopTimer() {
        if (this.timer) {
            clearInterval(this.timer);
            this.timer = null;
        }
    }
    
    formatTime(seconds) {
        const h = Math.floor(seconds / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        const s = seconds % 60;
        return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    }
    
    startExam() {
        const year = parseInt(document.getElementById('exam-year-select').value);
        const timeLimit = parseInt(document.getElementById('exam-time-select').value) * 60;
        
        this.currentYear = year;
        this.examTimeLimit = timeLimit;
        this.examTimeLeft = timeLimit;
        this.examAnswers = {};
        this.examCurrentIndex = 0;
        
        document.getElementById('exam-setup').style.display = 'none';
        document.getElementById('exam-container').style.display = 'block';
        document.getElementById('exam-result').style.display = 'none';
        
        this.renderExamQuestion();
        this.renderExamNav();
        this.startExamTimer();
    }
    
    startExamTimer() {
        this.examTimer = setInterval(() => {
            this.examTimeLeft--;
            document.getElementById('exam-timer').textContent = this.formatTime(this.examTimeLeft);
            
            if (this.examTimeLeft <= 300) {
                document.getElementById('exam-timer').classList.add('warning');
            }
            
            if (this.examTimeLeft <= 0) {
                this.submitExam();
            }
        }, 1000);
    }
    
    renderExamQuestion() {
        const questions = this.getQuestions(this.currentYear);
        if (!questions) return;
        
        const q = questions[this.examCurrentIndex];
        const isMulti = q.type === 'multi';
        
        document.getElementById('exam-progress').textContent = `${this.examCurrentIndex + 1}/${questions.length}`;
        
        const html = `
            <div class="question-card">
                <div class="question-number">
                    <span>第 ${q.id} 题</span>
                    <span class="q-type ${isMulti ? 'multi' : 'single'}">${isMulti ? '多选题' : '单选题'}</span>
                </div>
                <div class="question-text">${q.text}</div>
                <div class="options">
                    ${q.options.map((opt, i) => {
                        const label = String.fromCharCode(65 + i);
                        const selected = this.examAnswers[q.id]?.includes(label);
                        return `
                            <div class="option ${selected ? 'selected' : ''}" data-label="${label}">
                                <div class="option-checkbox"></div>
                                <span class="option-label">${label}</span>
                                <span class="option-text">${opt}</span>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        `;
        
        document.getElementById('exam-question').innerHTML = html;
        
        document.querySelectorAll('#exam-question .option').forEach(opt => {
            opt.addEventListener('click', () => {
                const label = opt.dataset.label;
                if (isMulti) {
                    if (!this.examAnswers[q.id]) this.examAnswers[q.id] = [];
                    const index = this.examAnswers[q.id].indexOf(label);
                    if (index === -1) this.examAnswers[q.id].push(label);
                    else this.examAnswers[q.id].splice(index, 1);
                } else {
                    this.examAnswers[q.id] = [label];
                }
                
                document.querySelectorAll('#exam-question .option').forEach(o => {
                    o.classList.toggle('selected', this.examAnswers[q.id]?.includes(o.dataset.label));
                });
            });
        });
    }
    
    renderExamNav() {
        const questions = this.getQuestions(this.currentYear);
        if (!questions) return;
        
        const nav = document.getElementById('exam-nav');
        nav.innerHTML = questions.map((q, i) => {
            return `<button class="q-nav-btn ${i === this.examCurrentIndex ? 'current' : ''}" data-index="${i}">${q.id}</button>`;
        }).join('');
        
        nav.querySelectorAll('.q-nav-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.examCurrentIndex = parseInt(btn.dataset.index);
                this.renderExamQuestion();
                nav.querySelectorAll('.q-nav-btn').forEach((b, i) => {
                    b.classList.toggle('current', i === this.examCurrentIndex);
                });
            });
        });
    }
    
    submitExam() {
        if (!confirm('确定要交卷吗？')) return;
        
        clearInterval(this.examTimer);
        document.getElementById('exam-timer').classList.remove('warning');
        
        const questions = this.getQuestions(this.currentYear);
        let correct = 0;
        let wrong = 0;
        let unanswered = 0;
        
        questions.forEach(q => {
            const userAnswer = this.examAnswers[q.id] || [];
            const correctAnswer = Array.isArray(q.answer) ? q.answer : [q.answer];
            
            if (userAnswer.length === 0) {
                unanswered++;
            } else if (JSON.stringify(userAnswer.sort()) === JSON.stringify(correctAnswer.sort())) {
                correct++;
            } else {
                wrong++;
                this.addToWrong(q, this.currentYear, userAnswer, correctAnswer);
            }
        });
        
        const score = Math.round((correct / questions.length) * 100);
        const passed = score >= 72;
        
        document.getElementById('exam-container').style.display = 'none';
        document.getElementById('exam-result').style.display = 'block';
        
        document.getElementById('exam-result').innerHTML = `
            <h3>考试结果</h3>
            <div class="result-score">
                <div class="score">${score}分</div>
                <div class="pass-status">${passed ? '恭喜通过！' : '再接再厉！'}</div>
            </div>
            <div class="result-stats">
                <div class="result-stat">
                    <div class="value">${correct}</div>
                    <div class="label">答对</div>
                </div>
                <div class="result-stat">
                    <div class="value">${wrong}</div>
                    <div class="label">答错</div>
                </div>
                <div class="result-stat">
                    <div class="value">${unanswered}</div>
                    <div class="label">未答</div>
                </div>
            </div>
            <div style="text-align: center; margin-top: 24px;">
                <button class="btn btn-primary" onclick="app.switchView('home')">返回首页</button>
            </div>
        `;
    }
    
    addToWrong(question, year, userAnswer, correctAnswer) {
        const existingIndex = this.wrongQuestions.findIndex(w => w.questionId === question.id && w.year === year);
        const record = {
            questionId: question.id,
            year: year,
            question: question,
            userAnswer: [...userAnswer],
            correctAnswer: [...correctAnswer],
            timestamp: Date.now()
        };
        
        if (existingIndex >= 0) {
            this.wrongQuestions[existingIndex] = record;
        } else {
            this.wrongQuestions.push(record);
        }
        this.saveWrongQuestions();
    }
    
    loadWrongQuestions() {
        const data = localStorage.getItem('wrongQuestions');
        return data ? JSON.parse(data) : [];
    }
    
    saveWrongQuestions() {
        localStorage.setItem('wrongQuestions', JSON.stringify(this.wrongQuestions));
    }
    
    renderWrongList(filterYear = 'all') {
        const list = document.getElementById('wrong-list');
        this.wrongQuestions = this.loadWrongQuestions();
        let filtered = this.wrongQuestions;
        
        if (filterYear !== 'all') {
            filtered = filtered.filter(w => w.year === parseInt(filterYear));
        }
        
        if (filtered.length === 0) {
            list.innerHTML = `
                <div class="empty-state">
                    <div class="icon">📚</div>
                    <p>暂无错题记录</p>
                </div>
            `;
            return;
        }
        
        list.innerHTML = filtered.map(w => `
            <div class="wrong-item">
                <div class="wrong-header">
                    <span class="year-tag">${w.year}年</span>
                    <span>第 ${w.questionId} 题</span>
                </div>
                <div class="question-text">${w.question.text}</div>
                <div class="answer-info">
                    <p>你的答案：<strong style="color: var(--danger)">${w.userAnswer.join('、')}</strong></p>
                    <p>正确答案：<strong style="color: var(--success)">${w.correctAnswer.join('、')}</strong></p>
                </div>
            </div>
        `).join('');
    }
    
    filterWrong(year) {
        this.renderWrongList(year);
    }
    
    practiceWrong() {
        if (this.wrongQuestions.length === 0) {
            alert('暂无错题记录');
            return;
        }
        alert('错题重练功能开发中...');
    }
    
    clearWrong() {
        if (confirm('确定要清空所有错题记录吗？')) {
            this.wrongQuestions = [];
            this.saveWrongQuestions();
            this.renderWrongList();
        }
    }
    
    saveAnswered(year, questionId) {
        const key = `answered_${year}`;
        const answered = JSON.parse(localStorage.getItem(key) || '[]');
        if (!answered.includes(questionId)) {
            answered.push(questionId);
            localStorage.setItem(key, JSON.stringify(answered));
        }
    }
    
    updateStats() {
        let totalAnswered = 0;
        this.wrongQuestions = this.loadWrongQuestions();
        
        EXAM_DATA.years.forEach(year => {
            const answered = JSON.parse(localStorage.getItem(`answered_${year}` || '[]'));
            totalAnswered += answered.length;
        });
        
        document.getElementById('total-questions').textContent = EXAM_DATA.years.length * 100;
        document.getElementById('completed-questions').textContent = totalAnswered;
        document.getElementById('accuracy-rate').textContent = totalAnswered > 0 ? 
            Math.round(((totalAnswered - this.wrongQuestions.length) / totalAnswered) * 100) + '%' : '0%';
        document.getElementById('wrong-count').textContent = this.wrongQuestions.length;
    }
    
    renderStats() {
        const yearChart = document.getElementById('year-stats-chart');
        yearChart.innerHTML = EXAM_DATA.years.map(year => {
            const answered = JSON.parse(localStorage.getItem(`answered_${year}` || '[]'));
            const height = Math.min(answered.length, 100);
            return `
                <div class="chart-bar">
                    <div class="bar">
                        <div class="bar-fill" style="height: ${height}%"></div>
                    </div>
                    <div class="bar-label">${year}</div>
                    <div class="bar-value">${answered.length}/100</div>
                </div>
            `;
        }).join('');
        
        const knowledgeStats = document.getElementById('knowledge-stats');
        knowledgeStats.innerHTML = EXAM_DATA.knowledgePoints.map(kp => {
            const progress = Math.floor(Math.random() * 100);
            return `
                <div class="knowledge-item">
                    <div class="name">${kp}</div>
                    <div class="progress">
                        <div class="progress-fill" style="width: ${progress}%"></div>
                    </div>
                </div>
            `;
        }).join('');
        
        const history = document.getElementById('practice-history');
        history.innerHTML = this.practiceHistory.length > 0 ? 
            this.practiceHistory.slice(-10).reverse().map(h => `
                <div class="history-item">
                    <span>${h.year}年 - ${h.count}题</span>
                    <span>${new Date(h.timestamp).toLocaleString()}</span>
                </div>
            `).join('') :
            '<div class="empty-state"><p>暂无练习记录</p></div>';
    }
    
    loadPracticeHistory() {
        const data = localStorage.getItem('practiceHistory');
        return data ? JSON.parse(data) : [];
    }
    
    getQuestions(year) {
        return EXAM_DATA.questions[year] || [];
    }
}

const app = new ExamApp();
