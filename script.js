
// =================================
// CYBER SAFETY QUIZ
// =================================

const questions = [
    {
        question: "What should you do if you receive a suspicious link?",
        options: [
            "Open it immediately",
            "Avoid opening it",
            "Share it with friends"
        ],
        answer: 1
    },

    {
        question: "Which is an example of a strong password?",
        options: [
            "123456",
            "password",
            "A long and unique password"
        ],
        answer: 2
    },

    {
        question: "What should you do if someone bullies you online?",
        options: [
            "Reply with rude comments",
            "Report it and tell a trusted adult",
            "Share your password"
        ],
        answer: 1
    }
];

// Quiz elements
const quizQuestion = document.getElementById("quiz-question");
const quizOptions = document.getElementById("quiz-options");
const quizResult = document.getElementById("quiz-result");
const quizProgress = document.getElementById("quiz-progress");
const nextButton = document.getElementById("next-question");

// Quiz variables
let currentQuestion = 0;
let score = 0;
let answered = false;
let quizFinished = false;

// Display a question
function showQuestion() {

    answered = false;
    quizFinished = false;

    const current = questions[currentQuestion];

    quizQuestion.textContent = current.question;

    quizProgress.textContent =
        `Question ${currentQuestion + 1} of ${questions.length}`;

    quizResult.textContent = "";

    nextButton.hidden = true;

    quizOptions.innerHTML = "";

    current.options.forEach(function(option, index) {

        const button = document.createElement("button");

        button.className = "quiz-option";
        button.textContent = option;

        button.addEventListener("click", function() {
            checkAnswer(index, button);
        });

        quizOptions.appendChild(button);

    });

}

// Check the selected answer
function checkAnswer(selectedIndex, selectedButton) {

    if (answered) {
        return;
    }

    answered = true;

    const correctAnswer = questions[currentQuestion].answer;

    const allOptions =
        quizOptions.querySelectorAll(".quiz-option");

    allOptions.forEach(function(button) {
        button.disabled = true;
    });

    if (selectedIndex === correctAnswer) {

        score++;

        quizResult.textContent =
            "Correct! Great job. You made a safe choice.";

        selectedButton.style.borderColor = "#00ff99";
        selectedButton.style.background = "#10352d";

    } else {

        quizResult.textContent =
            "Not quite! Review the safety advice and try the next question.";

        selectedButton.style.borderColor = "#ff5555";
        selectedButton.style.background = "#351820";

        allOptions[correctAnswer].style.borderColor = "#00ff99";
    }

    if (currentQuestion === questions.length - 1) {

        nextButton.textContent = "See Final Score";

    } else {

        nextButton.textContent = "Next Question →";

    }

    nextButton.hidden = false;

}

// Move to the next question
nextButton.addEventListener("click", function() {

    if (quizFinished) {
        restartQuiz();
        return;
    }

    currentQuestion++;

    if (currentQuestion < questions.length) {

        showQuestion();

    } else {

        showFinalScore();

    }

});

// Display final score
function showFinalScore() {
    quizFinished = true;

    quizProgress.textContent = "Quiz Completed!";

    quizQuestion.textContent =
        "You have completed the Cyber Safety Quiz!";

    quizOptions.innerHTML = "";

    quizResult.textContent =
        `Your Final Score: ${score} out of ${questions.length}`;

    nextButton.textContent = "Try Again";

    nextButton.hidden = false;

}

// Restart the quiz
function restartQuiz() {

    currentQuestion = 0;
    score = 0;
    quizFinished = false;

    showQuestion();

}

// Start the quiz
showQuestion();
