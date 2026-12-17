import React, { useEffect, useState } from 'react';
import {
  Award,
  Bot,
  Check,
  ChevronRight,
  Coins,
  Copy,
  Flag,
  Gift,
  Globe,
  KeyRound,
  Lock,
  Maximize2,
  Minimize2,
  Music,
  Play,
  RefreshCw,
  Swords,
  Trophy,
  Users,
  Volume2,
} from 'lucide-react';
import { useFullscreen } from '../hooks/useFullscreen';
import { CuePreviewSvg, RoomThemePreviewSvg, TablePreviewSvg } from './EquipmentPreviews';
import type { LoadoutTab } from './PreMatchModal';
import {
  ACHIEVEMENTS_CATALOG,
  CAMPAIGN_STAGES,
  CUE_CATALOG,
  DAILY_REWARD_AMOUNTS,
  RANK_TIERS,
  ROOM_THEMES,
  TABLE_CATALOG,
  getCueById,
  getCurrentWeekInfo,
  getTableById,
  getTierColor,
  getTodayKey,
} from '../data/catalog';
import { audioEngine } from '../engine/audio';
import type {
  GameMode,
  MatchRecord,
  MultiplayerRoomState,
  PlayerProfile,
  RoomThemeId,
  TournamentEntry,
  UserPreferences,
  WeeklyTournament,
} from '../types/game';

interface PublicRoomSummary {
  roomId: string;
  mode: 'online_ranked' | 'online_casual' | 'tournament';
  tableId: string;
  hostName: string;
  hostElo: number;
  hostTier: string;
}

interface PlayViewProps {
  profile: PlayerProfile;
  roomTheme: RoomThemeId;
  wsConnected: boolean;
  waitingQueueMode: string | null;
  activeRoom: MultiplayerRoomState | null;
  onStartBotMatch: (mode: Extract<GameMode, 'bot_easy' | 'bot_medium' | 'bot_hard'>) => void;
  onStartCampaignStage: (stageNumber: number) => void;
  onCreateOnlineRoom: (mode: 'online_ranked' | 'online_casual', isPrivate: boolean) => void;
  onJoinOnlineRoom: (code: string, meta?: { hostName?: string; hostTableId?: string }) => void;
  onJoinQueue: (mode: 'online_ranked' | 'online_casual') => void;
  onLeaveQueue: () => void;
  onLeaveRoom: () => void;
  onClaimDailyReward: () => void;
  onOpenLoadout: (tab: LoadoutTab) => void;
}

type PlayTab = 'campaign' | 'bot' | 'online' | 'room';

export const PlayView: React.FC<PlayViewProps> = ({
  profile,
  roomTheme,
  wsConnected,
  waitingQueueMode,
  activeRoom,
  onStartBotMatch,
  onStartCampaignStage,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
  onJoinQueue,
  onLeaveQueue,
  onLeaveRoom,
  onClaimDailyReward,
  onOpenLoadout,
}) => {
  const [playTab, setPlayTab] = useState<PlayTab>('campaign');
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [openRooms, setOpenRooms] = useState<PublicRoomSummary[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const { isFullscreen, toggleFullscreen } = useFullscreen();

  const equippedCue = getCueById(profile.equippedCueId);
  const equippedTable = getTableById(profile.equippedTableId);
  const activeRoomTheme = ROOM_THEMES.find((t) => t.id === roomTheme) ?? ROOM_THEMES[0];
  const unlockedCampaignStage = Math.max(1, profile.campaignStage || 1);
  const activeCampaignTarget = Math.min(CAMPAIGN_STAGES.length, unlockedCampaignStage);
  const clearedCampaignCount = Math.min(CAMPAIGN_STAGES.length, unlockedCampaignStage - 1);
  const campaignCompleted = unlockedCampaignStage > CAMPAIGN_STAGES.length;
  const todayKey = getTodayKey();
  const canClaimDaily = profile.lastDailyClaimDay !== todayKey;
  const currentDayIdx = profile.dailyRewardStreak % 7;
  const todayReward = DAILY_REWARD_AMOUNTS[currentDayIdx];

  const refreshOpenRooms = async () => {
    setLoadingRooms(true);
    try {
      const res = await fetch('/api/rooms');
      if (res.ok) {
        const data = (await res.json()) as { rooms: PublicRoomSummary[] };
        setOpenRooms(data.rooms || []);
      }
    } catch {
      // Ignore network hiccup
    } finally {
      setLoadingRooms(false);
    }
  };

  useEffect(() => {
    if (playTab === 'online') {
      void refreshOpenRooms();
    }
  }, [playTab]);

  // Automatically switch to the relevant tab if waiting in queue or room
  const effectiveTab: PlayTab =
    activeRoom?.status === 'waiting' ? 'room' : waitingQueueMode ? 'online' : playTab;

  return (
    <div className="space-y-5">
      {/* Main 2-Column Lobby */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Primary Call to Action & Concise Profile Summary */}
        <div className="lg:col-span-7 bg-[#141A22] border border-white/8 rounded-2xl p-7 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span style={{ color: getTierColor(profile.tier) }} className="font-semibold">
                {profile.tier}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num text-slate-200">{profile.elo} Elo</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">
                {profile.wins}V / {profile.losses}D
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num text-[#D4A843]">{profile.coins} moedas</span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-display font-bold text-white tracking-tight text-balance">
              Sinuca 8 Bolas em 3D
            </h1>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-lg">
              Puxe o taco diretamente na mesa, aplique efeito e enfrente bots ou jogadores online.
            </p>
          </div>

          {/* Quick Pre-Match Equipment Picker (Bar, Mesa, Taco) */}
          <div className="space-y-4">
            <div className="pt-5 border-t border-white/8 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400 font-medium">Sua configuração da partida</span>
                <button
                  type="button"
                  onClick={() => onOpenLoadout('room')}
                  className="text-[#D4A843] hover:text-[#E2B955] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A843] rounded"
                >
                  Alterar tudo
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => onOpenLoadout('room')}
                  className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#0B0E11] border border-white/8 hover:border-[#D4A843]/60 text-left transition-colors min-w-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A843]"
                >
                  <RoomThemePreviewSvg
                    theme={activeRoomTheme}
                    className="w-10 h-8 rounded-md shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] text-slate-400 group-hover:text-[#D4A843] transition-colors">
                      Bar
                    </div>
                    <div className="text-xs font-semibold text-white truncate">
                      {activeRoomTheme.name}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenLoadout('table')}
                  className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#0B0E11] border border-white/8 hover:border-[#D4A843]/60 text-left transition-colors min-w-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A843]"
                >
                  <TablePreviewSvg table={equippedTable} className="w-10 h-8 rounded-md shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] text-slate-400 group-hover:text-[#D4A843] transition-colors">
                      Mesa
                    </div>
                    <div className="text-xs font-semibold text-white truncate">
                      {equippedTable.name}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenLoadout('cue')}
                  className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#0B0E11] border border-white/8 hover:border-[#D4A843]/60 text-left transition-colors min-w-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A843]"
                >
                  <div className="w-10 h-8 rounded-md bg-[#07090C] flex items-center px-1 shrink-0">
                    <CuePreviewSvg cue={equippedCue} className="w-full h-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] text-slate-400 group-hover:text-[#D4A843] transition-colors">
                      Taco
                    </div>
                    <div className="text-xs font-semibold text-white truncate">
                      {equippedCue.name}
                    </div>
                  </div>
                </button>
              </div>
            </div>

            <div className="pt-4 border-t border-white/8 flex flex-wrap items-center justify-between gap-4">
              <div className="text-xs text-[#D4A843] font-medium">
                {campaignCompleted
                  ? 'Campanha concluída · 10/10'
                  : `Campanha · Rodada ${activeCampaignTarget}/10`}
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void toggleFullscreen()}
                  className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-white/12 text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors whitespace-nowrap"
                  title={isFullscreen ? 'Sair da Tela Cheia' : 'Tela Cheia'}
                >
                  {isFullscreen ? (
                    <>
                      <Minimize2 className="w-3.5 h-3.5 text-[#D4A843]" />
                      Sair
                    </>
                  ) : (
                    <>
                      <Maximize2 className="w-3.5 h-3.5" />
                      Tela Cheia
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onStartCampaignStage(activeCampaignTarget)}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#D4A843] text-[#0B0E11] text-sm font-semibold hover:bg-[#E2B955] transition-colors whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  {campaignCompleted ? 'Jogar Final' : `Rodada ${activeCampaignTarget}`}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Focused Mode Switcher (shows only 1 mode at a time) */}
        <div className="lg:col-span-5 bg-[#141A22] border border-white/8 rounded-2xl p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            {/* Segmented Switch */}
            <div className="grid grid-cols-4 gap-1 p-1 bg-[#0B0E11] border border-white/8 rounded-xl">
              {(
                [
                  ['campaign', 'Campanha', Flag],
                  ['bot', 'Bot', Bot],
                  ['online', 'Online', Globe],
                  ['room', 'Sala', KeyRound],
                ] as const
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPlayTab(id)}
                  className={`flex items-center justify-center gap-1 py-2 px-1.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    effectiveTab === id
                      ? 'bg-[#D4A843] text-[#0B0E11]'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  {label}
                </button>
              ))}
            </div>

            {/* Tab 0: Progressive 10-Round Campaign */}
            {effectiveTab === 'campaign' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-medium">
                    {campaignCompleted
                      ? 'Circuito do Clube Concluído'
                      : `Circuito do Clube · ${clearedCampaignCount}/10 vencidas`}
                  </span>
                  <span className="font-mono-num text-[#D4A843] font-semibold">
                    {Math.round((clearedCampaignCount / CAMPAIGN_STAGES.length) * 100)}%
                  </span>
                </div>
                <div className="h-1.5 bg-[#0B0E11] rounded-full overflow-hidden border border-white/8">
                  <div
                    className="h-full bg-[#D4A843] transition-all"
                    style={{ width: `${(clearedCampaignCount / CAMPAIGN_STAGES.length) * 100}%` }}
                  />
                </div>

                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {CAMPAIGN_STAGES.map((st) => {
                    const cleared = st.stage < unlockedCampaignStage;
                    const isCurrent = st.stage === activeCampaignTarget && !campaignCompleted;
                    const locked = st.stage > unlockedCampaignStage;
                    return (
                      <button
                        key={st.stage}
                        type="button"
                        disabled={locked}
                        onClick={() => onStartCampaignStage(st.stage)}
                        className={`w-full rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-left border transition-colors ${
                          locked
                            ? 'bg-[#0B0E11]/60 border-white/5 opacity-55 cursor-not-allowed'
                            : isCurrent
                              ? 'bg-[#0B0E11] border-[#D4A843]/70 hover:border-[#D4A843]'
                              : 'bg-[#0B0E11] border-white/8 hover:border-emerald-500/50'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-[11px] font-mono-num font-bold ${
                                isCurrent
                                  ? 'text-[#D4A843]'
                                  : cleared
                                    ? 'text-emerald-400'
                                    : 'text-slate-500'
                              }`}
                            >
                              R{st.stage}
                            </span>
                            <span className="text-xs font-semibold text-white truncate">
                              {st.opponentName}
                            </span>
                            <span className="text-[10px] font-mono-num text-slate-400">
                              {st.opponentElo} Elo
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {st.title} · +{st.rewardCoins} moedas
                          </div>
                        </div>

                        <div className="shrink-0 flex items-center gap-1.5">
                          {locked ? (
                            <Lock className="w-3.5 h-3.5 text-slate-500" />
                          ) : cleared ? (
                            <Check className="w-4 h-4 text-emerald-400" />
                          ) : (
                            <ChevronRight className="w-4 h-4 text-[#D4A843]" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Tab 1: Bot Difficulties */}
            {effectiveTab === 'bot' && (
              <div className="space-y-2.5">
                {(
                  [
                    ['bot_easy', 'Iniciante', 'Tacadas simples para aquecer'],
                    ['bot_medium', 'Profissional', 'Jogo equilibrado e posicionamento'],
                    ['bot_hard', 'Grão-Mestre', 'Precisão alta e defesa tática'],
                  ] as const
                ).map(([mode, title, desc]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onStartBotMatch(mode)}
                    className="w-full bg-[#0B0E11] border border-white/8 hover:border-[#D4A843]/60 rounded-xl px-4 py-3 flex items-center justify-between text-left transition-colors group"
                  >
                    <div>
                      <div className="text-sm font-semibold text-white group-hover:text-[#D4A843] transition-colors">
                        {title}
                      </div>
                      <div className="text-xs text-slate-400">{desc}</div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-[#D4A843] transition-colors shrink-0" />
                  </button>
                ))}
              </div>
            )}

            {/* Tab 2: Online Matchmaking & Open Rooms */}
            {effectiveTab === 'online' && (
              <div className="space-y-4">
                {waitingQueueMode ? (
                  <div className="bg-[#0B0E11] border border-emerald-500/40 rounded-xl p-4 flex items-center justify-between">
                    <div>
                      <div className="text-sm font-semibold text-white">Buscando oponente...</div>
                      <div className="text-xs text-slate-400">
                        {waitingQueueMode === 'online_ranked' ? 'Partida Ranqueada' : 'Partida Casual'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onLeaveQueue}
                      className="px-3 py-1.5 rounded-lg border border-white/15 text-xs font-medium text-slate-200 hover:bg-white/5"
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => onJoinQueue('online_ranked')}
                      className="flex items-center justify-center gap-2 px-3 py-3 rounded-xl bg-[#15803D] text-white text-xs font-semibold hover:bg-[#169A4B] transition-colors whitespace-nowrap"
                    >
                      <Swords className="w-3.5 h-3.5" />
                      Ranqueada
                    </button>
                    <button
                      type="button"
                      onClick={() => onJoinQueue('online_casual')}
                      className="flex items-center justify-center gap-2 px-3 py-3 rounded-xl bg-[#0B0E11] text-white text-xs font-semibold hover:bg-white/5 border border-white/10 transition-colors whitespace-nowrap"
                    >
                      <Users className="w-3.5 h-3.5" />
                      Casual
                    </button>
                  </div>
                )}

                <div className="pt-3 border-t border-white/8 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-400">
                      Mesas abertas · {wsConnected ? 'Online' : 'Reconectando'}
                    </span>
                    <button
                      type="button"
                      onClick={() => void refreshOpenRooms()}
                      className="flex items-center gap-1 text-xs text-slate-400 hover:text-white transition-colors"
                    >
                      <RefreshCw className={`w-3 h-3 ${loadingRooms ? 'animate-spin' : ''}`} />
                      Atualizar
                    </button>
                  </div>

                  {openRooms.length === 0 ? (
                    <div className="text-xs text-slate-500 py-2">
                      Nenhuma mesa aberta no momento.
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
                      {openRooms.map((r) => (
                        <div
                          key={r.roomId}
                          className="bg-[#0B0E11] border border-white/8 rounded-lg px-3 py-2 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-white truncate">
                              {r.hostName}
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono-num">
                              {r.hostTier} · {r.hostElo} Elo
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              onJoinOnlineRoom(r.roomId, {
                                hostName: r.hostName,
                                hostTableId: r.tableId,
                              })
                            }
                            className="px-3 py-1 rounded-md bg-[#D4A843] text-[#0B0E11] text-xs font-semibold hover:bg-[#E2B955] shrink-0"
                          >
                            Entrar
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Tab 3: Create or Join Room by Code */}
            {effectiveTab === 'room' && (
              <div className="space-y-3.5">
                {activeRoom && activeRoom.status === 'waiting' ? (
                  <div className="bg-[#0B0E11] border border-[#D4A843]/40 rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-300">Aguardando oponente</span>
                      <span className="text-sm font-mono-num text-[#D4A843] font-bold">
                        {activeRoom.roomId}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(activeRoom.roomId);
                          setCopiedCode(true);
                          setTimeout(() => setCopiedCode(false), 1800);
                        }}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1C242E] text-xs text-white hover:bg-[#25303D]"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        {copiedCode ? 'Copiado' : 'Copiar Código'}
                      </button>
                      <button
                        type="button"
                        onClick={onLeaveRoom}
                        className="px-3 py-1.5 rounded-lg border border-white/10 text-xs text-slate-300 hover:text-white"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => onCreateOnlineRoom('online_casual', true)}
                        className="px-3 py-2.5 rounded-xl bg-[#0B0E11] border border-white/10 text-xs font-semibold text-white hover:border-[#D4A843]/50 transition-colors"
                      >
                        Criar Sala Privada
                      </button>
                      <button
                        type="button"
                        onClick={() => onCreateOnlineRoom('online_casual', false)}
                        className="px-3 py-2.5 rounded-xl bg-[#0B0E11] border border-white/10 text-xs font-semibold text-white hover:border-[#D4A843]/50 transition-colors"
                      >
                        Criar Sala Pública
                      </button>
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (roomCodeInput.trim()) onJoinOnlineRoom(roomCodeInput.trim());
                      }}
                      className="flex gap-2 pt-1"
                    >
                      <input
                        type="text"
                        maxLength={8}
                        value={roomCodeInput}
                        onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                        placeholder="Código da sala (ex: A7K9P2)"
                        className="flex-1 bg-[#0B0E11] border border-white/10 rounded-lg px-3 py-2 text-xs text-white font-mono-num uppercase focus:outline-none focus:border-[#D4A843]"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-lg bg-white/10 text-xs font-semibold text-white hover:bg-white/15 transition-colors whitespace-nowrap"
                      >
                        Entrar
                      </button>
                    </form>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Compact Single-Row Daily Reward Strip */}
      <section className="bg-[#141A22] border border-white/8 rounded-2xl px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-9 h-9 rounded-xl bg-[#D4A843]/15 border border-[#D4A843]/30 flex items-center justify-center text-[#D4A843] shrink-0">
            <Gift className="w-4 h-4" />
          </div>
          <div>
            <div className="text-sm font-semibold text-white flex items-center gap-2">
              Recompensa Diária
              <span className="text-xs font-mono-num font-normal text-slate-400">
                Dia {currentDayIdx + 1}/7
              </span>
            </div>
            <div className="flex items-center gap-1.5 mt-1">
              {DAILY_REWARD_AMOUNTS.map((_, idx) => {
                const isDone = idx < currentDayIdx || (idx === currentDayIdx && !canClaimDaily);
                const isCurrent = idx === currentDayIdx && canClaimDaily;
                return (
                  <span
                    key={idx}
                    className={`h-1.5 rounded-full transition-all ${
                      isCurrent
                        ? 'w-5 bg-[#D4A843]'
                        : isDone
                          ? 'w-3 bg-emerald-500/80'
                          : 'w-3 bg-white/12'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        </div>

        <button
          type="button"
          disabled={!canClaimDaily}
          onClick={onClaimDailyReward}
          className="px-4 py-2 rounded-lg bg-[#D4A843] text-[#0B0E11] text-xs font-semibold hover:bg-[#E2B955] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
        >
          {canClaimDaily ? `Resgatar +${todayReward} moedas` : 'Coletado hoje'}
        </button>
      </section>
    </div>
  );
};

interface TournamentsViewProps {
  profile: PlayerProfile;
  tournament: WeeklyTournament | null;
  standings: TournamentEntry[];
  onJoinTournament: () => void;
  onPlayTournamentMatch: () => void;
}

export const TournamentsView: React.FC<TournamentsViewProps> = ({
  profile,
  tournament,
  standings,
  onJoinTournament,
  onPlayTournamentMatch,
}) => {
  const weekInfo = getCurrentWeekInfo();
  const [remainingMs, setRemainingMs] = useState(weekInfo.remainingMs);

  useEffect(() => {
    const t = window.setInterval(() => {
      setRemainingMs(getCurrentWeekInfo().remainingMs);
    }, 60000);
    return () => clearInterval(t);
  }, []);

  const days = Math.floor(remainingMs / 86400000);
  const hours = Math.floor((remainingMs % 86400000) / 3600000);
  const mins = Math.floor((remainingMs % 3600000) / 60000);
  const myEntry = standings.find((e) => e.uid === profile.uid);

  return (
    <div className="space-y-6">
      <section className="bg-[#141A22] border border-white/8 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <div className="text-xs text-slate-400 font-mono-num">
            {tournament?.weekKey || weekInfo.weekKey} · Encerra em {days}d {hours}h {mins}m ·
            Prêmio{' '}
            <span className="text-[#D4A843] font-semibold">
              {(tournament?.prizePool || 15000).toLocaleString('pt-BR')} moedas
            </span>
          </div>
          <h1 className="text-2xl font-display font-bold text-white">
            {tournament?.title || weekInfo.title}
          </h1>
          <p className="text-sm text-slate-400">
            Vença partidas oficiais para somar pontos na tabela semanal.
          </p>
        </div>

        <div className="shrink-0">
          {myEntry ? (
            <button
              type="button"
              onClick={onPlayTournamentMatch}
              className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#D4A843] text-[#0B0E11] text-sm font-semibold hover:bg-[#E2B955] transition-colors whitespace-nowrap"
            >
              <Trophy className="w-4 h-4" />
              Jogar Torneio
            </button>
          ) : (
            <button
              type="button"
              onClick={onJoinTournament}
              disabled={profile.coins < (tournament?.entryFee || 200)}
              className="px-5 py-2.5 rounded-lg bg-[#15803D] text-white text-sm font-semibold hover:bg-[#169A4B] disabled:opacity-45 transition-colors whitespace-nowrap"
            >
              Inscrever-se ({tournament?.entryFee || 200} moedas)
            </button>
          )}
        </div>
      </section>

      <section className="bg-[#141A22] border border-white/8 rounded-2xl overflow-hidden">
        <div className="px-6 py-3.5 border-b border-white/8 flex items-center justify-between">
          <h2 className="text-sm font-display font-semibold text-white">Classificação</h2>
          <span className="text-xs text-slate-400 font-mono-num">{standings.length} inscritos</span>
        </div>

        {standings.length === 0 ? (
          <div className="p-6 text-sm text-slate-400">
            Nenhum competidor pontuou esta semana ainda.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-slate-400 border-b border-white/8 bg-[#0B0E11]/40">
                <tr>
                  <th className="py-3 px-6 font-medium">#</th>
                  <th className="py-3 px-4 font-medium">Jogador</th>
                  <th className="py-3 px-4 font-medium">Elo</th>
                  <th className="py-3 px-4 font-medium">Vitórias</th>
                  <th className="py-3 px-6 font-medium text-right">Pontos</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/6">
                {standings.map((row, idx) => (
                  <tr key={row.uid} className={row.uid === profile.uid ? 'bg-[#D4A843]/8' : ''}>
                    <td className="py-3 px-6 font-mono-num text-slate-400">{idx + 1}</td>
                    <td className="py-3 px-4 font-medium text-white">{row.displayName}</td>
                    <td className="py-3 px-4 font-mono-num text-slate-300">{row.elo}</td>
                    <td className="py-3 px-4 font-mono-num text-slate-300">{row.wins}</td>
                    <td className="py-3 px-6 font-mono-num font-semibold text-[#D4A843] text-right">
                      {row.points}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

interface CustomizeViewProps {
  profile: PlayerProfile;
  prefs: UserPreferences;
  roomTheme: RoomThemeId;
  onUnlockCue: (cueId: string) => void;
  onEquipCue: (cueId: string) => void;
  onUnlockTable: (tableId: string) => void;
  onEquipTable: (tableId: string) => void;
  onSelectRoomTheme: (themeId: RoomThemeId) => void;
  onUpdatePrefs: (prefs: UserPreferences) => void;
}

export const CustomizeView: React.FC<CustomizeViewProps> = ({
  profile,
  prefs,
  roomTheme,
  onUnlockCue,
  onEquipCue,
  onUnlockTable,
  onEquipTable,
  onSelectRoomTheme,
  onUpdatePrefs,
}) => {
  const [tab, setTab] = useState<'cues' | 'tables' | 'room' | 'audio'>('cues');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-baseline gap-3">
          <h1 className="text-2xl font-display font-bold text-white">Equipar</h1>
          <span className="text-xs font-mono-num text-[#D4A843]">{profile.coins} moedas</span>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#141A22] border border-white/8 rounded-xl">
          {(
            [
              ['cues', 'Tacos'],
              ['tables', 'Mesas'],
              ['room', 'Bar'],
              ['audio', 'Áudio'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === id ? 'bg-[#D4A843] text-[#0B0E11]' : 'text-slate-300 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'cues' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {CUE_CATALOG.map((cue) => {
            const unlocked = profile.unlockedCueIds.includes(cue.id);
            const equipped = profile.equippedCueId === cue.id;
            const canAfford = profile.coins >= cue.price;

            return (
              <div
                key={cue.id}
                className={`bg-[#141A22] border rounded-2xl p-5 flex flex-col justify-between gap-4 ${
                  equipped ? 'border-[#D4A843]' : 'border-white/8'
                }`}
              >
                <div className="space-y-3">
                  <div className="h-12 bg-[#0B0E11] rounded-xl px-3 flex items-center border border-white/6">
                    <svg viewBox="0 0 360 28" className="w-full h-7" aria-hidden="true">
                      <defs>
                        <linearGradient id={`cyl-${cue.id}`} x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.34" />
                          <stop offset="38%" stopColor="#ffffff" stopOpacity="0.06" />
                          <stop offset="75%" stopColor="#000000" stopOpacity="0.28" />
                          <stop offset="100%" stopColor="#000000" stopOpacity="0.52" />
                        </linearGradient>
                      </defs>
                      {/* Rubber Bumper & Butt Cap */}
                      <rect x="4" y="9" width="6" height="10" rx="2" fill="#111317" />
                      <rect x="10" y="7.5" width="7" height="13" rx="1" fill={cue.accentColor} />
                      {/* Butt Sleeve + Diamond Inlay */}
                      <polygon points="17,7.5 46,8 46,20 17,20.5" fill={cue.buttColor} />
                      <polygon points="31,10.5 38,14 31,17.5 24,14" fill="#FBF7EA" opacity="0.92" />
                      {/* Rear Trim Ring + Textured Wrap + Front Trim Ring */}
                      <rect x="46" y="8" width="5" height="12" fill={cue.accentColor} />
                      <polygon points="51,8.2 122,9.2 122,18.8 51,19.8" fill={cue.wrapColor} />
                      <rect x="122" y="9" width="5" height="10" fill={cue.accentColor} />
                      {/* Forearm + Veneer Spear Point + Inlay */}
                      <polygon points="127,9.2 186,10.2 186,17.8 127,18.8" fill={cue.buttColor} />
                      <polygon points="127,11.2 174,14 127,16.8" fill={cue.accentColor} opacity="0.85" />
                      <polygon points="127,12.2 164,14 127,15.8" fill={cue.shaftColor} opacity="0.9" />
                      <polygon points="145,12 152,14 145,16 138,14" fill="#FBF7EA" />
                      {/* Joint Collar */}
                      <rect x="186" y="9.6" width="11" height="8.8" fill={cue.accentColor} />
                      <rect x="186" y="9.8" width="2" height="8.4" fill="#0B0D10" />
                      <rect x="195" y="9.8" width="2" height="8.4" fill="#0B0D10" />
                      {/* Pro-Taper Shaft */}
                      <polygon points="197,10.2 342,11.7 342,16.3 197,17.8" fill={cue.shaftColor} />
                      {/* Ferrule, Red Pad & Chalked Tip */}
                      <rect x="342" y="11.7" width="8" height="4.6" fill="#FAF6EB" />
                      <rect x="350" y="11.7" width="1.8" height="4.6" fill="#991B1B" />
                      <rect x="351.8" y="11.7" width="2.2" height="4.6" fill="#5C3A21" />
                      <path d="M354 11.7 Q357.5 14 354 16.3 Z" fill="#1D4ED8" />
                      {/* Cylindrical Specular Gloss Overlay */}
                      <polygon
                        points="10,7.5 354,11.7 354,16.3 10,20.5"
                        fill={`url(#cyl-${cue.id})`}
                      />
                    </svg>
                  </div>

                  <div>
                    <h3 className="text-base font-display font-semibold text-white">{cue.name}</h3>
                    <div className="text-xs text-slate-400 font-mono-num mt-1">
                      Força {cue.power} · Precisão {cue.precision} · Efeito {cue.spin}
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/8 flex items-center justify-between">
                  <span className="text-xs font-mono-num text-slate-300">
                    {cue.price === 0 ? 'Inicial' : `${cue.price} moedas`}
                  </span>
                  {equipped ? (
                    <span className="flex items-center gap-1 text-xs font-semibold text-[#D4A843]">
                      <Check className="w-3.5 h-3.5" />
                      Equipado
                    </span>
                  ) : unlocked ? (
                    <button
                      type="button"
                      onClick={() => onEquipCue(cue.id)}
                      className="px-3.5 py-1.5 rounded-lg bg-white/10 text-xs font-semibold text-white hover:bg-white/15"
                    >
                      Equipar
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onUnlockCue(cue.id)}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#D4A843] text-[#0B0E11] text-xs font-semibold hover:bg-[#E2B955] disabled:opacity-40"
                    >
                      <Coins className="w-3.5 h-3.5" />
                      Desbloquear
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'tables' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {TABLE_CATALOG.map((table) => {
            const unlocked = profile.unlockedTableIds.includes(table.id);
            const equipped = profile.equippedTableId === table.id;
            const canAfford = profile.coins >= table.price;

            return (
              <div
                key={table.id}
                className={`bg-[#141A22] border rounded-2xl p-5 flex flex-col justify-between gap-4 ${
                  equipped ? 'border-[#D4A843]' : 'border-white/8'
                }`}
              >
                <div className="space-y-3">
                  <div
                    className="h-24 rounded-xl p-2 flex items-center justify-center"
                    style={{ backgroundColor: table.railColor }}
                  >
                    <div
                      className="w-full h-full rounded-lg border border-black/30 relative"
                      style={{
                        background: `radial-gradient(circle, ${table.feltHighlight} 0%, ${table.feltColor} 100%)`,
                      }}
                    >
                      <div className="absolute top-1/2 left-1/3 w-2.5 h-2.5 rounded-full -translate-y-1/2 bg-[#F7F4EA]" />
                    </div>
                  </div>

                  <div>
                    <h3 className="text-base font-display font-semibold text-white">{table.name}</h3>
                    <div className="text-xs text-slate-400 mt-0.5">
                      Veludo {table.frictionScale < 0.96 ? 'Rápido' : table.frictionScale > 1.0 ? 'Clássico' : 'Torneio'}
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/8 flex items-center justify-between">
                  <span className="text-xs font-mono-num text-slate-300">
                    {table.price === 0 ? 'Inicial' : `${table.price} moedas`}
                  </span>
                  {equipped ? (
                    <span className="flex items-center gap-1 text-xs font-semibold text-[#D4A843]">
                      <Check className="w-3.5 h-3.5" />
                      Equipada
                    </span>
                  ) : unlocked ? (
                    <button
                      type="button"
                      onClick={() => onEquipTable(table.id)}
                      className="px-3.5 py-1.5 rounded-lg bg-white/10 text-xs font-semibold text-white hover:bg-white/15"
                    >
                      Equipar
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onUnlockTable(table.id)}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#D4A843] text-[#0B0E11] text-xs font-semibold hover:bg-[#E2B955] disabled:opacity-40"
                    >
                      <Coins className="w-3.5 h-3.5" />
                      Desbloquear
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'room' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {ROOM_THEMES.map((theme) => {
            const active = roomTheme === theme.id;
            return (
              <div
                key={theme.id}
                className={`bg-[#141A22] border rounded-2xl p-5 flex flex-col justify-between gap-4 ${
                  active ? 'border-[#D4A843]' : 'border-white/8'
                }`}
              >
                <div className="space-y-3">
                  <div
                    className="h-24 rounded-xl overflow-hidden grid grid-cols-4 border border-black/30"
                    aria-hidden="true"
                  >
                    {theme.swatches.map((hex) => (
                      <div key={hex} style={{ backgroundColor: hex }} />
                    ))}
                  </div>
                  <div>
                    <h3 className="text-base font-display font-semibold text-white">{theme.name}</h3>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">{theme.description}</p>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/8 flex items-center justify-between">
                  <span className="text-xs font-mono-num text-slate-300">Liberado</span>
                  {active ? (
                    <span className="flex items-center gap-1 text-xs font-semibold text-[#D4A843]">
                      <Check className="w-3.5 h-3.5" />
                      Ativo
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSelectRoomTheme(theme.id)}
                      className="px-3.5 py-1.5 rounded-lg bg-white/10 text-xs font-semibold text-white hover:bg-white/15"
                    >
                      Selecionar
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'audio' && (
        <div className="bg-[#141A22] border border-white/8 rounded-2xl p-6 max-w-xl space-y-5">
          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="flex items-center gap-2 text-slate-200">
                <Volume2 className="w-4 h-4 text-slate-400" />
                Efeitos da Mesa
              </span>
              <span className="font-mono-num text-[#D4A843]">
                {Math.round(prefs.soundVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={prefs.soundVolume}
              onChange={(e) => {
                const v = Number(e.target.value);
                audioEngine.setVolumes(v, prefs.musicVolume);
                onUpdatePrefs({ ...prefs, soundVolume: v });
              }}
              className="w-full accent-[#D4A843]"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="flex items-center gap-2 text-slate-200">
                <Music className="w-4 h-4 text-slate-400" />
                Trilha Sonora
              </span>
              <span className="font-mono-num text-[#D4A843]">
                {Math.round(prefs.musicVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={prefs.musicVolume}
              onChange={(e) => {
                const v = Number(e.target.value);
                audioEngine.setVolumes(prefs.soundVolume, v);
                if (v > 0) audioEngine.startAmbientMusic();
                onUpdatePrefs({ ...prefs, musicVolume: v });
              }}
              className="w-full accent-[#D4A843]"
            />
          </div>

          <label className="flex items-center justify-between pt-3 border-t border-white/8 cursor-pointer">
            <span className="text-sm text-white">Conectar voz automaticamente online</span>
            <input
              type="checkbox"
              checked={prefs.voiceAutoJoin}
              onChange={(e) => onUpdatePrefs({ ...prefs, voiceAutoJoin: e.target.checked })}
              className="w-4 h-4 accent-[#D4A843]"
            />
          </label>
        </div>
      )}
    </div>
  );
};

interface LeaderboardViewProps {
  profile: PlayerProfile;
  leaderboard: PlayerProfile[];
  matches: MatchRecord[];
}

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({
  profile,
  leaderboard,
  matches,
}) => {
  const [tab, setTab] = useState<'global' | 'achievements' | 'history'>('global');
  const unlockedCount = profile.unlockedAchievementIds.length;

  return (
    <div className="space-y-6">
      {/* Header + Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="text-2xl font-display font-bold text-white">Ranking</h1>
          <span className="text-xs text-slate-400 font-mono-num">
            <span style={{ color: getTierColor(profile.tier) }} className="font-semibold">
              {profile.tier}
            </span>
            {' · '}
            {profile.elo} Elo
            {' · '}
            {unlockedCount}/{ACHIEVEMENTS_CATALOG.length} conquistas
          </span>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#141A22] border border-white/8 rounded-xl">
          {(
            [
              ['global', 'Global'],
              ['achievements', 'Conquistas'],
              ['history', 'Histórico'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === id ? 'bg-[#D4A843] text-[#0B0E11]' : 'text-slate-300 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'global' && (
        <div className="space-y-5">
          {/* Global Leaderboard Table */}
          <section className="bg-[#141A22] border border-white/8 rounded-2xl overflow-hidden">
            {leaderboard.length === 0 ? (
              <div className="p-6 text-sm text-slate-400">
                Entre com sua conta Google para consultar o ranking global.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs text-slate-400 border-b border-white/8 bg-[#0B0E11]/40">
                    <tr>
                      <th className="py-3 px-6 font-medium">#</th>
                      <th className="py-3 px-4 font-medium">Jogador</th>
                      <th className="py-3 px-4 font-medium">Divisão</th>
                      <th className="py-3 px-4 font-medium">V / D</th>
                      <th className="py-3 px-6 font-medium text-right">Elo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/6">
                    {leaderboard.map((row, idx) => (
                      <tr key={row.uid} className={row.uid === profile.uid ? 'bg-[#D4A843]/8' : ''}>
                        <td className="py-3 px-6 font-mono-num text-slate-400">{idx + 1}</td>
                        <td className="py-3 px-4 font-medium text-white">{row.displayName}</td>
                        <td className="py-3 px-4 text-xs" style={{ color: getTierColor(row.tier) }}>
                          {row.tier}
                        </td>
                        <td className="py-3 px-4 font-mono-num text-slate-300">
                          {row.wins} / {row.losses}
                        </td>
                        <td className="py-3 px-6 font-mono-num font-semibold text-white text-right">
                          {row.elo}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Compact Tier Reference Line */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-2 text-xs text-slate-400">
            <span className="text-slate-500">Divisões:</span>
            {RANK_TIERS.map((t) => (
              <span
                key={t.tier}
                className={`font-mono-num ${t.tier === profile.tier ? 'underline underline-offset-4 font-semibold' : ''}`}
                style={{ color: t.color }}
              >
                {t.tier} {t.minElo}+
              </span>
            ))}
          </div>
        </div>
      )}

      {tab === 'achievements' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {ACHIEVEMENTS_CATALOG.map((ach) => {
            const unlocked = profile.unlockedAchievementIds.includes(ach.id);
            return (
              <div
                key={ach.id}
                className={`bg-[#141A22] border rounded-2xl p-4 flex items-start gap-3.5 ${
                  unlocked ? 'border-[#D4A843]/50' : 'border-white/8 opacity-75'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    unlocked
                      ? 'bg-[#D4A843]/15 text-[#D4A843]'
                      : 'bg-[#0B0E11] text-slate-500'
                  }`}
                >
                  {unlocked ? <Award className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                </div>

                <div className="space-y-0.5 min-w-0">
                  <div className="text-[11px] text-slate-400 font-mono-num">
                    +{ach.rewardCoins} moedas
                  </div>
                  <h3 className="text-sm font-display font-semibold text-white">{ach.title}</h3>
                  <p className="text-xs text-slate-400">{ach.description}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'history' && (
        <section className="bg-[#141A22] border border-white/8 rounded-2xl overflow-hidden">
          {matches.length === 0 ? (
            <div className="p-6 text-sm text-slate-400">
              Nenhuma partida registrada ainda.
            </div>
          ) : (
            <div className="divide-y divide-white/6">
              {matches.map((m) => (
                <div key={m.matchId} className="px-6 py-3.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium text-white">
                      {m.won ? 'Vitória' : 'Derrota'} vs {m.opponentName}
                    </div>
                    <div className="text-xs text-slate-400 font-mono-num">
                      {m.ballsPotted} bolas · série {m.maxCombo} · {m.durationSec}s
                    </div>
                  </div>
                  <div
                    className={`text-sm font-mono-num font-semibold ${
                      m.eloDelta >= 0 ? 'text-emerald-400' : 'text-red-400'
                    }`}
                  >
                    {m.eloDelta >= 0 ? `+${m.eloDelta}` : m.eloDelta} Elo
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
