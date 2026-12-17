import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { getCurrentWeekInfo, getTierForElo } from './data/catalog';
import type {
  MatchRecord,
  PlayerProfile,
  TournamentEntry,
  UserPreferences,
  WeeklyTournament,
} from './types/game';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export async function signInWithGooglePopup(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48) || 'id';
}

function loadLocalCampaignStage(uid: string): number {
  try {
    const raw = localStorage.getItem(`sinuca_royale_campaign_v1_${uid}`);
    const parsed = Number(raw || '1');
    return Number.isFinite(parsed) ? Math.max(1, Math.min(100, Math.round(parsed))) : 1;
  } catch {
    return 1;
  }
}

function saveLocalCampaignStage(uid: string, stage: number): void {
  try {
    const clean = Math.max(1, Math.min(100, Math.round(stage || 1)));
    localStorage.setItem(`sinuca_royale_campaign_v1_${uid}`, String(clean));
  } catch {
    // Ignore storage error
  }
}

export async function ensurePlayerDocuments(user: User): Promise<{
  profile: PlayerProfile;
  prefs: UserPreferences;
}> {
  const uid = sanitizeId(user.uid);
  const playerPath = `players/${uid}`;
  const privatePath = `users_private/${uid}`;

  let profile: PlayerProfile | null = null;
  try {
    const snap = await getDoc(doc(db, 'players', uid));
    if (snap.exists()) {
      const data = snap.data();
      profile = {
        uid: String(data.uid),
        displayName: String(data.displayName),
        avatarInitials: String(data.avatarInitials),
        elo: Number(data.elo),
        tier: getTierForElo(Number(data.elo)),
        wins: Number(data.wins || 0),
        losses: Number(data.losses || 0),
        streak: Number(data.streak || 0),
        coins: Number(data.coins || 0),
        equippedCueId: String(data.equippedCueId || 'cue_classic_maple'),
        equippedTableId: String(data.equippedTableId || 'table_emerald_club'),
        unlockedCueIds: Array.isArray(data.unlockedCueIds) ? data.unlockedCueIds.map(String) : ['cue_classic_maple'],
        unlockedTableIds: Array.isArray(data.unlockedTableIds) ? data.unlockedTableIds.map(String) : ['table_emerald_club'],
        unlockedAchievementIds: Array.isArray(data.unlockedAchievementIds) ? data.unlockedAchievementIds.map(String) : [],
        dailyRewardStreak: Number(data.dailyRewardStreak || 0),
        lastDailyClaimDay: String(data.lastDailyClaimDay || ''),
        tournamentPoints: Number(data.tournamentPoints || 0),
        campaignStage: loadLocalCampaignStage(uid),
      };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, playerPath);
  }

  if (!profile) {
    const displayName = (user.displayName || 'Jogador Clube').slice(0, 40);
    const localStage = loadLocalCampaignStage(uid);
    profile = {
      uid,
      displayName,
      avatarInitials: makeInitials(displayName),
      elo: 1000,
      tier: 'Prata',
      wins: 0,
      losses: 0,
      streak: 0,
      coins: 500,
      equippedCueId: 'cue_classic_maple',
      equippedTableId: 'table_emerald_club',
      unlockedCueIds: ['cue_classic_maple'],
      unlockedTableIds: ['table_emerald_club'],
      unlockedAchievementIds: [],
      dailyRewardStreak: 0,
      lastDailyClaimDay: '',
      tournamentPoints: 0,
      campaignStage: localStage,
    };

    try {
      const { campaignStage: _localOnlyStage, ...firestoreProfile } = profile;
      await setDoc(doc(db, 'players', uid), {
        ...firestoreProfile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, playerPath);
    }
  }

  let prefs: UserPreferences = {
    soundVolume: 0.75,
    musicVolume: 0.35,
    voiceAutoJoin: false,
  };

  try {
    const privSnap = await getDoc(doc(db, 'users_private', uid));
    if (privSnap.exists()) {
      const p = privSnap.data();
      prefs = {
        soundVolume: Number(p.soundVolume ?? 0.75),
        musicVolume: Number(p.musicVolume ?? 0.35),
        voiceAutoJoin: Boolean(p.voiceAutoJoin ?? false),
      };
    } else {
      await setDoc(doc(db, 'users_private', uid), {
        uid,
        email: String(user.email || '').slice(0, 120),
        ...prefs,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, privatePath);
  }

  return { profile, prefs };
}

export async function savePlayerProfile(profile: PlayerProfile): Promise<void> {
  const uid = sanitizeId(profile.uid);
  saveLocalCampaignStage(uid, profile.campaignStage);
  const path = `players/${uid}`;
  try {
    await updateDoc(doc(db, 'players', uid), {
      displayName: profile.displayName.slice(0, 40),
      avatarInitials: profile.avatarInitials.slice(0, 4),
      elo: Math.max(0, Math.min(5000, Math.round(profile.elo))),
      tier: getTierForElo(profile.elo),
      wins: Math.max(0, Math.round(profile.wins)),
      losses: Math.max(0, Math.round(profile.losses)),
      streak: Math.max(0, Math.round(profile.streak)),
      coins: Math.max(0, Math.round(profile.coins)),
      equippedCueId: sanitizeId(profile.equippedCueId),
      equippedTableId: sanitizeId(profile.equippedTableId),
      unlockedCueIds: profile.unlockedCueIds.slice(0, 20).map(sanitizeId),
      unlockedTableIds: profile.unlockedTableIds.slice(0, 20).map(sanitizeId),
      unlockedAchievementIds: profile.unlockedAchievementIds.slice(0, 30).map(sanitizeId),
      dailyRewardStreak: Math.max(0, Math.min(365, Math.round(profile.dailyRewardStreak))),
      lastDailyClaimDay: profile.lastDailyClaimDay.slice(0, 16),
      tournamentPoints: Math.max(0, Math.round(profile.tournamentPoints)),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function saveUserPreferences(uid: string, prefs: UserPreferences): Promise<void> {
  const cleanUid = sanitizeId(uid);
  const path = `users_private/${cleanUid}`;
  try {
    await updateDoc(doc(db, 'users_private', cleanUid), {
      soundVolume: Math.max(0, Math.min(1, prefs.soundVolume)),
      musicVolume: Math.max(0, Math.min(1, prefs.musicVolume)),
      voiceAutoJoin: Boolean(prefs.voiceAutoJoin),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function fetchGlobalLeaderboard(maxRows = 25): Promise<PlayerProfile[]> {
  const path = 'players';
  try {
    const q = query(collection(db, path), orderBy('elo', 'desc'), limit(maxRows));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const elo = Number(data.elo || 1000);
      return {
        uid: String(data.uid),
        displayName: String(data.displayName),
        avatarInitials: String(data.avatarInitials || 'SR'),
        elo,
        tier: getTierForElo(elo),
        wins: Number(data.wins || 0),
        losses: Number(data.losses || 0),
        streak: Number(data.streak || 0),
        coins: Number(data.coins || 0),
        equippedCueId: String(data.equippedCueId || 'cue_classic_maple'),
        equippedTableId: String(data.equippedTableId || 'table_emerald_club'),
        unlockedCueIds: Array.isArray(data.unlockedCueIds) ? data.unlockedCueIds.map(String) : ['cue_classic_maple'],
        unlockedTableIds: Array.isArray(data.unlockedTableIds) ? data.unlockedTableIds.map(String) : ['table_emerald_club'],
        unlockedAchievementIds: Array.isArray(data.unlockedAchievementIds) ? data.unlockedAchievementIds.map(String) : [],
        dailyRewardStreak: Number(data.dailyRewardStreak || 0),
        lastDailyClaimDay: String(data.lastDailyClaimDay || ''),
        tournamentPoints: Number(data.tournamentPoints || 0),
        campaignStage: Math.max(1, Number(data.campaignStage || 1)),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function recordMatchHistory(record: MatchRecord): Promise<void> {
  const cleanId = sanitizeId(record.matchId);
  const path = `matches/${cleanId}`;
  const firestoreMode =
    record.mode === 'campaign' ? 'bot_hard' : record.mode;
  try {
    await setDoc(doc(db, 'matches', cleanId), {
      matchId: cleanId,
      ownerId: sanitizeId(record.ownerId),
      mode: firestoreMode,
      opponentName: record.opponentName.slice(0, 40),
      won: Boolean(record.won),
      eloDelta: Math.max(-200, Math.min(200, Math.round(record.eloDelta))),
      ballsPotted: Math.max(0, Math.min(16, Math.round(record.ballsPotted))),
      maxCombo: Math.max(0, Math.min(16, Math.round(record.maxCombo))),
      durationSec: Math.max(0, Math.min(7200, Math.round(record.durationSec))),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchPlayerMatches(uid: string, maxRows = 15): Promise<MatchRecord[]> {
  const cleanUid = sanitizeId(uid);
  const path = 'matches';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', cleanUid),
      orderBy('createdAt', 'desc'),
      limit(maxRows),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const ts = data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now();
      return {
        matchId: String(data.matchId),
        ownerId: String(data.ownerId),
        mode: data.mode,
        opponentName: String(data.opponentName),
        won: Boolean(data.won),
        eloDelta: Number(data.eloDelta || 0),
        ballsPotted: Number(data.ballsPotted || 0),
        maxCombo: Number(data.maxCombo || 0),
        durationSec: Number(data.durationSec || 0),
        createdAtMs: ts,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function ensureActiveWeeklyTournament(): Promise<WeeklyTournament> {
  const info = getCurrentWeekInfo();
  const path = `tournaments/${info.id}`;
  try {
    const snap = await getDoc(doc(db, 'tournaments', info.id));
    if (snap.exists()) {
      const d = snap.data();
      return {
        id: String(d.id),
        title: String(d.title),
        weekKey: String(d.weekKey),
        entryFee: Number(d.entryFee || 200),
        prizePool: Number(d.prizePool || 15000),
        status: d.status === 'completed' ? 'completed' : 'active',
        startsAt: String(d.startsAt),
        endsAt: String(d.endsAt),
      };
    }

    const created: WeeklyTournament = {
      id: info.id,
      title: info.title,
      weekKey: info.weekKey,
      entryFee: 200,
      prizePool: 15000,
      status: 'active',
      startsAt: info.startsAt,
      endsAt: info.endsAt,
    };

    await setDoc(doc(db, 'tournaments', info.id), {
      ...created,
      createdAt: serverTimestamp(),
    });
    return created;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchTournamentStandings(tournamentId: string): Promise<TournamentEntry[]> {
  const cleanTid = sanitizeId(tournamentId);
  const path = `tournaments/${cleanTid}/entries`;
  try {
    const q = query(
      collection(db, 'tournaments', cleanTid, 'entries'),
      where('tournamentId', '==', cleanTid),
      orderBy('points', 'desc'),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid),
        tournamentId: String(data.tournamentId),
        displayName: String(data.displayName),
        elo: Number(data.elo || 1000),
        points: Number(data.points || 0),
        wins: Number(data.wins || 0),
        matchesPlayed: Number(data.matchesPlayed || 0),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function joinWeeklyTournament(
  tournamentId: string,
  profile: PlayerProfile,
): Promise<TournamentEntry> {
  const cleanTid = sanitizeId(tournamentId);
  const cleanUid = sanitizeId(profile.uid);
  const path = `tournaments/${cleanTid}/entries/${cleanUid}`;
  const entry: TournamentEntry = {
    uid: cleanUid,
    tournamentId: cleanTid,
    displayName: profile.displayName.slice(0, 40),
    elo: profile.elo,
    points: 0,
    wins: 0,
    matchesPlayed: 0,
  };
  try {
    await setDoc(doc(db, 'tournaments', cleanTid, 'entries', cleanUid), {
      ...entry,
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return entry;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateTournamentEntryScore(
  tournamentId: string,
  entry: TournamentEntry,
): Promise<void> {
  const cleanTid = sanitizeId(tournamentId);
  const cleanUid = sanitizeId(entry.uid);
  const path = `tournaments/${cleanTid}/entries/${cleanUid}`;
  try {
    await updateDoc(doc(db, 'tournaments', cleanTid, 'entries', cleanUid), {
      displayName: entry.displayName.slice(0, 40),
      elo: Math.max(0, Math.round(entry.elo)),
      points: Math.max(0, Math.round(entry.points)),
      wins: Math.max(0, Math.round(entry.wins)),
      matchesPlayed: Math.max(0, Math.round(entry.matchesPlayed)),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}
