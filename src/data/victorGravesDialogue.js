export const GRAVES_META = {
  name: "DR. VICTOR GRAVES",
  shortName: "Dr. Victor Graves",
  designation: "Lead Human Behaviour Researcher"
};

export const GRAVES_EXPRESSIONS = [
  "neutral",
  "mysterious-smile",
  "serious",
  "surprised",
  "suspicious",
  "explaining",
  "disappointed",
  "subtle-laugh"
];

export const GRAVES_CONTEXT_LINES = {
  landing: [
    {
      text: "Welcome, subject. Dr. Graves here. Allow me to show you what we have been working on.",
      expression: "mysterious-smile"
    },
    {
      text: "Ah. A new arrival. I was beginning to think nobody would volunteer.",
      expression: "mysterious-smile"
    },
    {
      text: "Welcome to the Human Experiment. Here, your decisions matter more than your answers.",
      expression: "explaining"
    }
  ],
  onboarding: [
    {
      text: "Every experiment begins with a question. The interesting part is what happens after you answer.",
      expression: "explaining"
    }
  ],
  "control-room": [
    {
      text: "Every experiment begins with a question. The interesting part is what happens after you answer.",
      expression: "explaining"
    },
    {
      text: "Take your time choosing your next exposure. Even preferences tell us a great deal.",
      expression: "neutral"
    }
  ],
  categories: [
    {
      text: "Choose carefully. Each category examines a different aspect of human behaviour.",
      expression: "serious"
    }
  ],
  "experiment-intro": [
    {
      text: "Interesting. You are about to make a decision. I wonder whether you will regret it.",
      expression: "mysterious-smile"
    }
  ],
  "experiment-in-progress": [
    {
      text: "Read the situation carefully. There is usually more than one way to interpret the truth.",
      expression: "serious"
    },
    {
      text: "Take your time. Although, I should mention that hesitation is also a form of decision.",
      expression: "mysterious-smile"
    }
  ],
  "decision-submitted": [
    {
      text: "Decision recorded. Now let's see what that tells us about you.",
      expression: "suspicious"
    }
  ],
  results: [
    {
      text: "An interesting outcome. Although I would not be too quick to congratulate yourself.",
      expression: "disappointed"
    }
  ],
  "eve-conversation": [
    {
      text: "Remember, E.V.E. is not here to judge you. At least, that is what we tell the subjects.",
      expression: "mysterious-smile"
    },
    {
      text: "That is E.V.E. She observes, evaluates and remembers. I would recommend being careful about what you tell her.",
      expression: "suspicious"
    }
  ],
  "profile-progress": [
    {
      text: "Your history is becoming rather interesting.",
      expression: "subtle-laugh"
    }
  ],
  leaving: [
    {
      text: "Leaving already? Fascinating. Even avoidance tells us something.",
      expression: "mysterious-smile"
    }
  ]
};

export const GRAVES_FOURTH_WALL_LINES = [
  {
    id: "fw-1",
    text: "Between you and me, the experiment isn't going exactly as planned.",
    expression: "serious"
  },
  {
    id: "fw-2",
    text: "Have you noticed that E.V.E. has been asking rather unusual questions?",
    expression: "suspicious"
  },
  {
    id: "fw-3",
    text: "Don't worry about the observation cameras. They are perfectly harmless.",
    expression: "mysterious-smile"
  },
  {
    id: "fw-4",
    text: "Well... most of them.",
    expression: "subtle-laugh"
  }
];

export const GRAVES_TOUR_STEPS = [
  {
    id: "step-welcome",
    stepNumber: 1,
    title: "Laboratory Intake",
    targetId: "tour-welcome",
    pointDirection: "up-left",
    expression: "mysterious-smile",
    text: "Ah. A new arrival. Welcome to Facility V-9—I am Dr. Victor Graves, Lead Human Behaviour Researcher."
  },
  {
    id: "step-about",
    stepNumber: 2,
    title: "The Human Experiment",
    targetId: "tour-about",
    pointDirection: "left",
    expression: "explaining",
    text: "This is The Human Experiment. We do not test knowledge here—we observe what you justify when every option carries a cost."
  },
  {
    id: "step-categories",
    stepNumber: 3,
    title: "Experiment Divisions",
    targetId: "tour-categories",
    pointDirection: "left",
    expression: "serious",
    text: "Each category probes a different fault line—Morality, Survival, Trust, Power, Identity, and scenarios that rewrite their own rules."
  },
  {
    id: "step-decisions",
    stepNumber: 4,
    title: "Decisions & Consequences",
    targetId: "tour-decisions",
    pointDirection: "up-left",
    expression: "explaining",
    text: "First you decide. Then a hidden variable changes everything. Hold your nerve or revise your stance—both become part of your record."
  },
  {
    id: "step-eve",
    stepNumber: 5,
    title: "E.V.E. — The AI Evaluator",
    targetId: "tour-eve",
    pointDirection: "left",
    expression: "suspicious",
    text: "That is E.V.E. She designs dilemmas, cross-examines your motives, and remembers contradictions. Be careful what you tell her."
  },
  {
    id: "step-history",
    stepNumber: 6,
    title: "Personal Experiment History",
    targetId: "tour-history",
    pointDirection: "left",
    expression: "subtle-laugh",
    text: "Every trial, reflection note, and behavioural classification is archived strictly under your own profile for return inspection."
  },
  {
    id: "step-begin",
    stepNumber: 7,
    title: "Begin Observation",
    targetId: "tour-begin",
    pointDirection: "up-left",
    expression: "mysterious-smile",
    text: "Everything is calibrated. Whenever you are ready, step inside and let us see what your choices reveal."
  }
];
