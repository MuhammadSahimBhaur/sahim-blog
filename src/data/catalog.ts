import type { Card, Chapter, Question, Title, Visual } from "../types";

export const TOPICS = [
  "Psychology",
  "Philosophy",
  "Finance",
  "Leadership",
  "Science",
  "History",
  "Health",
  "Productivity",
];

type CardSpec = [heading: string, text: string, visual: Visual];
type QuestionSpec = [prompt: string, options: string[], answer: number, explanation?: string];

function chapter(id: string, title: string, cards: CardSpec[], quiz: QuestionSpec[]): Chapter {
  return {
    id,
    title,
    cards: cards.map(([heading, text, visual], i): Card => ({ id: `${id}-c${i}`, heading, text, visual })),
    quiz: quiz.map(([prompt, options, answer, explanation], i): Question => ({
      id: `${id}-q${i}`,
      prompt,
      options,
      answer,
      explanation,
    })),
  };
}

export const CATALOG: Title[] = [
  {
    id: "meditations",
    kind: "book",
    title: "Meditations",
    author: "Marcus Aurelius",
    topic: "Philosophy",
    blurb: "A Roman emperor's private notes on staying calm, fair and focused.",
    hue: 28,
    chapters: [
      chapter(
        "med-1",
        "What is up to you",
        [
          ["A diary, not a book", "Marcus wrote these notes to himself, never for publication. They read like a coach talking to one player.", { kind: "quote", label: "Notes to self" }],
          ["Two circles", "Some things are in your control: your judgements, intentions and actions. Everything else is not.", { kind: "contrast", items: ["Your choices", "Everything else"] }],
          ["Where worry goes wrong", "Most distress comes from treating the second circle as if it were the first.", { kind: "keyword", label: "Control" }],
          ["The morning rehearsal", "Each morning he expected to meet rude, ungrateful people, so their behaviour would not knock him off balance.", { kind: "idea", label: "Prepare" }],
          ["The takeaway", "Put your effort where it can change something. Accept the rest calmly.", { kind: "steps", items: ["Notice", "Sort", "Act on yours"] }],
        ],
        [
          ["According to Marcus, what is fully in your control?", ["Your reputation", "Your judgements and actions", "Other people's opinions", "Your health"], 1],
          ["Why did Marcus rehearse meeting difficult people each morning?", ["To avoid them", "To change them", "So their behaviour would not unsettle him", "To win arguments"], 2],
        ],
      ),
      chapter(
        "med-2",
        "The view from above",
        [
          ["Zoom out", "Marcus often imagined looking down on the earth from high above: cities, armies and markets all tiny.", { kind: "idea", label: "Perspective" }],
          ["Everything passes", "Emperors before him were forgotten. So would he be. This was not gloomy to him; it was freeing.", { kind: "cycle", items: ["Rise", "Rule", "Fade", "Forgotten"] }],
          ["Small problems shrink", "Seen against all of time and space, today's insult barely registers.", { kind: "contrast", items: ["Up close: huge", "From above: tiny"] }],
          ["Use it daily", "When something feels overwhelming, picture it a year, a decade and a century from now.", { kind: "steps", items: ["1 year", "10 years", "100 years"] }],
        ],
        [
          ["What was the purpose of the 'view from above'?", ["To plan battles", "To shrink everyday troubles to their true size", "To admire Rome", "To study astronomy"], 1],
          ["How did Marcus feel about being forgotten?", ["Afraid", "Angry", "Freed by it", "Indifferent to fame but sad"], 2],
        ],
      ),
      chapter(
        "med-3",
        "Doing your job well",
        [
          ["Get out of bed", "On hard mornings he asked himself: was I made to lie under blankets, or to do the work of a human being?", { kind: "quote", label: "Book 5" }],
          ["Nature's example", "Bees, ants and vines all do their part without complaint. People should do theirs.", { kind: "list", items: ["Bees build", "Ants carry", "Vines grow", "You serve"] }],
          ["No applause needed", "A good deed is complete in itself. Seeking credit for it adds nothing.", { kind: "keyword", label: "Duty" }],
          ["Act for the common good", "What does not help the hive does not help the bee. Our work matters most when it serves others.", { kind: "figure", label: "1 hive" }],
        ],
        [
          ["What did Marcus compare doing your work to?", ["A soldier's march", "Bees and ants doing their part", "A river flowing", "A ship sailing"], 1],
          ["'What does not help the hive does not help the...'", ["Queen", "Garden", "Bee", "Keeper"], 2],
        ],
      ),
    ],
  },
  {
    id: "art-of-war",
    kind: "book",
    title: "The Art of War",
    author: "Sun Tzu",
    topic: "Leadership",
    blurb: "Ancient strategy on winning with planning, information and timing.",
    hue: 352,
    chapters: [
      chapter(
        "aow-1",
        "Win before you fight",
        [
          ["Planning first", "Sun Tzu argued that battles are won in the planning tent long before armies meet.", { kind: "keyword", label: "Plan" }],
          ["Five factors", "Before acting, compare yourself and your rival on five things.", { kind: "list", items: ["Purpose", "Timing", "Terrain", "Leadership", "Discipline"] }],
          ["Count the cost", "Long campaigns drain any state. Speed matters more than cleverness.", { kind: "contrast", items: ["Quick and rough", "Slow and perfect"] }],
          ["The best victory", "The highest skill is to win without fighting at all.", { kind: "figure", label: "0 battles" }],
        ],
        [
          ["What is the highest form of victory for Sun Tzu?", ["Total destruction", "A long siege", "Winning without fighting", "A surprise attack"], 2],
          ["Which is NOT one of the five factors?", ["Terrain", "Timing", "Wealth", "Discipline"], 2],
        ],
      ),
      chapter(
        "aow-2",
        "Know yourself, know them",
        [
          ["The famous line", "Know the enemy and know yourself, and you need not fear a hundred battles.", { kind: "quote", label: "Chapter 3" }],
          ["Three outcomes", "Know both sides: you win. Know only yourself: you win half the time. Know neither: you lose.", { kind: "steps", items: ["Neither", "Yourself", "Both"] }],
          ["Information is power", "Sun Tzu spent a whole chapter on spies. Good information is cheap compared to a lost war.", { kind: "keyword", label: "Intel" }],
          ["Modern use", "In business, that means honest self-assessment plus real knowledge of customers and competitors.", { kind: "contrast", items: ["Self", "Market"] }],
        ],
        [
          ["If you know yourself but not the enemy, you will...", ["Always win", "Win about half the time", "Always lose", "Never fight"], 1],
          ["Why did Sun Tzu value spies so highly?", ["They were brave", "Good information costs far less than defeat", "They were loyal", "They led troops"], 1],
        ],
      ),
      chapter(
        "aow-3",
        "Be like water",
        [
          ["No fixed shape", "Water takes the shape of its container. An army should adapt to the situation in front of it.", { kind: "idea", label: "Adapt" }],
          ["Strike where they are weak", "Water flows around high ground to low ground. Avoid strength; hit weakness.", { kind: "contrast", items: ["Their strength", "Their gap"] }],
          ["Direct and indirect", "Use ordinary moves to engage and surprising moves to win.", { kind: "cycle", items: ["Engage", "Surprise", "Shift", "Engage"] }],
          ["Momentum", "Like a boulder rolling down a mountain, well-timed force is unstoppable.", { kind: "figure", label: "Timing" }],
        ],
        [
          ["What does 'be like water' mean here?", ["Stay calm", "Adapt to circumstances and flow to weak points", "Move slowly", "Retreat often"], 1],
          ["Ordinary moves engage; surprising moves...", ["Delay", "Win", "Confuse allies", "Cost more"], 1],
        ],
      ),
    ],
  },
  {
    id: "biases",
    kind: "quick",
    title: "Mind Traps",
    author: "Distill Originals",
    topic: "Psychology",
    blurb: "Five thinking shortcuts that quietly steer your decisions.",
    hue: 262,
    chapters: [
      chapter(
        "bias-1",
        "Why brains take shortcuts",
        [
          ["Two speeds", "Your mind runs a fast, automatic mode and a slow, effortful one. Most choices use the fast one.", { kind: "contrast", items: ["Fast: automatic", "Slow: deliberate"] }],
          ["Shortcuts save energy", "Rules of thumb let you decide quickly. Usually they work; sometimes they misfire in predictable ways.", { kind: "keyword", label: "Heuristic" }],
          ["Predictable errors", "Those misfires are called cognitive biases. Knowing their names helps you catch them.", { kind: "list", items: ["Anchoring", "Confirmation", "Availability", "Sunk cost"] }],
        ],
        [
          ["Which mode makes most everyday decisions?", ["The slow, deliberate mode", "The fast, automatic mode", "Neither", "Both equally"], 1],
        ],
      ),
      chapter(
        "bias-2",
        "Anchoring and availability",
        [
          ["Anchoring", "The first number you hear pulls later estimates toward it, even when it is random.", { kind: "figure", label: "$1,000?" }],
          ["Real example", "A 'was $200, now $120' tag makes $120 feel cheap because $200 set the anchor.", { kind: "contrast", items: ["Was $200", "Now $120"] }],
          ["Availability", "We judge how common something is by how easily examples come to mind.", { kind: "keyword", label: "Recall" }],
          ["Why it misleads", "Plane crashes are vivid and widely reported, so flying feels riskier than driving, though it is far safer.", { kind: "contrast", items: ["Feels risky", "Is safer"] }],
          ["Defence", "Before deciding, ask: what number am I anchored to, and is my example typical or just memorable?", { kind: "steps", items: ["Spot anchor", "Check base rate", "Decide"] }],
        ],
        [
          ["A random first number skewing your estimate is called...", ["Availability", "Anchoring", "Sunk cost", "Framing"], 1],
          ["Why does flying feel riskier than driving?", ["It is riskier", "Crashes are vivid and easy to recall", "Planes are newer", "Pilots are unknown"], 1],
        ],
      ),
      chapter(
        "bias-3",
        "Confirmation and sunk cost",
        [
          ["Confirmation bias", "We notice and remember evidence that supports what we already believe, and skim past the rest.", { kind: "keyword", label: "Echo" }],
          ["Seek the opposite", "Ask: what would change my mind? Then look for exactly that.", { kind: "idea", label: "Disconfirm" }],
          ["Sunk cost", "Money or time already spent cannot be recovered, yet it makes us keep going with bad plans.", { kind: "figure", label: "Spent" }],
          ["The fresh-start test", "If you were starting today with nothing invested, would you still choose this? If not, stop.", { kind: "steps", items: ["Forget the past", "Judge the future", "Choose"] }],
        ],
        [
          ["What is the best guard against confirmation bias?", ["Read more of the same", "Actively look for evidence that could prove you wrong", "Trust your gut", "Ask friends who agree"], 1],
          ["The fresh-start test helps with which bias?", ["Anchoring", "Availability", "Sunk cost", "Halo effect"], 2],
        ],
      ),
    ],
  },
  {
    id: "money",
    kind: "course",
    title: "Money Fundamentals",
    author: "Distill Originals",
    topic: "Finance",
    blurb: "Compounding, risk and diversification without the jargon.",
    hue: 152,
    chapters: [
      chapter(
        "mon-1",
        "Compounding",
        [
          ["Interest on interest", "Compounding means your returns earn returns of their own. Growth speeds up over time.", { kind: "cycle", items: ["Invest", "Earn", "Reinvest", "Earn more"] }],
          ["The rule of 72", "Divide 72 by the yearly return to estimate how many years it takes money to double.", { kind: "figure", label: "72 ÷ r" }],
          ["Example", "At 8% a year, money doubles in about 9 years, and roughly quadruples in 18.", { kind: "steps", items: ["$1k", "$2k", "$4k"] }],
          ["Time beats timing", "Starting ten years earlier usually matters more than picking the perfect investment.", { kind: "contrast", items: ["Start early", "Start perfect"] }],
        ],
        [
          ["Using the rule of 72, how long does money take to double at 6%?", ["6 years", "12 years", "18 years", "72 years"], 1, "72 ÷ 6 = 12"],
          ["What makes compounding powerful?", ["High fees", "Returns earning their own returns", "Short holding periods", "Guaranteed gains"], 1],
        ],
      ),
      chapter(
        "mon-2",
        "Risk and diversification",
        [
          ["Risk and return travel together", "Higher expected returns usually come with bigger swings along the way.", { kind: "contrast", items: ["Low risk, low return", "High risk, high return"] }],
          ["Don't bet on one horse", "Spreading money across many investments reduces the damage any single failure can do.", { kind: "list", items: ["Shares", "Bonds", "Cash", "Property"] }],
          ["Index funds", "An index fund buys a whole market in one go, giving broad diversification at low cost.", { kind: "keyword", label: "Index" }],
          ["Fees compound too", "A 1% yearly fee can eat a large slice of returns over decades. Cheap matters.", { kind: "figure", label: "1%" }],
        ],
        [
          ["What does diversification do?", ["Guarantees profit", "Reduces the impact of any single loss", "Removes all risk", "Increases fees"], 1],
          ["Why do small fees matter over decades?", ["They are taxed", "They compound against you", "They disappear", "They are refunded"], 1],
        ],
      ),
    ],
  },
];
