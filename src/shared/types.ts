export type LanguageCode = 'en' | 'hi' | 'ta';

export type AssistantState =
  | 'idle'
  | 'listening'
  | 'processing'
  | 'responding'
  | 'error'
  | 'completed';

export type PendingSlot = 'source' | 'destination' | 'date' | null;

export interface StationInfo {
  code: string;
  name: string;
  localizedNames: Record<LanguageCode, string>;
  city: string;
  aliases: string[];
}

export interface DemoStop {
  stationName: string;
  localizedName: Record<LanguageCode, string>;
  arrivalTime: string;
  departureTime: string;
  platform: string;
  distanceKm: number;
}

export interface DemoTrain {
  id: string;
  trainNumber: string;
  name: string;
  localizedName: Record<LanguageCode, string>;
  sourceCode: string;
  destinationCode: string;
  departureTime: string;
  arrivalTime: string;
  duration: string;
  defaultPlatform: string;
  alternatePlatform: string;
  status: 'On Schedule (Demo)' | 'Boarding Soon (Demo)';
  coachGuidance: Record<LanguageCode, string>;
  stops: DemoStop[];
  isDemo: true;
}

export interface JourneyDraft {
  sourceCode: string | null;
  destinationCode: string | null;
  travelDate: string | null;
  confirmed: boolean;
}

export interface PlatformAlert {
  id: string;
  trainId: string;
  trainNumber: string;
  trainName: string;
  previousPlatform: string;
  updatedPlatform: string;
  triggeredAt: string;
  acknowledged: boolean;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'sakhi';
  text: string;
  timestamp: string;
  intent?: string;
  isAlert?: boolean;
}

export interface RecentJourneyRecord {
  id: string;
  sourceName: string;
  destinationName: string;
  travelDate: string;
  trainNumber: string;
  trainName: string;
  savedAt: string;
}

export interface AssistantContextPayload {
  draft: JourneyDraft;
  selectedTrainId: string | null;
  currentPlatform: string | null;
  platformAlert: PlatformAlert | null;
  awaitingSlot: PendingSlot;
  lastSakhiReply: string | null;
  currentStepIndex: number;
}

export interface AssistantResponsePayload {
  reply: string;
  intent:
    | 'journey_collect'
    | 'journey_confirm_ready'
    | 'platform_query'
    | 'next_step_query'
    | 'missed_train'
    | 'repeat'
    | 'station_help'
    | 'greeting'
    | 'general_guidance';
  updatedDraft: JourneyDraft;
  awaitingSlot: PendingSlot;
  openMissedTrainFlow?: boolean;
  openHelpSection?: boolean;
  repeatPrevious?: boolean;
  source: 'local-engine' | 'gemini-assisted';
  aiAvailable: boolean;
}
