import type {
  AchievementSpec,
  CampaignStage,
  CueSpec,
  RankTier,
  RoomThemeSpec,
  TableSpec,
} from '../types/game';

export const CUE_CATALOG: CueSpec[] = [
  {
    id: 'cue_classic_maple',
    name: 'Maple Clássico',
    description: 'Madeira de bordo canadense equilibrada com virola de latão tradicional.',
    price: 0,
    power: 6,
    precision: 6,
    spin: 5,
    control: 6,
    buttColor: '#4A2511',
    accentColor: '#D4A843',
    shaftColor: '#EAD7B7',
    wrapColor: '#1E1B18',
    metalness: 0.35,
  },
  {
    id: 'cue_ebony_imperial',
    name: 'Ébano Imperial',
    description: 'Cabo em ébano africano maciço com anéis de ouro escovado para tacadas potentes.',
    price: 500,
    power: 8,
    precision: 6,
    spin: 6,
    control: 7,
    buttColor: '#171717',
    accentColor: '#D4A843',
    shaftColor: '#E8D5B0',
    wrapColor: '#2E2620',
    metalness: 0.75,
  },
  {
    id: 'cue_carbon_pro',
    name: 'Carbono Apex Pro',
    description: 'Haste em fibra de carbono de baixa deflexão para mira e efeito cirúrgicos.',
    price: 1200,
    power: 7,
    precision: 9,
    spin: 8,
    control: 8,
    buttColor: '#1F2937',
    accentColor: '#10B981',
    shaftColor: '#23272F',
    wrapColor: '#0F172A',
    metalness: 0.65,
  },
  {
    id: 'cue_mahogany_royal',
    name: 'Mogno Real',
    description: 'Punho em linho irlandês e mogno envernizado à mão com controle superior.',
    price: 2000,
    power: 7,
    precision: 8,
    spin: 9,
    control: 9,
    buttColor: '#6B1D1D',
    accentColor: '#E5E7EB',
    shaftColor: '#F0DEC0',
    wrapColor: '#3B2F2F',
    metalness: 0.55,
  },
  {
    id: 'cue_titanium_apex',
    name: 'Titânio Campeonato',
    description: 'Junta de titânio aeroespacial que transfere energia máxima sem vibração.',
    price: 3500,
    power: 9,
    precision: 9,
    spin: 8,
    control: 9,
    buttColor: '#0F172A',
    accentColor: '#38BDF8',
    shaftColor: '#D1D5DB',
    wrapColor: '#1E293B',
    metalness: 0.9,
  },
  {
    id: 'cue_grandmaster_gold',
    name: 'Ouro Grão-Mestre',
    description: 'Edição lendária com incrustações em ouro 24k e equilíbrio absoluto.',
    price: 6000,
    power: 10,
    precision: 10,
    spin: 10,
    control: 10,
    buttColor: '#291D0A',
    accentColor: '#FACC15',
    shaftColor: '#F5E6C8',
    wrapColor: '#1C1917',
    metalness: 0.95,
  },
];

export const TABLE_CATALOG: TableSpec[] = [
  {
    id: 'table_emerald_club',
    name: 'Clube Esmeralda Clássico',
    description: 'Pano verde campeonato de lã penteada com bordas em mogno polido e latão.',
    price: 0,
    feltColor: '#136B3F',
    feltHighlight: '#1A854F',
    railColor: '#4B2312',
    pocketMetalColor: '#C99A3B',
    ambientColor: '#0B1310',
    frictionScale: 1.0,
  },
  {
    id: 'table_royal_navy',
    name: 'Torneio Azul Real',
    description: 'Feltro azul olímpico de alta visibilidade com nogueira escura e aço cromado.',
    price: 750,
    feltColor: '#144B7A',
    feltHighlight: '#1C629C',
    railColor: '#2C1E16',
    pocketMetalColor: '#CBD5E1',
    ambientColor: '#0A1018',
    frictionScale: 0.95,
  },
  {
    id: 'table_burgundy_lounge',
    name: 'Salão Bordô Clássico',
    description: 'Veludo vinho tradicional de clubes europeus com carvalho envelhecido.',
    price: 1400,
    feltColor: '#6D1D2B',
    feltHighlight: '#882738',
    railColor: '#3A2315',
    pocketMetalColor: '#B48342',
    ambientColor: '#130B0E',
    frictionScale: 1.03,
  },
  {
    id: 'table_obsidian_pro',
    name: 'Arena Obsidiana Pro',
    description: 'Superfície grafite veloz com acabamento preto piano para duelos noturnos.',
    price: 2200,
    feltColor: '#242B35',
    feltHighlight: '#313B49',
    railColor: '#111418',
    pocketMetalColor: '#94A3B8',
    ambientColor: '#090B0E',
    frictionScale: 0.92,
  },
  {
    id: 'table_emerald_gold',
    name: 'Imperial Dourada',
    description: 'Feltro esmeralda profundo com filetes dourados e madeira de ébano nobre.',
    price: 3500,
    feltColor: '#0D5233',
    feltHighlight: '#146E46',
    railColor: '#1B1612',
    pocketMetalColor: '#EAB308',
    ambientColor: '#0A110D',
    frictionScale: 0.94,
  },
];

export const ROOM_THEMES: RoomThemeSpec[] = [
  {
    id: 'wild_west_saloon',
    name: 'Saloon do Velho Oeste',
    description:
      'Madeira rústica desgastada, barris de carvalho, lustre em roda de carroça com luz âmbar, portas vai-e-vem e um piano vertical honky-tonk de saloon.',
    swatches: ['#6B4423', '#3E2513', '#B87333', '#D9A05B'],
    ambientColor: '#150D07',
  },
  {
    id: 'japanese_izakaya',
    name: 'Bar Japonês (Izakaya)',
    description:
      'Ripado de madeira, painéis shoji com luz difusa, lanternas vermelhas e amarelas, bambus minimalistas e um altar com elmo samurai kabuto e par de katanas.',
    swatches: ['#8B5A2B', '#F4E4C1', '#B8231E', '#E8A838'],
    ambientColor: '#120D09',
  },
  {
    id: 'neon_retro',
    name: 'Bar Neon Retrô',
    description:
      'Clima anos 80 escuro, piso xadrez reflexivo, faixas neon em ciano, rosa e roxo, banquetas cromadas e uma jukebox clássica cromada iluminada.',
    swatches: ['#090614', '#00F0FF', '#FF2BD6', '#A855F7'],
    ambientColor: '#070512',
  },
  {
    id: 'irish_pub',
    name: 'Pub Irlandês',
    description:
      'Madeira escura, paredes verde-musgo, sofá de couro marrom, torneiras de chope em latão e uma harpa celta dourada sobre pedestal de veludo esmeralda.',
    swatches: ['#3A1E10', '#2B4A34', '#66361B', '#D9A944'],
    ambientColor: '#160E08',
  },
  {
    id: 'brazilian_boteco',
    name: 'Boteco Brasileiro',
    description:
      'Tijolinho à vista, meia-parede de azulejo, ladrilho hidráulico, balcão de madeira, lustre verde e um cantinho da roda de samba com violão e pandeiro.',
    swatches: ['#9E4431', '#EAE4D5', '#0D6B3B', '#D49B1A'],
    ambientColor: '#1A130D',
  },
  {
    id: 'classic_club',
    name: 'Clube Clássico',
    description:
      'Salão noturno tradicional com boiserie em nogueira, paredes azul-ardósia e um globo terrestre antigo em suporte de mogno e latão.',
    swatches: ['#24160F', '#121922', '#451A19', '#C99F44'],
    ambientColor: '#0A0D12',
  },
];

export const ACHIEVEMENTS_CATALOG: AchievementSpec[] = [
  {
    id: 'ach_first_win',
    title: 'Primeira Vitória',
    description: 'Vença sua primeira partida de sinuca em qualquer modo.',
    rewardCoins: 150,
    category: 'Partidas',
  },
  {
    id: 'ach_break_pot',
    title: 'Quebra Explosiva',
    description: 'Encacape uma bola diretamente na tacada de abertura.',
    rewardCoins: 200,
    category: 'Habilidade',
  },
  {
    id: 'ach_combo_3',
    title: 'Sequência Cirúrgica',
    description: 'Encacape 3 bolas seguidas na mesma visita à mesa.',
    rewardCoins: 250,
    category: 'Habilidade',
  },
  {
    id: 'ach_combo_5',
    title: 'Domínio da Mesa',
    description: 'Encacape 5 bolas consecutivas sem errar.',
    rewardCoins: 500,
    category: 'Habilidade',
  },
  {
    id: 'ach_spin_shot',
    title: 'Mestre do Efeito',
    description: 'Vença uma tacada usando efeito lateral ou puxada intensa.',
    rewardCoins: 180,
    category: 'Habilidade',
  },
  {
    id: 'ach_bot_hard',
    title: 'Caçador de Mestres',
    description: 'Derrote o Bot na dificuldade Grão-Mestre.',
    rewardCoins: 450,
    category: 'Partidas',
  },
  {
    id: 'ach_online_debut',
    title: 'Estreia no Salão Online',
    description: 'Conclua uma partida multiplayer online contra outro jogador.',
    rewardCoins: 300,
    category: 'Competitivo',
  },
  {
    id: 'ach_tournament_entry',
    title: 'Competidor Semanal',
    description: 'Inscreva-se e pontue em um torneio semanal.',
    rewardCoins: 300,
    category: 'Competitivo',
  },
  {
    id: 'ach_win_streak_3',
    title: 'Embalado',
    description: 'Alcance uma sequência de 3 vitórias seguidas.',
    rewardCoins: 400,
    category: 'Competitivo',
  },
  {
    id: 'ach_cue_collector',
    title: 'Colecionador de Tacos',
    description: 'Desbloqueie pelo menos 3 tacos diferentes no arsenal.',
    rewardCoins: 350,
    category: 'Coleção',
  },
  {
    id: 'ach_table_patron',
    title: 'Anfitrião de Luxo',
    description: 'Desbloqueie uma mesa personalizada para suas partidas.',
    rewardCoins: 300,
    category: 'Coleção',
  },
  {
    id: 'ach_gold_rank',
    title: 'Ascensão ao Ouro',
    description: 'Atinja 1250 pontos de Elo e chegue à divisão Ouro.',
    rewardCoins: 600,
    category: 'Competitivo',
  },
  {
    id: 'ach_campaign_champion',
    title: 'Rei do Circuito',
    description: 'Conclua todas as 10 rodadas do Modo Campanha.',
    rewardCoins: 800,
    category: 'Competitivo',
  },
];

export const CAMPAIGN_STAGES: CampaignStage[] = [
  {
    stage: 1,
    title: 'Aquecimento de Bairro',
    opponentName: 'Lucas Novato',
    opponentTitle: 'Amador',
    opponentElo: 800,
    skillLevel: 0.22,
    tableId: 'table_emerald_club',
    rewardCoins: 150,
    description: 'Tacadas simples e mira imprecisa para abrir o circuito.',
  },
  {
    stage: 2,
    title: 'Duelo da Esquina',
    opponentName: 'Bia Carteira',
    opponentTitle: 'Casual',
    opponentElo: 920,
    skillLevel: 0.32,
    tableId: 'table_emerald_club',
    rewardCoins: 190,
    description: 'Acerta bolas fáceis, mas ainda erra cortes abertos.',
  },
  {
    stage: 3,
    title: 'Salão Noturno',
    opponentName: 'Marcos Tabela',
    opponentTitle: 'Frequentador',
    opponentElo: 1050,
    skillLevel: 0.42,
    tableId: 'table_burgundy_lounge',
    rewardCoins: 230,
    description: 'Já aproveita bem bolas alinhadas no Salão Bordô.',
  },
  {
    stage: 4,
    title: 'Clube dos Veteranos',
    opponentName: 'Seu Geraldo',
    opponentTitle: 'Veterano',
    opponentElo: 1180,
    skillLevel: 0.52,
    tableId: 'table_burgundy_lounge',
    rewardCoins: 280,
    description: 'Experiente e paciente, começa a controlar a força.',
  },
  {
    stage: 5,
    title: 'Copa Regional',
    opponentName: 'Camila Fina',
    opponentTitle: 'Competidora',
    opponentElo: 1320,
    skillLevel: 0.62,
    tableId: 'table_royal_navy',
    rewardCoins: 340,
    description: 'Boa visão de corte e posicionamento na mesa azul.',
  },
  {
    stage: 6,
    title: 'Desafio Olímpico',
    opponentName: 'Rafael Precisão',
    opponentTitle: 'Profissional',
    opponentElo: 1460,
    skillLevel: 0.71,
    tableId: 'table_royal_navy',
    rewardCoins: 400,
    description: 'Emenda sequências e castiga erros com bola na mão.',
  },
  {
    stage: 7,
    title: 'Arena Subterrânea',
    opponentName: 'Vitor Efeito',
    opponentTitle: 'Especialista',
    opponentElo: 1620,
    skillLevel: 0.79,
    tableId: 'table_obsidian_pro',
    rewardCoins: 480,
    description: 'Usa puxada e seguimento na rápida Arena Obsidiana.',
  },
  {
    stage: 8,
    title: 'Mestres da Noite',
    opponentName: 'Helena Cirúrgica',
    opponentTitle: 'Mestre',
    opponentElo: 1790,
    skillLevel: 0.86,
    tableId: 'table_obsidian_pro',
    rewardCoins: 580,
    description: 'Mira firme até em ângulos fechados e defesas táticas.',
  },
  {
    stage: 9,
    title: 'Semifinal Imperial',
    opponentName: 'Kadu Sniper',
    opponentTitle: 'Elite',
    opponentElo: 1980,
    skillLevel: 0.93,
    tableId: 'table_emerald_gold',
    rewardCoins: 700,
    description: 'Raramente desperdiça uma abertura clara na mesa Imperial.',
  },
  {
    stage: 10,
    title: 'Grande Final do Clube',
    opponentName: 'Mestre Arthur',
    opponentTitle: 'Campeão',
    opponentElo: 2200,
    skillLevel: 0.98,
    tableId: 'table_emerald_gold',
    rewardCoins: 1000,
    description: 'Precisão cirúrgica, controle de efeito e leitura total da mesa.',
  },
];

export function getCampaignStage(stageNumber: number): CampaignStage {
  const clamped = Math.max(1, Math.min(CAMPAIGN_STAGES.length, Math.round(stageNumber)));
  return CAMPAIGN_STAGES[clamped - 1];
}

export const DAILY_REWARD_AMOUNTS = [150, 250, 400, 600, 850, 1200, 2000];

export const RANK_TIERS: { tier: RankTier; minElo: number; color: string }[] = [
  { tier: 'Bronze', minElo: 0, color: '#CD7F32' },
  { tier: 'Prata', minElo: 1000, color: '#94A3B8' },
  { tier: 'Ouro', minElo: 1250, color: '#EAB308' },
  { tier: 'Platina', minElo: 1500, color: '#38BDF8' },
  { tier: 'Diamante', minElo: 1800, color: '#818CF8' },
  { tier: 'Mestre', minElo: 2100, color: '#10B981' },
  { tier: 'Grão-Mestre', minElo: 2500, color: '#F59E0B' },
];

export function getTierForElo(elo: number): RankTier {
  for (let i = RANK_TIERS.length - 1; i >= 0; i--) {
    if (elo >= RANK_TIERS[i].minElo) {
      return RANK_TIERS[i].tier;
    }
  }
  return 'Bronze';
}

export function getTierColor(tier: RankTier): string {
  return RANK_TIERS.find((t) => t.tier === tier)?.color || '#94A3B8';
}

export function calculateEloDelta(playerElo: number, opponentElo: number, won: boolean, kFactor = 32): number {
  const expected = 1 / (1 + Math.pow(10, (opponentElo - playerElo) / 400));
  const actual = won ? 1 : 0;
  return Math.round(kFactor * (actual - expected));
}

export function getCueById(id: string): CueSpec {
  return CUE_CATALOG.find((c) => c.id === id) || CUE_CATALOG[0];
}

export function getTableById(id: string): TableSpec {
  return TABLE_CATALOG.find((t) => t.id === id) || TABLE_CATALOG[0];
}

export function getTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getCurrentWeekInfo(): {
  id: string;
  weekKey: string;
  title: string;
  startsAt: string;
  endsAt: string;
  remainingMs: number;
} {
  const now = new Date();
  const utc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  const weekKey = `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;

  const start = new Date(now);
  const currentDay = start.getUTCDay() || 7;
  start.setUTCDate(start.getUTCDate() - (currentDay - 1));
  start.setUTCHours(0, 0, 0, 0);

  const end = new Date(start);
  end.setUTCDate(start.getUTCDate() + 7);

  return {
    id: `week_${utc.getUTCFullYear()}_${String(weekNo).padStart(2, '0')}`,
    weekKey,
    title: `Copa Semanal ${weekKey}`,
    startsAt: start.toISOString(),
    endsAt: end.toISOString(),
    remainingMs: Math.max(0, end.getTime() - now.getTime()),
  };
}
