import type { ReadingCategory, SeatOccupancyStatus, UserRole } from './domain';

export type OraLanguage = 'en' | 'hi' | 'kn' | 'mr';

export type OraGroundingSourceType = 'DATABASE' | 'MIXED' | 'GENERAL';

export type OraMessageType =
  | 'TEXT'
  | 'BOOK_DISCOVERY'
  | 'RECOMMENDATIONS'
  | 'RESERVATION_STATUS'
  | 'STUDY_SPACE'
  | 'FINES'
  | 'COLLECTIONS'
  | 'ANALYTICS'
  | 'ACTION_CONFIRMATION'
  | 'ERROR';

export interface OraBookCard {
  bookId: string;
  title: string;
  author: string;
  category: string;
  isbn: string;
  publicationYear: number;
  publisher: string;
  coverImageUrl?: string;
  totalCopies: number;
  availableCopies: number;
  waitingQueueCount: number;
  shelfLocation: string;
  reason?: string;
  recommendationCategory?: string;
  canReserve: boolean;
}

export interface OraSeatCard {
  seatId: string;
  seatCode: string;
  buildingName: string;
  floor: string;
  zone: string;
  isQuietZone: boolean;
  hasPowerOutlet: boolean;
  status: SeatOccupancyStatus;
  slotLabel?: string;
  bookingDate?: string;
  startTime?: string;
  endTime?: string;
}

export type OraPendingAction =
  | {
      type: 'CREATE_RESERVATION';
      summary: string;
      bookId: string;
      bookTitle: string;
      waitingQueueCount: number;
    }
  | {
      type: 'BOOK_STUDY_SEAT';
      summary: string;
      seatId: string;
      seatCode: string;
      floor: string;
      zone: string;
      bookingDate: string;
      startTime: string;
      endTime: string;
      slotLabel: string;
    }
  | {
      type: 'CREATE_READING_COLLECTION';
      summary: string;
      title: string;
      courseId: string;
      courseCode: string;
      courseTitle: string;
      subjectName: string;
      semester: number;
      academicYear: string;
      description: string;
      publishImmediately: boolean;
      books: {
        bookId: string;
        bookTitle: string;
        category: ReadingCategory;
        facultyNotes: string;
      }[];
    };

export interface OraSourceReference {
  label: string;
  timestampIso: string;
  sourceType: OraGroundingSourceType;
  module: string;
}

export interface OraMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  messageType: OraMessageType;
  groundingType?: OraGroundingSourceType;
  sources?: OraSourceReference[];
  bookCards?: OraBookCard[];
  seatCards?: OraSeatCard[];
  suggestedFollowUps?: string[];
  pendingAction?: OraPendingAction;
  actionStatus?: 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'FAILED';
  actionResultMessage?: string;
  feedback?: 'UP' | 'DOWN';
}

export interface OraConversationSummary {
  id: string;
  title: string;
  updatedAt: string;
  messageCount: number;
}

export interface OraConversation {
  id: string;
  userId: string;
  userRole: UserRole;
  title: string;
  createdAt: string;
  updatedAt: string;
  lastReferencedBookIds: string[];
  messages: OraMessage[];
}

export interface OraChatRequest {
  message: string;
  conversationId?: string;
  pageContext?: string;
  preferredLanguage?: OraLanguage;
  personalizedRecommendationsEnabled?: boolean;
}

export interface OraChatResponse {
  conversationId: string;
  message: OraMessage;
  conversationTitle: string;
}

export interface OraConfirmActionRequest {
  conversationId: string;
  messageId: string;
  decision: 'CONFIRM' | 'CANCEL';
  publishImmediately?: boolean;
}

export interface OraConfirmActionResponse {
  conversationId: string;
  messageId: string;
  actionStatus: 'CONFIRMED' | 'CANCELLED' | 'FAILED';
  resultMessage: string;
  updatedAt: string;
}

export interface OraAssistantStatus {
  available: boolean;
  provider: string;
  model?: string;
  timestampIst: string;
  message?: string;
}
