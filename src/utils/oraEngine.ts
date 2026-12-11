import type {
  Book,
  Course,
  Loan,
  ReadingCategory,
  ReadingCollection,
  SeatTimeSlot,
  Student,
  UserRole,
} from '../types/domain';
import type { OraBookCard, OraLanguage, OraPendingAction } from '../types/ora';

export type OraIntent =
  | 'FOLLOW_UP_AVAILABILITY'
  | 'RESERVE_BOOK'
  | 'RESERVATION_STATUS'
  | 'BOOK_SEAT'
  | 'STUDY_SPACE'
  | 'FINES_LOANS'
  | 'DRAFT_COLLECTION'
  | 'READING_COLLECTION'
  | 'BOOK_RECOMMENDATION'
  | 'BOOK_SEARCH'
  | 'POLICY_HOURS'
  | 'ADMIN_ANALYTICS'
  | 'GENERAL';

const MARATHI_MARKERS = [
  'माझे',
  'माझी',
  'माझा',
  'पुस्तके',
  'पुस्तक',
  'आहे',
  'आहेत',
  'किती',
  'द्या',
  'शोधा',
  'करा',
  'वेळ',
  'दंड',
  'ग्रंथालय',
  'कोणते',
  'उपलब्ध',
  'आरक्षण',
  'marathi',
];

const HINDI_MARKERS = [
  'मेरा',
  'मेरी',
  'मेरे',
  'किताब',
  'किताबें',
  'पुस्तकें',
  'कौन',
  'कितना',
  'बताओ',
  'दिखाओ',
  'खोजो',
  'जुर्माना',
  'सीट',
  'पुस्तकालय',
  'है',
  'हैं',
  'कहाँ',
  'कब',
  'hindi',
  'namaste',
];

const KANNADA_MARKERS = ['kannada', 'namaskara', 'pustaka'];

export function detectOraLanguage(text: string, preferred?: OraLanguage): OraLanguage {
  const trimmed = text.trim();
  if (!trimmed) return preferred || 'en';

  // Kannada Unicode block
  if (/[\u0C80-\u0CFF]/.test(trimmed)) {
    return 'kn';
  }

  // Devanagari Unicode block — distinguish Marathi vs Hindi
  if (/[\u0900-\u097F]/.test(trimmed)) {
    const marathiScore = MARATHI_MARKERS.reduce(
      (score, token) => score + (trimmed.includes(token) ? 1 : 0),
      0
    );
    const hindiScore = HINDI_MARKERS.reduce(
      (score, token) => score + (trimmed.includes(token) ? 1 : 0),
      0
    );
    if (marathiScore > hindiScore && marathiScore >= 1) return 'mr';
    return 'hi';
  }

  const lower = trimmed.toLowerCase();
  if (KANNADA_MARKERS.some((k) => lower.includes(k))) return 'kn';
  if (lower.includes('marathi') || lower.includes('मराठी')) return 'mr';
  if (lower.includes('hindi') || lower.includes('हिन्दी') || lower.includes('namaste')) return 'hi';

  return preferred || 'en';
}

const STOP_WORDS = new Set([
  'find',
  'me',
  'show',
  'get',
  'list',
  'some',
  'any',
  'all',
  'the',
  'a',
  'an',
  'on',
  'for',
  'about',
  'of',
  'in',
  'to',
  'from',
  'with',
  'my',
  'our',
  'are',
  'is',
  'do',
  'i',
  'have',
  'can',
  'you',
  'please',
  'books',
  'book',
  'five',
  'three',
  'recommend',
  'recommended',
  'suggest',
  'available',
  'reference',
  'beginner',
  'friendly',
  'advanced',
  'learning',
  'explain',
  'related',
  'which',
  'what',
  'where',
  'how',
  'many',
  'library',
  'catalogue',
  'catalog',
  'reserve',
  'this',
  'these',
  'those',
  'them',
  'create',
  'reading',
  'collection',
  'collections',
  'syllabus',
  'semester',
  'sem',
  'course',
  'courses',
  'supplementary',
]);

const ACADEMIC_SYNONYMS: Record<string, string[]> = {
  oops: ['object oriented', 'object-oriented', 'java', 'programming', 'software', 'computer science'],
  oop: ['object oriented', 'object-oriented', 'java', 'programming', 'computer science'],
  dsa: ['algorithms', 'data structures', 'cormen', 'computer science'],
  dbms: ['database', 'data-intensive', 'sql', 'storage', 'computer science'],
  os: ['operating systems', 'ostep', 'three easy pieces', 'computer science'],
  ml: ['machine learning', 'artificial intelligence', 'statistics', 'data'],
  ai: ['artificial intelligence', 'machine learning', 'algorithms', 'computer science'],
  python: ['programming', 'algorithms', 'computer science', 'data'],
  java: ['programming', 'object', 'software', 'computer science'],
  law: ['constitutional', 'jurisprudence', 'indian polity', 'law'],
  physics: ['quantum', 'mechanics', 'physics'],
  economics: ['microeconomic', 'indian market', 'commerce', 'economics'],
  architecture: ['architecture', 'urban', 'spatial', 'design'],
  history: ['history', 'india', 'civilization', 'modern'],
  math: ['mathematics', 'discrete', 'algebraic', 'calculus'],
  maths: ['mathematics', 'discrete', 'algebraic'],
};

export function detectOraIntent(
  message: string,
  role: UserRole,
  hasPriorBooks = false
): OraIntent {
  const lower = message.toLowerCase();

  // Follow-up referring to previous book results
  if (
    hasPriorBooks &&
    /\b(these|those|them|this book|any of them|which of these|first one|second one)\b/.test(lower) &&
    /(available|avail|copy|copies|shelf|where|location|reserve|waitlist)/.test(lower)
  ) {
    if (/(reserve|waitlist|hold)/.test(lower) && role === 'STUDENT') {
      return 'RESERVE_BOOK';
    }
    return 'FOLLOW_UP_AVAILABILITY';
  }

  // Faculty creating or drafting a reading collection
  if (
    role === 'FACULTY' &&
    /(create|draft|prepare|build|make|propose|organize).*(reading list|reading collection|collection|syllabus list)/.test(
      lower
    )
  ) {
    return 'DRAFT_COLLECTION';
  }

  // Admin analytics & reports
  if (
    role === 'ADMIN' &&
    /(most borrowed|least borrowed|department|highest borrowing|overdue rate|pending fine|fine collection|summarize|monthly|trend|underutilized|analytics|report|maintenance|inventory|usage|compare|peak)/.test(
      lower
    )
  ) {
    return 'ADMIN_ANALYTICS';
  }

  // Student booking a seat vs checking occupancy
  if (
    role === 'STUDENT' &&
    /(book|reserve).*(seat|desk|carrel|table|slot|study space)/.test(lower)
  ) {
    return 'BOOK_SEAT';
  }

  if (
    /(seat|seats|occupancy|floor|quiet|crowded|study space|reading hall|carrel|zone|खाली सीट|सीट|आसन)/.test(
      lower
    )
  ) {
    return 'STUDY_SPACE';
  }

  // Student reserving a book
  if (
    role === 'STUDENT' &&
    /(reserve|join waitlist|waitlist|hold).*(book|copy|this|it|algorithms|data|operating|quantum|law|architecture|database|mathematics)/.test(
      lower
    )
  ) {
    return 'RESERVE_BOOK';
  }

  // Reservations & queue status
  if (/(reservation|reservations|queue position|waiting for|waitlist|pickup|आरक्षण)/.test(lower)) {
    return 'RESERVATION_STATUS';
  }

  // Fines, loans, return dates
  if (
    /(fine|fines|overdue|due date|return date|days.*due|borrowed|my books|loan|loans|late|penalty|जुर्माना|दंड|ಬಾಕಿ)/.test(
      lower
    )
  ) {
    return 'FINES_LOANS';
  }

  // Course-based reading collections
  if (
    /(reading list|reading collection|reading collections|course list|semester \d|sem \d|syllabus|required reading|incomplete.*collection|missing.*reference)/.test(
      lower
    )
  ) {
    return 'READING_COLLECTION';
  }

  // Policy & opening hours
  if (
    /(opening hours|timing|timings|open|close|holiday|policy|policies|borrow limit|how many books can i borrow|grace period|renewal|वेळ|समय|ಸಮಯ)/.test(
      lower
    )
  ) {
    return 'POLICY_HOURS';
  }

  // Recommendations
  if (/(recommend|suggest|best book|beginner|continue learning|for my course|learn )/.test(lower)) {
    return 'BOOK_RECOMMENDATION';
  }

  // General book search / discovery
  if (
    /(find|search|show|where can i find|shelf|location|books on|books about|books for|textbook|reference book|isbn|author|किताब|पुस्तक|ಪುಸ್ತಕ)/.test(
      lower
    )
  ) {
    return 'BOOK_SEARCH';
  }

  if (role === 'ADMIN') return 'ADMIN_ANALYTICS';
  if (role === 'FACULTY') return 'READING_COLLECTION';
  return 'GENERAL';
}

export function extractSearchTerms(query: string): string[] {
  const cleaned = query
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));

  const expanded = new Set<string>(cleaned);
  for (const term of cleaned) {
    const syns = ACADEMIC_SYNONYMS[term];
    if (syns) {
      syns.forEach((s) => expanded.add(s));
    }
  }
  return Array.from(expanded);
}

export function primaryShelfForBook(book: Book): string {
  const firstCopy = book.copies?.find((c) => c.status === 'AVAILABLE') || book.copies?.[0];
  return firstCopy?.shelfLocation || 'Central Stacks — Ask Circulation Desk';
}

export function toOraBookCard(
  book: Book,
  extra?: { reason?: string; recommendationCategory?: string }
): OraBookCard {
  return {
    bookId: book.id,
    title: book.title,
    author: book.author,
    category: book.category,
    isbn: book.isbn,
    publicationYear: book.publicationYear,
    publisher: book.publisher,
    coverImageUrl: book.coverImageUrl,
    totalCopies: book.totalCopies,
    availableCopies: book.availableCopies,
    waitingQueueCount: book.waitingQueueCount,
    shelfLocation: primaryShelfForBook(book),
    reason: extra?.reason,
    recommendationCategory: extra?.recommendationCategory,
    canReserve: book.availableCopies === 0,
  };
}

export function searchCatalogForOra(
  books: Book[],
  query: string,
  previousBookIds: string[] = [],
  limit = 5
): { matches: OraBookCard[]; usedPreviousContext: boolean } {
  const lower = query.toLowerCase();
  const isReferential =
    previousBookIds.length > 0 &&
    /\b(these|those|them|this|previous|above)\b/.test(lower);

  if (isReferential) {
    const prevBooks = previousBookIds
      .map((id) => books.find((b) => b.id === id))
      .filter((b): b is Book => Boolean(b));
    const wantsAvailableOnly = /\bavailable\b/.test(lower);
    const filtered = wantsAvailableOnly
      ? prevBooks.filter((b) => b.availableCopies > 0)
      : prevBooks;
    return {
      matches: (filtered.length > 0 ? filtered : prevBooks).slice(0, limit).map((b) => toOraBookCard(b)),
      usedPreviousContext: true,
    };
  }

  const terms = extractSearchTerms(query);
  if (terms.length === 0) {
    return {
      matches: books.slice(0, limit).map((b) => toOraBookCard(b)),
      usedPreviousContext: false,
    };
  }

  const scored = books
    .map((book) => {
      const haystack = `${book.title} ${book.author} ${book.category} ${book.isbn} ${book.description} ${book.publisher}`.toLowerCase();
      let score = 0;
      for (const term of terms) {
        if (book.title.toLowerCase().includes(term)) score += 5;
        else if (book.category.toLowerCase().includes(term)) score += 4;
        else if (book.author.toLowerCase().includes(term)) score += 3;
        else if (haystack.includes(term)) score += 2;
      }
      if (book.availableCopies > 0 && score > 0) score += 0.5;
      return { book, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || b.book.availableCopies - a.book.availableCopies);

  return {
    matches: scored.slice(0, limit).map((entry) => toOraBookCard(entry.book)),
    usedPreviousContext: false,
  };
}

export function buildPersonalizedRecommendations(params: {
  student?: Student | null;
  books: Book[];
  studentLoans: Loan[];
  publishedCollections: ReadingCollection[];
  personalizedEnabled: boolean;
  query?: string;
}): OraBookCard[] {
  const { student, books, studentLoans, publishedCollections, personalizedEnabled, query = '' } = params;
  const results: OraBookCard[] = [];
  const seen = new Set<string>();

  const pushBook = (book: Book, recommendationCategory: string, reason: string) => {
    if (seen.has(book.id)) return;
    seen.add(book.id);
    results.push(toOraBookCard(book, { recommendationCategory, reason }));
  };

  // If query targets a specific topic, prioritize matching catalog books first
  const queryTerms = extractSearchTerms(query);
  if (queryTerms.length > 0) {
    const { matches } = searchCatalogForOra(books, query, [], 3);
    for (const card of matches) {
      const book = books.find((b) => b.id === card.bookId);
      if (book) {
        const isBeginner = /beginner|intro|foundation|easy|principle/i.test(
          `${query} ${book.title} ${book.description}`
        );
        pushBook(
          book,
          isBeginner ? 'Beginner-friendly books' : 'Advanced reference books',
          `Matches your topic interest in ${book.category} from the READORA catalog (${book.availableCopies}/${book.totalCopies} available).`
        );
      }
    }
  }

  if (!personalizedEnabled || !student) {
    // Privacy-respecting non-personalized mode: strictly general catalog popularity & availability
    const generalBooks = [...books].sort(
      (a, b) => b.availableCopies - a.availableCopies || b.issuedCopies - a.issuedCopies
    );
    for (const book of generalBooks) {
      if (results.length >= 4) break;
      pushBook(
        book,
        'Popular among students',
        'Suggested from general READORA catalog holdings (personalized recommendations are turned off).'
      );
    }
    return results.slice(0, 5);
  }

  // 1. Recommended for your course (from published collections matching department/semester)
  const deptCollections = publishedCollections.filter(
    (c) =>
      c.departmentName.toLowerCase() === student.department.toLowerCase() ||
      c.semester === student.semester
  );
  for (const col of deptCollections) {
    for (const item of col.items) {
      const book = books.find((b) => b.id === item.bookId);
      if (book && results.length < 5) {
        pushBook(
          book,
          'Recommended for your course',
          `Included in ${col.courseCode} (${col.courseTitle}, Semester ${col.semester}) curated by ${col.facultyName}.`
        );
      }
    }
  }

  // 2. Related to previous borrowing / Continue learning
  const borrowedBookIds = new Set(studentLoans.map((l) => l.bookId));
  const borrowedCategories = new Set(
    studentLoans
      .map((l) => books.find((b) => b.id === l.bookId)?.category)
      .filter((c): c is string => Boolean(c))
  );

  for (const book of books) {
    if (results.length >= 5) break;
    if (!borrowedBookIds.has(book.id) && borrowedCategories.has(book.category)) {
      pushBook(
        book,
        'Related to your previous borrowing',
        `Builds on your recent ${book.category} reading history with ${book.availableCopies} copy/copies on shelf.`
      );
    }
  }

  // 3. Popular among students
  const popular = [...books].sort(
    (a, b) => b.issuedCopies + b.waitingQueueCount - (a.issuedCopies + a.waitingQueueCount)
  );
  for (const book of popular) {
    if (results.length >= 5) break;
    pushBook(
      book,
      'Popular among students',
      `Frequently circulated across ${student.department} and allied programmes.`
    );
  }

  return results.slice(0, 5);
}

export function extractTimeSlotFromText(
  message: string,
  slots: SeatTimeSlot[]
): SeatTimeSlot | null {
  const lower = message.toLowerCase();
  // Match hour like "10 am", "10:00", "2 pm", "14:00"
  const match = lower.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/);
  if (!match) return null;
  let hour = Number(match[1]);
  const meridiem = match[3];
  if (meridiem === 'pm' && hour < 12) hour += 12;
  if (meridiem === 'am' && hour === 12) hour = 0;
  const hh = String(hour).padStart(2, '0');
  const direct = slots.find((s) => s.startTime.startsWith(`${hh}:`));
  return direct || null;
}

export function extractFloorHint(message: string): number | null {
  const lower = message.toLowerCase();
  if (/ground\s*floor|floor\s*0|first\s*level\s*0/.test(lower)) return 0;
  if (/first\s*floor|1st\s*floor|floor\s*1/.test(lower)) return 1;
  if (/second\s*floor|2nd\s*floor|floor\s*2/.test(lower)) return 2;
  if (/third\s*floor|3rd\s*floor|floor\s*3/.test(lower)) return 3;
  return null;
}

export function buildFacultyCollectionDraft(params: {
  message: string;
  assignedCourses: Course[];
  books: Book[];
}): Extract<OraPendingAction, { type: 'CREATE_READING_COLLECTION' }> | null {
  const { message, assignedCourses, books } = params;
  if (assignedCourses.length === 0 || books.length === 0) return null;

  const lower = message.toLowerCase();
  const matchedCourse =
    assignedCourses.find(
      (c) =>
        lower.includes(c.code.toLowerCase()) ||
        lower.includes(c.title.toLowerCase()) ||
        extractSearchTerms(message).some((t) => c.title.toLowerCase().includes(t))
    ) || assignedCourses[0];

  const { matches } = searchCatalogForOra(books, `${message} ${matchedCourse.title}`, [], 4);
  const selected = matches.length > 0 ? matches : books.slice(0, 3).map((b) => toOraBookCard(b));

  const categories: ReadingCategory[] = [
    'REQUIRED_READING',
    'RECOMMENDED_READING',
    'REFERENCE_MATERIAL',
    'ADDITIONAL_READING',
  ];

  const subjectLabel = message
    .replace(/^(create|draft|prepare|build|make|propose)\s+(a\s+)?(reading\s+)?(list|collection)\s*(for)?\s*/i, '')
    .replace(/[.?!]+$/, '')
    .trim();
  const cleanTitle =
    subjectLabel.length >= 4
      ? `${subjectLabel.slice(0, 56)} — Reading Collection`
      : `${matchedCourse.title} Curated Reading List`;

  return {
    type: 'CREATE_READING_COLLECTION',
    summary: `Save proposed collection "${cleanTitle}" for ${matchedCourse.code} (${matchedCourse.title}, Sem ${matchedCourse.semester}) with ${selected.length} catalog book(s).`,
    title: cleanTitle,
    courseId: matchedCourse.id,
    courseCode: matchedCourse.code,
    courseTitle: matchedCourse.title,
    subjectName: subjectLabel.length >= 3 ? subjectLabel.slice(0, 60) : matchedCourse.title,
    semester: matchedCourse.semester,
    academicYear: matchedCourse.academicYear,
    description: `Faculty-curated reading collection drafted with ORA from verified READORA holdings for ${matchedCourse.code} (${matchedCourse.title}).`,
    publishImmediately: false,
    books: selected.map((card, idx) => ({
      bookId: card.bookId,
      bookTitle: card.title,
      category: categories[idx % categories.length],
      facultyNotes:
        idx === 0
          ? 'Core syllabus reference verified in central library stacks.'
          : 'Recommended supplementary reading aligned with semester coursework.',
    })),
  };
}

export function getDefaultPromptsForRole(role: UserRole, language: OraLanguage = 'en'): string[] {
  if (language === 'hi') {
    if (role === 'ADMIN') {
      return [
        'इस महीने का लाइब्रेरी सारांश दिखाएं',
        'किस विभाग ने सबसे अधिक किताबें उधार ली हैं?',
        'वर्तमान सीट ऑक्यूपेंसी और बकाया जुर्माना बताएं',
      ];
    }
    if (role === 'FACULTY') {
      return [
        'मेरे पाठ्यक्रमों के लिए उपलब्ध संदर्भ पुस्तकें दिखाएं',
        'Database Management Systems के लिए रीडिंग लिस्ट ड्राफ्ट करें',
        'मेरी कौन सी रीडिंग कलेक्शन ड्राफ्ट स्थिति में हैं?',
      ];
    }
    return [
      'Data Structures के लिए कौन सी किताबें उपलब्ध हैं?',
      'मेरी उधार ली गई किताबों की वापसी तारीख और जुर्माना बताएं',
      'कौन सा फ्लोर सबसे शांत और खाली है?',
    ];
  }

  if (language === 'kn') {
    if (role === 'STUDENT') {
      return [
        'Data Structures ಗೆ ಯಾವ ಪುಸ್ತಕಗಳು ಲಭ್ಯವಿವೆ?',
        'ನನ್ನ ಬಾಕಿ ದಂಡ ಮತ್ತು ಪುಸ್ತಕ ಹಿಂತಿರುಗಿಸುವ ದಿನಾಂಕ ತಿಳಿಸಿ',
        'ಯಾವ ಮಹಡಿಯಲ್ಲಿ ಹೆಚ್ಚು ಸೀಟುಗಳು ಖಾಲಿ ಇವೆ?',
      ];
    }
  }

  if (language === 'mr') {
    if (role === 'STUDENT') {
      return [
        'Data Structures साठी कोणती पुस्तके उपलब्ध आहेत?',
        'माझा प्रलंबित दंड आणि पुस्तक परत करण्याची तारीख सांगा',
        'कोणत्या मजल्यावर अधिक जागा उपलब्ध आहेत?',
      ];
    }
  }

  if (role === 'ADMIN') {
    return [
      "Summarize this month's library activity.",
      'Which department has the highest borrowing activity?',
      'Show current library occupancy and pending INR fines.',
      'Which books were borrowed most this month?',
    ];
  }

  if (role === 'FACULTY') {
    return [
      'Create a reading list for Object Oriented Programming.',
      'Find reference books for Database Management Systems.',
      'Which of my courses have incomplete reading collections?',
      'Show available books for Semester 3.',
    ];
  }

  return [
    'Which books are available for Data Structures?',
    'How many days do I have before my books are due?',
    'Which floor has more available quiet seats?',
    'Recommend books for my course and semester.',
  ];
}
