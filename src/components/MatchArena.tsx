import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Crosshair,
  LogOut,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  Music,
  PhoneCall,
  PhoneOff,
  RotateCcw,
  Send,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getCueById, getTableById } from '../data/catalog';
import { audioEngine } from '../engine/audio';
import { BilliardsScene, type CameraPreset } from '../engine/BilliardsScene';
import { computeBotShot } from '../engine/bot';
import { findSafeCueBallSpot, type PhysicsBall, type TurnPhysicsTracker } from '../engine/physics';
import { evaluateTurnOutcome } from '../engine/rules';
import { useFullscreen } from '../hooks/useFullscreen';
import { VoiceChatManager, multiplayerClient } from '../services/multiplayer';
import type {
  BallGroup,
  CampaignStage,
  ChatMessage,
  GameMode,
  MultiplayerRoomState,
  PlayerProfile,
  UserPreferences,
} from '../types/game';

export interface MatchResultSummary {
  mode: GameMode;
  opponentName: string;
  opponentElo: number;
  won: boolean;
  ballsPotted: number;
  maxCombo: number;
  durationSec: number;
  usedSpinShot: boolean;
  breakPot: boolean;
  campaignStageNumber?: number;
  rewardCoins?: number;
}

interface MatchArenaProps {
  profile: PlayerProfile;
  prefs: UserPreferences;
  mode: GameMode;
  room: MultiplayerRoomState | null;
  campaignStage?: CampaignStage | null;
  onAdvanceCampaignStage?: (nextStageNumber: number) => void;
  onUpdatePrefs: (next: UserPreferences) => void;
  onMatchFinished: (result: MatchResultSummary) => void;
  onExit: () => void;
}

export const MatchArena: React.FC<MatchArenaProps> = ({
  profile,
  prefs,
  mode,
  room: initialRoom,
  campaignStage,
  onAdvanceCampaignStage,
  onUpdatePrefs,
  onMatchFinished,
  onExit,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<BilliardsScene | null>(null);
  const voiceRef = useRef<VoiceChatManager | null>(null);
  const { isFullscreen, toggleFullscreen } = useFullscreen();

  const isOnline = Boolean(initialRoom);
  const [room, setRoom] = useState<MultiplayerRoomState | null>(initialRoom);

  const opponentInfo = room?.players.find((p) => p.uid !== profile.uid) || null;
  const botName =
    mode === 'campaign' && campaignStage
      ? campaignStage.opponentName
      : mode === 'bot_easy'
        ? 'Bot Iniciante'
        : mode === 'bot_medium'
          ? 'Bot Profissional'
          : mode === 'tournament'
            ? 'Desafiante Copa'
            : 'Bot Grão-Mestre';
  const botElo =
    mode === 'campaign' && campaignStage
      ? campaignStage.opponentElo
      : mode === 'bot_easy'
        ? 850
        : mode === 'bot_medium'
          ? 1200
          : mode === 'tournament'
            ? 1550
            : 1750;

  const activeTable = getTableById(
    room?.tableId ||
      (mode === 'campaign' && campaignStage ? campaignStage.tableId : profile.equippedTableId),
  );
  const activeCue = getCueById(profile.equippedCueId);

  const [isMyTurn, setIsMyTurn] = useState<boolean>(() => {
    if (!initialRoom) return true;
    return initialRoom.currentTurnUid === profile.uid;
  });
  const [ballInHand, setBallInHand] = useState<boolean>(false);
  const [isBreakShot, setIsBreakShot] = useState<boolean>(true);
  const [myGroup, setMyGroup] = useState<BallGroup>(null);
  const [oppGroup, setOppGroup] = useState<BallGroup>(null);
  const [statusBanner, setStatusBanner] = useState<string>(
    initialRoom
      ? initialRoom.currentTurnUid === profile.uid
        ? 'Sua vez'
        : `Vez de ${opponentInfo?.displayName || 'Adversário'}`
      : 'Sua vez',
  );
  const [isShotInProgress, setIsShotInProgress] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('dynamic');
  const [precisionAim, setPrecisionAim] = useState(false);
  const [pullPreview, setPullPreview] = useState<{ power: number; active: boolean }>({
    power: 0,
    active: false,
  });
  const [spin, setSpin] = useState({ x: 0, y: 0 });
  const [audioMenuOpen, setAudioMenuOpen] = useState(false);

  const [voiceStatus, setVoiceStatus] = useState<'off' | 'connecting' | 'connected' | 'error'>('off');
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [micLevel, setMicLevel] = useState(0);

  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const [matchResult, setMatchResult] = useState<MatchResultSummary | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [remainingBalls, setRemainingBalls] = useState<number[]>([
    1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15,
  ]);

  const stateRef = useRef({
    isMyTurn,
    ballInHand,
    isBreakShot,
    myGroup,
    oppGroup,
    room,
    spin,
    ballsPottedByMe: 0,
    currentCombo: 0,
    maxCombo: 0,
    usedSpinShot: false,
    breakPot: false,
    startTime: Date.now(),
    matchEnded: false,
  });

  stateRef.current.isMyTurn = isMyTurn;
  stateRef.current.ballInHand = ballInHand;
  stateRef.current.isBreakShot = isBreakShot;
  stateRef.current.myGroup = myGroup;
  stateRef.current.oppGroup = oppGroup;
  stateRef.current.room = room;
  stateRef.current.spin = spin;

  const finishMatch = (won: boolean, reason: string) => {
    if (stateRef.current.matchEnded) return;
    stateRef.current.matchEnded = true;
    audioEngine.playMatchEnd(won);
    setStatusBanner(reason);
    const rewardCoins =
      mode === 'campaign' && campaignStage
        ? won
          ? campaignStage.rewardCoins
          : 45
        : won
          ? 180
          : 45;
    const summary: MatchResultSummary = {
      mode,
      opponentName: opponentInfo?.displayName || botName,
      opponentElo: opponentInfo?.elo || botElo,
      won,
      ballsPotted: stateRef.current.ballsPottedByMe,
      maxCombo: stateRef.current.maxCombo,
      durationSec: Math.max(10, Math.round((Date.now() - stateRef.current.startTime) / 1000)),
      usedSpinShot: stateRef.current.usedSpinShot,
      breakPot: stateRef.current.breakPot,
      campaignStageNumber: mode === 'campaign' && campaignStage ? campaignStage.stage : undefined,
      rewardCoins,
    };
    setMatchResult(summary);
    onMatchFinished(summary);
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new BilliardsScene(container, activeCue, activeTable, {
      onPullPowerChange: (pwr, active) => {
        setPullPreview({ power: pwr, active });
      },
      onShotStart: (angle, shotPower, sx, sy) => {
        setIsShotInProgress(true);
        setPullPreview({ power: 0, active: false });
        if (Math.hypot(sx, sy) > 0.45) {
          stateRef.current.usedSpinShot = true;
        }
        if (stateRef.current.room && stateRef.current.isMyTurn) {
          multiplayerClient.sendShot({
            angle,
            power: shotPower,
            spinX: sx,
            spinY: sy,
            cueId: profile.equippedCueId,
          });
        }
      },
      onAimChanged: (angle) => {
        if (stateRef.current.room && stateRef.current.isMyTurn) {
          multiplayerClient.sendAim(angle);
        }
      },
      onBallPlaced: (x, z) => {
        if (stateRef.current.room && stateRef.current.isMyTurn) {
          multiplayerClient.sendBallPlace(x, z);
        }
      },
      onTurnSettled: (balls: PhysicsBall[], tracker: TurnPhysicsTracker, snapshots) => {
        setIsShotInProgress(false);
        const rem = balls.filter((b) => b.id !== 0 && !b.potted).map((b) => b.id);
        setRemainingBalls(rem);

        const st = stateRef.current;
        if (st.matchEnded) return;
        if (st.room && !st.isMyTurn) return;

        const shooterGroup = st.isMyTurn ? st.myGroup : st.oppGroup;
        const opponentGroup = st.isMyTurn ? st.oppGroup : st.myGroup;
        const outcome = evaluateTurnOutcome(
          balls,
          tracker,
          shooterGroup,
          opponentGroup,
          st.isBreakShot,
        );

        if (st.isMyTurn) {
          if (st.isBreakShot && outcome.legalPottedCount > 0 && !outcome.foul) {
            st.breakPot = true;
          }
          if (outcome.legalPottedCount > 0 && !outcome.foul) {
            st.ballsPottedByMe += outcome.legalPottedCount;
            st.currentCombo += outcome.legalPottedCount;
            st.maxCombo = Math.max(st.maxCombo, st.currentCombo);
          } else {
            st.currentCombo = 0;
          }
        }

        const cueBall = balls.find((b) => b.id === 0);
        if (cueBall && cueBall.potted) {
          const safe = findSafeCueBallSpot(balls, st.isBreakShot);
          scene.placeCueBall(safe.x, safe.z);
        }

        const nextMyGroup = st.isMyTurn
          ? outcome.assignedGroups.shooter
          : outcome.assignedGroups.opponent;
        const nextOppGroup = st.isMyTurn
          ? outcome.assignedGroups.opponent
          : outcome.assignedGroups.shooter;

        setMyGroup(nextMyGroup);
        setOppGroup(nextOppGroup);
        setIsBreakShot(false);

        if (outcome.winner) {
          const playerWon =
            (st.isMyTurn && outcome.winner === 'shooter') ||
            (!st.isMyTurn && outcome.winner === 'opponent');
          if (st.room) {
            const winnerUid = playerWon
              ? profile.uid
              : st.room.players.find((p) => p.uid !== profile.uid)?.uid || profile.uid;
            multiplayerClient.sendTurnSettled({
              balls: scene.getBallSnapshots(),
              nextTurnUid: winnerUid,
              ballInHandUid: null,
              playerGroups: {
                [profile.uid]: nextMyGroup,
                [opponentInfo?.uid || 'opp']: nextOppGroup,
              },
              winnerUid,
              summary: outcome.winReason,
            });
          }
          finishMatch(playerWon, outcome.winReason || 'Partida encerrada');
          return;
        }

        const nextIsMyTurn = outcome.continueTurn ? st.isMyTurn : !st.isMyTurn;
        const nextBallInHand = outcome.foul;

        setIsMyTurn(nextIsMyTurn);
        setBallInHand(nextBallInHand);

        const banner = outcome.foul
          ? `${outcome.foulReason} · ${nextIsMyTurn ? 'Sua vez' : 'Vez do oponente'}`
          : outcome.continueTurn
            ? nextIsMyTurn
              ? 'Continua jogando'
              : `${opponentInfo?.displayName || botName} continua`
            : nextIsMyTurn
              ? 'Sua vez'
              : `Vez de ${opponentInfo?.displayName || botName}`;
        setStatusBanner(banner);
        if (outcome.foul) {
          audioEngine.playFoul();
        } else if (nextIsMyTurn && !st.isMyTurn) {
          audioEngine.playTurnReady();
        }

        scene.setTurnState(nextIsMyTurn, nextIsMyTurn && nextBallInHand, false);

        if (st.room) {
          const oppUid = st.room.players.find((p) => p.uid !== profile.uid)?.uid || profile.uid;
          const nextTurnUid = nextIsMyTurn ? profile.uid : oppUid;
          multiplayerClient.sendTurnSettled({
            balls: snapshots,
            nextTurnUid,
            ballInHandUid: nextBallInHand ? nextTurnUid : null,
            playerGroups: {
              [profile.uid]: nextMyGroup,
              [oppUid]: nextOppGroup,
            },
            winnerUid: null,
            summary: banner,
          });
        }
      },
      onContextLost: () => {
        setContextLost(true);
      },
    });

    scene.setTurnState(isMyTurn, false, true);
    sceneRef.current = scene;

    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    sceneRef.current?.setCueSpec(activeCue);
  }, [activeCue]);

  useEffect(() => {
    sceneRef.current?.setTableSpec(activeTable);
  }, [activeTable]);

  useEffect(() => {
    sceneRef.current?.setSpin(spin.x, spin.y);
  }, [spin]);

  useEffect(() => {
    sceneRef.current?.setPrecisionAim(precisionAim);
  }, [precisionAim]);

  useEffect(() => {
    if (!myGroup) {
      sceneRef.current?.setPlayableGroup(null, 7);
      return;
    }
    const ids = myGroup === 'solid' ? [1, 2, 3, 4, 5, 6, 7] : [9, 10, 11, 12, 13, 14, 15];
    const remCount = ids.filter((id) => remainingBalls.includes(id)).length;
    sceneRef.current?.setPlayableGroup(myGroup, remCount);
  }, [myGroup, remainingBalls]);

  // Bot turn automation
  useEffect(() => {
    if (isOnline || isMyTurn || isShotInProgress || matchResult) return;

    const timer = window.setTimeout(() => {
      const scene = sceneRef.current;
      if (!scene || stateRef.current.matchEnded) return;
      const diff =
        mode === 'bot_easy' ? 'easy' : mode === 'bot_medium' ? 'medium' : 'hard';
      const skillOverride =
        mode === 'campaign' && campaignStage ? campaignStage.skillLevel : undefined;
      const decision = computeBotShot(
        scene.getBalls(),
        stateRef.current.oppGroup,
        diff,
        stateRef.current.ballInHand,
        stateRef.current.isBreakShot,
        skillOverride,
      );

      if (decision.placeCue) {
        scene.placeCueBall(decision.placeCue.x, decision.placeCue.z);
        setBallInHand(false);
      }

      scene.setAimAngle(decision.angle);
      window.setTimeout(() => {
        if (!stateRef.current.matchEnded) {
          scene.shoot(decision.angle, decision.power, decision.spinX, decision.spinY);
        }
      }, 650);
    }, 950);

    return () => clearTimeout(timer);
  }, [isOnline, isMyTurn, isShotInProgress, matchResult, mode, campaignStage]);

  // Multiplayer & WebRTC signaling
  useEffect(() => {
    if (!isOnline) return;

    const voice = new VoiceChatManager(
      (level) => setMicLevel(level),
      (status) => setVoiceStatus(status),
    );
    voiceRef.current = voice;

    multiplayerClient.setListeners({
      onRoomState: (nextRoom) => setRoom(nextRoom),
      onRemoteAim: (angle) => sceneRef.current?.setAimAngle(angle),
      onRemoteBallPlace: (x, z) => sceneRef.current?.placeCueBall(x, z),
      onRemoteShot: (shot) => {
        const oppCue = getCueById(shot.cueId);
        sceneRef.current?.shoot(shot.angle, shot.power, shot.spinX, shot.spinY, oppCue);
      },
      onTurnSettled: ({ room: nextRoom, summary }) => {
        setRoom(nextRoom);
        if (nextRoom.balls && sceneRef.current) {
          sceneRef.current.applySnapshots(nextRoom.balls);
          const rem = nextRoom.balls.filter((b) => b.id !== 0 && !b.potted).map((b) => b.id);
          setRemainingBalls(rem);
        }
        const myTurnNow = nextRoom.currentTurnUid === profile.uid;
        const bihNow = nextRoom.ballInHandUid === profile.uid;
        setIsMyTurn(myTurnNow);
        setBallInHand(bihNow);
        setIsBreakShot(false);

        const oppUid = nextRoom.players.find((p) => p.uid !== profile.uid)?.uid || '';
        setMyGroup(nextRoom.playerGroups[profile.uid] || null);
        setOppGroup(nextRoom.playerGroups[oppUid] || null);
        sceneRef.current?.setTurnState(myTurnNow, myTurnNow && bihNow, false);

        if (summary) setStatusBanner(summary);
        if (nextRoom.winnerUid) {
          finishMatch(
            nextRoom.winnerUid === profile.uid,
            nextRoom.winnerUid === profile.uid ? 'Você venceu a partida!' : 'Adversário venceu a partida.',
          );
        } else if (myTurnNow) {
          audioEngine.playTurnReady();
        }
      },
      onOpponentLeft: ({ winnerUid, room: nextRoom }) => {
        setRoom(nextRoom);
        finishMatch(winnerUid === profile.uid, 'Adversário desconectou · Vitória automática!');
      },
      onChatMessage: (msg) => setMessages((prev) => [...prev.slice(-30), msg]),
      onRtcSignal: (type, payload) => {
        void voice.handleSignal(type, payload);
      },
    });

    if (prefs.voiceAutoJoin) {
      const isInitiator = initialRoom?.players[0]?.uid === profile.uid;
      void voice.start(isInitiator);
    }

    return () => {
      voice.stop();
      voiceRef.current = null;
      multiplayerClient.leaveRoom();
    };
  }, [isOnline]);

  const cycleCamera = () => {
    const order: CameraPreset[] = ['dynamic', 'overhead', 'free'];
    const next = order[(order.indexOf(cameraPreset) + 1) % order.length];
    setCameraPreset(next);
    sceneRef.current?.setCameraPreset(next);
  };

  const handleSpinPadPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    const mag = Math.hypot(nx, ny);
    const clampedX = mag > 0.85 ? (nx / mag) * 0.85 : nx;
    const clampedY = mag > 0.85 ? (ny / mag) * 0.85 : ny;
    setSpin({ x: Number(clampedX.toFixed(2)), y: Number(clampedY.toFixed(2)) });
  };

  const toggleVoiceConnection = () => {
    const voice = voiceRef.current;
    if (!voice) return;
    if (voiceStatus === 'off' || voiceStatus === 'error') {
      const isInitiator = room?.players[0]?.uid === profile.uid;
      void voice.start(isInitiator);
    } else {
      voice.stop();
    }
  };

  const toggleMicMute = () => {
    const voice = voiceRef.current;
    if (!voice) return;
    setVoiceMuted(voice.toggleMute());
  };

  const sendChatMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    multiplayerClient.sendChat(chatInput.trim());
    setChatInput('');
  };

  const BALL_SWATCHES: Record<number, string> = {
    1: '#FACC15',
    2: '#2563EB',
    3: '#DC2626',
    4: '#7C3AED',
    5: '#EA580C',
    6: '#16A34A',
    7: '#9F1239',
    8: '#18181B',
    9: '#FACC15',
    10: '#2563EB',
    11: '#DC2626',
    12: '#7C3AED',
    13: '#EA580C',
    14: '#16A34A',
    15: '#9F1239',
  };

  const renderBallChip = (id: number) => {
    const color = BALL_SWATCHES[id] || '#FFFFFF';
    const isStripe = id >= 9;
    return (
      <span
        key={id}
        title={`Bola ${id}`}
        className="relative w-4 h-4 rounded-full flex items-center justify-center border border-black/50 shadow-sm shrink-0 overflow-hidden"
        style={{
          background: isStripe
            ? `linear-gradient(180deg, #FAF7EE 0%, #FAF7EE 22%, ${color} 22%, ${color} 78%, #FAF7EE 78%, #FAF7EE 100%)`
            : color,
        }}
      >
        <span className="w-2.5 h-2.5 rounded-full bg-[#FFFDF8] flex items-center justify-center text-[8px] font-bold font-mono-num text-[#090D16] leading-none shadow-xs">
          {id}
        </span>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full"
          style={{
            background:
              'radial-gradient(circle at 30% 25%, rgba(255,255,255,0.48) 0%, rgba(255,255,255,0) 48%), radial-gradient(circle at 50% 80%, rgba(0,0,0,0.28) 0%, rgba(0,0,0,0) 60%)',
          }}
        />
      </span>
    );
  };

  const renderGroupMini = (group: BallGroup, showChips = false) => {
    if (!group) return <span className="text-[11px] text-slate-400">Aberta (1–7 ou 9–15)</span>;
    const ids = group === 'solid' ? [1, 2, 3, 4, 5, 6, 7] : [9, 10, 11, 12, 13, 14, 15];
    const rem = ids.filter((id) => remainingBalls.includes(id));
    if (rem.length === 0) {
      return (
        <div className="flex items-center gap-1 mt-0.5">
          {renderBallChip(8)}
          <span className="text-[11px] text-[#D4A843] font-semibold">Marcar Bola 8</span>
        </div>
      );
    }
    if (showChips) {
      return <div className="flex items-center gap-1 mt-0.5">{rem.map(renderBallChip)}</div>;
    }
    return (
      <span className="text-[11px] text-slate-300 font-mono-num">
        {group === 'solid' ? 'Lisas' : 'Listradas'} ({rem.length})
      </span>
    );
  };

  const cameraLabel =
    cameraPreset === 'dynamic' ? 'Seguir' : cameraPreset === 'overhead' ? 'Topo' : 'Livre';

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0B0E11] select-none">
      {/* 100% Unobstructed 3D Table Viewport */}
      <div ref={mountRef} className="absolute inset-0" />

      {contextLost && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0B0E11]/95">
          <div className="bg-[#161C24] border border-white/10 rounded-xl p-6 text-center space-y-3 max-w-sm">
            <p className="text-base font-semibold text-white">Contexto 3D interrompido</p>
            <button
              type="button"
              onClick={onExit}
              className="px-4 py-2 bg-[#D4A843] text-[#0B0E11] rounded-lg text-xs font-semibold"
            >
              Voltar ao Clube
            </button>
          </div>
        </div>
      )}

      {/* Minimal Top HUD: Left Score Strip + Right Compact Controls */}
      <header className="absolute top-3 left-4 right-4 z-10 pointer-events-none flex items-start justify-between gap-4">
        <div className="pointer-events-auto flex items-center gap-3 bg-[#0B0E11]/82 border border-white/10 rounded-xl px-3.5 py-2">
          <div className="flex items-center gap-2">
            <div>
              <div className={`text-xs font-semibold leading-tight ${isMyTurn ? 'text-[#D4A843]' : 'text-white'}`}>
                {profile.displayName}
              </div>
              {renderGroupMini(myGroup, true)}
            </div>

            <span className="text-[11px] text-slate-500 px-0.5">×</span>

            <div>
              <div className={`text-xs font-semibold leading-tight ${!isMyTurn ? 'text-[#10B981]' : 'text-white'}`}>
                {mode === 'campaign' && campaignStage && (
                  <span className="text-[#D4A843] mr-1 font-mono-num">R{campaignStage.stage}</span>
                )}
                {opponentInfo?.displayName || botName}
              </div>
              {renderGroupMini(oppGroup)}
            </div>
          </div>

          <span className="h-5 w-px bg-white/10" aria-hidden="true" />
          <span className="text-[11px] text-slate-300 whitespace-nowrap">{statusBanner}</span>
        </div>

        {/* Ultra-clean Right Controls */}
        <div className="pointer-events-auto relative flex items-center gap-1 bg-[#0B0E11]/82 border border-white/10 rounded-xl p-1">
          <button
            type="button"
            onClick={cycleCamera}
            title="Alternar câmera (Seguir / Topo / Livre)"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-slate-200 hover:bg-white/10 transition-colors whitespace-nowrap"
          >
            <Camera className="w-3.5 h-3.5 text-[#D4A843]" />
            {cameraLabel}
          </button>

          <button
            type="button"
            onClick={() => setPrecisionAim((p) => !p)}
            title={precisionAim ? 'Mira fina ativada (clique para normal)' : 'Ativar mira fina (ou segure Shift)'}
            aria-pressed={precisionAim}
            className={`flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap ${
              precisionAim
                ? 'bg-[#D4A843]/20 text-[#D4A843]'
                : 'text-slate-300 hover:text-white hover:bg-white/10'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" />
            Fina
          </button>

          {isOnline && (
            <>
              <button
                type="button"
                onClick={toggleVoiceConnection}
                title="Chat por voz"
                className={`p-1.5 rounded-lg transition-colors ${
                  voiceStatus === 'connected' || voiceStatus === 'connecting'
                    ? 'text-emerald-400 bg-emerald-950/60'
                    : 'text-slate-300 hover:bg-white/10'
                }`}
              >
                {voiceStatus === 'off' || voiceStatus === 'error' ? (
                  <PhoneCall className="w-3.5 h-3.5" />
                ) : (
                  <PhoneOff className="w-3.5 h-3.5" />
                )}
              </button>

              {(voiceStatus === 'connected' || voiceStatus === 'connecting') && (
                <button
                  type="button"
                  onClick={toggleMicMute}
                  title={voiceMuted ? 'Ativar microfone' : 'Silenciar microfone'}
                  className="flex items-center gap-1 px-1.5 py-1.5 rounded-lg text-slate-200 hover:bg-white/10"
                >
                  {voiceMuted ? (
                    <MicOff className="w-3.5 h-3.5 text-red-400" />
                  ) : (
                    <Mic className="w-3.5 h-3.5 text-emerald-400" />
                  )}
                  <span className="w-3.5 h-1 bg-slate-800 rounded-full overflow-hidden">
                    <span
                      className="block h-full bg-emerald-400"
                      style={{ width: `${Math.round(micLevel * 100)}%` }}
                    />
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setChatOpen((p) => !p)}
                title="Chat"
                className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10"
              >
                <MessageSquare className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setAudioMenuOpen((o) => !o)}
            title="Áudio"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
          >
            {prefs.soundVolume > 0 || prefs.musicVolume > 0 ? (
              <Volume2 className="w-3.5 h-3.5" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-slate-500" />
            )}
          </button>

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            title={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
            aria-label={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5 text-[#D4A843]" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onExit}
            title="Sair da partida"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>

          {audioMenuOpen && (
            <div className="absolute top-11 right-0 w-40 bg-[#10151C]/95 border border-white/12 rounded-xl p-2 space-y-1 shadow-xl">
              <button
                type="button"
                onClick={() => {
                  const nextSfx = prefs.soundVolume > 0 ? 0 : 0.75;
                  audioEngine.setVolumes(nextSfx, prefs.musicVolume);
                  onUpdatePrefs({ ...prefs, soundVolume: nextSfx });
                }}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-white/10"
              >
                <span className="flex items-center gap-2">
                  <Volume2 className="w-3.5 h-3.5" />
                  Efeitos
                </span>
                <span className={prefs.soundVolume > 0 ? 'text-[#D4A843]' : 'text-slate-500'}>
                  {prefs.soundVolume > 0 ? 'On' : 'Off'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const nextMus = prefs.musicVolume > 0 ? 0 : 0.35;
                  audioEngine.setVolumes(prefs.soundVolume, nextMus);
                  if (nextMus > 0) audioEngine.startAmbientMusic();
                  onUpdatePrefs({ ...prefs, musicVolume: nextMus });
                }}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-white/10"
              >
                <span className="flex items-center gap-2">
                  <Music className="w-3.5 h-3.5" />
                  Música
                </span>
                <span className={prefs.musicVolume > 0 ? 'text-[#D4A843]' : 'text-slate-500'}>
                  {prefs.musicVolume > 0 ? 'On' : 'Off'}
                </span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Enlarged Cue-Ball Impact Point Selector (Only visible on player turn) */}
      {isMyTurn && !isShotInProgress && !matchResult && (
        <div className="fixed bottom-4 left-4 z-10 flex items-end gap-2">
          <div className="flex flex-col items-center gap-1.5 bg-[#0B0E11]/82 border border-white/10 rounded-2xl p-2.5 shadow-xl">
            <div
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                handleSpinPadPointer(e);
              }}
              onPointerMove={(e) => {
                if (e.buttons === 1 || e.currentTarget.hasPointerCapture(e.pointerId)) {
                  handleSpinPadPointer(e);
                }
              }}
              title="Escolha onde o taco vai acertar na bola branca"
              className="relative w-24 h-24 rounded-full border border-black/45 shadow-lg cursor-crosshair shrink-0 touch-none overflow-hidden"
              style={{
                background:
                  'radial-gradient(circle at 32% 28%, #FFFFFF 0%, #F5F1E3 55%, #D9D1BC 100%)',
              }}
            >
              {/* Sweet-spot boundary ring */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-2.5 rounded-full border border-dashed border-black/15"
              />
              {/* Vertical & Horizontal crosshairs */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-2 bottom-2 w-px -translate-x-1/2 bg-black/18"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-2 right-2 h-px -translate-y-1/2 bg-black/18"
              />
              {/* Center dot */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-1/2 w-1.5 h-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/20"
              />
              {/* Cue-tip impact point */}
              <div
                className="absolute w-4 h-4 rounded-full bg-red-600 border-2 border-white -translate-x-1/2 -translate-y-1/2 pointer-events-none shadow-md flex items-center justify-center"
                style={{
                  left: `${((spin.x + 1) / 2) * 100}%`,
                  top: `${((-spin.y + 1) / 2) * 100}%`,
                }}
              >
                <span className="w-1 h-1 rounded-full bg-white/90" />
              </div>
            </div>

            <div className="flex items-center justify-between w-full px-0.5">
              <span className="text-[10px] font-medium text-slate-300 select-none">
                Ponto na bola
              </span>
              {(spin.x !== 0 || spin.y !== 0) && (
                <button
                  type="button"
                  onClick={() => setSpin({ x: 0, y: 0 })}
                  title="Centralizar ponto de impacto"
                  aria-label="Centralizar efeito"
                  className="p-1 rounded-md text-[#D4A843] hover:text-white hover:bg-white/10 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Transient Cue Pull-Back Power Meter (Appears ONLY while pulling the cue stick) */}
      {pullPreview.active && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-20 pointer-events-none bg-[#0B0E11]/88 border border-white/12 rounded-xl px-3.5 py-2 flex items-center gap-2.5">
          <span className="text-[11px] text-slate-300">
            {pullPreview.power < 0.1 ? 'Soltar cancela' : 'Força'}
          </span>
          <div className="w-28 h-1.5 bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full transition-all duration-75"
              style={{
                width: `${Math.round(pullPreview.power * 100)}%`,
                backgroundColor:
                  pullPreview.power < 0.1
                    ? '#64748B'
                    : pullPreview.power > 0.75
                      ? '#EF4444'
                      : pullPreview.power > 0.4
                        ? '#D4A843'
                        : '#10B981',
              }}
            />
          </div>
          <span className="text-[11px] font-mono-num font-semibold text-white w-8 text-right">
            {Math.round(pullPreview.power * 100)}%
          </span>
        </div>
      )}

      {/* Optional Chat Drawer (Online Only) */}
      {isOnline && chatOpen && (
        <div className="fixed top-16 right-4 z-20 w-72 bg-[#12171E]/95 border border-white/10 rounded-xl overflow-hidden flex flex-col">
          <div className="px-3 py-2 border-b border-white/10 flex items-center justify-between">
            <span className="text-xs font-semibold text-white">Chat · {room?.roomId}</span>
            <button
              type="button"
              onClick={() => setChatOpen(false)}
              className="text-xs text-slate-400 hover:text-white"
            >
              Fechar
            </button>
          </div>
          <div className="h-40 overflow-y-auto p-3 space-y-2 text-xs">
            {messages.length === 0 ? (
              <p className="text-slate-500">Envie uma mensagem ao adversário.</p>
            ) : (
              messages.map((m) => (
                <div key={m.id} className="leading-snug">
                  <span className="font-semibold text-[#D4A843]">{m.senderName}: </span>
                  <span className="text-slate-200">{m.text}</span>
                </div>
              ))
            )}
          </div>
          <form onSubmit={sendChatMessage} className="p-2 border-t border-white/10 flex gap-2">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Mensagem..."
              className="flex-1 bg-[#0B0E11] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#D4A843]"
            />
            <button
              type="submit"
              aria-label="Enviar mensagem"
              className="px-2.5 py-1.5 bg-[#D4A843] text-[#0B0E11] rounded-lg hover:bg-[#E2B955]"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Match Result Overlay */}
      {matchResult && (
        <div className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-[#141A22] border border-white/12 rounded-2xl p-6 space-y-5">
            <div>
              <p className="text-xs text-slate-400">
                {matchResult.mode === 'campaign' && matchResult.campaignStageNumber
                  ? `Campanha · Rodada ${matchResult.campaignStageNumber}/10`
                  : matchResult.mode.startsWith('bot')
                    ? 'Partida contra Bot'
                    : 'Duelo Competitivo'}{' '}
                · {activeTable.name}
              </p>
              <h2 className="text-2xl font-display font-bold text-white mt-1">
                {matchResult.won
                  ? matchResult.mode === 'campaign' && matchResult.campaignStageNumber === 10
                    ? 'Campeão do Circuito!'
                    : 'Vitória na Mesa!'
                  : 'Derrota na Mesa'}
              </h2>
              <p className="text-sm text-slate-300 mt-1">{statusBanner}</p>
            </div>

            <div className="grid grid-cols-3 gap-3 py-3 border-y border-white/10 text-center">
              <div>
                <div className="text-xs text-slate-400">Bolas</div>
                <div className="text-lg font-mono-num font-semibold text-white">
                  {matchResult.ballsPotted}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Maior Série</div>
                <div className="text-lg font-mono-num font-semibold text-white">
                  {matchResult.maxCombo}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Recompensa</div>
                <div className="text-lg font-mono-num font-semibold text-[#D4A843]">
                  +{matchResult.rewardCoins ?? (matchResult.won ? 180 : 45)}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3">
              {!isOnline &&
              matchResult.mode === 'campaign' &&
              matchResult.won &&
              matchResult.campaignStageNumber &&
              matchResult.campaignStageNumber < 10 &&
              onAdvanceCampaignStage ? (
                <button
                  type="button"
                  onClick={() => {
                    const nextNum = (matchResult.campaignStageNumber || 1) + 1;
                    onAdvanceCampaignStage(nextNum);
                    setMatchResult(null);
                    stateRef.current.matchEnded = false;
                    stateRef.current.ballsPottedByMe = 0;
                    stateRef.current.currentCombo = 0;
                    stateRef.current.maxCombo = 0;
                    stateRef.current.usedSpinShot = false;
                    stateRef.current.breakPot = false;
                    stateRef.current.startTime = Date.now();
                    setMyGroup(null);
                    setOppGroup(null);
                    setIsMyTurn(true);
                    setBallInHand(false);
                    setIsBreakShot(true);
                    setRemainingBalls([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
                    setStatusBanner('Sua vez');
                    sceneRef.current?.resetRack();
                    sceneRef.current?.setPlayableGroup(null, 7);
                    sceneRef.current?.setTurnState(true, false, true);
                  }}
                  className="px-5 py-2 rounded-lg bg-[#D4A843] text-[#0B0E11] text-xs font-semibold hover:bg-[#E2B955] transition-colors"
                >
                  Próxima Rodada (R{matchResult.campaignStageNumber + 1})
                </button>
              ) : (
                !isOnline && (
                  <button
                    type="button"
                    onClick={() => {
                      setMatchResult(null);
                      stateRef.current.matchEnded = false;
                      stateRef.current.ballsPottedByMe = 0;
                      stateRef.current.currentCombo = 0;
                      stateRef.current.maxCombo = 0;
                      stateRef.current.usedSpinShot = false;
                      stateRef.current.breakPot = false;
                      stateRef.current.startTime = Date.now();
                      setMyGroup(null);
                      setOppGroup(null);
                      setIsMyTurn(true);
                      setBallInHand(false);
                      setIsBreakShot(true);
                      setRemainingBalls([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
                      setStatusBanner('Sua vez');
                      sceneRef.current?.resetRack();
                      sceneRef.current?.setPlayableGroup(null, 7);
                      sceneRef.current?.setTurnState(true, false, true);
                    }}
                    className="px-4 py-2 rounded-lg border border-white/15 text-xs font-semibold text-white hover:bg-white/5 transition-colors"
                  >
                    {matchResult.mode === 'campaign' && !matchResult.won
                      ? 'Tentar Novamente'
                      : 'Jogar Novamente'}
                  </button>
                )
              )}
              <button
                type="button"
                onClick={onExit}
                className="px-5 py-2 rounded-lg border border-white/15 text-xs font-semibold text-slate-200 hover:bg-white/5 transition-colors"
              >
                Voltar ao Clube
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
