import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Award } from 'lucide-react';
import {
  ACHIEVEMENTS_CATALOG,
  CUE_CATALOG,
  DAILY_REWARD_AMOUNTS,
  ROOM_THEMES,
  TABLE_CATALOG,
  calculateEloDelta,
  getCampaignStage,
  getTierForElo,
  getTodayKey,
} from './data/catalog';
import { audioEngine } from './engine/audio';
import {
  auth,
  ensureActiveWeeklyTournament,
  ensurePlayerDocuments,
  fetchGlobalLeaderboard,
  fetchPlayerMatches,
  fetchTournamentStandings,
  joinWeeklyTournament,
  recordMatchHistory,
  savePlayerProfile,
  saveUserPreferences,
  signInWithGooglePopup,
  signOutAccount,
  updateTournamentEntryScore,
} from './firebase';
import {
  CustomizeView,
  LeaderboardView,
  PlayView,
  TournamentsView,
} from './components/LobbyViews';
import { MatchArena, type MatchResultSummary } from './components/MatchArena';
import { PreMatchModal, type PendingMatchLaunch } from './components/PreMatchModal';
import { multiplayerClient } from './services/multiplayer';
import type {
  GameMode,
  MatchRecord,
  MultiplayerRoomState,
  PlayerProfile,
  RoomThemeId,
  TournamentEntry,
  UserPreferences,
  WeeklyTournament,
} from './types/game';

type NavSection = 'jogar' | 'torneios' | 'personalizar' | 'classificacao';

const LOCAL_GUEST_KEY = 'sinuca_royale_guest_profile_v1';
const LOCAL_ROOM_THEME_KEY = 'sinuca_royale_room_theme_v6';

function loadSavedRoomTheme(): RoomThemeId {
  try {
    const raw = localStorage.getItem(LOCAL_ROOM_THEME_KEY);
    if (
      raw === 'wild_west_saloon' ||
      raw === 'japanese_izakaya' ||
      raw === 'neon_retro' ||
      raw === 'brazilian_boteco' ||
      raw === 'irish_pub' ||
      raw === 'classic_club'
    ) {
      return raw;
    }
  } catch {
    // Ignore storage error
  }
  return 'wild_west_saloon';
}

function createDefaultGuestProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(LOCAL_GUEST_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PlayerProfile;
      return {
        ...parsed,
        campaignStage: Math.max(1, Number(parsed.campaignStage || 1)),
      };
    }
  } catch {
    // Ignore storage error
  }
  const guestId = `guest_${Math.random().toString(36).slice(2, 10)}`;
  const profile: PlayerProfile = {
    uid: guestId,
    displayName: 'Convidado Clube',
    avatarInitials: 'CC',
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
    campaignStage: 1,
  };
  try {
    localStorage.setItem(LOCAL_GUEST_KEY, JSON.stringify(profile));
  } catch {
    // Ignore
  }
  return profile;
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<PlayerProfile>(() => createDefaultGuestProfile());
  const [prefs, setPrefs] = useState<UserPreferences>({
    soundVolume: 0.75,
    musicVolume: 0.35,
    voiceAutoJoin: false,
  });
  const [roomTheme, setRoomTheme] = useState<RoomThemeId>(() => loadSavedRoomTheme());

  const [section, setSection] = useState<NavSection>('jogar');
  const [leaderboard, setLeaderboard] = useState<PlayerProfile[]>([]);
  const [matches, setMatches] = useState<MatchRecord[]>([]);
  const [tournament, setTournament] = useState<WeeklyTournament | null>(null);
  const [standings, setStandings] = useState<TournamentEntry[]>([]);

  const [wsConnected, setWsConnected] = useState(false);
  const [waitingQueueMode, setWaitingQueueMode] = useState<string | null>(null);
  const [activeRoom, setActiveRoom] = useState<MultiplayerRoomState | null>(null);
  const [activeMatch, setActiveMatch] = useState<{
    mode: GameMode;
    room: MultiplayerRoomState | null;
    campaignStageNumber?: number;
    tableIdOverride?: string;
  } | null>(null);
  const [pendingLaunch, setPendingLaunch] = useState<PendingMatchLaunch | null>(null);

  const [toast, setToast] = useState<{ title: string; subtitle: string } | null>(null);

  const showToast = (title: string, subtitle: string) => {
    setToast({ title, subtitle });
    window.setTimeout(() => setToast(null), 4200);
  };

  // Subscribe to Firebase Auth
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        try {
          const { profile: loaded, prefs: loadedPrefs } = await ensurePlayerDocuments(nextUser);
          setProfile(loaded);
          setPrefs(loadedPrefs);
          audioEngine.setVolumes(loadedPrefs.soundVolume, loadedPrefs.musicVolume);
        } catch (err) {
          console.error(err);
        }
      } else {
        setProfile(createDefaultGuestProfile());
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Connect WebSocket once authReady
  useEffect(() => {
    if (!authReady || activeMatch) return;
    multiplayerClient.connect(profile.uid);
    multiplayerClient.setListeners({
      onConnectionChange: (c) => setWsConnected(c),
      onQueueWaiting: (m) => setWaitingQueueMode(m),
      onQueueLeft: () => setWaitingQueueMode(null),
      onRoomState: (room) => {
        setActiveRoom(room);
        if (room.status === 'playing') {
          setWaitingQueueMode(null);
          setPendingLaunch(null);
          setActiveMatch({ mode: room.mode, room });
        }
      },
      onRoomStarted: (room) => {
        setWaitingQueueMode(null);
        setPendingLaunch(null);
        setActiveRoom(room);
        setActiveMatch({ mode: room.mode, room });
      },
      onError: (msg) => {
        showToast('Aviso do Salão', msg);
      },
    });
  }, [authReady, profile.uid, activeMatch]);

  // Load Firestore club data when authenticated
  const refreshClubData = async (uid: string) => {
    if (!user) return;
    try {
      const [lb, myMatches, activeT] = await Promise.all([
        fetchGlobalLeaderboard(25),
        fetchPlayerMatches(uid, 15),
        ensureActiveWeeklyTournament(),
      ]);
      setLeaderboard(lb);
      setMatches(myMatches);
      setTournament(activeT);
      const entries = await fetchTournamentStandings(activeT.id);
      setStandings(entries);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (authReady && user) {
      void refreshClubData(profile.uid);
    }
  }, [authReady, user, profile.uid]);

  const persistProfile = async (next: PlayerProfile) => {
    setProfile(next);
    if (user) {
      await savePlayerProfile(next);
    } else {
      try {
        localStorage.setItem(LOCAL_GUEST_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
    }
  };

  const evaluateAndUnlockAchievements = (
    candidate: PlayerProfile,
    extra?: {
      breakPot?: boolean;
      maxCombo?: number;
      usedSpinShot?: boolean;
      mode?: GameMode;
      won?: boolean;
    },
  ): PlayerProfile => {
    const unlocked = new Set(candidate.unlockedAchievementIds);
    let bonusCoins = 0;
    const newlyUnlocked: string[] = [];

    const tryUnlock = (id: string, condition: boolean) => {
      if (condition && !unlocked.has(id)) {
        unlocked.add(id);
        const spec = ACHIEVEMENTS_CATALOG.find((a) => a.id === id);
        if (spec) {
          bonusCoins += spec.rewardCoins;
          newlyUnlocked.push(spec.title);
        }
      }
    };

    tryUnlock('ach_first_win', candidate.wins >= 1);
    tryUnlock('ach_break_pot', Boolean(extra?.breakPot));
    tryUnlock('ach_combo_3', (extra?.maxCombo || 0) >= 3);
    tryUnlock('ach_combo_5', (extra?.maxCombo || 0) >= 5);
    tryUnlock('ach_spin_shot', Boolean(extra?.usedSpinShot && extra?.won));
    tryUnlock('ach_bot_hard', Boolean(extra?.mode === 'bot_hard' && extra?.won));
    tryUnlock(
      'ach_online_debut',
      Boolean(extra?.mode === 'online_casual' || extra?.mode === 'online_ranked'),
    );
    tryUnlock('ach_tournament_entry', candidate.tournamentPoints > 0);
    tryUnlock('ach_win_streak_3', candidate.streak >= 3);
    tryUnlock('ach_cue_collector', candidate.unlockedCueIds.length >= 3);
    tryUnlock('ach_table_patron', candidate.unlockedTableIds.length >= 2);
    tryUnlock('ach_gold_rank', candidate.elo >= 1250);
    tryUnlock('ach_campaign_champion', (candidate.campaignStage || 1) >= 11);

    if (newlyUnlocked.length > 0) {
      audioEngine.playAchievementChime();
      showToast('Conquista Desbloqueada!', `${newlyUnlocked[0]} (+${bonusCoins} moedas)`);
    }

    return {
      ...candidate,
      coins: candidate.coins + bonusCoins,
      unlockedAchievementIds: Array.from(unlocked),
    };
  };

  const handleUpdatePrefs = async (next: UserPreferences) => {
    setPrefs(next);
    audioEngine.setVolumes(next.soundVolume, next.musicVolume);
    if (user) {
      await saveUserPreferences(profile.uid, next);
    }
  };

  const handleSignIn = async () => {
    try {
      audioEngine.unlock();
      await signInWithGooglePopup();
      showToast('Bem-vindo ao Clube', 'Conta Google conectada com sucesso.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Falha no login';
      showToast('Autenticação', msg);
    }
  };

  const handleSignOut = async () => {
    await signOutAccount();
    setLeaderboard([]);
    setMatches([]);
    setStandings([]);
    showToast('Sessão encerrada', 'Você voltou ao modo visitante.');
  };

  const handleClaimDailyReward = async () => {
    const today = getTodayKey();
    if (profile.lastDailyClaimDay === today) return;
    const reward = DAILY_REWARD_AMOUNTS[profile.dailyRewardStreak % 7];
    const next: PlayerProfile = {
      ...profile,
      coins: profile.coins + reward,
      dailyRewardStreak: profile.dailyRewardStreak + 1,
      lastDailyClaimDay: today,
    };
    audioEngine.playAchievementChime();
    await persistProfile(next);
    showToast('Recompensa Diária', `+${reward} moedas adicionadas à sua conta!`);
  };

  const handleUnlockCue = async (cueId: string) => {
    const spec = CUE_CATALOG.find((c) => c.id === cueId);
    if (!spec || profile.coins < spec.price || profile.unlockedCueIds.includes(cueId)) return;
    let next: PlayerProfile = {
      ...profile,
      coins: profile.coins - spec.price,
      unlockedCueIds: [...profile.unlockedCueIds, cueId],
      equippedCueId: cueId,
    };
    next = evaluateAndUnlockAchievements(next);
    await persistProfile(next);
    showToast('Taco Desbloqueado', `${spec.name} equipado!`);
  };

  const handleEquipCue = async (cueId: string) => {
    if (!profile.unlockedCueIds.includes(cueId)) return;
    await persistProfile({ ...profile, equippedCueId: cueId });
  };

  const handleUnlockTable = async (tableId: string) => {
    const spec = TABLE_CATALOG.find((t) => t.id === tableId);
    if (!spec || profile.coins < spec.price || profile.unlockedTableIds.includes(tableId)) return;
    let next: PlayerProfile = {
      ...profile,
      coins: profile.coins - spec.price,
      unlockedTableIds: [...profile.unlockedTableIds, tableId],
      equippedTableId: tableId,
    };
    next = evaluateAndUnlockAchievements(next);
    await persistProfile(next);
    showToast('Mesa Desbloqueada', `${spec.name} ativada!`);
  };

  const handleEquipTable = async (tableId: string) => {
    if (!profile.unlockedTableIds.includes(tableId)) return;
    await persistProfile({ ...profile, equippedTableId: tableId });
  };

  const handleSelectRoomTheme = (nextTheme: RoomThemeId, silent = false) => {
    setRoomTheme(nextTheme);
    try {
      localStorage.setItem(LOCAL_ROOM_THEME_KEY, nextTheme);
    } catch {
      // Ignore storage error
    }
    if (!silent) {
      const label = ROOM_THEMES.find((t) => t.id === nextTheme)?.name ?? 'Bar';
      showToast('Ambiente do Bar', `${label} selecionado!`);
    }
  };

  const handleConfirmPendingLaunch = (options?: { tableIdOverride?: string }) => {
    if (!pendingLaunch) return;
    const launch = pendingLaunch;
    setPendingLaunch(null);
    audioEngine.unlock();

    switch (launch.kind) {
      case 'campaign':
        if (prefs.musicVolume > 0) audioEngine.startAmbientMusic();
        setActiveMatch({
          mode: 'campaign',
          room: null,
          campaignStageNumber: launch.stageNumber,
          tableIdOverride: options?.tableIdOverride,
        });
        break;
      case 'bot':
        if (prefs.musicVolume > 0) audioEngine.startAmbientMusic();
        setActiveMatch({ mode: launch.mode, room: null });
        break;
      case 'tournament':
        if (prefs.musicVolume > 0) audioEngine.startAmbientMusic();
        setActiveMatch({ mode: 'tournament', room: null });
        break;
      case 'queue':
        multiplayerClient.joinQueue(profile, launch.mode);
        break;
      case 'create_room':
        multiplayerClient.createRoom(profile, launch.mode, launch.isPrivate);
        break;
      case 'join_room':
        multiplayerClient.joinRoom(profile, launch.code);
        break;
      case 'edit_only':
        break;
    }
  };

  const handleJoinTournament = async () => {
    if (!user || !tournament) {
      showToast('Login necessário', 'Entre com sua conta Google para disputar a Copa Semanal.');
      return;
    }
    if (profile.coins < tournament.entryFee) return;
    const next = { ...profile, coins: profile.coins - tournament.entryFee };
    await persistProfile(next);
    await joinWeeklyTournament(tournament.id, next);
    await refreshClubData(next.uid);
    showToast('Inscrição Confirmada', `Você entrou na ${tournament.title}!`);
  };

  const handleMatchFinished = async (result: MatchResultSummary) => {
    const isRankedImpact =
      result.mode === 'online_ranked' ||
      result.mode === 'tournament' ||
      result.mode === 'campaign' ||
      result.mode === 'bot_hard' ||
      result.mode === 'bot_medium';
    const eloDelta = isRankedImpact
      ? calculateEloDelta(
          profile.elo,
          result.opponentElo,
          result.won,
          result.mode === 'online_ranked' ? 36 : 20,
        )
      : 0;

    const nextElo = Math.max(100, profile.elo + eloDelta);
    const rewardCoins = result.rewardCoins ?? (result.won ? 180 : 45);
    const tPointsDelta = result.mode === 'tournament' ? (result.won ? 100 : 25) : 0;
    const currentCampaignStage = Math.max(1, profile.campaignStage || 1);
    const nextCampaignStage =
      result.mode === 'campaign' && result.won && result.campaignStageNumber
        ? Math.max(currentCampaignStage, Math.min(11, result.campaignStageNumber + 1))
        : currentCampaignStage;

    let next: PlayerProfile = {
      ...profile,
      elo: nextElo,
      tier: getTierForElo(nextElo),
      wins: profile.wins + (result.won ? 1 : 0),
      losses: profile.losses + (result.won ? 0 : 1),
      streak: result.won ? profile.streak + 1 : 0,
      coins: profile.coins + rewardCoins,
      tournamentPoints: profile.tournamentPoints + tPointsDelta,
      campaignStage: nextCampaignStage,
    };

    next = evaluateAndUnlockAchievements(next, {
      breakPot: result.breakPot,
      maxCombo: result.maxCombo,
      usedSpinShot: result.usedSpinShot,
      mode: result.mode,
      won: result.won,
    });

    await persistProfile(next);

    if (user) {
      const matchId = `m_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      await recordMatchHistory({
        matchId,
        ownerId: next.uid,
        mode: result.mode,
        opponentName: result.opponentName,
        won: result.won,
        eloDelta,
        ballsPotted: result.ballsPotted,
        maxCombo: result.maxCombo,
        durationSec: result.durationSec,
      });

      if (result.mode === 'tournament' && tournament) {
        const existingEntry = standings.find((s) => s.uid === next.uid);
        if (existingEntry) {
          await updateTournamentEntryScore(tournament.id, {
            ...existingEntry,
            displayName: next.displayName,
            elo: next.elo,
            points: existingEntry.points + tPointsDelta,
            wins: existingEntry.wins + (result.won ? 1 : 0),
            matchesPlayed: existingEntry.matchesPlayed + 1,
          });
        }
      }

      void refreshClubData(next.uid);
    }
  };

  if (activeMatch) {
    const activeCampaignStage =
      activeMatch.mode === 'campaign' && activeMatch.campaignStageNumber
        ? getCampaignStage(activeMatch.campaignStageNumber)
        : null;
    return (
      <MatchArena
        profile={profile}
        prefs={prefs}
        mode={activeMatch.mode}
        room={activeMatch.room}
        roomTheme={roomTheme}
        tableIdOverride={activeMatch.tableIdOverride}
        campaignStage={activeCampaignStage}
        onAdvanceCampaignStage={(nextStageNumber) => {
          const keepTable =
            activeMatch.tableIdOverride &&
            profile.unlockedTableIds.includes(activeMatch.tableIdOverride)
              ? activeMatch.tableIdOverride
              : undefined;
          setActiveMatch({
            mode: 'campaign',
            room: null,
            campaignStageNumber: nextStageNumber,
            tableIdOverride: keepTable,
          });
        }}
        onUpdatePrefs={handleUpdatePrefs}
        onMatchFinished={(res) => void handleMatchFinished(res)}
        onExit={() => {
          setActiveMatch(null);
          setActiveRoom(null);
          if (user) void refreshClubData(profile.uid);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#0B0E11] text-slate-100 flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="border-b border-white/8 bg-[#0B0E11]/95 sticky top-0 z-30">
        <div className="max-w-[1280px] mx-auto px-6 py-4 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setSection('jogar')}
            className="text-lg font-display font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            Sinuca Royale 3D
          </button>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-400">
            {(
              [
                ['jogar', 'Jogar'],
                ['torneios', 'Torneio'],
                ['personalizar', 'Equipar'],
                ['classificacao', 'Ranking'],
              ] as [NavSection, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSection(id)}
                className={`transition-colors whitespace-nowrap shrink-0 pb-0.5 border-b-2 ${
                  section === id
                    ? 'text-white border-[#D4A843]'
                    : 'border-transparent hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#141A22] border border-white/12 rounded-lg hover:bg-[#1C242E] transition-colors whitespace-nowrap shrink-0"
              >
                {profile.displayName} · Sair
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleSignIn()}
                className="px-4 py-2 text-xs font-semibold text-[#0B0E11] bg-[#D4A843] rounded-lg hover:bg-[#E2B955] transition-colors whitespace-nowrap shrink-0"
              >
                Entrar com Google
              </button>
            )}
          </div>
        </div>

        {/* Mobile Nav Row */}
        <div className="md:hidden flex items-center gap-5 px-6 pb-3 overflow-x-auto text-xs font-medium text-slate-400">
          {(
            [
              ['jogar', 'Jogar'],
              ['torneios', 'Torneio'],
              ['personalizar', 'Equipar'],
              ['classificacao', 'Ranking'],
            ] as [NavSection, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id)}
              className={`whitespace-nowrap shrink-0 pb-1 border-b-2 ${
                section === id ? 'text-white border-[#D4A843]' : 'border-transparent'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-6 py-8">
        {section === 'jogar' && (
          <PlayView
            profile={profile}
            roomTheme={roomTheme}
            wsConnected={wsConnected}
            waitingQueueMode={waitingQueueMode}
            activeRoom={activeRoom}
            onStartBotMatch={(mode) => {
              audioEngine.unlock();
              setPendingLaunch({ kind: 'bot', mode });
            }}
            onStartCampaignStage={(stageNumber) => {
              audioEngine.unlock();
              setPendingLaunch({ kind: 'campaign', stageNumber });
            }}
            onCreateOnlineRoom={(mode, isPrivate) => {
              audioEngine.unlock();
              setPendingLaunch({ kind: 'create_room', mode, isPrivate });
            }}
            onJoinOnlineRoom={(code, meta) => {
              audioEngine.unlock();
              setPendingLaunch({
                kind: 'join_room',
                code,
                hostName: meta?.hostName,
                hostTableId: meta?.hostTableId,
              });
            }}
            onJoinQueue={(mode) => {
              audioEngine.unlock();
              setPendingLaunch({ kind: 'queue', mode });
            }}
            onLeaveQueue={() => multiplayerClient.leaveQueue()}
            onLeaveRoom={() => {
              multiplayerClient.leaveRoom();
              setActiveRoom(null);
            }}
            onClaimDailyReward={() => void handleClaimDailyReward()}
            onOpenLoadout={(initialTab) => {
              setPendingLaunch({ kind: 'edit_only', initialTab });
            }}
          />
        )}

        {section === 'torneios' && (
          <TournamentsView
            profile={profile}
            tournament={tournament}
            standings={standings}
            onJoinTournament={() => void handleJoinTournament()}
            onPlayTournamentMatch={() => {
              audioEngine.unlock();
              setPendingLaunch({ kind: 'tournament' });
            }}
          />
        )}

        {section === 'personalizar' && (
          <CustomizeView
            profile={profile}
            prefs={prefs}
            roomTheme={roomTheme}
            onUnlockCue={(id) => void handleUnlockCue(id)}
            onEquipCue={(id) => void handleEquipCue(id)}
            onUnlockTable={(id) => void handleUnlockTable(id)}
            onEquipTable={(id) => void handleEquipTable(id)}
            onSelectRoomTheme={handleSelectRoomTheme}
            onUpdatePrefs={(next) => void handleUpdatePrefs(next)}
          />
        )}

        {section === 'classificacao' && (
          <LeaderboardView
            profile={profile}
            leaderboard={leaderboard}
            matches={matches}
          />
        )}
      </main>

      {pendingLaunch && (
        <PreMatchModal
          launch={pendingLaunch}
          profile={profile}
          roomTheme={roomTheme}
          onSelectRoomTheme={(id) => handleSelectRoomTheme(id, true)}
          onEquipTable={(id) => void handleEquipTable(id)}
          onUnlockTable={(id) => void handleUnlockTable(id)}
          onEquipCue={(id) => void handleEquipCue(id)}
          onUnlockCue={(id) => void handleUnlockCue(id)}
          onConfirm={handleConfirmPendingLaunch}
          onClose={() => setPendingLaunch(null)}
        />
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#141A22] border border-[#D4A843]/50 rounded-xl px-4 py-3 flex items-center gap-3 shadow-xl max-w-sm">
          <Award className="w-5 h-5 text-[#D4A843] shrink-0" />
          <div>
            <div className="text-xs font-semibold text-white">{toast.title}</div>
            <div className="text-xs text-slate-300">{toast.subtitle}</div>
          </div>
        </div>
      )}
    </div>
  );
}
