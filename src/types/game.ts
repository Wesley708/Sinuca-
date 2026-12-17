export type RankTier =
  | 'Bronze'
  | 'Prata'
  | 'Ouro'
  | 'Platina'
  | 'Diamante'
  | 'Mestre'
  | 'Grão-Mestre';

export type GameMode =
  | 'bot_easy'
  | 'bot_medium'
  | 'bot_hard'
  | 'campaign'
  | 'online_ranked'
  | 'online_casual'
  | 'tournament';

export interface CampaignStage {
  stage: number;
  title: string;
  opponentName: string;
  opponentTitle: string;
  opponentElo: number;
  skillLevel: number; // 0..1 progressive bot skill
  tableId: string;
  rewardCoins: number;
  description: string;
}

export type BallGroup = 'solid' | 'stripe' | null;

export interface CueSpec {
  id: string;
  name: string;
  description: string;
  price: number;
  requiredTier?: RankTier;
  power: number; // 1..10
  precision: number; // 1..10 (aim guide length)
  spin: number; // 1..10 (english multiplier)
  control: number; // 1..10
  buttColor: string;
  accentColor: string;
  shaftColor: string;
  wrapColor: string;
  metalness: number;
}

export interface TableSpec {
  id: string;
  name: string;
  description: string;
  price: number;
  feltColor: string;
  feltHighlight: string;
  railColor: string;
  pocketMetalColor: string;
  ambientColor: string;
  frictionScale: number; // subtle speed difference
}

export type RoomThemeId =
  | 'wild_west_saloon'
  | 'japanese_izakaya'
  | 'neon_retro'
  | 'brazilian_boteco'
  | 'irish_pub'
  | 'classic_club';

export interface RoomThemeSpec {
  id: RoomThemeId;
  name: string;
  description: string;
  swatches: [string, string, string, string];
  ambientColor: string;
}

export interface AchievementSpec {
  id: string;
  title: string;
  description: string;
  rewardCoins: number;
  category: 'Partidas' | 'Habilidade' | 'Coleção' | 'Competitivo';
}

export interface PlayerProfile {
  uid: string;
  displayName: string;
  avatarInitials: string;
  elo: number;
  tier: RankTier;
  wins: number;
  losses: number;
  streak: number;
  coins: number;
  equippedCueId: string;
  equippedTableId: string;
  unlockedCueIds: string[];
  unlockedTableIds: string[];
  unlockedAchievementIds: string[];
  dailyRewardStreak: number;
  lastDailyClaimDay: string;
  tournamentPoints: number;
  campaignStage: number; // 1..10 unlocked round, 11 = all 10 conquered
}

export interface UserPreferences {
  soundVolume: number;
  musicVolume: number;
  voiceAutoJoin: boolean;
}

export interface WeeklyTournament {
  id: string;
  title: string;
  weekKey: string;
  entryFee: number;
  prizePool: number;
  status: 'active' | 'completed';
  startsAt: string;
  endsAt: string;
}

export interface TournamentEntry {
  uid: string;
  tournamentId: string;
  displayName: string;
  elo: number;
  points: number;
  wins: number;
  matchesPlayed: number;
}

export interface MatchRecord {
  matchId: string;
  ownerId: string;
  mode: GameMode;
  opponentName: string;
  won: boolean;
  eloDelta: number;
  ballsPotted: number;
  maxCombo: number;
  durationSec: number;
  createdAtMs?: number;
}

export interface BallSnapshot {
  id: number;
  x: number;
  z: number;
  potted: boolean;
}

export interface ShotPayload {
  angle: number; // radians in XZ plane
  power: number; // 0..1
  spinX: number; // -1..1 (side english)
  spinY: number; // -1..1 (top/back spin)
  cueId: string;
}

export interface RoomPlayerInfo {
  uid: string;
  displayName: string;
  elo: number;
  tier: RankTier;
  cueId: string;
  tableId: string;
  voiceMuted: boolean;
}

export interface MultiplayerRoomState {
  roomId: string;
  mode: 'online_ranked' | 'online_casual' | 'tournament';
  isPrivate: boolean;
  tableId: string;
  status: 'waiting' | 'playing' | 'finished';
  players: RoomPlayerInfo[];
  currentTurnUid: string | null;
  ballInHandUid: string | null;
  playerGroups: Record<string, BallGroup>;
  winnerUid: string | null;
  turnNumber: number;
  balls: BallSnapshot[] | null;
}

export interface ChatMessage {
  id: string;
  senderUid: string;
  senderName: string;
  text: string;
  timestamp: number;
}
