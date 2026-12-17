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
  RoomThemeId,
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
  roomTheme?: RoomThemeId;
  tableIdOverride?: string;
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
  roomTheme = 'wild_west_saloon',
  tableIdOverride,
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
      tableIdOverride ||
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
  const [isPeeking, setIsPeeking] = useState(false);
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
        setIsPeeking(false);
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

        if (nextMyGroup) {
          const ownIds =
            nextMyGroup === 'solid' ? [1, 2, 3, 4, 5, 6, 7] : [9, 10, 11, 12, 13, 14, 15];
          const nextRemCount = ownIds.filter((id) => rem.includes(id)).length;
          scene.setPlayableGroup(nextMyGroup, nextRemCount);
        } else {
          scene.setPlayableGroup(null, 7);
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
      onCameraPresetChange: (next) => {
        setCameraPreset(next);
        setIsPeeking(false);
      },
      onContextLost: () => {
        setContextLost(true);
      },
    }, roomTheme);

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
        const nextMyOnlineGroup = nextRoom.playerGroups[profile.uid] || null;
        setMyGroup(nextMyOnlineGroup);
        setOppGroup(nextRoom.playerGroups[oppUid] || null);
        if (nextMyOnlineGroup && nextRoom.balls) {
          const ownIds =
            nextMyOnlineGroup === 'solid' ? [1, 2, 3, 4, 5, 6, 7] : [9, 10, 11, 12, 13, 14, 15];
          const remOnline = nextRoom.balls.filter((b) => b.id !== 0 && !b.potted).map((b) => b.id);
          sceneRef.current?.setPlayableGroup(
            nextMyOnlineGroup,
            ownIds.filter((id) => remOnline.includes(id)).length,
          );
        } else if (!nextMyOnlineGroup) {
          sceneRef.current?.setPlayableGroup(null, 7);
        }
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
    const order: CameraPreset[] = ['dynamic', 'low', 'overhead', 'free'];
    const next = order[(order.indexOf(cameraPreset) + 1) % order.length];
    setCameraPreset(next);
    setIsPeeking(false);
    sceneRef.current?.setCameraPreset(next);
  };

  const setPeekActive = (active: boolean) => {
    setIsPeeking(active);
    sceneRef.current?.setCameraPeek(active);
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
    cameraPreset === 'dynamic'
      ? 'Auto'
      : cameraPreset === 'low'
        ? 'Baixa'
        : cameraPreset === 'overhead'
          ? 'Topo'
          : 'Livre';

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
            title="Alternar câmera (C): Auto / Baixa / Topo / Livre · W/S ou pinça ajusta ângulo"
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

      {/* Quick Hold-to-Peek Tactical View / Free Camera Recenter */}
      {!isShotInProgress && !matchResult && (cameraPreset === 'dynamic' || cameraPreset === 'low') && (
        <div className="fixed bottom-4 right-4 z-10">
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              setPeekActive(true);
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              setPeekActive(false);
            }}
            onPointerCancel={() => setPeekActive(false)}
            onLostPointerCapture={() => setPeekActive(false)}
            onContextMenu={(e) => e.preventDefault()}
            title="Segure para ver a mesa por cima (V)"
            aria-label="Segure para ver a mesa por cima"
            aria-pressed={isPeeking}
            className={`group relative w-24 h-24 sm:w-[104px] sm:h-[104px] p-[3.5px] rounded-full cursor-pointer touch-none select-none transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFE48A] ${
              isPeeking
                ? 'scale-95 bg-gradient-to-b from-[#FFF6CC] via-[#F7CE54] to-[#A87410] shadow-[0_3px_14px_rgba(0,0,0,0.8),0_0_34px_rgba(255,217,92,0.9)]'
                : 'bg-gradient-to-b from-[#FFE68F] via-[#D9A736] to-[#78530E] shadow-[0_10px_26px_rgba(0,0,0,0.72),0_0_22px_rgba(234,179,8,0.42)] hover:scale-105 hover:brightness-110 hover:shadow-[0_12px_30px_rgba(0,0,0,0.78),0_0_30px_rgba(250,204,21,0.68)]'
            }`}
          >
            <span
              className={`relative w-full h-full rounded-full overflow-hidden flex items-center justify-center ring-1 ring-inset transition-all duration-150 ${
                isPeeking
                  ? 'bg-[radial-gradient(circle_at_50%_20%,#6B5016_0%,#1D342E_52%,#0B1514_100%)] ring-[#FFF2B2]/75'
                  : 'bg-[radial-gradient(circle_at_50%_18%,#4A3A18_0%,#1A2730_52%,#0A1116_100%)] ring-[#FFE07D]/45'
              }`}
            >
              {/* Soft upper glass dome sheen */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-2 inset-x-2 h-11 rounded-full bg-gradient-to-b from-white/25 via-white/6 to-transparent"
              />
              {/* Subtle warm rim bounce at bottom */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-1 inset-x-6 h-3 rounded-full bg-[#F5C542]/20 blur-[4px]"
              />

              <svg
                viewBox="0 0 80 80"
                fill="none"
                className="relative w-full h-full"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="peek-gold" x1="40" y1="6" x2="40" y2="70" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#FFF5C0" />
                    <stop offset="48%" stopColor="#F4C444" />
                    <stop offset="100%" stopColor="#A66E12" />
                  </linearGradient>
                  <linearGradient id="peek-brass" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#FFF1A8" />
                    <stop offset="55%" stopColor="#E6B235" />
                    <stop offset="100%" stopColor="#8F5D0D" />
                  </linearGradient>
                  <linearGradient id="peek-rail" x1="40" y1="36" x2="40" y2="66" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#C97834" />
                    <stop offset="45%" stopColor="#8C4716" />
                    <stop offset="100%" stopColor="#4F2408" />
                  </linearGradient>
                  <radialGradient id="peek-felt" cx="50%" cy="42%" r="68%">
                    <stop offset="0%" stopColor={isPeeking ? '#4FF09D' : '#32DF86'} />
                    <stop offset="58%" stopColor={isPeeking ? '#19C96F' : '#12B561'} />
                    <stop offset="100%" stopColor={isPeeking ? '#0B8546' : '#08703A'} />
                  </radialGradient>
                  <linearGradient id="peek-beam" x1="40" y1="20" x2="40" y2="48" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#FFE98A" stopOpacity={isPeeking ? '0.68' : '0.46'} />
                    <stop offset="100%" stopColor="#FFE98A" stopOpacity="0.04" />
                  </linearGradient>
                  <radialGradient id="peek-eye-glow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#FFE885" stopOpacity={isPeeking ? '0.65' : '0.38'} />
                    <stop offset="100%" stopColor="#FFE885" stopOpacity="0" />
                  </radialGradient>
                  <radialGradient id="peek-sclera" cx="50%" cy="38%" r="62%">
                    <stop offset="0%" stopColor="#FFFFFF" />
                    <stop offset="72%" stopColor="#FFF7DE" />
                    <stop offset="100%" stopColor="#E6D2A2" />
                  </radialGradient>
                  <radialGradient id="peek-iris" cx="46%" cy="42%" r="58%">
                    <stop offset="0%" stopColor="#FFF2A8" />
                    <stop offset="52%" stopColor="#F5B418" />
                    <stop offset="100%" stopColor="#945006" />
                  </radialGradient>
                  <radialGradient id="peek-ball-white" cx="35%" cy="30%" r="68%">
                    <stop offset="0%" stopColor="#FFFFFF" />
                    <stop offset="68%" stopColor="#F1F5F9" />
                    <stop offset="100%" stopColor="#94A3B8" />
                  </radialGradient>
                  <radialGradient id="peek-ball-yellow" cx="35%" cy="30%" r="68%">
                    <stop offset="0%" stopColor="#FEF9C3" />
                    <stop offset="52%" stopColor="#FACC15" />
                    <stop offset="100%" stopColor="#B45309" />
                  </radialGradient>
                  <radialGradient id="peek-ball-red" cx="35%" cy="30%" r="68%">
                    <stop offset="0%" stopColor="#FECACA" />
                    <stop offset="50%" stopColor="#EF4444" />
                    <stop offset="100%" stopColor="#991B1B" />
                  </radialGradient>
                  <radialGradient id="peek-ball-blue" cx="35%" cy="30%" r="68%">
                    <stop offset="0%" stopColor="#BFDBFE" />
                    <stop offset="50%" stopColor="#3B82F6" />
                    <stop offset="100%" stopColor="#1E3A8A" />
                  </radialGradient>
                  <clipPath id="peek-table-clip">
                    <rect x="13.5" y="37.5" width="53" height="26.5" rx="6" />
                  </clipPath>
                </defs>

                {/* Warm overhead glow & projection cone down onto the table */}
                <circle cx="40" cy="18.5" r="17.5" fill="url(#peek-eye-glow)" />
                <polygon points="24,20.5 56,20.5 66,40 14,40" fill="url(#peek-beam)" />
                <path
                  d="M24 21L15 37.5M56 21L65 37.5"
                  stroke="#FFE894"
                  strokeWidth="1.25"
                  strokeLinecap="round"
                  strokeDasharray="2.2 2.4"
                  opacity={isPeeking ? '0.85' : '0.52'}
                />

                {/* Overhead eye looking downward */}
                <path
                  d="M23.2 18.6C27.2 12.2 33 9.6 40 9.6C47 9.6 52.8 12.2 56.8 18.6C52.8 25 47 27.6 40 27.6C33 27.6 27.2 25 23.2 18.6Z"
                  fill="url(#peek-sclera)"
                  stroke="url(#peek-gold)"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />
                {/* Upper eyelid highlight */}
                <path
                  d="M26 16C29.8 11.8 34.6 10.4 40 10.4C45.4 10.4 50.2 11.8 54 16"
                  stroke="#FFFFFF"
                  strokeWidth="1"
                  strokeLinecap="round"
                  opacity="0.7"
                />
                {/* Golden-amber iris & downward-gazing pupil */}
                <circle cx="40" cy="19.3" r="6.1" fill="url(#peek-iris)" stroke="#7A4105" strokeWidth="0.9" />
                <circle cx="40" cy="20.4" r="3.0" fill="#140C04" />
                {/* Crisp specular catchlights */}
                <circle cx="38.1" cy="17.8" r="1.5" fill="#FFFFFF" />
                <circle cx="41.9" cy="21.2" r="0.65" fill="#FFFFFF" opacity="0.85" />

                {/* Bold downward view chevron */}
                <path
                  d="M34.2 30.2L40 35.1L45.8 30.2"
                  stroke="#05080B"
                  strokeWidth="4.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity="0.5"
                />
                <path
                  d="M34.2 29.6L40 34.5L45.8 29.6"
                  stroke={isPeeking ? '#FFF7CC' : '#FFE37A'}
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Grounded shadow under top-down pool table */}
                <rect x="14.5" y="40.2" width="51" height="26.2" rx="6.5" fill="#000000" opacity="0.58" />

                {/* Pool table wooden rails & brass corner/side plates */}
                <g clipPath="url(#peek-table-clip)">
                  <rect x="13.5" y="37.5" width="53" height="26.5" rx="6" fill="url(#peek-rail)" />
                  {/* Inner rail bevel highlight */}
                  <rect
                    x="15"
                    y="39"
                    width="50"
                    height="23.5"
                    rx="4.6"
                    stroke="#F7C96E"
                    strokeWidth="0.85"
                    opacity="0.35"
                  />
                  {/* Brass corner pocket plates */}
                  <circle cx="17.2" cy="41.2" r="4.9" fill="url(#peek-brass)" />
                  <circle cx="62.8" cy="41.2" r="4.9" fill="url(#peek-brass)" />
                  <circle cx="17.2" cy="60.3" r="4.9" fill="url(#peek-brass)" />
                  <circle cx="62.8" cy="60.3" r="4.9" fill="url(#peek-brass)" />
                  {/* Brass middle pocket plates */}
                  <rect x="35.6" y="37.2" width="8.8" height="4.8" rx="1.6" fill="url(#peek-brass)" />
                  <rect x="35.6" y="59.5" width="8.8" height="4.8" rx="1.6" fill="url(#peek-brass)" />
                </g>

                {/* Luminous outer gold rail trim */}
                <rect
                  x="13.5"
                  y="37.5"
                  width="53"
                  height="26.5"
                  rx="6"
                  stroke="url(#peek-gold)"
                  strokeWidth="2.1"
                />

                {/* Ivory-gold rail diamond sights */}
                <circle cx="29" cy="39.6" r="0.85" fill="#FEF08A" />
                <circle cx="51" cy="39.6" r="0.85" fill="#FEF08A" />
                <circle cx="29" cy="61.9" r="0.85" fill="#FEF08A" />
                <circle cx="51" cy="61.9" r="0.85" fill="#FEF08A" />
                <circle cx="15.7" cy="50.75" r="0.85" fill="#FEF08A" />
                <circle cx="64.3" cy="50.75" r="0.85" fill="#FEF08A" />

                {/* Illuminated emerald billiard felt */}
                <rect
                  x="18"
                  y="41.8"
                  width="44"
                  height="17.9"
                  rx="2.1"
                  fill="url(#peek-felt)"
                  stroke="#044723"
                  strokeWidth="1.2"
                />

                {/* Subtle head string & foot spot */}
                <line x1="27.5" y1="42.5" x2="27.5" y2="59" stroke="#FFFFFF" strokeWidth="0.75" opacity="0.26" />
                <circle cx="52.5" cy="50.75" r="0.8" fill="#FFFFFF" opacity="0.3" />

                {/* 6 deep pockets */}
                <circle cx="18.3" cy="42.1" r="2.65" fill="#06090C" />
                <circle cx="61.7" cy="42.1" r="2.65" fill="#06090C" />
                <circle cx="18.3" cy="59.4" r="2.65" fill="#06090C" />
                <circle cx="61.7" cy="59.4" r="2.65" fill="#06090C" />
                <circle cx="40" cy="41.2" r="2.4" fill="#06090C" />
                <circle cx="40" cy="60.3" r="2.4" fill="#06090C" />

                {/* Faint tactical aim sightline */}
                <line
                  x1="30.2"
                  y1="51.1"
                  x2="43.5"
                  y2="48.5"
                  stroke="#FFFFFF"
                  strokeWidth="1.1"
                  strokeLinecap="round"
                  strokeDasharray="1.9 2.1"
                  opacity="0.58"
                />

                {/* 3D-shaded billiard balls with grounded shadows & glossy highlights */}
                <circle cx="28.1" cy="52.6" r="2.6" fill="#022C16" opacity="0.5" />
                <circle cx="27.5" cy="51.6" r="2.8" fill="url(#peek-ball-white)" />
                <circle cx="26.5" cy="50.5" r="0.85" fill="#FFFFFF" />

                <circle cx="46.8" cy="49.0" r="2.55" fill="#022C16" opacity="0.5" />
                <circle cx="46.2" cy="48.0" r="2.7" fill="url(#peek-ball-yellow)" />
                <circle cx="45.2" cy="46.9" r="0.8" fill="#FFFFFF" />

                <circle cx="53.2" cy="54.8" r="2.55" fill="#022C16" opacity="0.5" />
                <circle cx="52.6" cy="53.8" r="2.7" fill="url(#peek-ball-red)" />
                <circle cx="51.6" cy="52.7" r="0.8" fill="#FFFFFF" />

                <circle cx="55.0" cy="47.8" r="2.45" fill="#022C16" opacity="0.5" />
                <circle cx="54.4" cy="46.8" r="2.6" fill="url(#peek-ball-blue)" />
                <circle cx="53.5" cy="45.8" r="0.75" fill="#FFFFFF" />
              </svg>
            </span>
          </button>
        </div>
      )}

      {!matchResult && cameraPreset === 'free' && (
        <div className="fixed bottom-4 right-4 z-10">
          <button
            type="button"
            onClick={() => sceneRef.current?.resetCameraView()}
            title="Centralizar câmera livre (R)"
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#0B0E11]/82 border border-white/10 text-xs font-medium text-slate-200 hover:bg-[#141A22] hover:text-white shadow-xl transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#D4A843]" />
            <span>Centralizar</span>
          </button>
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
