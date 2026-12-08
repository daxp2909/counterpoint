import type { Card, Rule } from './game.js';
import type { StartingEvidence } from './puzzles.js';

export type CounterexampleRelation = 'hypothesis-only' | 'hidden-only';

export type AttemptRecord = {
  number: number;
  rule: Rule;
  solved: boolean;
  counterexample: Card | null;
  relation: CounterexampleRelation | null;
  explanation: string | null;
};

export type GameMode = 'daily' | 'campaign';

export type CampaignLevelSummary = {
  number: number;
  title: string;
  brief: string;
  difficulty: 'Foundation' | 'Intermediate' | 'Advanced';
  completed: boolean;
  bestAttempts: number | null;
  locked: boolean;
};

export type CampaignProgressPayload = {
  totalLevels: number;
  completedCount: number;
  unlockedLevel: number;
  levels: CampaignLevelSummary[];
};

export type PuzzlePayload = {
  id: string;
  number: number;
  date: string;
  mode: GameMode;
  level: number | null;
  title: string;
  subtitle: string;
  difficulty: 'Foundation' | 'Intermediate' | 'Advanced' | null;
  maxAttempts: number;
  startingEvidence: StartingEvidence[];
};

export type StatsPayload = {
  plays: number;
  solves: number;
  averageAttempts: number | null;
};

export type UserPayload = {
  loggedIn: boolean;
  username: string | null;
  streak: number;
  bestStreak: number;
  freezes: number;
};

export type PuzzleResponse = {
  status: 'ok';
  puzzle: PuzzlePayload;
  user: UserPayload;
  stats: StatsPayload;
  attempts: AttemptRecord[];
  finished: boolean;
  solved: boolean;
  hiddenRule: Rule | null;
  shareLine: string | null;
  campaign: CampaignProgressPayload | null;
};

export type HypothesisRequest = {
  rule: unknown;
  mode?: unknown;
  level?: unknown;
};

export type HypothesisResponse = {
  status: 'ok';
  solved: boolean;
  finished: boolean;
  attemptsUsed: number;
  attemptsRemaining: number;
  attempt: AttemptRecord;
  attempts: AttemptRecord[];
  hiddenRule: Rule | null;
  shareLine: string | null;
  user: UserPayload;
  stats: StatsPayload;
  campaign: CampaignProgressPayload | null;
};

export type LeaderboardScope = 'global' | 'local' | 'friends';

export type FriendEntry = {
  userId: string;
  username: string;
};

export type LeaderboardEntry = {
  rank: number;
  userId: string;
  username: string;
  isViewer: boolean;
  totalPlays: number | null;
  totalSolves: number | null;
  averageAttempts: number | null;
  dailyAttempts: number | null;
  dailySolved: boolean | null;
  completedAt: number | null;
};

export type LeaderboardPayload = {
  status: 'ok';
  scope: LeaderboardScope;
  title: string;
  description: string;
  entries: LeaderboardEntry[];
  viewerRank: number | null;
  totalPlayers: number;
  friends: FriendEntry[];
  subredditName: string | null;
  globalAvailable: boolean;
  updatedAt: number;
};

export type AddFriendRequest = {
  username: unknown;
};

export type AddFriendResponse = {
  status: 'ok';
  friend: FriendEntry;
  friends: FriendEntry[];
};

export type ErrorResponse = {
  status: 'error';
  message: string;
};
