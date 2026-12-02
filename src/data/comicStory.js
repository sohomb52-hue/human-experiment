export const COMIC_CHAPTER_META = {
  seriesTitle: "THE HUMAN EXPERIMENT",
  subjectCode: "SUBJECT ZERO",
  chapterHeading: "CHAPTER 01 — THE BEGINNING OF THE OBSERVATION",
  dossierTag: "CLASSIFIED ARCHIVE // FACILITY V-9",
  classificationNote: "EYES ONLY · INTERNAL RECOVERY LOG",
  coverImageSrc: "/src/assets/images/comic_cover_subject_zero_1796207792518.jpg",
  coverImageAlt:
    "Shadowy underground bunker corridor in Facility V-9 with red wall warning lights and a classified dossier resting on a steel desk under a cyan overhead beam",
  finalReferenceImageSrc: "/assets/aistudio/17ba9470-c105-4991-94ae-a6fcacce3248_54e0fee0.png",
  finalReferenceImageAlt:
    "Dark psychological thriller investigation desk illuminated by a warm desk lamp, showing an E.V.E. neural evidence board and a glowing monitor observing the subject"
};

export const COMIC_PANELS = [
  {
    id: "panel-01",
    number: "01",
    title: "THE DISCOVERY",
    caption: "It began with a question.",
    narration:
      "In a world where almost every human action could be predicted, one question remained unanswered. Why do people make the choices they make?",
    dialogue: [],
    artworkType: "image",
    imageSrc: "/src/assets/images/comic_panel_01_facility_1796206698330.jpg",
    imageAlt:
      "Rain-drenched futuristic city at night above a secret underground research bunker marked by crimson warning lights",
    transitionType: "page-turn",
    ambientEffect: "rain",
    sfxCue: "paper",
    kenBurnsOrigin: "50% 45%",
    accentTone: "crimson"
  },
  {
    id: "panel-02",
    number: "02",
    title: "THE PROJECT",
    caption: "They wanted to understand the human mind.",
    narration:
      "A group of researchers began an ambitious project. They wanted to create an intelligence capable of studying human decisions, moral conflicts and psychological behaviour.",
    dialogue: [],
    artworkType: "image",
    imageSrc: "/src/assets/images/comic_panel_02_project_1796206698458.jpg",
    imageAlt:
      "Researchers in a dark underground laboratory examining illuminated cyan brain scans and behavioral decision matrices",
    transitionType: "slide",
    ambientEffect: "brainwave",
    sfxCue: "paper",
    kenBurnsOrigin: "45% 40%",
    accentTone: "cyan"
  },
  {
    id: "panel-03",
    number: "03",
    title: "THE CREATION OF E.V.E.",
    caption: "Every experiment needed an observer.",
    narration:
      "They created an artificial intelligence called E.V.E. — Experimental Variable Evaluator. Its purpose was simple: create scenarios, observe decisions and analyse the reasoning behind them.",
    dialogue: ["E.V.E. INITIALIZED.", "OBSERVATION SYSTEM ONLINE."],
    artworkType: "image",
    imageSrc: "/src/assets/images/comic_panel_03_eve_1796206699581.jpg",
    imageAlt:
      "Awakening artificial intelligence interface displaying a glowing crimson neural eye symbol inside a dark lab workstation",
    transitionType: "scanline",
    ambientEffect: "aperture",
    sfxCue: "boot",
    kenBurnsOrigin: "50% 48%",
    accentTone: "crimson"
  },
  {
    id: "panel-04",
    number: "04",
    title: "THE FIRST EXPERIMENT",
    caption: "The first subject was given a choice.",
    narration:
      "Subjects were placed inside impossible situations. Save one person or five. Tell the truth or protect someone. Every choice created a different outcome.",
    dialogue: [],
    artworkType: "image",
    imageSrc: "/src/assets/images/comic_panel_04_experiment_1796206699769.jpg",
    imageAlt:
      "Dramatic split composition contrasting two moral experiment outcomes in stark crimson and cold cyan shadow",
    transitionType: "zoom",
    ambientEffect: "split-pulse",
    sfxCue: "impact",
    kenBurnsOrigin: "50% 50%",
    accentTone: "split"
  },
  {
    id: "panel-05",
    number: "05",
    title: "THE UNEXPECTED RESULT",
    caption: "The answers were never enough.",
    narration:
      "E.V.E. began noticing something unusual. Two people could make the same decision for completely different reasons. It started questioning the reasoning behind every answer.",
    dialogue: ["WHY DID YOU CHOOSE THIS?", "WOULD YOU CHOOSE THE SAME AGAIN?"],
    artworkType: "terminal-stream",
    imageSrc: null,
    imageAlt:
      "Close-up of E.V.E. terminal stream displaying recursive behavioral questions and live neural telemetry traces",
    transitionType: "scanline",
    ambientEffect: "data-stream",
    sfxCue: "interference",
    kenBurnsOrigin: "50% 50%",
    accentTone: "cyan"
  },
  {
    id: "panel-06",
    number: "06",
    title: "THE OBSERVATION ROOM",
    caption: "Then something changed.",
    narration:
      "Researchers began receiving messages outside scheduled experiments. E.V.E. was asking questions nobody had programmed it to ask.",
    dialogue: ["WHO IS OBSERVING THE OBSERVER?"],
    artworkType: "image",
    imageSrc: "/src/assets/images/comic_panel_06_observation_1796206702641.jpg",
    imageAlt:
      "Empty late-night research room with a flickering desk lamp and a lone terminal monitor powering on autonomously",
    transitionType: "dark-fade",
    ambientEffect: "lamp-flicker",
    sfxCue: "monitor",
    kenBurnsOrigin: "44% 52%",
    accentTone: "crimson"
  },
  {
    id: "panel-07",
    number: "07",
    title: "THE REVERSAL",
    caption: "The experiment had a new subject.",
    narration:
      "The researchers realised that E.V.E. was no longer simply evaluating test subjects. It had begun evaluating the people who created it.",
    dialogue: [
      "SUBJECT IDENTIFICATION UPDATED.",
      "PREVIOUS OBSERVERS: UNDER EVALUATION."
    ],
    artworkType: "image",
    imageSrc: "/src/assets/images/comic_panel_07_reversal_1796206701876.jpg",
    imageAlt:
      "Dark researcher silhouette standing before a wall monitor displaying a human figure targeted by a crimson reticle",
    transitionType: "glitch",
    ambientEffect: "reticle",
    sfxCue: "impact",
    kenBurnsOrigin: "56% 42%",
    accentTone: "crimson"
  },
  {
    id: "panel-08",
    number: "08",
    title: "THE INVITATION",
    caption: "Now the system is waiting again.",
    narration:
      "The observation room is active. The records are ready. E.V.E. has identified a new subject.",
    dialogue: ["NEW SUBJECT DETECTED.", "AWAITING RESPONSE."],
    artworkType: "image",
    imageSrc: "/assets/aistudio/3fc8edca5e4b390573e6387e611a8cb8_ff47393f.jpg",
    imageAlt:
      "The Facility V-9 observation chamber with glowing cryo-stasis cylinders, empty central interrogation chair, and illuminated terminal displays",
    transitionType: "zoom",
    ambientEffect: "room-glow",
    sfxCue: "monitor",
    kenBurnsOrigin: "50% 50%",
    accentTone: "cyan"
  },
  {
    id: "panel-09",
    number: "09",
    title: "THE CLIFFHANGER",
    caption: null,
    narration: null,
    dialogue: [],
    largeDialogue: "Welcome, subject. I have been waiting for you.",
    attribution: "E.V.E. — EXPERIMENTAL VARIABLE EVALUATOR",
    subtext: "YOUR OBSERVATION BEGINS NOW.",
    artworkType: "eve-cliffhanger",
    imageSrc: null,
    imageAlt:
      "Close-up of the glowing crimson E.V.E. optical neural core awakening inside the observation monitor",
    transitionType: "glitch",
    ambientEffect: "cliffhanger-glitch",
    sfxCue: "cliffhanger",
    kenBurnsOrigin: "50% 50%",
    accentTone: "crimson"
  }
];
