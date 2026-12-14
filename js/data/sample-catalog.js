// ============================================================================
// HATKE E-BOOKS — CATALOG, COLLECTIONS & DEFAULT OFFERS
// ============================================================================

export const COLLECTIONS = [
  {
    id: 'coding',
    badge: 'CODE',
    title: 'Code Without Tears',
    subtitle: 'Visual debugging, DSA patterns & Git cheat zines.',
    accent: '#E23B1D'
  },
  {
    id: 'plans',
    badge: '30-DAY',
    title: '30-Day Sprints',
    subtitle: 'Daily checklists built for hostel & college schedules.',
    accent: '#E23B1D'
  },
  {
    id: 'comics',
    badge: 'ZINE',
    title: 'Desi Indie Comics',
    subtitle: 'Relatable campus humor, freelance strips & story zines.',
    accent: '#FFD13B'
  },
  {
    id: 'growth',
    badge: 'MIND',
    title: 'Focus & Money Hacks',
    subtitle: 'Anti-scroll habits, exam recall & budget playbooks.',
    accent: '#C82E13'
  }
];

export const SAMPLE_COUPONS = [
  {
    id: 'cpn-hatke20',
    code: 'HATKE20',
    discountType: 'percent',
    discountPercent: 20,
    discountValue: 20,
    minOrderInr: 49,
    expiryDate: '',
    usageLimit: null,
    usedCount: 0,
    active: true,
    label: '20% off orders ₹49+'
  },
  {
    id: 'cpn-chai10',
    code: 'CHAI10',
    discountType: 'flat',
    discountPercent: 0,
    discountValue: 10,
    minOrderInr: 29,
    expiryDate: '',
    usageLimit: null,
    usedCount: 0,
    active: true,
    label: 'Flat ₹10 off orders ₹29+'
  }
];

export const SAMPLE_BOOKS = [
  {
    id: 'htk-dsa-chai',
    bookCode: 'HTKDSA01',
    slug: 'dsa-in-chai-breaks',
    title: 'DSA in Chai Breaks',
    subtitle: 'Arrays, trees & sliding windows explained in 10-minute hostel sketches.',
    description:
      'Skip 800-page textbooks. This visual pocket handbook breaks down the 18 most-asked interview patterns using messy hostel whiteboard diagrams, dry-run tables, and zero-fluff Python/JS snippets.',
    category: 'coding',
    tag: 'Best Seller',
    language: 'en',
    editionLang: 'English',
    editionGroup: 'dsa-chai',
    editionTitle: 'DSA in Chai Breaks',
    subjects: ['DSA', 'Placements', 'Visual Guide', 'Python & JS'],
    tags: ['DSA', 'Placements', 'Visual Guide', 'Python & JS'],
    priceInr: 29,
    mrpInr: 79,
    pageCount: 54,
    rating: 4.9,
    reviewCount: 42,
    isFeatured: true,
    status: 'active',
    free: false,
    coverUrl: '',
    coverBg: '#FFF1D6',
    coverLabel: 'DSA CHAI',
    sampleUrl: '',
    fileLink: '',
    createdAt: '2026-11-15T10:00:00.000Z',
    palette: { bg: '#FFF1D6', primary: '#E23B1D', secondary: '#E23B1D', ink: '#181412' },
    samplePages: [
      {
        heading: 'Chapter 1: Why Sliding Window Beats Nested Loops',
        body: [
          'Every beginner writes two nested loops when asked for the maximum sum of k consecutive elements. It works for 10 items and times out at 100,000.',
          'Think of a train window sliding one bogie forward at a time: instead of recounting every passenger inside, you only subtract the person leaving from the back and add the person stepping in at the front.'
        ],
        callout: 'Rule of Thumb: Whenever a question asks for a contiguous subarray or substring of size K, try Sliding Window before touching DP.',
        code: `function maxSubarraySum(arr, k) {\n  let windowSum = 0;\n  for (let i = 0; i < k; i++) windowSum += arr[i];\n  let best = windowSum;\n  for (let right = k; right < arr.length; right++) {\n    windowSum += arr[right] - arr[right - k];\n    best = Math.max(best, windowSum);\n  }\n  return best;\n}`
      },
      {
        heading: 'Quick Pattern Cheat Sheet (Preview)',
        body: [
          '1. Sorted Array + Pair Sum -> Two Pointers (Left & Right squeeze).',
          '2. Shortest Subarray with Constraint -> Expand Right, Shrink Left.',
          '3. Next Greater Element -> Monotonic Decreasing Stack.',
          'In the full 54-page edition, each pattern includes 3 annotated interview problems and complexity proofs.'
        ],
        callout: 'Sample Preview: Page 2 of 54. Unlock the full edition in My Library after checkout.'
      }
    ]
  },
  {
    id: 'htk-placement-30',
    bookCode: 'HTKPLC30',
    slug: '30-day-placement-reset',
    title: 'The 30-Day Placement Reset',
    subtitle: 'A realistic daily tracker for 3rd & final-year students starting late.',
    description:
      'Built for students juggling mid-sems, attendance, and panic. Thirty structured 90-minute daily sprints covering resume teardown, 45 curated coding drills, cold outreach scripts, and HR story framing.',
    category: 'plans',
    tag: 'Popular',
    language: 'en',
    editionLang: 'English',
    editionGroup: 'placement-30',
    editionTitle: 'The 30-Day Placement Reset',
    subjects: ['30-Day Plan', 'Resume', 'Campus Prep'],
    tags: ['30-Day Plan', 'Resume', 'Campus Prep'],
    priceInr: 19,
    mrpInr: 49,
    pageCount: 38,
    rating: 4.8,
    reviewCount: 31,
    isFeatured: true,
    status: 'active',
    free: false,
    coverUrl: '',
    coverBg: '#FFF5E2',
    coverLabel: '30-DAY RESET',
    sampleUrl: '',
    fileLink: '',
    createdAt: '2026-11-18T10:00:00.000Z',
    palette: { bg: '#FFF5E2', primary: '#E23B1D', secondary: '#FFD13B', ink: '#181412' },
    samplePages: [
      {
        heading: 'Day 01: Kill the Two-Page Resume Myth',
        body: [
          'Recruiters skim student resumes for 6 to 8 seconds. If your career objective takes four lines at the top, your best project gets pushed off the fold.',
          'Day 1 Audit: Delete the Objective paragraph, keep single-column typography, and rewrite every bullet using Action + Tool + Measurable Outcome.'
        ],
        callout: 'Day 1 Deliverable: Export a clean 1-page PDF and share it with two seniors for blunt red-pen feedback.'
      },
      {
        heading: 'Week 1 Sprint Map (Sample)',
        body: [
          'Days 1-3: Resume + GitHub README polish (pin 3 real projects with screenshots).',
          'Days 4-7: Arrays, Hashing & Two Pointers (12 problems, 45 mins max per problem before reading hints).'
        ]
      }
    ]
  },
  {
    id: 'htk-babu-comic',
    bookCode: 'HTKBABU9',
    slug: 'babu-bhaiya-freelance-comic',
    title: "Babu Bhaiya's Freelance Survival Comic",
    subtitle: '24 hilarious comic strips on client revisions, ghosting & college gigs.',
    description:
      'An illustrated indie zine following Babu Bhaiya from his first ₹500 logo gig in a noisy hostel room to negotiating retainers without losing his sanity. Plus real invoice & scope-creep templates.',
    category: 'comics',
    tag: '₹9 Pick',
    language: 'bilingual',
    editionLang: 'HI + EN',
    editionGroup: '',
    editionTitle: "Babu Bhaiya's Freelance Survival Comic",
    subjects: ['Comic Zine', 'Freelance', 'Hinglish', 'Under ₹15'],
    tags: ['Comic Zine', 'Freelance', 'Hinglish', 'Under ₹15'],
    priceInr: 9,
    mrpInr: 29,
    pageCount: 28,
    rating: 4.9,
    reviewCount: 58,
    isFeatured: true,
    status: 'active',
    free: false,
    coverUrl: '',
    coverBg: '#FFE8D9',
    coverLabel: 'BABU ZINE',
    sampleUrl: '',
    fileLink: '',
    createdAt: '2026-11-20T10:00:00.000Z',
    palette: { bg: '#FFE8D9', primary: '#E23B1D', secondary: '#C82E13', ink: '#181412' },
    samplePages: [
      {
        heading: 'Strip #01: "Bhaiya bas ek chhota sa change hai..."',
        body: [
          'Panel 1: Client at 11:45 PM — "Design ekdum mast hai, bas colour vermilion se neon gold kar do aur logo 4x bada."',
          'Panel 2: Babu Bhaiya staring at his laptop battery at 4% — "Sir, yeh chhota change nahi, naya janam hai."',
          'Panel 3: Pro Tip Box — Always specify "2 revision rounds included" before sending the first draft!'
        ],
        callout: 'Includes a copy-paste Hinglish/English WhatsApp advance-payment script at the end of the comic.'
      }
    ]
  },
  {
    id: 'htk-focus-hindi',
    bookCode: 'HTKFOC_HI',
    slug: 'focus-mode-anti-scroll-hi',
    title: 'Focus Mode: Anti-Scroll Playbook (Hindi)',
    subtitle: 'Reels aur distractions chhodkar deep study habit banane ki 21-day guide.',
    description:
      'Saral Hindi mein likhi practical guide — dopamine detox ke naam par unrealistic rules nahi, balki hostel aur ghar ke environment ke hisaab se phone friction, Pomodoro tweaks, aur exam recall routines.',
    category: 'growth',
    tag: 'Hindi',
    language: 'hi',
    editionLang: 'Hindi',
    editionGroup: 'focus-mode',
    editionTitle: 'Focus Mode: Anti-Scroll Playbook',
    subjects: ['Hindi Edition', 'Focus', 'Self-Help'],
    tags: ['Hindi Edition', 'Focus', 'Self-Help'],
    priceInr: 15,
    mrpInr: 39,
    pageCount: 36,
    rating: 4.8,
    reviewCount: 27,
    isFeatured: false,
    status: 'active',
    free: false,
    coverUrl: '',
    coverBg: '#F1E9DA',
    coverLabel: 'FOCUS HI',
    sampleUrl: '',
    fileLink: '',
    createdAt: '2026-11-22T10:00:00.000Z',
    palette: { bg: '#F1E9DA', primary: '#C82E13', secondary: '#FFD13B', ink: '#181412' },
    samplePages: [
      {
        heading: 'Adhyay 1: Willpower Nahi, Friction Badhao',
        body: [
          'Jab aap padhne baithte hain aur har 8 minute mein phone utha lete hain, toh problem aapki willpower nahi — aapka environment hai.',
          'Rule #1: Padhai shuru karne se pehle phone ko kamre ke doosre kone mein charger par lagao. 5 second ki doori 80% mindless scrolling rok deti hai.'
        ],
        callout: '21-Day Habit Sheet: Har din bas ek 45-minute phone-free block tick karein — perfection nahi, streak bachani hai.'
      }
    ]
  },
  {
    id: 'htk-focus-en',
    bookCode: 'HTKFOC_EN',
    slug: 'focus-mode-anti-scroll-en',
    title: 'Focus Mode: Anti-Scroll Playbook',
    subtitle: '21-day practical playbook to break short-video loops and study deep.',
    description:
      'English edition of our bestselling anti-distraction playbook. Built around environment friction, 45-minute sprint blocks, and Sunday reset templates for students.',
    category: 'growth',
    tag: 'Focus',
    language: 'en',
    editionLang: 'English',
    editionGroup: 'focus-mode',
    editionTitle: 'Focus Mode: Anti-Scroll Playbook',
    subjects: ['English Edition', 'Focus', 'Study Habits'],
    tags: ['English Edition', 'Focus', 'Study Habits'],
    priceInr: 15,
    mrpInr: 39,
    pageCount: 36,
    rating: 4.7,
    reviewCount: 19,
    isFeatured: false,
    status: 'active',
    free: false,
    coverUrl: '',
    coverBg: '#F1E9DA',
    coverLabel: 'FOCUS EN',
    sampleUrl: '',
    fileLink: '',
    createdAt: '2026-11-23T10:00:00.000Z',
    palette: { bg: '#F1E9DA', primary: '#C82E13', secondary: '#E23B1D', ink: '#181412' },
    samplePages: [
      {
        heading: 'Chapter 1: Friction Beats Willpower',
        body: [
          'You do not have a focus shortage; you have an environment designed to interrupt you every four minutes.',
          'Start with the 3-Meter Rule: keep your phone charging outside arm reach during your first 45-minute study block each morning.'
        ]
      }
    ]
  },
  {
    id: 'htk-git-linux',
    bookCode: 'HTKGIT25',
    slug: 'hostel-git-linux-zine',
    title: "Hostel Night Owl's Git & Linux Zine",
    subtitle: 'Stop panicking over merge conflicts, SSH keys & terminal commands.',
    description:
      'An illustrated reference zine for hackathons and open-source sprints. Covers git rebase vs merge visually, undoing catastrophic commits safely, tmux, grep, and deploying static sites.',
    category: 'coding',
    tag: 'Hackathon',
    language: 'en',
    editionLang: 'English',
    editionGroup: '',
    editionTitle: "Hostel Night Owl's Git & Linux Zine",
    subjects: ['Git', 'Linux', 'Hackathon Kit'],
    tags: ['Git', 'Linux', 'Hackathon Kit'],
    priceInr: 25,
    mrpInr: 59,
    pageCount: 44,
    rating: 4.9,
    reviewCount: 34,
    isFeatured: false,
    status: 'active',
    free: false,
    coverUrl: '',
    coverBg: '#FFF5E2',
    coverLabel: 'GIT ZINE',
    sampleUrl: '',
    fileLink: '',
    createdAt: '2026-11-25T10:00:00.000Z',
    palette: { bg: '#FFF5E2', primary: '#E23B1D', secondary: '#E23B1D', ink: '#181412' },
    samplePages: [
      {
        heading: 'Emergency Card: "I Committed to Main by Mistake!"',
        body: [
          'Breathe. Do not delete the folder. Move your last commit onto a fresh feature branch in two safe commands.'
        ],
        code: `git branch feat/my-fix\ngit reset --hard HEAD~1\ngit switch feat/my-fix`
      }
    ]
  },
  {
    id: 'htk-python-debug',
    bookCode: 'HTKPY35',
    slug: 'python-debugging-field-guide',
    title: 'Python Debugging Field Guide',
    subtitle: 'Decode tracebacks, async traps, mutable defaults & subtle bugs fast.',
    description:
      'Learn how experienced engineers read Python stack traces from bottom to top, squash mutable default argument traps, and profile slow scripts in under 15 minutes.',
    category: 'coding',
    tag: 'Field Guide',
    language: 'en',
    editionLang: 'English',
    editionGroup: '',
    editionTitle: 'Python Debugging Field Guide',
    subjects: ['Python', 'Debugging', 'Clean Code'],
    tags: ['Python', 'Debugging', 'Clean Code'],
    priceInr: 35,
    mrpInr: 89,
    pageCount: 62,
    rating: 4.8,
    reviewCount: 22,
    isFeatured: false,
    status: 'active',
    free: false,
    coverUrl: '',
    coverBg: '#FFF7CC',
    coverLabel: 'PYTHON',
    sampleUrl: '',
    fileLink: '',
    createdAt: '2026-11-28T10:00:00.000Z',
    palette: { bg: '#FFF7CC', primary: '#181412', secondary: '#E23B1D', ink: '#181412' },
    samplePages: [
      {
        heading: 'Bug #04: The Ghost List in Default Arguments',
        body: [
          'Why does calling add_tag("dsa") twice share items across completely separate calls? Because Python evaluates default argument values once at function definition time, not on each call.'
        ],
        code: `def add_tag(tag, bucket=None):\n    if bucket is None:\n        bucket = []\n    bucket.append(tag)\n    return bucket`
      }
    ]
  },
  {
    id: 'htk-exam-hindi',
    bookCode: 'HTKEXM12',
    slug: 'exam-week-mind-maps-hi',
    title: 'Exam Week Recall: Mind Maps (Hindi)',
    subtitle: 'Last-minute revision ko rattne se smart active-recall mein badlo.',
    description:
      '7-day exam rescue blueprint in simple Hindi. Blurting method, 1-page mind-map layouts, aur viva confidence checklist — bina all-nighter burnout ke.',
    category: 'plans',
    tag: 'Exam Rescue',
    language: 'hi',
    editionLang: 'Hindi',
    editionGroup: '',
    editionTitle: 'Exam Week Recall: Mind Maps (Hindi)',
    subjects: ['Hindi Edition', 'Exams', 'Mind Maps'],
    tags: ['Hindi Edition', 'Exams', 'Mind Maps'],
    priceInr: 12,
    mrpInr: 35,
    pageCount: 30,
    rating: 4.9,
    reviewCount: 41,
    isFeatured: false,
    status: 'active',
    free: false,
    coverUrl: '',
    coverBg: '#FFF5E2',
    coverLabel: 'EXAM HI',
    sampleUrl: '',
    fileLink: '',
    createdAt: '2026-12-01T10:00:00.000Z',
    palette: { bg: '#FFF5E2', primary: '#E23B1D', secondary: '#E23B1D', ink: '#181412' },
    samplePages: [
      {
        heading: 'The 15-Minute Blurt Method',
        body: [
          'Notes ko baar-baar padhne se sirf familiarity lagti hai, memory nahi banti. Book band karke ek blank page par jitna yaad aaye likho, phir red pen se gaps fill karo.'
        ]
      }
    ]
  }
];

export const SAMPLE_REVIEWS = [
  {
    id: 'rev-1',
    bookId: 'htk-dsa-chai',
    bookTitle: 'DSA in Chai Breaks',
    reviewerName: 'Rohan M. (3rd Yr CSE, Pune)',
    rating: 5,
    comment: 'Finally understood monotonic stacks and sliding window without falling asleep. Worth way more than ₹29.',
    isVerified: true,
    isVisible: true,
    createdAt: '2026-12-04'
  },
  {
    id: 'rev-2',
    bookId: 'htk-babu-comic',
    bookTitle: "Babu Bhaiya's Freelance Survival Comic",
    reviewerName: 'Ananya K. (Design Undergrad)',
    rating: 5,
    comment: 'Sent the advance-payment WhatsApp script from page 22 to my first client and actually got paid upfront!',
    isVerified: true,
    isVisible: true,
    createdAt: '2026-12-08'
  },
  {
    id: 'rev-3',
    bookId: 'htk-focus-hindi',
    bookTitle: 'Focus Mode: Anti-Scroll Playbook (Hindi)',
    reviewerName: 'Vikram S. (B.Tech Hostel)',
    rating: 5,
    comment: 'Simple Hindi mein practical advice hai, koi lecturebaazi nahi. 3-book bundle mein liya tha.',
    isVerified: true,
    isVisible: true,
    createdAt: '2026-12-10'
  }
];
