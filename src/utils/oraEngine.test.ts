import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFacultyCollectionDraft,
  buildPersonalizedRecommendations,
  detectOraIntent,
  detectOraLanguage,
  extractFloorHint,
  extractTimeSlotFromText,
  searchCatalogForOra,
} from './oraEngine.ts';
import {
  INITIAL_BOOKS,
  INITIAL_COPIES,
  INITIAL_COURSES,
  INITIAL_LOANS,
  INITIAL_READING_COLLECTIONS,
  INITIAL_STUDENTS,
  SEAT_TIME_SLOTS,
} from '../services/demo/demoSeed.ts';
import type { Book } from '../types/domain.ts';

function hydrateSampleBooks(): Book[] {
  return INITIAL_BOOKS.map((b) => {
    const copies = INITIAL_COPIES.filter((c) => c.bookId === b.id);
    const availableCopies = copies.filter((c) => c.status === 'AVAILABLE').length;
    const issuedCopies = copies.filter((c) => c.status === 'ISSUED').length;
    return {
      ...b,
      totalCopies: copies.length,
      availableCopies,
      issuedCopies,
      waitingQueueCount: availableCopies === 0 ? 1 : 0,
      copies,
    };
  });
}

test('detectOraLanguage identifies English, Hindi, Kannada, and Marathi accurately', () => {
  assert.equal(detectOraLanguage('Which books are available for Data Structures?'), 'en');
  assert.equal(detectOraLanguage('मेरी उधार ली गई किताबें और जुर्माना बताओ'), 'hi');
  assert.equal(detectOraLanguage('ನನ್ನ ಬಾಕಿ ದಂಡ ಮತ್ತು ಪುಸ್ತಕಗಳು ತಿಳಿಸಿ'), 'kn');
  assert.equal(detectOraLanguage('माझी पुस्तके आणि ग्रंथालय वेळ किती आहे?'), 'mr');
});

test('detectOraIntent routes role-specific intents and follow-up pronouns correctly', () => {
  assert.equal(detectOraIntent('Which of these are available?', 'STUDENT', true), 'FOLLOW_UP_AVAILABILITY');
  assert.equal(detectOraIntent('Reserve this book for me', 'STUDENT', true), 'RESERVE_BOOK');
  assert.equal(
    detectOraIntent('Create a reading list for Object Oriented Programming', 'FACULTY', false),
    'DRAFT_COLLECTION'
  );
  assert.equal(
    detectOraIntent('Which department has the highest borrowing activity?', 'ADMIN', false),
    'ADMIN_ANALYTICS'
  );
  assert.equal(
    detectOraIntent('Find a quiet section on the second floor', 'STUDENT', false),
    'STUDY_SPACE'
  );
  assert.equal(
    detectOraIntent('Calculate my current overdue fine in rupees', 'STUDENT', false),
    'FINES_LOANS'
  );
});

test('searchCatalogForOra resolves academic acronyms and conversation follow-ups from real books', () => {
  const books = hydrateSampleBooks();
  const dbms = searchCatalogForOra(books, 'Find reference books for DBMS');
  assert.ok(dbms.matches.length > 0);
  assert.equal(dbms.usedPreviousContext, false);
  assert.ok(
    dbms.matches.some((m) => m.title.toLowerCase().includes('data-intensive')),
    'Expected Designing Data-Intensive Applications to match DBMS'
  );

  // Follow-up pronoun check ("Which of these are available?")
  const prevIds = books.slice(0, 4).map((b) => b.id);
  const followUp = searchCatalogForOra(books, 'Which of these are available?', prevIds);
  assert.equal(followUp.usedPreviousContext, true);
  assert.ok(followUp.matches.every((m) => prevIds.includes(m.bookId)));
  assert.ok(followUp.matches.every((m) => m.availableCopies > 0));
});

test('buildPersonalizedRecommendations uses real holdings and respects privacy opt-out toggle', () => {
  const books = hydrateSampleBooks();
  const student = INITIAL_STUDENTS[0];
  const studentLoans = INITIAL_LOANS.filter((l) => l.studentInternalId === student.id);
  const published = INITIAL_READING_COLLECTIONS.filter((c) => c.status === 'PUBLISHED');

  const personalized = buildPersonalizedRecommendations({
    student,
    books,
    studentLoans,
    publishedCollections: published,
    personalizedEnabled: true,
  });
  assert.ok(personalized.length >= 3);
  assert.ok(
    personalized.some((r) => r.recommendationCategory === 'Recommended for your course'),
    'Personalized mode should include course-based recommendations'
  );

  const nonPersonalized = buildPersonalizedRecommendations({
    student,
    books,
    studentLoans,
    publishedCollections: published,
    personalizedEnabled: false,
  });
  assert.ok(nonPersonalized.length >= 3);
  assert.ok(
    nonPersonalized.every((r) => r.recommendationCategory === 'Popular among students'),
    'Opted-out mode must not use student course/loan history'
  );
});

test('extractTimeSlotFromText and extractFloorHint parse natural study space queries', () => {
  const slot = extractTimeSlotFromText('Find a seat between 10 AM and 12 PM', SEAT_TIME_SLOTS);
  assert.ok(slot);
  assert.equal(slot.startTime, '10:00');
  assert.equal(extractFloorHint('Show available seats on the second floor'), 2);
  assert.equal(extractFloorHint('Ground floor reading hall'), 0);
});

test('buildFacultyCollectionDraft proposes only verified catalog books for assigned faculty courses', () => {
  const books = hydrateSampleBooks();
  const assigned = INITIAL_COURSES.filter((c) => c.assignedFacultyId === 'fac-01');
  const draft = buildFacultyCollectionDraft({
    message: 'Create a reading list for Data Structures',
    assignedCourses: assigned,
    books,
  });
  assert.ok(draft);
  assert.equal(draft.type, 'CREATE_READING_COLLECTION');
  assert.equal(draft.publishImmediately, false);
  assert.ok(draft.books.length > 0);
  const validIds = new Set(books.map((b) => b.id));
  assert.ok(draft.books.every((b) => validIds.has(b.bookId)));
});
