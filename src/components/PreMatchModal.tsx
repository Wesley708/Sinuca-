import React, { useEffect, useState } from 'react';
import { Check, Coins, Lock, Play, Swords, Users, X } from 'lucide-react';
import {
  CUE_CATALOG,
  ROOM_THEMES,
  TABLE_CATALOG,
  getCampaignStage,
  getCueById,
  getTableById,
} from '../data/catalog';
import type { GameMode, PlayerProfile, RoomThemeId } from '../types/game';
import { CuePreviewSvg, RoomThemePreviewSvg, TablePreviewSvg } from './EquipmentPreviews';

export type LoadoutTab = 'room' | 'table' | 'cue';

export type PendingMatchLaunch =
  | { kind: 'campaign'; stageNumber: number }
  | { kind: 'bot'; mode: Extract<GameMode, 'bot_easy' | 'bot_medium' | 'bot_hard'> }
  | { kind: 'queue'; mode: 'online_ranked' | 'online_casual' }
  | { kind: 'create_room'; mode: 'online_ranked' | 'online_casual'; isPrivate: boolean }
  | { kind: 'join_room'; code: string; hostName?: string; hostTableId?: string }
  | { kind: 'tournament' }
  | { kind: 'edit_only'; initialTab?: LoadoutTab };

interface PreMatchModalProps {
  launch: PendingMatchLaunch;
  profile: PlayerProfile;
  roomTheme: RoomThemeId;
  onSelectRoomTheme: (themeId: RoomThemeId) => void;
  onEquipTable: (tableId: string) => void;
  onUnlockTable: (tableId: string) => void;
  onEquipCue: (cueId: string) => void;
  onUnlockCue: (cueId: string) => void;
  onConfirm: (options?: { tableIdOverride?: string }) => void;
  onClose: () => void;
}

const BOT_LABELS: Record<Extract<GameMode, 'bot_easy' | 'bot_medium' | 'bot_hard'>, string> = {
  bot_easy: 'Iniciante',
  bot_medium: 'Profissional',
  bot_hard: 'Grão-Mestre',
};

function getLaunchMeta(launch: PendingMatchLaunch): {
  title: string;
  subtitle: string;
  confirmLabel: string;
  confirmIcon: 'play' | 'swords' | 'users' | 'none';
} {
  switch (launch.kind) {
    case 'campaign': {
      const stage = getCampaignStage(launch.stageNumber);
      return {
        title: 'Preparar partida',
        subtitle: `Campanha · Rodada ${stage.stage} · ${stage.opponentName}`,
        confirmLabel: 'Iniciar partida',
        confirmIcon: 'play',
      };
    }
    case 'bot':
      return {
        title: 'Preparar partida',
        subtitle: `Contra Bot · ${BOT_LABELS[launch.mode]}`,
        confirmLabel: 'Iniciar partida',
        confirmIcon: 'play',
      };
    case 'queue':
      return {
        title: 'Preparar partida',
        subtitle: launch.mode === 'online_ranked' ? 'Online · Ranqueada' : 'Online · Casual',
        confirmLabel: 'Buscar oponente',
        confirmIcon: launch.mode === 'online_ranked' ? 'swords' : 'users',
      };
    case 'create_room':
      return {
        title: 'Preparar sala',
        subtitle: launch.isPrivate ? 'Sala privada · Casual' : 'Sala pública · Casual',
        confirmLabel: 'Criar sala',
        confirmIcon: 'play',
      };
    case 'join_room':
      return {
        title: 'Preparar partida',
        subtitle: launch.hostName
          ? `Sala de ${launch.hostName}`
          : `Entrar na sala ${launch.code}`,
        confirmLabel: 'Entrar na sala',
        confirmIcon: 'play',
      };
    case 'tournament':
      return {
        title: 'Preparar partida',
        subtitle: 'Torneio semanal',
        confirmLabel: 'Iniciar partida',
        confirmIcon: 'play',
      };
    case 'edit_only':
      return {
        title: 'Escolher equipamento',
        subtitle: 'Salvo automaticamente para a próxima partida',
        confirmLabel: 'Pronto',
        confirmIcon: 'none',
      };
  }
}

export const PreMatchModal: React.FC<PreMatchModalProps> = ({
  launch,
  profile,
  roomTheme,
  onSelectRoomTheme,
  onEquipTable,
  onUnlockTable,
  onEquipCue,
  onUnlockCue,
  onConfirm,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<LoadoutTab>(() =>
    launch.kind === 'edit_only' && launch.initialTab ? launch.initialTab : 'room',
  );
  // Lets a campaign player temporarily play on the stage's official table without purchasing it
  const [useStageFeaturedTable, setUseStageFeaturedTable] = useState(false);

  const campaignStage = launch.kind === 'campaign' ? getCampaignStage(launch.stageNumber) : null;
  const stageTableId = campaignStage?.tableId ?? null;
  const isJoiningRoom = launch.kind === 'join_room';
  const hostTable = launch.kind === 'join_room' && launch.hostTableId
    ? getTableById(launch.hostTableId)
    : null;

  const selectedRoom = ROOM_THEMES.find((t) => t.id === roomTheme) ?? ROOM_THEMES[0];
  const selectedTableId =
    useStageFeaturedTable && stageTableId ? stageTableId : profile.equippedTableId;
  const selectedTable = getTableById(selectedTableId);
  const selectedCue = getCueById(profile.equippedCueId);
  const meta = getLaunchMeta(launch);

  useEffect(() => {
    if (launch.kind === 'edit_only' && launch.initialTab) {
      setActiveTab(launch.initialTab);
    } else {
      setActiveTab('room');
    }
    setUseStageFeaturedTable(false);
  }, [launch]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleConfirmClick = () => {
    if (launch.kind === 'edit_only') {
      onClose();
      return;
    }
    if (launch.kind === 'campaign') {
      onConfirm({ tableIdOverride: selectedTableId });
      return;
    }
    onConfirm();
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="prematch-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[88vh] flex flex-col bg-[#141A22] border border-white/10 rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/8 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2
              id="prematch-modal-title"
              className="text-xl font-display font-bold text-white tracking-tight"
            >
              {meta.title}
            </h2>
            <p className="text-xs text-slate-400 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>{meta.subtitle}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num text-[#D4A843]">{profile.coins} moedas</span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="w-10 h-10 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/8 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A843]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Unified Live Loadout Preview + Category Tabs */}
        <div
          role="tablist"
          aria-label="Categorias de equipamento"
          className="px-6 py-3.5 border-b border-white/8 bg-[#0E1319] grid grid-cols-3 gap-2.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'room'}
            onClick={() => setActiveTab('room')}
            className={`flex items-center gap-3 p-2.5 rounded-xl border text-left transition-colors min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A843] ${
              activeTab === 'room'
                ? 'bg-[#141A22] border-[#D4A843]'
                : 'bg-[#0B0E11] border-white/8 hover:border-white/20'
            }`}
          >
            <RoomThemePreviewSvg
              theme={selectedRoom}
              className="hidden sm:block w-11 h-9 rounded-md shrink-0"
            />
            <div className="min-w-0">
              <div
                className={`text-[11px] font-semibold ${
                  activeTab === 'room' ? 'text-[#D4A843]' : 'text-slate-400'
                }`}
              >
                Bar
              </div>
              <div className="text-xs font-medium text-white truncate">{selectedRoom.name}</div>
            </div>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'table'}
            onClick={() => setActiveTab('table')}
            className={`flex items-center gap-3 p-2.5 rounded-xl border text-left transition-colors min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A843] ${
              activeTab === 'table'
                ? 'bg-[#141A22] border-[#D4A843]'
                : 'bg-[#0B0E11] border-white/8 hover:border-white/20'
            }`}
          >
            <TablePreviewSvg
              table={isJoiningRoom && hostTable ? hostTable : selectedTable}
              className="hidden sm:block w-11 h-9 rounded-md shrink-0"
            />
            <div className="min-w-0">
              <div
                className={`text-[11px] font-semibold ${
                  activeTab === 'table' ? 'text-[#D4A843]' : 'text-slate-400'
                }`}
              >
                Mesa
              </div>
              <div className="text-xs font-medium text-white truncate">
                {isJoiningRoom && hostTable ? hostTable.name : selectedTable.name}
              </div>
            </div>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'cue'}
            onClick={() => setActiveTab('cue')}
            className={`flex items-center gap-3 p-2.5 rounded-xl border text-left transition-colors min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A843] ${
              activeTab === 'cue'
                ? 'bg-[#141A22] border-[#D4A843]'
                : 'bg-[#0B0E11] border-white/8 hover:border-white/20'
            }`}
          >
            <div className="hidden sm:flex w-11 h-9 rounded-md bg-[#07090C] items-center px-1 shrink-0">
              <CuePreviewSvg cue={selectedCue} className="w-full h-3.5" />
            </div>
            <div className="min-w-0">
              <div
                className={`text-[11px] font-semibold ${
                  activeTab === 'cue' ? 'text-[#D4A843]' : 'text-slate-400'
                }`}
              >
                Taco
              </div>
              <div className="text-xs font-medium text-white truncate">{selectedCue.name}</div>
            </div>
          </button>
        </div>

        {/* Scrollable Selection Grid */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {activeTab === 'room' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {ROOM_THEMES.map((theme) => {
                const active = theme.id === roomTheme;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSelectRoomTheme(theme.id)}
                    className={`rounded-xl bg-[#0B0E11] border overflow-hidden text-left flex flex-col justify-between transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A843] ${
                      active ? 'border-[#D4A843]' : 'border-white/8 hover:border-white/25'
                    }`}
                  >
                    <div>
                      <RoomThemePreviewSvg theme={theme} className="w-full h-20 block" />
                      <div className="px-3.5 pt-3 pb-2">
                        <div className="text-sm font-display font-semibold text-white">
                          {theme.name}
                        </div>
                        <p className="text-xs text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                          {theme.description}
                        </p>
                      </div>
                    </div>
                    <div className="px-3.5 py-2.5 border-t border-white/6 flex items-center justify-between text-xs">
                      <span className="text-slate-400">Liberado</span>
                      {active ? (
                        <span className="flex items-center gap-1 font-semibold text-[#D4A843]">
                          <Check className="w-3.5 h-3.5" />
                          Selecionado
                        </span>
                      ) : (
                        <span className="text-slate-300 font-medium">Selecionar</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {activeTab === 'table' && (
            <>
              {isJoiningRoom && (
                <p className="text-xs text-slate-400 leading-relaxed">
                  {hostTable
                    ? `Nesta sala a partida usa a mesa do anfitrião (${hostTable.name}). Você ainda pode escolher sua mesa preferida para as próximas partidas.`
                    : 'Ao entrar em uma sala existente, a partida usa a mesa do anfitrião. Você ainda pode definir sua mesa preferida abaixo.'}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {TABLE_CATALOG.map((table) => {
                  const unlocked = profile.unlockedTableIds.includes(table.id);
                  const isStageFeatured = Boolean(stageTableId && table.id === stageTableId);
                  const selectable = unlocked || isStageFeatured;
                  const active = selectedTableId === table.id;
                  const canAfford = profile.coins >= table.price;
                  const feltSpeed =
                    table.frictionScale < 0.96
                      ? 'Veludo rápido'
                      : table.frictionScale > 1.0
                        ? 'Veludo clássico'
                        : 'Veludo torneio';

                  if (selectable) {
                    return (
                      <button
                        key={table.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          if (unlocked) {
                            setUseStageFeaturedTable(false);
                            onEquipTable(table.id);
                          } else {
                            setUseStageFeaturedTable(true);
                          }
                        }}
                        className={`rounded-xl bg-[#0B0E11] border overflow-hidden text-left flex flex-col justify-between transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A843] ${
                          active ? 'border-[#D4A843]' : 'border-white/8 hover:border-white/25'
                        }`}
                      >
                        <div>
                          <div className="p-2.5 pb-0">
                            <TablePreviewSvg table={table} className="w-full h-20 rounded-lg" />
                          </div>
                          <div className="px-3.5 pt-2.5 pb-2">
                            <div className="text-sm font-display font-semibold text-white">
                              {table.name}
                            </div>
                            <div className="text-xs text-slate-400 mt-0.5">
                              {feltSpeed}
                              {isStageFeatured ? ' · Mesa da rodada' : ''}
                            </div>
                          </div>
                        </div>
                        <div className="px-3.5 py-2.5 border-t border-white/6 flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-mono-num">
                            {unlocked
                              ? table.price === 0
                                ? 'Inicial'
                                : 'Liberada'
                              : 'Grátis na rodada'}
                          </span>
                          {active ? (
                            <span className="flex items-center gap-1 font-semibold text-[#D4A843]">
                              <Check className="w-3.5 h-3.5" />
                              Selecionada
                            </span>
                          ) : (
                            <span className="text-slate-300 font-medium">Selecionar</span>
                          )}
                        </div>
                      </button>
                    );
                  }

                  return (
                    <div
                      key={table.id}
                      className="rounded-xl bg-[#0B0E11] border border-white/8 overflow-hidden flex flex-col justify-between opacity-85"
                    >
                      <div>
                        <div className="p-2.5 pb-0">
                          <TablePreviewSvg table={table} className="w-full h-20 rounded-lg" />
                        </div>
                        <div className="px-3.5 pt-2.5 pb-2">
                          <div className="text-sm font-display font-semibold text-white flex items-center gap-1.5">
                            <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            <span className="truncate">{table.name}</span>
                          </div>
                          <div className="text-xs text-slate-400 mt-0.5">
                            {feltSpeed} · <span className="font-mono-num">{table.price} moedas</span>
                          </div>
                        </div>
                      </div>
                      <div className="px-3.5 py-2.5 border-t border-white/6 flex items-center justify-end">
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => {
                            setUseStageFeaturedTable(false);
                            onUnlockTable(table.id);
                          }}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D4A843] text-[#0B0E11] text-xs font-semibold hover:bg-[#E2B955] disabled:bg-white/8 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A843]"
                        >
                          <Coins className="w-3.5 h-3.5" />
                          {canAfford ? 'Desbloquear' : `Faltam ${table.price - profile.coins}`}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {activeTab === 'cue' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {CUE_CATALOG.map((cue) => {
                const unlocked = profile.unlockedCueIds.includes(cue.id);
                const active = profile.equippedCueId === cue.id;
                const canAfford = profile.coins >= cue.price;

                if (unlocked) {
                  return (
                    <button
                      key={cue.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onEquipCue(cue.id)}
                      className={`rounded-xl bg-[#0B0E11] border p-4 text-left flex flex-col justify-between gap-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A843] ${
                        active ? 'border-[#D4A843]' : 'border-white/8 hover:border-white/25'
                      }`}
                    >
                      <div className="space-y-2.5">
                        <div className="h-10 bg-[#07090C] rounded-lg px-2.5 flex items-center">
                          <CuePreviewSvg cue={cue} className="w-full h-6" />
                        </div>
                        <div>
                          <div className="text-sm font-display font-semibold text-white">
                            {cue.name}
                          </div>
                          <div className="text-xs text-slate-400 font-mono-num mt-0.5">
                            Força {cue.power} · Precisão {cue.precision} · Efeito {cue.spin} · Controle {cue.control}
                          </div>
                        </div>
                      </div>
                      <div className="pt-2.5 border-t border-white/6 flex items-center justify-between text-xs">
                        <span className="text-slate-400">
                          {cue.price === 0 ? 'Inicial' : 'Liberado'}
                        </span>
                        {active ? (
                          <span className="flex items-center gap-1 font-semibold text-[#D4A843]">
                            <Check className="w-3.5 h-3.5" />
                            Selecionado
                          </span>
                        ) : (
                          <span className="text-slate-300 font-medium">Selecionar</span>
                        )}
                      </div>
                    </button>
                  );
                }

                return (
                  <div
                    key={cue.id}
                    className="rounded-xl bg-[#0B0E11] border border-white/8 p-4 flex flex-col justify-between gap-3 opacity-85"
                  >
                    <div className="space-y-2.5">
                      <div className="h-10 bg-[#07090C] rounded-lg px-2.5 flex items-center">
                        <CuePreviewSvg cue={cue} className="w-full h-6" />
                      </div>
                      <div>
                        <div className="text-sm font-display font-semibold text-white flex items-center gap-1.5">
                          <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          <span>{cue.name}</span>
                        </div>
                        <div className="text-xs text-slate-400 font-mono-num mt-0.5">
                          Força {cue.power} · Precisão {cue.precision} · Efeito {cue.spin} · Controle {cue.control}
                        </div>
                      </div>
                    </div>
                    <div className="pt-2.5 border-t border-white/6 flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-400 font-mono-num">{cue.price} moedas</span>
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onUnlockCue(cue.id)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D4A843] text-[#0B0E11] text-xs font-semibold hover:bg-[#E2B955] disabled:bg-white/8 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A843]"
                      >
                        <Coins className="w-3.5 h-3.5" />
                        {canAfford ? 'Desbloquear' : `Faltam ${cue.price - profile.coins}`}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-white/8 bg-[#141A22] flex items-center justify-between gap-3">
          {launch.kind === 'edit_only' ? (
            <span className="text-xs text-slate-400">Alterações salvas automaticamente</span>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-lg border border-white/12 text-xs font-semibold text-slate-300 hover:text-white hover:bg-white/5 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A843]"
            >
              Cancelar
            </button>
          )}

          <button
            type="button"
            onClick={handleConfirmClick}
            className="min-h-[44px] px-6 py-2.5 rounded-lg bg-[#D4A843] text-[#0B0E11] text-sm font-semibold hover:bg-[#E2B955] transition-colors flex items-center gap-2 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#141A22] focus-visible:ring-[#D4A843]"
          >
            {meta.confirmIcon === 'play' && <Play className="w-4 h-4 fill-current" />}
            {meta.confirmIcon === 'swords' && <Swords className="w-4 h-4" />}
            {meta.confirmIcon === 'users' && <Users className="w-4 h-4" />}
            {meta.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
