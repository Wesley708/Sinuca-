import type {
  BallSnapshot,
  ChatMessage,
  MultiplayerRoomState,
  PlayerProfile,
  ShotPayload,
} from '../types/game';

export type MultiplayerListeners = {
  onConnectionChange?: (connected: boolean) => void;
  onRoomState?: (room: MultiplayerRoomState) => void;
  onRoomStarted?: (room: MultiplayerRoomState) => void;
  onOpponentLeft?: (data: { leftUid: string; winnerUid: string; room: MultiplayerRoomState }) => void;
  onQueueWaiting?: (mode: string) => void;
  onQueueLeft?: () => void;
  onError?: (message: string) => void;
  onRemoteAim?: (angle: number) => void;
  onRemoteBallPlace?: (x: number, z: number) => void;
  onRemoteShot?: (shot: ShotPayload & { shooterUid: string }) => void;
  onTurnSettled?: (data: { room: MultiplayerRoomState; summary: string | null }) => void;
  onChatMessage?: (msg: ChatMessage) => void;
  onRtcSignal?: (type: 'rtc:offer' | 'rtc:answer' | 'rtc:ice', payload: Record<string, unknown>) => void;
};

class MultiplayerClient {
  private ws: WebSocket | null = null;
  private listeners: MultiplayerListeners = {};
  private reconnectTimer: number | null = null;
  private identifiedUid: string | null = null;
  private intentionalClose = false;

  public setListeners(listeners: MultiplayerListeners) {
    this.listeners = listeners;
  }

  public connect(uid: string) {
    this.identifiedUid = uid;
    this.intentionalClose = false;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      if (this.ws.readyState === WebSocket.OPEN) {
        this.send('auth:identify', { uid });
      }
      return;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;
    const socket = new WebSocket(url);
    this.ws = socket;

    socket.onopen = () => {
      this.listeners.onConnectionChange?.(true);
      if (this.identifiedUid) {
        this.send('auth:identify', { uid: this.identifiedUid });
      }
    };

    socket.onmessage = (event) => {
      try {
        const msg = JSON.parse(String(event.data)) as {
          type: string;
          payload: Record<string, unknown>;
        };
        const p = msg.payload || {};

        switch (msg.type) {
          case 'room:state':
            this.listeners.onRoomState?.(p as unknown as MultiplayerRoomState);
            break;
          case 'room:started':
            this.listeners.onRoomStarted?.(p as unknown as MultiplayerRoomState);
            break;
          case 'room:opponent_left':
            this.listeners.onOpponentLeft?.(
              p as unknown as { leftUid: string; winnerUid: string; room: MultiplayerRoomState },
            );
            break;
          case 'queue:waiting':
            this.listeners.onQueueWaiting?.(String(p.mode || 'online_casual'));
            break;
          case 'queue:left':
            this.listeners.onQueueLeft?.();
            break;
          case 'room:error':
            this.listeners.onError?.(String(p.message || 'Erro de sala multiplayer.'));
            break;
          case 'game:aim':
            this.listeners.onRemoteAim?.(Number(p.angle || 0));
            break;
          case 'game:ball_place':
            this.listeners.onRemoteBallPlace?.(Number(p.x || 0), Number(p.z || 0));
            break;
          case 'game:shot':
            this.listeners.onRemoteShot?.(p as unknown as ShotPayload & { shooterUid: string });
            break;
          case 'game:turn_settled':
            this.listeners.onTurnSettled?.(
              p as unknown as { room: MultiplayerRoomState; summary: string | null },
            );
            break;
          case 'game:chat':
            this.listeners.onChatMessage?.(p as unknown as ChatMessage);
            break;
          case 'rtc:offer':
          case 'rtc:answer':
          case 'rtc:ice':
            this.listeners.onRtcSignal?.(msg.type, p);
            break;
        }
      } catch {
        // Ignore malformed packets
      }
    };

    socket.onclose = () => {
      this.listeners.onConnectionChange?.(false);
      this.ws = null;
      if (!this.intentionalClose && this.identifiedUid) {
        this.reconnectTimer = window.setTimeout(() => {
          if (this.identifiedUid) this.connect(this.identifiedUid);
        }, 2500);
      }
    };
  }

  public send(type: string, payload: Record<string, unknown> = {}) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type, payload }));
    }
  }

  public createRoom(
    profile: PlayerProfile,
    mode: 'online_ranked' | 'online_casual' | 'tournament',
    isPrivate: boolean,
  ) {
    this.send('room:create', {
      uid: profile.uid,
      displayName: profile.displayName,
      elo: profile.elo,
      tier: profile.tier,
      cueId: profile.equippedCueId,
      tableId: profile.equippedTableId,
      mode,
      isPrivate,
    });
  }

  public joinRoom(profile: PlayerProfile, roomId: string) {
    this.send('room:join', {
      uid: profile.uid,
      displayName: profile.displayName,
      elo: profile.elo,
      tier: profile.tier,
      cueId: profile.equippedCueId,
      tableId: profile.equippedTableId,
      roomId,
    });
  }

  public joinQueue(profile: PlayerProfile, mode: 'online_ranked' | 'online_casual' | 'tournament') {
    this.send('queue:join', {
      uid: profile.uid,
      displayName: profile.displayName,
      elo: profile.elo,
      tier: profile.tier,
      cueId: profile.equippedCueId,
      tableId: profile.equippedTableId,
      mode,
    });
  }

  public leaveQueue() {
    this.send('queue:leave');
  }

  public leaveRoom() {
    this.send('room:leave');
  }

  public sendAim(angle: number) {
    this.send('game:aim', { angle });
  }

  public sendBallPlace(x: number, z: number) {
    this.send('game:ball_place', { x, z });
  }

  public sendShot(shot: ShotPayload) {
    this.send('game:shot', { ...shot });
  }

  public sendTurnSettled(data: {
    balls: BallSnapshot[];
    nextTurnUid: string;
    ballInHandUid: string | null;
    playerGroups: Record<string, string | null>;
    winnerUid: string | null;
    summary: string | null;
  }) {
    this.send('game:turn_settled', data);
  }

  public sendChat(text: string) {
    this.send('game:chat', { text });
  }

  public disconnect() {
    this.intentionalClose = true;
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.ws?.close();
    this.ws = null;
  }
}

export const multiplayerClient = new MultiplayerClient();

export class VoiceChatManager {
  private pc: RTCPeerConnection | null = null;
  private localStream: MediaStream | null = null;
  private remoteAudio: HTMLAudioElement | null = null;
  private analyser: AnalyserNode | null = null;
  private audioCtx: AudioContext | null = null;
  private levelTimer: number | null = null;
  private muted = false;
  private onLevel?: (level: number) => void;
  private onStatus?: (status: 'off' | 'connecting' | 'connected' | 'error', msg?: string) => void;

  constructor(
    onLevel?: (level: number) => void,
    onStatus?: (status: 'off' | 'connecting' | 'connected' | 'error', msg?: string) => void,
  ) {
    this.onLevel = onLevel;
    this.onStatus = onStatus;
  }

  public async start(isInitiator: boolean) {
    try {
      this.onStatus?.('connecting');
      this.localStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      this.setupMicMeter(this.localStream);
      this.createPeerConnection();

      for (const track of this.localStream.getTracks()) {
        this.pc!.addTrack(track, this.localStream);
      }

      if (isInitiator) {
        const offer = await this.pc!.createOffer();
        await this.pc!.setLocalDescription(offer);
        multiplayerClient.send('rtc:offer', { sdp: offer });
      }
      multiplayerClient.send('rtc:voice_state', { muted: this.muted });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Microfone indisponível';
      this.onStatus?.('error', msg);
    }
  }

  private createPeerConnection() {
    if (this.pc) return;
    this.pc = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
    });

    this.pc.onicecandidate = (e) => {
      if (e.candidate) {
        multiplayerClient.send('rtc:ice', { candidate: e.candidate });
      }
    };

    this.pc.ontrack = (e) => {
      if (!this.remoteAudio) {
        this.remoteAudio = document.createElement('audio');
        this.remoteAudio.autoplay = true;
      }
      this.remoteAudio.srcObject = e.streams[0];
      void this.remoteAudio.play().catch(() => {});
      this.onStatus?.('connected');
    };

    this.pc.onconnectionstatechange = () => {
      if (this.pc?.connectionState === 'connected') {
        this.onStatus?.('connected');
      }
    };
  }

  public async handleSignal(type: 'rtc:offer' | 'rtc:answer' | 'rtc:ice', payload: Record<string, unknown>) {
    if (!this.pc) {
      if (!this.localStream) {
        try {
          this.localStream = await navigator.mediaDevices.getUserMedia({ audio: true });
          this.setupMicMeter(this.localStream);
        } catch {
          return;
        }
      }
      this.createPeerConnection();
      for (const track of this.localStream.getTracks()) {
        this.pc!.addTrack(track, this.localStream);
      }
    }

    if (type === 'rtc:offer' && payload.sdp) {
      await this.pc!.setRemoteDescription(new RTCSessionDescription(payload.sdp as RTCSessionDescriptionInit));
      const answer = await this.pc!.createAnswer();
      await this.pc!.setLocalDescription(answer);
      multiplayerClient.send('rtc:answer', { sdp: answer });
      this.onStatus?.('connected');
    } else if (type === 'rtc:answer' && payload.sdp) {
      await this.pc!.setRemoteDescription(new RTCSessionDescription(payload.sdp as RTCSessionDescriptionInit));
      this.onStatus?.('connected');
    } else if (type === 'rtc:ice' && payload.candidate) {
      try {
        await this.pc!.addIceCandidate(new RTCIceCandidate(payload.candidate as RTCIceCandidateInit));
      } catch {
        // Ignore stale ICE
      }
    }
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.localStream) {
      this.localStream.getAudioTracks().forEach((t) => {
        t.enabled = !this.muted;
      });
    }
    multiplayerClient.send('rtc:voice_state', { muted: this.muted });
    return this.muted;
  }

  private setupMicMeter(stream: MediaStream) {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioCtx = new AudioCtx();
      const source = this.audioCtx.createMediaStreamSource(stream);
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 64;
      source.connect(this.analyser);
      const data = new Uint8Array(this.analyser.frequencyBinCount);

      this.levelTimer = window.setInterval(() => {
        if (!this.analyser || this.muted) {
          this.onLevel?.(0);
          return;
        }
        this.analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const avg = sum / data.length / 255;
        this.onLevel?.(Math.min(1, avg * 2.5));
      }, 90);
    } catch {
      // Ignore analyser error
    }
  }

  public stop() {
    if (this.levelTimer !== null) {
      clearInterval(this.levelTimer);
      this.levelTimer = null;
    }
    if (this.audioCtx) {
      void this.audioCtx.close();
      this.audioCtx = null;
    }
    this.localStream?.getTracks().forEach((t) => t.stop());
    this.localStream = null;
    this.pc?.close();
    this.pc = null;
    if (this.remoteAudio) {
      this.remoteAudio.srcObject = null;
      this.remoteAudio = null;
    }
    this.onStatus?.('off');
    this.onLevel?.(0);
  }
}
