import type { AuthUser, ReadingCollection, StudySeat } from '../types/domain';
import type {
  OraAssistantStatus,
  OraBookCard,
  OraChatRequest,
  OraChatResponse,
  OraConfirmActionRequest,
  OraConfirmActionResponse,
  OraConversation,
  OraConversationSummary,
  OraGroundingSourceType,
  OraMessage,
  OraMessageType,
  OraPendingAction,
  OraSeatCard,
  OraSourceReference,
} from '../types/ora';
import { ApiClientError } from './apiClient';
import { demoEngine } from './demo/demoEngine';
import { SEAT_TIME_SLOTS } from './demo/demoSeed';
import {
  calculateRemainingDays,
  formatCurrency,
  formatDate,
  formatTime12h,
  getTodayIstIso,
} from '../utils/libraryRules';
import {
  buildFacultyCollectionDraft,
  buildPersonalizedRecommendations,
  detectOraIntent,
  detectOraLanguage,
  extractFloorHint,
  extractTimeSlotFromText,
  searchCatalogForOra,
  toOraBookCard,
  type OraIntent,
} from '../utils/oraEngine';

function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function summarizeConversationTitle(message: string): string {
  const cleaned = message.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= 44) return cleaned || 'New Conversation';
  return `${cleaned.slice(0, 41)}...`;
}

function toOraSeatCard(
  seat: StudySeat,
  slot?: { label: string; startTime: string; endTime: string },
  bookingDate?: string
): OraSeatCard {
  return {
    seatId: seat.id,
    seatCode: seat.seatCode,
    buildingName: seat.buildingName,
    floor: seat.floor,
    zone: seat.zone,
    isQuietZone: seat.isQuietZone,
    hasPowerOutlet: seat.hasPowerOutlet,
    status: seat.status,
    slotLabel: slot?.label,
    bookingDate,
    startTime: slot?.startTime,
    endTime: slot?.endTime,
  };
}

interface GroundedPayload {
  messageType: OraMessageType;
  defaultGroundingType: OraGroundingSourceType;
  sources: OraSourceReference[];
  bookCards?: OraBookCard[];
  seatCards?: OraSeatCard[];
  pendingAction?: OraPendingAction;
  contextObject: Record<string, unknown>;
}

/**
 * Isolated Demo-Mode ORA Orchestrator.
 * - Enforces strict authenticated user and role boundaries via demoEngine.getMe().
 * - Keeps conversations strictly isolated per authenticated user ID in memory (never localStorage).
 * - Gathers live grounded READORA context and calls the server-side Gemini endpoint (/api/ora/generate).
 * - Never fabricates availability, fines, bookings, reservations, or AI replies on provider errors.
 */
class OraDemoOrchestrator {
  // Strictly isolated per authenticated user ID (cleared automatically if needed)
  private readonly conversationsByUser = new Map<string, OraConversation[]>();

  private async requireAuthenticatedUser(): Promise<AuthUser> {
    const user = await demoEngine.getMe();
    if (!user) {
      throw new ApiClientError({
        status: 401,
        code: 'UNAUTHENTICATED',
        message: 'Please sign in to READORA to use ORA.',
      });
    }
    return user;
  }

  private getUserConversations(userId: string): OraConversation[] {
    const existing = this.conversationsByUser.get(userId);
    if (existing) return existing;
    const fresh: OraConversation[] = [];
    this.conversationsByUser.set(userId, fresh);
    return fresh;
  }

  async getStatus(): Promise<OraAssistantStatus> {
    try {
      const response = await fetch('/api/ora/health', {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) {
        return {
          available: false,
          provider: 'gemini',
          timestampIst: new Date().toISOString(),
          message: `ORA gateway returned HTTP ${response.status}.`,
        };
      }
      const data = (await response.json()) as OraAssistantStatus;
      return {
        available: Boolean(data.available),
        provider: data.provider || 'gemini',
        model: data.model,
        timestampIst: data.timestampIst || new Date().toISOString(),
        message: data.available
          ? undefined
          : 'GEMINI_API_KEY is not configured on the server.',
      };
    } catch {
      return {
        available: false,
        provider: 'gemini',
        timestampIst: new Date().toISOString(),
        message: 'Unable to reach the ORA AI gateway.',
      };
    }
  }

  async listConversations(): Promise<OraConversationSummary[]> {
    const user = await this.requireAuthenticatedUser();
    const list = this.getUserConversations(user.id);
    return [...list]
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map((c) => ({
        id: c.id,
        title: c.title,
        updatedAt: c.updatedAt,
        messageCount: c.messages.length,
      }));
  }

  async getConversation(conversationId: string): Promise<OraConversation> {
    const user = await this.requireAuthenticatedUser();
    const list = this.getUserConversations(user.id);
    const conv = list.find((c) => c.id === conversationId);
    if (!conv) {
      throw new ApiClientError({
        status: 404,
        code: 'CONVERSATION_NOT_FOUND',
        message: 'Conversation not found for the current account.',
      });
    }
    return { ...conv, messages: [...conv.messages] };
  }

  async deleteConversation(conversationId: string): Promise<void> {
    const user = await this.requireAuthenticatedUser();
    const list = this.getUserConversations(user.id);
    const next = list.filter((c) => c.id !== conversationId);
    this.conversationsByUser.set(user.id, next);
  }

  async clearConversation(conversationId: string): Promise<void> {
    const user = await this.requireAuthenticatedUser();
    const list = this.getUserConversations(user.id);
    const conv = list.find((c) => c.id === conversationId);
    if (conv) {
      conv.messages = [];
      conv.lastReferencedBookIds = [];
      conv.updatedAt = new Date().toISOString();
    }
  }

  async setMessageFeedback(
    conversationId: string,
    messageId: string,
    feedback: 'UP' | 'DOWN'
  ): Promise<void> {
    const user = await this.requireAuthenticatedUser();
    const list = this.getUserConversations(user.id);
    const conv = list.find((c) => c.id === conversationId);
    const msg = conv?.messages.find((m) => m.id === messageId);
    if (msg) {
      msg.feedback = feedback;
    }
  }

  private async buildStudentContext(
    user: AuthUser,
    message: string,
    intent: OraIntent,
    previousBookIds: string[],
    personalizedEnabled: boolean,
    nowIso: string
  ): Promise<GroundedPayload> {
    const [booksPage, student, loans, fines, reservations, seatBookings, collections, occupancy, policy] =
      await Promise.all([
        demoEngine.getBooks({ size: 50 }),
        demoEngine.getStudentProfile(),
        demoEngine.getStudentMyLoans(),
        demoEngine.getStudentFines(),
        demoEngine.getStudentReservations(),
        demoEngine.getStudentSeatBookings(),
        demoEngine.getStudentCollections(),
        demoEngine.getOccupancyOverview(),
        demoEngine.getPolicy(),
      ]);

    const books = booksPage.content;
    const todayIst = getTodayIstIso();
    const sources: OraSourceReference[] = [];
    const addSource = (module: string, label = 'READORA Library Database', sourceType: OraGroundingSourceType = 'DATABASE') => {
      if (!sources.some((s) => s.module === module)) {
        sources.push({ label, timestampIso: nowIso, sourceType, module });
      }
    };

    const baseContext: Record<string, unknown> = {
      currentDateIst: formatDate(todayIst),
      authenticatedStudent: {
        name: student.fullName,
        studentId: student.studentId,
        department: student.department,
        programme: student.programme,
        semester: student.semester,
        academicYear: student.academicYear,
        activeLoansCount: student.activeLoansCount,
        maxBorrowLimit: policy.maxBorrowLimit,
        personalizedRecommendationsEnabled: personalizedEnabled,
      },
      libraryPolicy: {
        universityName: policy.universityName,
        libraryName: policy.libraryName,
        buildingName: policy.buildingName,
        openingHours: `${formatTime12h(policy.openingTime)} – ${formatTime12h(policy.closingTime)} IST`,
        standardBorrowDays: policy.standardBorrowDays,
        maxBooksPerStudent: policy.maxBorrowLimit,
        finePerOverdueDayInr: formatCurrency(policy.finePerOverdueDay),
        gracePeriodDays: policy.gracePeriodDays,
        reservationPickupHours: policy.reservationPickupHours,
        dailySeatBookingLimit: policy.dailySeatBookingLimit,
        gstAppliedToFines: false,
      },
    };

    // 1. BOOK RESERVATION INTENT (Student explicit request to reserve a book)
    if (intent === 'RESERVE_BOOK') {
      addSource('Catalog & FIFO Reservation Queue');
      const { matches } = searchCatalogForOra(books, message, previousBookIds, 4);
      const targetCard = matches[0];
      const targetBook = targetCard ? books.find((b) => b.id === targetCard.bookId) : undefined;
      let pendingAction: OraPendingAction | undefined;
      let eligibilityNote = 'No matching catalog title was found to reserve.';

      if (targetBook) {
        const alreadyReserved = reservations.some(
          (r) =>
            r.bookId === targetBook.id &&
            (r.status === 'WAITING' || r.status === 'READY_FOR_PICKUP')
        );
        const alreadyBorrowed = loans.some(
          (l) => l.bookId === targetBook.id && (l.status === 'ACTIVE' || l.status === 'OVERDUE')
        );

        if (alreadyReserved) {
          eligibilityNote = `You already have an active reservation for "${targetBook.title}".`;
        } else if (alreadyBorrowed) {
          eligibilityNote = `You already have an active loan for "${targetBook.title}".`;
        } else if (targetBook.availableCopies > 0) {
          eligibilityNote = `"${targetBook.title}" currently has ${targetBook.availableCopies} available copy/copies on shelf (${targetCard.shelfLocation}). Reservations are only needed when all copies are checked out — you can borrow it directly at the circulation desk.`;
        } else {
          eligibilityNote = `All ${targetBook.totalCopies} copies of "${targetBook.title}" are currently issued. Eligible to join FIFO waitlist (current waiting queue: ${targetBook.waitingQueueCount}). Student must confirm using the action card below.`;
          pendingAction = {
            type: 'CREATE_RESERVATION',
            summary: `Join FIFO reservation queue for "${targetBook.title}" (current waitlist: ${targetBook.waitingQueueCount}).`,
            bookId: targetBook.id,
            bookTitle: targetBook.title,
            waitingQueueCount: targetBook.waitingQueueCount,
          };
        }
      }

      return {
        messageType: pendingAction ? 'ACTION_CONFIRMATION' : 'RESERVATION_STATUS',
        defaultGroundingType: 'DATABASE',
        sources,
        bookCards: matches.slice(0, 3),
        pendingAction,
        contextObject: {
          ...baseContext,
          intent: 'RESERVE_BOOK',
          eligibilityNote,
          pendingConfirmationAction: pendingAction ?? null,
          matchedBooks: matches.slice(0, 3),
          studentReservations: reservations.map((r) => ({
            bookTitle: r.bookTitle,
            status: r.status,
            queuePosition: r.queuePosition,
            pickupExpiryDate: r.pickupExpiryDate ? formatDate(r.pickupExpiryDate) : null,
          })),
        },
      };
    }

    // 2. STUDY SPACE & SEAT BOOKING
    if (intent === 'STUDY_SPACE' || intent === 'BOOK_SEAT') {
      addSource('Live Library Occupancy & Seat Bookings');
      const requestedSlot = extractTimeSlotFromText(message, SEAT_TIME_SLOTS) ?? SEAT_TIME_SLOTS[1];
      const floorHint = extractFloorHint(message);
      const wantsQuiet = /quiet|silent|carrel|peaceful|शांत|ನೀಶ್ಯಬ್ದ/i.test(message);
      const wantsPower = /power|outlet|plug|laptop|charging/i.test(message);

      const slotSeats = await demoEngine.getSeatAvailability(
        todayIst,
        requestedSlot.startTime,
        requestedSlot.endTime
      );

      let candidates = slotSeats.filter((s) => s.isAvailableForSlot && s.status !== 'UNAVAILABLE');
      if (floorHint !== null) {
        const floorObj = occupancy.floors.find((f) => f.levelNumber === floorHint);
        if (floorObj) {
          const onFloor = candidates.filter((s) => s.floorId === floorObj.floorId);
          if (onFloor.length > 0) candidates = onFloor;
        }
      }
      if (wantsQuiet) {
        const quietOnes = candidates.filter((s) => s.isQuietZone);
        if (quietOnes.length > 0) candidates = quietOnes;
      }
      if (wantsPower) {
        const poweredOnes = candidates.filter((s) => s.hasPowerOutlet);
        if (poweredOnes.length > 0) candidates = poweredOnes;
      }

      const topSeatCards = candidates
        .slice(0, 4)
        .map((s) => toOraSeatCard(s, requestedSlot, todayIst));

      let pendingAction: OraPendingAction | undefined;
      if (intent === 'BOOK_SEAT' && candidates[0]) {
        const chosen = candidates[0];
        pendingAction = {
          type: 'BOOK_STUDY_SEAT',
          summary: `Book ${chosen.seatCode} (${chosen.floor} · ${chosen.zone}) on ${formatDate(todayIst)} for ${requestedSlot.label} IST.`,
          seatId: chosen.id,
          seatCode: chosen.seatCode,
          floor: chosen.floor,
          zone: chosen.zone,
          bookingDate: todayIst,
          startTime: requestedSlot.startTime,
          endTime: requestedSlot.endTime,
          slotLabel: requestedSlot.label,
        };
      }

      const floorSummaries = occupancy.floors.map((f) => ({
        floorName: f.floorName,
        totalSeats: f.totalSeats,
        availableSeats: f.availableSeats,
        reservedSeatsNotCheckedIn: f.reservedSeats,
        verifiedOccupiedSeats: f.occupiedSeats,
        unavailableSeats: f.unavailableSeats,
        occupancyPercentage: f.occupancyPercentage,
        zones: occupancy.zones
          .filter((z) => z.floorId === f.floorId)
          .map((z) => ({
            name: z.zoneName,
            isQuietZone: z.isQuietZone,
            availableSeats: z.availableSeats,
            reservedSeats: z.reservedSeats,
            verifiedOccupiedSeats: z.occupiedSeats,
          })),
      }));

      return {
        messageType: pendingAction ? 'ACTION_CONFIRMATION' : 'STUDY_SPACE',
        defaultGroundingType: 'DATABASE',
        sources,
        seatCards: topSeatCards,
        pendingAction,
        contextObject: {
          ...baseContext,
          intent,
          noteOnOccupancyAccuracy:
            'RESERVED means booked for a slot without check-in yet. OCCUPIED means physically verified check-in at the library.',
          selectedDateIst: formatDate(todayIst),
          selectedSlot: `${requestedSlot.label} IST`,
          buildingOccupancy: {
            totalSeats: occupancy.totalSeats,
            availableSeats: occupancy.availableSeats,
            reservedSeats: occupancy.reservedSeats,
            verifiedOccupiedSeats: occupancy.occupiedSeats,
            occupancyPercentage: occupancy.overallOccupancyPercentage,
          },
          floors: floorSummaries,
          matchingAvailableSeatsForSlot: topSeatCards,
          studentExistingSeatBookings: seatBookings
            .filter((b) => b.status === 'CONFIRMED' || b.status === 'CHECKED_IN')
            .map((b) => ({
              seatCode: b.seatCode,
              floor: b.floor,
              zone: b.zone,
              date: formatDate(b.bookingDate),
              slot: `${formatTime12h(b.startTime)} – ${formatTime12h(b.endTime)} IST`,
              status: b.status,
            })),
          pendingConfirmationAction: pendingAction ?? null,
        },
      };
    }

    // 3. FINES, DUE DATES & BORROWED BOOKS
    if (intent === 'FINES_LOANS') {
      addSource('Student Circulation & Fine Ledger');
      const activeLoans = loans.filter((l) => l.status === 'ACTIVE' || l.status === 'OVERDUE');
      const pendingFines = fines.filter((f) => f.status === 'PENDING' || f.status === 'PARTIALLY_PAID');
      const totalPendingInr = pendingFines.reduce((sum, f) => sum + f.pendingAmount, 0);

      return {
        messageType: 'FINES',
        defaultGroundingType: 'DATABASE',
        sources,
        contextObject: {
          ...baseContext,
          intent: 'FINES_LOANS',
          activeLoansCount: activeLoans.length,
          activeLoans: activeLoans.map((l) => {
            const remainingDays = calculateRemainingDays(l.dueDate, todayIst);
            return {
              bookTitle: l.bookTitle,
              accessionNumber: l.accessionNumber,
              issueDate: formatDate(l.issueDate),
              dueDate: formatDate(l.dueDate),
              status: l.status,
              remainingDays,
              overdueDays: l.overdueDays,
              accruedFineInr: formatCurrency(l.accruedFine),
            };
          }),
          totalPendingFinesInr: formatCurrency(totalPendingInr),
          fineRecords: fines.map((f) => ({
            bookTitle: f.bookTitle,
            status: f.status,
            overdueDays: f.overdueDays,
            originalAmountInr: formatCurrency(f.amount),
            paidAmountInr: formatCurrency(f.paidAmount),
            pendingAmountInr: formatCurrency(f.pendingAmount),
          })),
        },
      };
    }

    // 4. RESERVATION QUEUE STATUS
    if (intent === 'RESERVATION_STATUS') {
      addSource('FIFO Reservation Queue');
      return {
        messageType: 'RESERVATION_STATUS',
        defaultGroundingType: 'DATABASE',
        sources,
        contextObject: {
          ...baseContext,
          intent: 'RESERVATION_STATUS',
          reservations: reservations.map((r) => ({
            bookTitle: r.bookTitle,
            status: r.status,
            queuePosition: r.queuePosition,
            reservedAt: formatDate(r.reservedAt),
            pickupExpiryDate: r.pickupExpiryDate ? formatDate(r.pickupExpiryDate) : null,
          })),
        },
      };
    }

    // 5. COURSE READING COLLECTIONS
    if (intent === 'READING_COLLECTION') {
      addSource('Course-Based Reading Collections');
      const lower = message.toLowerCase();
      const semMatch = lower.match(/semester\s*(\d)|sem\s*(\d)/);
      const requestedSem = semMatch ? Number(semMatch[1] || semMatch[2]) : null;

      let relevant = collections.filter((c) => {
        if (requestedSem && c.semester === requestedSem) return true;
        if (
          lower.includes(c.courseCode.toLowerCase()) ||
          lower.includes(c.courseTitle.toLowerCase()) ||
          lower.includes(c.subjectName.toLowerCase())
        ) {
          return true;
        }
        return false;
      });
      if (relevant.length === 0) {
        relevant = collections.filter(
          (c) =>
            c.departmentName.toLowerCase() === student.department.toLowerCase() ||
            c.semester === student.semester
        );
      }
      if (relevant.length === 0) relevant = collections.slice(0, 3);

      const linkedBookCards: OraBookCard[] = [];
      const seenBookIds = new Set<string>();
      for (const col of relevant) {
        for (const item of col.items) {
          if (seenBookIds.has(item.bookId) || linkedBookCards.length >= 4) continue;
          const b = books.find((bk) => bk.id === item.bookId);
          if (b) {
            seenBookIds.add(b.id);
            linkedBookCards.push(
              toOraBookCard(b, {
                recommendationCategory: `${col.courseCode} · ${item.category.replace(/_/g, ' ')}`,
                reason: item.facultyNotes || `Curated by ${col.facultyName} for ${col.courseTitle}.`,
              })
            );
          }
        }
      }

      return {
        messageType: 'COLLECTIONS',
        defaultGroundingType: 'DATABASE',
        sources,
        bookCards: linkedBookCards,
        contextObject: {
          ...baseContext,
          intent: 'READING_COLLECTION',
          publishedCollections: relevant.map((c) => ({
            title: c.title,
            courseCode: c.courseCode,
            courseTitle: c.courseTitle,
            department: c.departmentName,
            semester: c.semester,
            facultyName: c.facultyName,
            books: c.items.map((i) => ({
              title: i.bookTitle,
              author: i.bookAuthor,
              category: i.category,
              availableCopies: i.availableCopies,
              totalCopies: i.totalCopies,
              shelfLocation: i.shelfLocation,
              facultyNotes: i.facultyNotes,
            })),
          })),
        },
      };
    }

    // 6. PERSONALIZED / TOPIC RECOMMENDATIONS
    if (intent === 'BOOK_RECOMMENDATION') {
      addSource('Catalog & Course Reading Recommendations');
      const recommendedCards = buildPersonalizedRecommendations({
        student,
        books,
        studentLoans: loans,
        publishedCollections: collections,
        personalizedEnabled,
        query: message,
      });

      return {
        messageType: 'RECOMMENDATIONS',
        defaultGroundingType: 'MIXED',
        sources,
        bookCards: recommendedCards,
        contextObject: {
          ...baseContext,
          intent: 'BOOK_RECOMMENDATION',
          personalizedRecommendationsEnabled: personalizedEnabled,
          recommendedCatalogBooks: recommendedCards,
        },
      };
    }

    // 7. POLICY & OPENING HOURS
    if (intent === 'POLICY_HOURS') {
      addSource('Institutional Library Policy');
      return {
        messageType: 'TEXT',
        defaultGroundingType: 'DATABASE',
        sources,
        contextObject: {
          ...baseContext,
          intent: 'POLICY_HOURS',
        },
      };
    }

    // 8. BOOK SEARCH / FOLLOW-UP / GENERAL
    addSource('READORA Book Catalog');
    const { matches, usedPreviousContext } = searchCatalogForOra(
      books,
      message,
      previousBookIds,
      5
    );
    return {
      messageType: matches.length > 0 ? 'BOOK_DISCOVERY' : 'TEXT',
      defaultGroundingType: matches.length > 0 ? 'DATABASE' : 'MIXED',
      sources,
      bookCards: matches.length > 0 ? matches : undefined,
      contextObject: {
        ...baseContext,
        intent,
        usedPreviousContext,
        totalCatalogTitles: books.length,
        matchedBooks: matches,
        activeLoansSummary: {
          activeLoansCount: loans.filter((l) => l.status === 'ACTIVE' || l.status === 'OVERDUE').length,
          pendingFinesInr: formatCurrency(
            fines
              .filter((f) => f.status === 'PENDING' || f.status === 'PARTIALLY_PAID')
              .reduce((sum, f) => sum + f.pendingAmount, 0)
          ),
        },
      },
    };
  }

  private async buildFacultyContext(
    _user: AuthUser,
    message: string,
    intent: OraIntent,
    previousBookIds: string[],
    nowIso: string
  ): Promise<GroundedPayload> {
    const [dashboard, booksPage, occupancy, policy] = await Promise.all([
      demoEngine.getFacultyDashboard(),
      demoEngine.getBooks({ size: 50 }),
      demoEngine.getOccupancyOverview(),
      demoEngine.getPolicy(),
    ]);

    const books = booksPage.content;
    const sources: OraSourceReference[] = [
      {
        label: 'READORA Library Database',
        timestampIso: nowIso,
        sourceType: 'DATABASE',
        module: 'Faculty Courses, Reading Collections & Catalog',
      },
    ];

    const baseContext: Record<string, unknown> = {
      currentDateIst: formatDate(getTodayIstIso()),
      authenticatedFaculty: {
        name: dashboard.faculty.fullName,
        facultyId: dashboard.faculty.facultyId,
        designation: dashboard.faculty.designation,
        department: dashboard.faculty.department,
      },
      assignedCourses: dashboard.assignedCourses.map((c) => ({
        courseId: c.id,
        code: c.code,
        title: c.title,
        semester: c.semester,
        programme: c.programmeName,
        academicYear: c.academicYear,
      })),
      facultyCollections: dashboard.collections.map((col: ReadingCollection) => ({
        id: col.id,
        title: col.title,
        courseCode: col.courseCode,
        courseTitle: col.courseTitle,
        semester: col.semester,
        status: col.status,
        bookCount: col.items.length,
        hasRequiredReading: col.items.some((i) => i.category === 'REQUIRED_READING'),
        hasReferenceMaterial: col.items.some((i) => i.category === 'REFERENCE_MATERIAL'),
        books: col.items.map((i) => ({
          title: i.bookTitle,
          category: i.category,
          availableCopies: i.availableCopies,
          totalCopies: i.totalCopies,
        })),
      })),
      coursesWithoutPublishedCollections: dashboard.assignedCourses
        .filter(
          (course) =>
            !dashboard.collections.some(
              (col) => col.courseId === course.id && col.status === 'PUBLISHED' && col.items.length > 0
            )
        )
        .map((c) => `${c.code} – ${c.title} (Sem ${c.semester})`),
      libraryPolicy: {
        universityName: policy.universityName,
        libraryName: policy.libraryName,
        openingHours: `${formatTime12h(policy.openingTime)} – ${formatTime12h(policy.closingTime)} IST`,
        standardBorrowDays: policy.standardBorrowDays,
      },
    };

    // 1. DRAFT / CREATE READING COLLECTION (Always requires explicit Faculty confirmation)
    if (intent === 'DRAFT_COLLECTION') {
      const draft = buildFacultyCollectionDraft({
        message,
        assignedCourses: dashboard.assignedCourses,
        books,
      });
      const proposedCards: OraBookCard[] = (draft?.books || [])
        .map((item) => {
          const bk = books.find((b) => b.id === item.bookId);
          return bk
            ? {
                ...toOraBookCard(bk, {
                  recommendationCategory: item.category.replace(/_/g, ' '),
                  reason: item.facultyNotes,
                }),
                canReserve: false,
              }
            : null;
        })
        .filter((c): c is OraBookCard => Boolean(c));

      return {
        messageType: draft ? 'ACTION_CONFIRMATION' : 'COLLECTIONS',
        defaultGroundingType: 'DATABASE',
        sources,
        bookCards: proposedCards,
        pendingAction: draft ?? undefined,
        contextObject: {
          ...baseContext,
          intent: 'DRAFT_COLLECTION',
          pendingConfirmationAction: draft ?? null,
          instructionToAssistant:
            'Present this proposed reading collection clearly with each book categorized (Required/Recommended/Reference/Additional), and ask the faculty member to click "Save as Draft" or "Confirm & Publish" below before saving.',
        },
      };
    }

    // 2. STUDY SPACE / OCCUPANCY
    if (intent === 'STUDY_SPACE') {
      return {
        messageType: 'STUDY_SPACE',
        defaultGroundingType: 'DATABASE',
        sources,
        contextObject: {
          ...baseContext,
          intent: 'STUDY_SPACE',
          occupancyOverview: {
            totalSeats: occupancy.totalSeats,
            availableSeats: occupancy.availableSeats,
            reservedSeats: occupancy.reservedSeats,
            verifiedOccupiedSeats: occupancy.occupiedSeats,
            occupancyPercentage: occupancy.overallOccupancyPercentage,
            floors: occupancy.floors.map((f) => ({
              floorName: f.floorName,
              availableSeats: f.availableSeats,
              reservedSeats: f.reservedSeats,
              verifiedOccupiedSeats: f.occupiedSeats,
            })),
          },
        },
      };
    }

    // 3. BOOK SEARCH / SYLLABUS LOOKUP / COLLECTIONS OVERVIEW
    const { matches, usedPreviousContext } = searchCatalogForOra(
      books,
      message,
      previousBookIds,
      5
    );
    const facultyCards = matches.map((c) => ({ ...c, canReserve: false }));
    const catalogDetails = matches.map((c) => {
      const full = books.find((b) => b.id === c.bookId);
      return {
        ...c,
        description: full?.description || '',
      };
    });

    return {
      messageType: intent === 'READING_COLLECTION' ? 'COLLECTIONS' : 'BOOK_DISCOVERY',
      defaultGroundingType: 'DATABASE',
      sources,
      bookCards: facultyCards.length > 0 ? facultyCards : undefined,
      contextObject: {
        ...baseContext,
        intent,
        usedPreviousContext,
        matchedCatalogBooks: catalogDetails,
      },
    };
  }

  private async buildAdminContext(
    _user: AuthUser,
    message: string,
    intent: OraIntent,
    previousBookIds: string[],
    nowIso: string
  ): Promise<GroundedPayload> {
    const [dashboard, reports, occupancy, peakHours, reservations, fines, maintenance, policy, booksPage] =
      await Promise.all([
        demoEngine.getAdminDashboard(),
        demoEngine.getReports(),
        demoEngine.getOccupancyOverview(),
        demoEngine.getPeakHours(),
        demoEngine.getAdminReservations(),
        demoEngine.getAdminFines(),
        demoEngine.getMaintenanceRecords(),
        demoEngine.getPolicy(),
        demoEngine.getBooks({ size: 50 }),
      ]);

    const books = booksPage.content;
    const sources: OraSourceReference[] = [
      {
        label: 'READORA Library Database',
        timestampIso: nowIso,
        sourceType: 'DATABASE',
        module: 'Institutional Analytics, Circulation, Fines & Occupancy',
      },
    ];

    const pendingFinesTotal = fines
      .filter((f) => f.status === 'PENDING' || f.status === 'PARTIALLY_PAID')
      .reduce((sum, f) => sum + f.pendingAmount, 0);
    const collectedFinesTotal = fines.reduce((sum, f) => sum + f.paidAmount, 0);
    const waivedFinesTotal = fines
      .filter((f) => f.status === 'WAIVED')
      .reduce((sum, f) => sum + f.amount, 0);

    const openMaintenance = maintenance.filter(
      (m) => m.status !== 'REPAIRED' && m.status !== 'WRITTEN_OFF'
    );
    const waitingReservations = reservations.filter((r) => r.status === 'WAITING');
    const readyReservations = reservations.filter((r) => r.status === 'READY_FOR_PICKUP');

    const leastBorrowed = [...books]
      .sort((a, b) => a.issuedCopies - b.issuedCopies || b.availableCopies - a.availableCopies)
      .slice(0, 5)
      .map((b) => ({
        title: b.title,
        category: b.category,
        availableCopies: b.availableCopies,
        totalCopies: b.totalCopies,
      }));

    let bookCards: OraBookCard[] | undefined;
    if (intent === 'BOOK_SEARCH' || intent === 'FOLLOW_UP_AVAILABILITY') {
      const { matches } = searchCatalogForOra(books, message, previousBookIds, 4);
      bookCards = matches.map((m) => ({ ...m, canReserve: false }));
    }

    return {
      messageType: bookCards && bookCards.length > 0 ? 'BOOK_DISCOVERY' : 'ANALYTICS',
      defaultGroundingType: 'DATABASE',
      sources,
      bookCards,
      contextObject: {
        currentDateIst: formatDate(getTodayIstIso()),
        privacyBoundary:
          'Only institutional aggregate analytics are included; individual student personal details are excluded.',
        kpis: {
          totalBookTitles: dashboard.stats.totalBookTitles,
          totalBookCopies: dashboard.stats.totalBookCopies,
          availableCopies: dashboard.stats.availableCopies,
          issuedCopies: dashboard.stats.issuedCopies,
          totalStudents: dashboard.stats.registeredStudents,
          overdueLoansCount: dashboard.stats.overdueBooks,
          pendingReservationsCount: waitingReservations.length,
          readyForPickupReservationsCount: readyReservations.length,
          publishedReadingCollections: dashboard.stats.publishedCollections,
          outstandingFinesInr: formatCurrency(pendingFinesTotal),
          collectedFinesInr: formatCurrency(collectedFinesTotal),
          waivedFinesInr: formatCurrency(waivedFinesTotal),
        },
        monthlyBorrowingTrend: reports.monthlyStats.map((m) => ({
          month: m.month,
          borrowed: m.borrowed,
          returned: m.returned,
          finesCollectedInr: formatCurrency(m.finesCollected),
        })),
        departmentBorrowingDistribution: reports.departmentBorrowing,
        semesterBorrowingDistribution: reports.semesterBorrowing,
        fineSummaryInr: {
          totalAssessedInr: formatCurrency(reports.fineSummary.totalAssessed),
          totalCollectedInr: formatCurrency(reports.fineSummary.totalCollected),
          totalPendingInr: formatCurrency(reports.fineSummary.totalPending),
          totalWaivedInr: formatCurrency(reports.fineSummary.totalWaived),
        },
        mostBorrowedBooks: dashboard.mostBorrowedBooks,
        leastBorrowedOrHighAvailabilityBooks: leastBorrowed,
        occupancySummary: {
          totalSeats: occupancy.totalSeats,
          availableSeats: occupancy.availableSeats,
          reservedSeatsNotCheckedIn: occupancy.reservedSeats,
          verifiedOccupiedSeats: occupancy.occupiedSeats,
          unavailableSeats: occupancy.unavailableSeats,
          occupancyPercentage: occupancy.overallOccupancyPercentage,
          floors: occupancy.floors.map((f) => ({
            floorName: f.floorName,
            availableSeats: f.availableSeats,
            reservedSeats: f.reservedSeats,
            verifiedOccupiedSeats: f.occupiedSeats,
            occupancyPercentage: f.occupancyPercentage,
          })),
        },
        peakHours,
        maintenanceSummary: {
          openRecordsCount: openMaintenance.length,
          totalRecordsCount: maintenance.length,
          recentIssues: openMaintenance.slice(0, 5).map((m) => ({
            bookTitle: m.bookTitle,
            accessionNumber: m.accessionNumber,
            issueType: m.issueType,
            status: m.status,
          })),
        },
        institutionalPolicy: {
          universityName: policy.universityName,
          libraryName: policy.libraryName,
          buildingName: policy.buildingName,
          openingHours: `${formatTime12h(policy.openingTime)} – ${formatTime12h(policy.closingTime)} IST`,
          standardBorrowDays: policy.standardBorrowDays,
          maxBooksPerStudent: policy.maxBorrowLimit,
          finePerOverdueDayInr: formatCurrency(policy.finePerOverdueDay),
          gracePeriodDays: policy.gracePeriodDays,
          reservationPickupHours: policy.reservationPickupHours,
          dailySeatBookingLimit: policy.dailySeatBookingLimit,
        },
        matchedBooks: bookCards ?? [],
      },
    };
  }

  async chat(request: OraChatRequest): Promise<OraChatResponse> {
    const user = await this.requireAuthenticatedUser();
    const cleanedMessage = request.message.trim();
    if (!cleanedMessage) {
      throw new ApiClientError({
        status: 400,
        code: 'EMPTY_MESSAGE',
        message: 'Please enter a message for ORA.',
      });
    }

    const userConversations = this.getUserConversations(user.id);
    let conversation = request.conversationId
      ? userConversations.find((c) => c.id === request.conversationId)
      : undefined;

    const nowIso = new Date().toISOString();
    if (!conversation) {
      conversation = {
        id: createId('ora-conv'),
        userId: user.id,
        userRole: user.role,
        title: summarizeConversationTitle(cleanedMessage),
        createdAt: nowIso,
        updatedAt: nowIso,
        lastReferencedBookIds: [],
        messages: [],
      };
      userConversations.unshift(conversation);
    } else if (conversation.messages.length === 0) {
      conversation.title = summarizeConversationTitle(cleanedMessage);
    }

    const userMsg: OraMessage = {
      id: createId('msg'),
      role: 'user',
      content: cleanedMessage,
      createdAt: nowIso,
      messageType: 'TEXT',
    };
    conversation.messages.push(userMsg);
    conversation.updatedAt = nowIso;

    const language = detectOraLanguage(cleanedMessage, request.preferredLanguage);
    const intent = detectOraIntent(
      cleanedMessage,
      user.role,
      conversation.lastReferencedBookIds.length > 0
    );

    const personalizedEnabled = request.personalizedRecommendationsEnabled !== false;
    let grounded: GroundedPayload;
    if (user.role === 'STUDENT') {
      grounded = await this.buildStudentContext(
        user,
        cleanedMessage,
        intent,
        conversation.lastReferencedBookIds,
        personalizedEnabled,
        nowIso
      );
    } else if (user.role === 'FACULTY') {
      grounded = await this.buildFacultyContext(
        user,
        cleanedMessage,
        intent,
        conversation.lastReferencedBookIds,
        nowIso
      );
    } else {
      grounded = await this.buildAdminContext(
        user,
        cleanedMessage,
        intent,
        conversation.lastReferencedBookIds,
        nowIso
      );
    }

    // Build recent history turns for contextual conversation memory
    const historyTurns = conversation.messages
      .slice(-9, -1)
      .filter((m) => m.messageType !== 'ERROR')
      .map((m) => ({
        role: m.role,
        content: m.content,
      }));

    try {
      const response = await fetch('/api/ora/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          role: user.role,
          message: cleanedMessage,
          language,
          pageContext: request.pageContext || '',
          history: historyTurns,
          groundedContext: JSON.stringify(grounded.contextObject),
        }),
      });

      const data = (await response.json().catch(() => null)) as
        | {
            reply?: string;
            suggestedFollowUps?: string[];
            groundingType?: OraGroundingSourceType;
            generatedAt?: string;
            message?: string;
            code?: string;
          }
        | null;

      if (!response.ok || !data?.reply) {
        const errorText =
          data?.message ||
          `ORA could not complete your request right now (HTTP ${response.status}). Please try again shortly.`;
        const errorMsg: OraMessage = {
          id: createId('msg'),
          role: 'assistant',
          content: errorText,
          createdAt: new Date().toISOString(),
          messageType: 'ERROR',
        };
        conversation.messages.push(errorMsg);
        conversation.updatedAt = errorMsg.createdAt;
        return {
          conversationId: conversation.id,
          message: errorMsg,
          conversationTitle: conversation.title,
        };
      }

      const responseTimestamp = data.generatedAt || new Date().toISOString();
      const updatedSources = grounded.sources.map((s) => ({
        ...s,
        timestampIso: responseTimestamp,
        sourceType: data.groundingType || grounded.defaultGroundingType,
      }));

      const assistantMsg: OraMessage = {
        id: createId('msg'),
        role: 'assistant',
        content: data.reply,
        createdAt: responseTimestamp,
        messageType: grounded.messageType,
        groundingType: data.groundingType || grounded.defaultGroundingType,
        sources: updatedSources,
        bookCards: grounded.bookCards,
        seatCards: grounded.seatCards,
        suggestedFollowUps: data.suggestedFollowUps?.slice(0, 3),
        pendingAction: grounded.pendingAction,
        actionStatus: grounded.pendingAction ? 'PENDING' : undefined,
      };

      if (grounded.bookCards && grounded.bookCards.length > 0) {
        conversation.lastReferencedBookIds = grounded.bookCards.map((b) => b.bookId);
      }

      conversation.messages.push(assistantMsg);
      conversation.updatedAt = responseTimestamp;

      return {
        conversationId: conversation.id,
        message: assistantMsg,
        conversationTitle: conversation.title,
      };
    } catch {
      const errorMsg: OraMessage = {
        id: createId('msg'),
        role: 'assistant',
        content:
          'ORA is unable to reach the AI provider service right now. Your READORA library data remains unaffected — please retry in a moment.',
        createdAt: new Date().toISOString(),
        messageType: 'ERROR',
      };
      conversation.messages.push(errorMsg);
      conversation.updatedAt = errorMsg.createdAt;
      return {
        conversationId: conversation.id,
        message: errorMsg,
        conversationTitle: conversation.title,
      };
    }
  }

  async confirmAction(request: OraConfirmActionRequest): Promise<OraConfirmActionResponse> {
    const user = await this.requireAuthenticatedUser();
    const userConversations = this.getUserConversations(user.id);
    const conv = userConversations.find((c) => c.id === request.conversationId);
    if (!conv) {
      throw new ApiClientError({
        status: 404,
        code: 'CONVERSATION_NOT_FOUND',
        message: 'Conversation not found for your account.',
      });
    }

    const msg = conv.messages.find((m) => m.id === request.messageId);
    if (!msg || !msg.pendingAction) {
      throw new ApiClientError({
        status: 404,
        code: 'ACTION_NOT_FOUND',
        message: 'Pending action was not found on this message.',
      });
    }

    if (msg.actionStatus && msg.actionStatus !== 'PENDING') {
      return {
        conversationId: conv.id,
        messageId: msg.id,
        actionStatus: msg.actionStatus,
        resultMessage: msg.actionResultMessage || 'This action has already been processed.',
        updatedAt: new Date().toISOString(),
      };
    }

    const nowIso = new Date().toISOString();

    if (request.decision === 'CANCEL') {
      msg.actionStatus = 'CANCELLED';
      msg.actionResultMessage = 'Action cancelled. No changes were saved to READORA.';
      conv.updatedAt = nowIso;
      return {
        conversationId: conv.id,
        messageId: msg.id,
        actionStatus: 'CANCELLED',
        resultMessage: msg.actionResultMessage,
        updatedAt: nowIso,
      };
    }

    const action = msg.pendingAction;
    try {
      if (action.type === 'CREATE_RESERVATION') {
        if (user.role !== 'STUDENT') {
          throw new ApiClientError({
            status: 403,
            code: 'FORBIDDEN',
            message: 'Only students can place book reservations.',
          });
        }
        const reservation = await demoEngine.createReservation(action.bookId);
        msg.actionStatus = 'CONFIRMED';
        msg.actionResultMessage = `Reservation confirmed for "${reservation.bookTitle}" — your FIFO queue position is #${reservation.queuePosition ?? 1}.`;
      } else if (action.type === 'BOOK_STUDY_SEAT') {
        if (user.role !== 'STUDENT') {
          throw new ApiClientError({
            status: 403,
            code: 'FORBIDDEN',
            message: 'Only students can book study seats.',
          });
        }
        const booking = await demoEngine.bookStudySeat({
          seatId: action.seatId,
          bookingDate: action.bookingDate,
          startTime: action.startTime,
          endTime: action.endTime,
        });
        msg.actionStatus = 'CONFIRMED';
        msg.actionResultMessage = `Seat ${booking.seatCode} (${booking.floor} · ${booking.zone}) confirmed for ${formatDate(booking.bookingDate)}, ${formatTime12h(booking.startTime)} – ${formatTime12h(booking.endTime)} IST (Ref: ${booking.id}). Remember to check in upon arrival.`;
      } else if (action.type === 'CREATE_READING_COLLECTION') {
        if (user.role !== 'FACULTY') {
          throw new ApiClientError({
            status: 403,
            code: 'FORBIDDEN',
            message: 'Only faculty members can create course reading collections.',
          });
        }
        const shouldPublish =
          typeof request.publishImmediately === 'boolean'
            ? request.publishImmediately
            : action.publishImmediately;

        const created = await demoEngine.createReadingCollection({
          title: action.title,
          courseId: action.courseId,
          subjectName: action.subjectName,
          semester: action.semester,
          academicYear: action.academicYear,
          description: action.description,
          status: shouldPublish ? 'PUBLISHED' : 'DRAFT',
        });

        let addedCount = 0;
        for (const item of action.books) {
          try {
            await demoEngine.addBookToCollection(created.id, {
              bookId: item.bookId,
              category: item.category,
              facultyNotes: item.facultyNotes,
            });
            addedCount += 1;
          } catch {
            // Skip duplicate or unavailable book silently while preserving real count
          }
        }

        msg.actionStatus = 'CONFIRMED';
        msg.actionResultMessage = `Reading collection "${created.title}" (${created.courseCode}) saved as ${shouldPublish ? 'Published' : 'Draft'} with ${addedCount} verified catalog book${addedCount === 1 ? '' : 's'}.`;
      }

      conv.updatedAt = nowIso;
      return {
        conversationId: conv.id,
        messageId: msg.id,
        actionStatus: 'CONFIRMED',
        resultMessage: msg.actionResultMessage || 'Action completed successfully.',
        updatedAt: nowIso,
      };
    } catch (err: unknown) {
      const errorMessage =
        err instanceof Error
          ? err.message
          : 'Unable to complete this action in READORA right now.';
      msg.actionStatus = 'FAILED';
      msg.actionResultMessage = errorMessage;
      conv.updatedAt = nowIso;
      return {
        conversationId: conv.id,
        messageId: msg.id,
        actionStatus: 'FAILED',
        resultMessage: errorMessage,
        updatedAt: nowIso,
      };
    }
  }
}

export const oraDemoOrchestrator = new OraDemoOrchestrator();
