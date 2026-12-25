export type EntryStatus =
  | 'eyeing'
  | 'shortlisted'
  | 'applied'
  | 'admitted'
  | 'declined';

export interface PastedResearchBlock {
  id: string;
  title: string;
  sourceUrl: string;
  content: string;
}

export interface ChatMessage {
  id: string;
  userId: string;
  text: string;
  createdAt: string;
}

export interface Member {
  id: string; // matches user_id in Supabase
  displayName: string;
  email?: string;
  initials: string;
  tokenColor: string;
  role: 'owner' | 'member';
}

export interface CourseItem {
  id: string;
  name: string;
  degree: string;
  status?: EntryStatus;
  intake: string;
  duration: string;
  deadline: string;
  tuition: string;
  programUrl: string;
  notes: string;
}

export interface ExamRequirements {
  gpa: string;
  greGmat: string;
  englishTest: string;
  lors: string;
  sopNotes: string;
  otherRequirements: string;
}

export interface FundingDetails {
  currency: string;
  tuitionEstimate: string;
  livingCostEstimate: string;
  scholarships: string;
  fundingNotes: string;
}

export interface University {
  id: string;
  name: string;
  city: string;
  country: string;
  address: string;
  latitude: number;
  longitude: number;
  placeKey: string;
  createdBy: string;
  createdAt: string;
}

export interface UniversityEntry {
  id: string;
  universityId: string;
  userId: string;
  status: EntryStatus;
  courses: CourseItem[];
  requirements: ExamRequirements;
  funding: FundingDetails;
  extraNotes: string;
  pastedBlocks?: PastedResearchBlock[];
  createdAt: string;
  updatedAt: string;
}

export interface CircleInfo {
  id: string;
  name: string;
  inviteCode: string;
}

export interface AppStateSnapshot {
  version: number;
  circle: CircleInfo;
  members: Member[];
  universities: University[];
  entries: UniversityEntry[];
  messages?: ChatMessage[];
  chatLastRead?: Record<string, string>;
  isSampleData?: boolean;
}

export interface GeocodeResult {
  placeKey: string;
  name: string;
  displayName: string;
  city: string;
  country: string;
  address: string;
  latitude: number;
  longitude: number;
  category: string;
  provider: 'photon' | 'nominatim';
}
