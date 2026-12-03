import { LevelConfig } from './types';

export const LEVELS: LevelConfig[] = [
  // =========================================================================
  // STAGE 1: Calm Aqueduct Basin (Starter)
  // =========================================================================
  {
    index: 0,
    name: 'Calm Aqueduct Basin',
    difficulty: 'Starter',
    subtitle: 'Practice condensing vapor fractions across a steady confluence',
    mechanicTag: 'Guided Confluence',
    phaseDuration: 5.5,
    phaseWarningLead: 1.0,
    startingPhase: 'cyan',
    spawn: { x: 132, y: 506 },
    collectorArch: { x: 640, y: 204 },
    siltWaterY: 672,
    platforms: [
      { id: 'l1-spawn', x: 64, y: 548, w: 232, h: 36, style: 'plinth' },
      { id: 'l1-mid-low', x: 356, y: 522, w: 238, h: 32, style: 'arch' },
      { id: 'l1-right-low', x: 656, y: 522, w: 248, h: 32, style: 'arch' },
      { id: 'l1-far-right', x: 964, y: 548, w: 252, h: 36, style: 'plinth' },
      { id: 'l1-step-l', x: 184, y: 454, w: 108, h: 22, oneWay: true, style: 'step' },
      { id: 'l1-step-r', x: 912, y: 454, w: 120, h: 22, oneWay: true, style: 'step' },
      { id: 'l1-upper-l', x: 94, y: 374, w: 256, h: 28, style: 'bridge' },
      { id: 'l1-upper-mid', x: 426, y: 348, w: 428, h: 28, style: 'bridge' },
      { id: 'l1-upper-r', x: 930, y: 374, w: 256, h: 28, style: 'bridge' },
      { id: 'l1-crown', x: 504, y: 266, w: 272, h: 24, oneWay: true, style: 'step' },
    ],
    alembics: [
      {
        id: 'l1-node-cyan',
        label: 'Cyan Fraction',
        x: 474,
        baseY: 522,
        phase: 'cyan',
        plumeHeight: 118,
        pipeTargetX: 604,
        pipeTargetY: 224,
      },
      {
        id: 'l1-node-amber',
        label: 'Amber Fraction',
        x: 1082,
        baseY: 374,
        phase: 'amber',
        plumeHeight: 114,
        pipeTargetX: 676,
        pipeTargetY: 224,
      },
      {
        id: 'l1-node-red',
        label: 'Red Fraction',
        x: 198,
        baseY: 374,
        phase: 'red',
        plumeHeight: 114,
        pipeTargetX: 640,
        pipeTargetY: 214,
      },
    ],
    barriers: [
      { id: 'l1-bar-cyan', x: 616, y: 410, w: 16, h: 112, phase: 'cyan', orientation: 'vertical' },
      { id: 'l1-bar-amber', x: 966, y: 254, w: 16, h: 120, phase: 'amber', orientation: 'vertical' },
      { id: 'l1-bar-red', x: 300, y: 254, w: 16, h: 120, phase: 'red', orientation: 'vertical' },
    ],
    floodgates: [
      {
        id: 'l1-lock-1',
        kind: 'vertical',
        x: 716,
        y: 376,
        w: 72,
        h: 146,
        cycleDuration: 6.4,
        telegraphDuration: 1.15,
        surgeDuration: 1.3,
        phaseOffset: 1.2,
      },
    ],
    cascades: [
      { id: 'l1-cool-1', x: 302, y: 402, w: 42, h: 120 },
      { id: 'l1-cool-2', x: 810, y: 376, w: 42, h: 146 },
    ],
    hints: [
      {
        x: 474,
        y: 398,
        text: 'HOLD CLICK / E TO CONDENSE',
        subtext: 'MATCH PHASE FOR COOLER DISTILLATION',
      },
      { x: 323, y: 536, text: 'COOL MIST' },
      { x: 752, y: 416, text: 'SILT LOCK' },
    ],
  },

  // =========================================================================
  // STAGE 2: Braided Delta Spire (Standard)
  // =========================================================================
  {
    index: 1,
    name: 'Braided Delta Spire',
    difficulty: 'Standard',
    subtitle: 'Isolate 5 pure elixirs through rapid phase sluices and active floodgates',
    mechanicTag: 'Multi-Lock Spire',
    phaseDuration: 3.8,
    phaseWarningLead: 0.9,
    startingPhase: 'red',
    spawn: { x: 640, y: 548 },
    collectorArch: { x: 640, y: 176 },
    siltWaterY: 672,
    platforms: [
      { id: 'l2-spawn', x: 544, y: 590, w: 192, h: 34, style: 'plinth' },
      { id: 'l2-low-l', x: 86, y: 560, w: 326, h: 32, style: 'arch' },
      { id: 'l2-low-r', x: 868, y: 560, w: 326, h: 32, style: 'arch' },
      { id: 'l2-step-l', x: 334, y: 504, w: 84, h: 20, oneWay: true, style: 'step' },
      { id: 'l2-step-r', x: 862, y: 504, w: 84, h: 20, oneWay: true, style: 'step' },
      { id: 'l2-mid-l', x: 74, y: 472, w: 196, h: 26, oneWay: true, style: 'bridge' },
      { id: 'l2-mid-r', x: 1010, y: 472, w: 196, h: 26, oneWay: true, style: 'bridge' },
      { id: 'l2-mid-c', x: 422, y: 450, w: 436, h: 28, style: 'bridge' },
      { id: 'l2-up-l', x: 108, y: 386, w: 286, h: 26, style: 'bridge' },
      { id: 'l2-up-r', x: 886, y: 386, w: 286, h: 26, style: 'bridge' },
      { id: 'l2-crown', x: 468, y: 314, w: 344, h: 26, oneWay: true, style: 'bridge' },
      { id: 'l2-apex', x: 564, y: 234, w: 152, h: 22, oneWay: true, style: 'step' },
    ],
    alembics: [
      { id: 'l2-node-1', label: 'West Basin Cyan', x: 178, baseY: 560, phase: 'cyan', plumeHeight: 112, pipeTargetX: 590, pipeTargetY: 198 },
      { id: 'l2-node-2', label: 'East Basin Red', x: 1102, baseY: 560, phase: 'red', plumeHeight: 112, pipeTargetX: 690, pipeTargetY: 198 },
      { id: 'l2-node-3', label: 'Confluence Amber', x: 640, baseY: 450, phase: 'amber', plumeHeight: 116, pipeTargetX: 640, pipeTargetY: 186 },
      { id: 'l2-node-4', label: 'West Spire Red', x: 204, baseY: 386, phase: 'red', plumeHeight: 112, pipeTargetX: 612, pipeTargetY: 192 },
      { id: 'l2-node-5', label: 'East Spire Amber', x: 1076, baseY: 386, phase: 'amber', plumeHeight: 112, pipeTargetX: 668, pipeTargetY: 192 },
    ],
    barriers: [
      { id: 'l2-bar-1', x: 296, y: 454, w: 16, h: 106, phase: 'red', orientation: 'vertical' },
      { id: 'l2-bar-2', x: 968, y: 454, w: 16, h: 106, phase: 'amber', orientation: 'vertical' },
      { id: 'l2-bar-3', x: 456, y: 344, w: 16, h: 106, phase: 'cyan', orientation: 'vertical' },
      { id: 'l2-bar-4', x: 808, y: 344, w: 16, h: 106, phase: 'cyan', orientation: 'vertical' },
      { id: 'l2-bar-5', x: 344, y: 266, w: 16, h: 120, phase: 'amber', orientation: 'vertical' },
      { id: 'l2-bar-6', x: 920, y: 266, w: 16, h: 120, phase: 'red', orientation: 'vertical' },
    ],
    floodgates: [
      { id: 'l2-lock-left', kind: 'vertical', x: 196, y: 412, w: 76, h: 148, cycleDuration: 5.1, telegraphDuration: 0.9, surgeDuration: 1.2, phaseOffset: 0.5 },
      { id: 'l2-lock-center', kind: 'horizontal', x: 472, y: 388, w: 336, h: 62, cycleDuration: 5.4, telegraphDuration: 0.95, surgeDuration: 1.25, phaseOffset: 2.1 },
      { id: 'l2-lock-right', kind: 'vertical', x: 1008, y: 412, w: 76, h: 148, cycleDuration: 5.1, telegraphDuration: 0.9, surgeDuration: 1.2, phaseOffset: 3.4 },
    ],
    cascades: [
      { id: 'l2-cool-top', x: 617, y: 234, w: 46, h: 80 },
      { id: 'l2-cool-left', x: 356, y: 386, w: 42, h: 118 },
      { id: 'l2-cool-right', x: 882, y: 386, w: 42, h: 118 },
    ],
    hints: [],
  },

  // =========================================================================
  // STAGE 3: Sluice Barge Crossing (Medium — Introduces Moving Sluice Barges)
  // =========================================================================
  {
    index: 2,
    name: 'Sluice Barge Crossing',
    difficulty: 'Medium',
    subtitle: 'Ride hydraulic sluice barges across wide delta channels to reach 4 alembics',
    mechanicTag: 'Moving Sluice Barges',
    phaseDuration: 4.4,
    phaseWarningLead: 0.95,
    startingPhase: 'amber',
    spawn: { x: 126, y: 504 },
    collectorArch: { x: 640, y: 186 },
    siltWaterY: 672,
    platforms: [
      { id: 'l3-spawn', x: 56, y: 546, w: 196, h: 36, style: 'plinth' },
      { id: 'l3-mid-low', x: 526, y: 536, w: 228, h: 32, style: 'arch' },
      { id: 'l3-right-low', x: 1016, y: 546, w: 204, h: 36, style: 'plinth' },
      { id: 'l3-up-l', x: 88, y: 374, w: 264, h: 28, style: 'bridge' },
      { id: 'l3-up-c', x: 468, y: 336, w: 344, h: 26, style: 'bridge' },
      { id: 'l3-up-r', x: 928, y: 374, w: 264, h: 28, style: 'bridge' },
      { id: 'l3-step-l', x: 196, y: 460, w: 108, h: 20, oneWay: true, style: 'step' },
    ],
    movingPlatforms: [
      // Horizontal barge shuttling across West-to-East lower channel
      { id: 'l3-barge-h', startX: 282, startY: 540, endX: 406, endY: 540, w: 102, h: 20, period: 4.8, phaseOffset: 0 },
      // East vertical hydraulic lift connecting Lower-Right to Upper-Right
      { id: 'l3-barge-v', startX: 830, startY: 530, endX: 830, endY: 388, w: 104, h: 20, period: 5.2, phaseOffset: 0.25 },
    ],
    alembics: [
      { id: 'l3-n1', label: 'Central Amber', x: 640, baseY: 536, phase: 'amber', plumeHeight: 116, pipeTargetX: 614, pipeTargetY: 206 },
      { id: 'l3-n2', label: 'East Pier Cyan', x: 1126, baseY: 546, phase: 'cyan', plumeHeight: 116, pipeTargetX: 666, pipeTargetY: 206 },
      { id: 'l3-n3', label: 'West Deck Red', x: 190, baseY: 374, phase: 'red', plumeHeight: 114, pipeTargetX: 590, pipeTargetY: 202 },
      { id: 'l3-n4', label: 'East Deck Cyan', x: 1094, baseY: 374, phase: 'cyan', plumeHeight: 114, pipeTargetX: 690, pipeTargetY: 202 },
    ],
    barriers: [
      { id: 'l3-b1', x: 548, y: 422, w: 16, h: 114, phase: 'amber', orientation: 'vertical' },
      { id: 'l3-b2', x: 306, y: 254, w: 16, h: 120, phase: 'red', orientation: 'vertical' },
      { id: 'l3-b3', x: 966, y: 254, w: 16, h: 120, phase: 'cyan', orientation: 'vertical' },
      { id: 'l3-b4', x: 632, y: 222, w: 16, h: 114, phase: 'amber', orientation: 'vertical' },
    ],
    floodgates: [
      { id: 'l3-fg1', kind: 'vertical', x: 676, y: 364, w: 72, h: 172, cycleDuration: 5.8, telegraphDuration: 1.0, surgeDuration: 1.25, phaseOffset: 0.9 },
      { id: 'l3-fg2', kind: 'horizontal', x: 484, y: 274, w: 312, h: 60, cycleDuration: 6.2, telegraphDuration: 1.05, surgeDuration: 1.2, phaseOffset: 3.1 },
    ],
    cascades: [
      { id: 'l3-c1', x: 308, y: 402, w: 40, h: 118 },
      { id: 'l3-c2', x: 934, y: 402, w: 40, h: 118 },
    ],
    hints: [
      { x: 386, y: 500, text: 'SLUICE BARGE', subtext: 'RIDE ACROSS WIDE CHANNELS' },
    ],
  },

  // =========================================================================
  // STAGE 4: Boiler Vent Cistern (Hard — Introduces Pressurized Steam Vents)
  // =========================================================================
  {
    index: 3,
    name: 'Boiler Vent Cistern',
    difficulty: 'Hard',
    subtitle: 'Evade rapid boiler steam jets that superheat your flask across tight phase windows',
    mechanicTag: 'Thermal Steam Vents',
    phaseDuration: 3.6,
    phaseWarningLead: 0.85,
    startingPhase: 'cyan',
    spawn: { x: 132, y: 508 },
    collectorArch: { x: 640, y: 184 },
    siltWaterY: 672,
    platforms: [
      { id: 'l4-spawn', x: 62, y: 550, w: 220, h: 36, style: 'plinth' },
      { id: 'l4-low-c', x: 362, y: 534, w: 556, h: 32, style: 'arch' },
      { id: 'l4-low-r', x: 998, y: 550, w: 220, h: 36, style: 'plinth' },
      { id: 'l4-mid-l', x: 116, y: 454, w: 210, h: 24, oneWay: true, style: 'step' },
      { id: 'l4-mid-r', x: 954, y: 454, w: 210, h: 24, oneWay: true, style: 'step' },
      { id: 'l4-up-l', x: 84, y: 368, w: 306, h: 28, style: 'bridge' },
      { id: 'l4-up-c', x: 472, y: 350, w: 336, h: 26, style: 'bridge' },
      { id: 'l4-up-r', x: 890, y: 368, w: 306, h: 28, style: 'bridge' },
      { id: 'l4-crown', x: 520, y: 264, w: 240, h: 22, oneWay: true, style: 'step' },
    ],
    alembics: [
      { id: 'l4-n1', label: 'West Boiler Cyan', x: 474, baseY: 534, phase: 'cyan', plumeHeight: 116, pipeTargetX: 598, pipeTargetY: 204 },
      { id: 'l4-n2', label: 'East Boiler Red', x: 808, baseY: 534, phase: 'red', plumeHeight: 116, pipeTargetX: 682, pipeTargetY: 204 },
      { id: 'l4-n3', label: 'Upper West Amber', x: 196, baseY: 368, phase: 'amber', plumeHeight: 112, pipeTargetX: 626, pipeTargetY: 198 },
      { id: 'l4-n4', label: 'Upper East Cyan', x: 1084, baseY: 368, phase: 'cyan', plumeHeight: 112, pipeTargetX: 654, pipeTargetY: 198 },
    ],
    barriers: [
      { id: 'l4-b1', x: 632, y: 424, w: 16, h: 110, phase: 'red', orientation: 'vertical' },
      { id: 'l4-b2', x: 332, y: 248, w: 16, h: 120, phase: 'amber', orientation: 'vertical' },
      { id: 'l4-b3', x: 932, y: 248, w: 16, h: 120, phase: 'cyan', orientation: 'vertical' },
      { id: 'l4-b4', x: 486, y: 238, w: 16, h: 112, phase: 'cyan', orientation: 'vertical' },
      { id: 'l4-b5', x: 778, y: 238, w: 16, h: 112, phase: 'red', orientation: 'vertical' },
    ],
    floodgates: [
      { id: 'l4-fg1', kind: 'vertical', x: 604, y: 376, w: 72, h: 158, cycleDuration: 4.9, telegraphDuration: 0.85, surgeDuration: 1.2, phaseOffset: 1.0 },
      { id: 'l4-fg2', kind: 'vertical', x: 1020, y: 396, w: 72, h: 154, cycleDuration: 4.8, telegraphDuration: 0.85, surgeDuration: 1.2, phaseOffset: 3.1 },
    ],
    steamVents: [
      // Superheated boiler vents embedded in the aqueduct decks
      { id: 'l4-sv1', x: 394, baseY: 534, w: 50, h: 118, cycleDuration: 4.1, telegraphDuration: 0.8, eruptDuration: 1.3, phaseOffset: 0.4 },
      { id: 'l4-sv2', x: 842, baseY: 534, w: 50, h: 118, cycleDuration: 4.1, telegraphDuration: 0.8, eruptDuration: 1.3, phaseOffset: 2.1 },
      { id: 'l4-sv3', x: 615, baseY: 350, w: 50, h: 112, cycleDuration: 3.9, telegraphDuration: 0.78, eruptDuration: 1.25, phaseOffset: 1.2 },
      { id: 'l4-sv4', x: 966, baseY: 368, w: 46, h: 106, cycleDuration: 4.0, telegraphDuration: 0.8, eruptDuration: 1.25, phaseOffset: 2.8 },
    ],
    cascades: [
      { id: 'l4-c1', x: 344, y: 396, w: 42, h: 138 },
      { id: 'l4-c2', x: 894, y: 396, w: 42, h: 138 },
    ],
    hints: [
      { x: 419, y: 404, text: 'STEAM VENT', subtext: 'SPIKES FLASK HEAT' },
    ],
  },

  // =========================================================================
  // STAGE 5: Confluent Lockworks (Hard — Barges + Steam Vents + Crossing Locks)
  // =========================================================================
  {
    index: 4,
    name: 'Confluent Lockworks',
    difficulty: 'Hard',
    subtitle: 'Coordinate fast sluice barges with surging locks and boiler vents across 5 alembics',
    mechanicTag: 'Barges + Boiler Locks',
    phaseDuration: 3.5,
    phaseWarningLead: 0.85,
    startingPhase: 'red',
    spawn: { x: 640, y: 544 },
    collectorArch: { x: 640, y: 174 },
    siltWaterY: 672,
    platforms: [
      { id: 'l5-spawn', x: 540, y: 586, w: 200, h: 34, style: 'plinth' },
      { id: 'l5-low-l', x: 74, y: 554, w: 244, h: 32, style: 'arch' },
      { id: 'l5-low-r', x: 962, y: 554, w: 244, h: 32, style: 'arch' },
      { id: 'l5-mid-c', x: 432, y: 454, w: 416, h: 28, style: 'bridge' },
      { id: 'l5-up-l', x: 86, y: 382, w: 274, h: 26, style: 'bridge' },
      { id: 'l5-up-r', x: 920, y: 382, w: 274, h: 26, style: 'bridge' },
      { id: 'l5-crown', x: 472, y: 308, w: 336, h: 24, oneWay: true, style: 'bridge' },
    ],
    movingPlatforms: [
      { id: 'l5-barge-l', startX: 334, startY: 552, endX: 334, endY: 446, w: 92, h: 20, period: 4.0, phaseOffset: 0 },
      { id: 'l5-barge-r', startX: 854, startY: 446, endX: 854, endY: 552, w: 92, h: 20, period: 4.0, phaseOffset: 0.5 },
    ],
    alembics: [
      { id: 'l5-n1', label: 'West Sluice Red', x: 162, baseY: 554, phase: 'red', plumeHeight: 114, pipeTargetX: 586, pipeTargetY: 194 },
      { id: 'l5-n2', label: 'East Sluice Cyan', x: 1118, baseY: 554, phase: 'cyan', plumeHeight: 114, pipeTargetX: 694, pipeTargetY: 194 },
      { id: 'l5-n3', label: 'Confluence Amber', x: 640, baseY: 454, phase: 'amber', plumeHeight: 116, pipeTargetX: 640, pipeTargetY: 184 },
      { id: 'l5-n4', label: 'West Gallery Cyan', x: 184, baseY: 382, phase: 'cyan', plumeHeight: 112, pipeTargetX: 612, pipeTargetY: 190 },
      { id: 'l5-n5', label: 'East Gallery Red', x: 1096, baseY: 382, phase: 'red', plumeHeight: 112, pipeTargetX: 668, pipeTargetY: 190 },
    ],
    barriers: [
      { id: 'l5-b1', x: 264, y: 446, w: 16, h: 108, phase: 'red', orientation: 'vertical' },
      { id: 'l5-b2', x: 1000, y: 446, w: 16, h: 108, phase: 'cyan', orientation: 'vertical' },
      { id: 'l5-b3', x: 306, y: 264, w: 16, h: 118, phase: 'cyan', orientation: 'vertical' },
      { id: 'l5-b4', x: 958, y: 264, w: 16, h: 118, phase: 'red', orientation: 'vertical' },
      { id: 'l5-b5', x: 472, y: 344, w: 16, h: 110, phase: 'amber', orientation: 'vertical' },
    ],
    floodgates: [
      { id: 'l5-fg1', kind: 'horizontal', x: 492, y: 392, w: 320, h: 60, cycleDuration: 4.6, telegraphDuration: 0.82, surgeDuration: 1.15, phaseOffset: 0.8 },
      { id: 'l5-fg2', kind: 'vertical', x: 192, y: 408, w: 70, h: 146, cycleDuration: 4.5, telegraphDuration: 0.82, surgeDuration: 1.15, phaseOffset: 2.5 },
      { id: 'l5-fg3', kind: 'vertical', x: 1018, y: 408, w: 70, h: 146, cycleDuration: 4.5, telegraphDuration: 0.82, surgeDuration: 1.15, phaseOffset: 4.1 },
    ],
    steamVents: [
      { id: 'l5-sv1', x: 512, baseY: 454, w: 46, h: 108, cycleDuration: 3.9, telegraphDuration: 0.78, eruptDuration: 1.25, phaseOffset: 0.3 },
      { id: 'l5-sv2', x: 722, baseY: 454, w: 46, h: 108, cycleDuration: 3.9, telegraphDuration: 0.78, eruptDuration: 1.25, phaseOffset: 2.2 },
      { id: 'l5-sv3', x: 1038, baseY: 554, w: 44, h: 104, cycleDuration: 4.1, telegraphDuration: 0.8, eruptDuration: 1.2, phaseOffset: 1.3 },
    ],
    cascades: [
      { id: 'l5-c1', x: 619, y: 230, w: 42, h: 78 },
      { id: 'l5-c2', x: 254, y: 408, w: 38, h: 120 },
    ],
    hints: [],
  },

  // =========================================================================
  // STAGE 6: Pressurized Stillhouse (Hard — Introduces Volatile Decaying Alembics)
  // =========================================================================
  {
    index: 5,
    name: 'Pressurized Stillhouse',
    difficulty: 'Hard',
    subtitle: 'Finish volatile alembics decisively before pressurized purity bleeds away',
    mechanicTag: 'Volatile Alembics',
    phaseDuration: 3.4,
    phaseWarningLead: 0.82,
    startingPhase: 'amber',
    spawn: { x: 136, y: 506 },
    collectorArch: { x: 640, y: 174 },
    siltWaterY: 672,
    platforms: [
      { id: 'l6-spawn', x: 64, y: 548, w: 204, h: 36, style: 'plinth' },
      { id: 'l6-low-c', x: 356, y: 534, w: 568, h: 32, style: 'arch' },
      { id: 'l6-low-r', x: 1004, y: 548, w: 212, h: 36, style: 'plinth' },
      { id: 'l6-step-l', x: 212, y: 462, w: 104, h: 20, oneWay: true, style: 'step' },
      { id: 'l6-step-r', x: 964, y: 462, w: 104, h: 20, oneWay: true, style: 'step' },
      { id: 'l6-up-l', x: 88, y: 378, w: 284, h: 26, style: 'bridge' },
      { id: 'l6-up-c', x: 460, y: 356, w: 360, h: 26, style: 'bridge' },
      { id: 'l6-up-r', x: 908, y: 378, w: 284, h: 26, style: 'bridge' },
      { id: 'l6-crown', x: 516, y: 268, w: 248, h: 22, oneWay: true, style: 'step' },
    ],
    movingPlatforms: [
      { id: 'l6-barge-1', startX: 432, startY: 456, endX: 744, endY: 456, w: 104, h: 18, period: 4.3, phaseOffset: 0.15 },
    ],
    alembics: [
      { id: 'l6-n1', label: 'Volatile West Basin Amber', x: 466, baseY: 534, phase: 'amber', plumeHeight: 114, pipeTargetX: 586, pipeTargetY: 194, decayRate: 7.5 },
      { id: 'l6-n2', label: 'East Basin Cyan', x: 814, baseY: 534, phase: 'cyan', plumeHeight: 114, pipeTargetX: 694, pipeTargetY: 194 },
      // Volatile pressurized nodes!
      { id: 'l6-n3', label: 'Volatile Crown Red', x: 640, baseY: 356, phase: 'red', plumeHeight: 118, pipeTargetX: 640, pipeTargetY: 184, decayRate: 8.0 },
      { id: 'l6-n4', label: 'West Still Cyan', x: 194, baseY: 378, phase: 'cyan', plumeHeight: 112, pipeTargetX: 612, pipeTargetY: 190 },
      { id: 'l6-n5', label: 'Volatile East Amber', x: 1086, baseY: 378, phase: 'amber', plumeHeight: 112, pipeTargetX: 668, pipeTargetY: 190, decayRate: 8.0 },
    ],
    barriers: [
      { id: 'l6-b1', x: 632, y: 422, w: 16, h: 112, phase: 'cyan', orientation: 'vertical' },
      { id: 'l6-b2', x: 318, y: 258, w: 16, h: 120, phase: 'cyan', orientation: 'vertical' },
      { id: 'l6-b3', x: 946, y: 258, w: 16, h: 120, phase: 'amber', orientation: 'vertical' },
      { id: 'l6-b4', x: 492, y: 244, w: 16, h: 112, phase: 'red', orientation: 'vertical' },
      { id: 'l6-b5', x: 772, y: 244, w: 16, h: 112, phase: 'red', orientation: 'vertical' },
    ],
    floodgates: [
      { id: 'l6-fg1', kind: 'vertical', x: 526, y: 384, w: 72, h: 150, cycleDuration: 4.4, telegraphDuration: 0.8, surgeDuration: 1.15, phaseOffset: 0.6 },
      { id: 'l6-fg2', kind: 'vertical', x: 682, y: 384, w: 72, h: 150, cycleDuration: 4.4, telegraphDuration: 0.8, surgeDuration: 1.15, phaseOffset: 2.8 },
    ],
    steamVents: [
      { id: 'l6-sv1', x: 376, baseY: 534, w: 46, h: 114, cycleDuration: 3.8, telegraphDuration: 0.75, eruptDuration: 1.25, phaseOffset: 0.8 },
      { id: 'l6-sv2', x: 856, baseY: 534, w: 46, h: 114, cycleDuration: 3.8, telegraphDuration: 0.75, eruptDuration: 1.25, phaseOffset: 2.6 },
    ],
    cascades: [
      { id: 'l6-c1', x: 312, y: 404, w: 40, h: 128 },
      { id: 'l6-c2', x: 928, y: 404, w: 40, h: 128 },
      { id: 'l6-c3', x: 619, y: 268, w: 42, h: 88 },
    ],
    hints: [
      { x: 640, y: 230, text: 'VOLATILE ALEMBIC', subtext: 'PURITY DECAYS IF ABANDONED' },
    ],
  },

  // =========================================================================
  // STAGE 7: Tidal Silt Estuary (Hard — Introduces Rising Silt Tide!)
  // =========================================================================
  {
    index: 6,
    name: 'Tidal Silt Estuary',
    difficulty: 'Hard',
    subtitle: 'Outclimb the rhythmic rising silt tide across flooded lower piers',
    mechanicTag: 'Rising Silt Tide',
    phaseDuration: 3.5,
    phaseWarningLead: 0.85,
    startingPhase: 'cyan',
    spawn: { x: 640, y: 492 },
    collectorArch: { x: 640, y: 170 },
    siltWaterY: 672,
    siltTideAmplitude: 56, // swells up to y = 616, submerging low y = 618 outer piers!
    siltTidePeriod: 8.6,
    platforms: [
      // Safe elevated central spawn plinth (always above high tide!)
      { id: 'l7-spawn', x: 544, y: 534, w: 192, h: 32, style: 'plinth' },
      // Tidal low causeways (flood during high tide crest!)
      { id: 'l7-low-l', x: 76, y: 614, w: 274, h: 28, style: 'arch' },
      { id: 'l7-low-r', x: 930, y: 614, w: 274, h: 28, style: 'arch' },
      // Mid escape decks
      { id: 'l7-mid-l', x: 92, y: 470, w: 230, h: 26, oneWay: true, style: 'bridge' },
      { id: 'l7-mid-r', x: 958, y: 470, w: 230, h: 26, oneWay: true, style: 'bridge' },
      // Upper aqueduct spans
      { id: 'l7-up-l', x: 102, y: 374, w: 286, h: 26, style: 'bridge' },
      { id: 'l7-up-c', x: 462, y: 392, w: 356, h: 26, style: 'bridge' },
      { id: 'l7-up-r', x: 892, y: 374, w: 286, h: 26, style: 'bridge' },
      { id: 'l7-crown', x: 492, y: 294, w: 296, h: 24, oneWay: true, style: 'step' },
    ],
    movingPlatforms: [
      { id: 'l7-barge-l', startX: 372, startY: 570, endX: 438, endY: 486, w: 94, h: 18, period: 4.4, phaseOffset: 0 },
      { id: 'l7-barge-r', startX: 814, startY: 570, endX: 748, endY: 486, w: 94, h: 18, period: 4.4, phaseOffset: 0.5 },
    ],
    alembics: [
      { id: 'l7-n1', label: 'Tidal West Cyan', x: 184, baseY: 614, phase: 'cyan', plumeHeight: 118, pipeTargetX: 586, pipeTargetY: 190 },
      { id: 'l7-n2', label: 'Tidal East Red', x: 1096, baseY: 614, phase: 'red', plumeHeight: 118, pipeTargetX: 694, pipeTargetY: 190 },
      { id: 'l7-n3', label: 'Volatile Center Amber', x: 640, baseY: 392, phase: 'amber', plumeHeight: 116, pipeTargetX: 640, pipeTargetY: 180, decayRate: 8 },
      { id: 'l7-n4', label: 'Volatile West Spire Red', x: 204, baseY: 374, phase: 'red', plumeHeight: 112, pipeTargetX: 612, pipeTargetY: 186, decayRate: 7.5 },
      { id: 'l7-n5', label: 'East Spire Amber', x: 1076, baseY: 374, phase: 'amber', plumeHeight: 112, pipeTargetX: 668, pipeTargetY: 186 },
    ],
    barriers: [
      { id: 'l7-b1', x: 284, y: 494, w: 16, h: 120, phase: 'cyan', orientation: 'vertical' },
      { id: 'l7-b2', x: 980, y: 494, w: 16, h: 120, phase: 'red', orientation: 'vertical' },
      { id: 'l7-b3', x: 332, y: 258, w: 16, h: 116, phase: 'red', orientation: 'vertical' },
      { id: 'l7-b4', x: 932, y: 258, w: 16, h: 116, phase: 'amber', orientation: 'vertical' },
      { id: 'l7-b5', x: 494, y: 282, w: 16, h: 110, phase: 'amber', orientation: 'vertical' },
      { id: 'l7-b6', x: 770, y: 282, w: 16, h: 110, phase: 'cyan', orientation: 'vertical' },
    ],
    floodgates: [
      { id: 'l7-fg1', kind: 'horizontal', x: 514, y: 332, w: 252, h: 58, cycleDuration: 4.8, telegraphDuration: 0.85, surgeDuration: 1.15, phaseOffset: 0.7 },
      { id: 'l7-fg2', kind: 'vertical', x: 150, y: 400, w: 68, h: 148, cycleDuration: 4.9, telegraphDuration: 0.85, surgeDuration: 1.15, phaseOffset: 2.2 },
      { id: 'l7-fg3', kind: 'vertical', x: 1062, y: 400, w: 68, h: 148, cycleDuration: 4.9, telegraphDuration: 0.85, surgeDuration: 1.15, phaseOffset: 3.6 },
    ],
    steamVents: [
      { id: 'l7-sv1', x: 472, baseY: 392, w: 44, h: 104, cycleDuration: 4.2, telegraphDuration: 0.8, eruptDuration: 1.2, phaseOffset: 0.5 },
      { id: 'l7-sv2', x: 764, baseY: 392, w: 44, h: 104, cycleDuration: 4.2, telegraphDuration: 0.8, eruptDuration: 1.2, phaseOffset: 2.5 },
    ],
    cascades: [
      { id: 'l7-c1', x: 619, y: 214, w: 42, h: 80 },
      { id: 'l7-c2', x: 342, y: 400, w: 38, h: 114 },
    ],
    hints: [],
  },

  // =========================================================================
  // STAGE 8: Furnace Viaduct (Hard — 6 Alembics + 4 Thermal Steam Vents)
  // =========================================================================
  {
    index: 7,
    name: 'Furnace Viaduct',
    difficulty: 'Hard',
    subtitle: 'Isolate 6 elixirs through a scorching gauntlet of boiler jets and rapid phases',
    mechanicTag: '6-Node Thermal Gauntlet',
    phaseDuration: 3.3,
    phaseWarningLead: 0.85,
    startingPhase: 'red',
    spawn: { x: 130, y: 514 },
    collectorArch: { x: 640, y: 168 },
    siltWaterY: 672,
    platforms: [
      { id: 'l8-spawn', x: 58, y: 556, w: 186, h: 34, style: 'plinth' },
      { id: 'l8-low-c', x: 312, y: 550, w: 656, h: 30, style: 'arch' },
      { id: 'l8-low-r', x: 1036, y: 556, w: 186, h: 34, style: 'plinth' },
      { id: 'l8-mid-l', x: 72, y: 462, w: 224, h: 24, oneWay: true, style: 'bridge' },
      { id: 'l8-mid-c', x: 388, y: 448, w: 504, h: 26, style: 'bridge' },
      { id: 'l8-mid-r', x: 984, y: 462, w: 224, h: 24, oneWay: true, style: 'bridge' },
      { id: 'l8-up-l', x: 108, y: 364, w: 268, h: 24, style: 'bridge' },
      { id: 'l8-up-c', x: 464, y: 332, w: 352, h: 24, oneWay: true, style: 'bridge' },
      { id: 'l8-up-r', x: 904, y: 364, w: 268, h: 24, style: 'bridge' },
    ],
    movingPlatforms: [
      { id: 'l8-barge-1', startX: 492, startY: 256, endX: 688, endY: 256, w: 96, h: 18, period: 4.2, phaseOffset: 0.25 },
    ],
    alembics: [
      { id: 'l8-n1', label: 'West Furnace Red', x: 422, baseY: 550, phase: 'red', plumeHeight: 112, pipeTargetX: 570, pipeTargetY: 188 },
      { id: 'l8-n2', label: 'East Furnace Cyan', x: 858, baseY: 550, phase: 'cyan', plumeHeight: 112, pipeTargetX: 710, pipeTargetY: 188 },
      { id: 'l8-n3', label: 'Mid Boiler Amber', x: 640, baseY: 448, phase: 'amber', plumeHeight: 114, pipeTargetX: 626, pipeTargetY: 182, decayRate: 8 },
      { id: 'l8-n4', label: 'West Crown Cyan', x: 204, baseY: 364, phase: 'cyan', plumeHeight: 110, pipeTargetX: 598, pipeTargetY: 184, decayRate: 8 },
      { id: 'l8-n5', label: 'East Crown Red', x: 1076, baseY: 364, phase: 'red', plumeHeight: 110, pipeTargetX: 682, pipeTargetY: 184, decayRate: 8 },
      { id: 'l8-n6', label: 'Apex Amber', x: 640, baseY: 332, phase: 'amber', plumeHeight: 104, pipeTargetX: 654, pipeTargetY: 182 },
    ],
    barriers: [
      { id: 'l8-b1', x: 526, y: 444, w: 16, h: 106, phase: 'red', orientation: 'vertical' },
      { id: 'l8-b2', x: 738, y: 444, w: 16, h: 106, phase: 'cyan', orientation: 'vertical' },
      { id: 'l8-b3', x: 454, y: 340, w: 16, h: 108, phase: 'amber', orientation: 'vertical' },
      { id: 'l8-b4', x: 810, y: 340, w: 16, h: 108, phase: 'amber', orientation: 'vertical' },
      { id: 'l8-b5', x: 326, y: 248, w: 16, h: 116, phase: 'cyan', orientation: 'vertical' },
      { id: 'l8-b6', x: 938, y: 248, w: 16, h: 116, phase: 'red', orientation: 'vertical' },
    ],
    floodgates: [
      { id: 'l8-fg1', kind: 'vertical', x: 604, y: 474, w: 72, h: 76, cycleDuration: 4.5, telegraphDuration: 0.8, surgeDuration: 1.15, phaseOffset: 0.4 },
      { id: 'l8-fg2', kind: 'horizontal', x: 476, y: 388, w: 328, h: 58, cycleDuration: 4.8, telegraphDuration: 0.85, surgeDuration: 1.15, phaseOffset: 1.9 },
      { id: 'l8-fg3', kind: 'vertical', x: 1054, y: 390, w: 70, h: 164, cycleDuration: 4.7, telegraphDuration: 0.85, surgeDuration: 1.1, phaseOffset: 3.1 },
    ],
    steamVents: [
      { id: 'l8-sv1', x: 332, baseY: 550, w: 46, h: 112, cycleDuration: 4.0, telegraphDuration: 0.75, eruptDuration: 1.2, phaseOffset: 0.2 },
      { id: 'l8-sv2', x: 902, baseY: 550, w: 46, h: 112, cycleDuration: 4.0, telegraphDuration: 0.75, eruptDuration: 1.2, phaseOffset: 2.2 },
      { id: 'l8-sv3', x: 496, baseY: 448, w: 44, h: 102, cycleDuration: 3.9, telegraphDuration: 0.75, eruptDuration: 1.15, phaseOffset: 1.1 },
      { id: 'l8-sv4', x: 740, baseY: 448, w: 44, h: 102, cycleDuration: 3.9, telegraphDuration: 0.75, eruptDuration: 1.15, phaseOffset: 3.0 },
    ],
    cascades: [
      { id: 'l8-c1', x: 316, y: 388, w: 40, h: 136 },
      { id: 'l8-c2', x: 924, y: 388, w: 40, h: 136 },
    ],
    hints: [],
  },

  // =========================================================================
  // STAGE 9: Grand Confluence Gauntlet (Hard — Tide + 4 Locks + 4 Volatile + 2 Barges)
  // =========================================================================
  {
    index: 8,
    name: 'Grand Confluence Gauntlet',
    difficulty: 'Hard',
    subtitle: 'Master shifting tides, twin barges, and 4 active floodgate locks at high tempo',
    mechanicTag: 'Tide + Quad Floodgates',
    phaseDuration: 3.0,
    phaseWarningLead: 0.8,
    startingPhase: 'amber',
    spawn: { x: 640, y: 494 },
    collectorArch: { x: 640, y: 166 },
    siltWaterY: 672,
    siltTideAmplitude: 54,
    siltTidePeriod: 7.8,
    platforms: [
      { id: 'l9-spawn', x: 548, y: 536, w: 184, h: 32, style: 'plinth' },
      { id: 'l9-low-l', x: 66, y: 608, w: 266, h: 28, style: 'arch' },
      { id: 'l9-low-r', x: 948, y: 608, w: 266, h: 28, style: 'arch' },
      { id: 'l9-mid-l', x: 82, y: 468, w: 224, h: 24, oneWay: true, style: 'bridge' },
      { id: 'l9-mid-c', x: 432, y: 422, w: 416, h: 26, style: 'bridge' },
      { id: 'l9-mid-r', x: 974, y: 468, w: 224, h: 24, oneWay: true, style: 'bridge' },
      { id: 'l9-up-l', x: 92, y: 360, w: 274, h: 24, style: 'bridge' },
      { id: 'l9-up-r', x: 914, y: 360, w: 274, h: 24, style: 'bridge' },
      { id: 'l9-crown', x: 466, y: 306, w: 348, h: 24, oneWay: true, style: 'bridge' },
    ],
    movingPlatforms: [
      { id: 'l9-barge-l', startX: 336, startY: 562, endX: 424, endY: 472, w: 88, h: 18, period: 4.0, phaseOffset: 0 },
      { id: 'l9-barge-r', startX: 856, startY: 562, endX: 768, endY: 472, w: 88, h: 18, period: 4.0, phaseOffset: 0.5 },
    ],
    alembics: [
      { id: 'l9-n1', label: 'Estuary West Cyan', x: 168, baseY: 608, phase: 'cyan', plumeHeight: 116, pipeTargetX: 570, pipeTargetY: 186 },
      { id: 'l9-n2', label: 'Estuary East Red', x: 1112, baseY: 608, phase: 'red', plumeHeight: 116, pipeTargetX: 710, pipeTargetY: 186 },
      { id: 'l9-n3', label: 'Volatile Center Amber', x: 640, baseY: 422, phase: 'amber', plumeHeight: 114, pipeTargetX: 626, pipeTargetY: 180, decayRate: 8.5 },
      { id: 'l9-n4', label: 'Volatile West Spire Red', x: 188, baseY: 360, phase: 'red', plumeHeight: 110, pipeTargetX: 598, pipeTargetY: 182, decayRate: 8.5 },
      { id: 'l9-n5', label: 'Volatile East Spire Cyan', x: 1092, baseY: 360, phase: 'cyan', plumeHeight: 110, pipeTargetX: 682, pipeTargetY: 182, decayRate: 8.5 },
      { id: 'l9-n6', label: 'Volatile Crown Amber', x: 640, baseY: 306, phase: 'amber', plumeHeight: 102, pipeTargetX: 654, pipeTargetY: 180, decayRate: 8.5 },
    ],
    barriers: [
      { id: 'l9-b1', x: 274, y: 494, w: 16, h: 114, phase: 'cyan', orientation: 'vertical' },
      { id: 'l9-b2', x: 990, y: 494, w: 16, h: 114, phase: 'red', orientation: 'vertical' },
      { id: 'l9-b3', x: 468, y: 314, w: 16, h: 108, phase: 'amber', orientation: 'vertical' },
      { id: 'l9-b4', x: 796, y: 314, w: 16, h: 108, phase: 'amber', orientation: 'vertical' },
      { id: 'l9-b5', x: 312, y: 244, w: 16, h: 116, phase: 'red', orientation: 'vertical' },
      { id: 'l9-b6', x: 952, y: 244, w: 16, h: 116, phase: 'cyan', orientation: 'vertical' },
    ],
    floodgates: [
      { id: 'l9-fg1', kind: 'vertical', x: 136, y: 386, w: 68, h: 160, cycleDuration: 4.5, telegraphDuration: 0.8, surgeDuration: 1.1, phaseOffset: 0.3 },
      { id: 'l9-fg2', kind: 'vertical', x: 1076, y: 386, w: 68, h: 160, cycleDuration: 4.5, telegraphDuration: 0.8, surgeDuration: 1.1, phaseOffset: 2.5 },
      { id: 'l9-fg3', kind: 'horizontal', x: 488, y: 362, w: 304, h: 58, cycleDuration: 4.6, telegraphDuration: 0.8, surgeDuration: 1.1, phaseOffset: 1.3 },
      { id: 'l9-fg4', kind: 'horizontal', x: 488, y: 248, w: 304, h: 56, cycleDuration: 5.0, telegraphDuration: 0.85, surgeDuration: 1.1, phaseOffset: 3.4 },
    ],
    steamVents: [
      { id: 'l9-sv1', x: 214, baseY: 608, w: 44, h: 108, cycleDuration: 3.9, telegraphDuration: 0.75, eruptDuration: 1.15, phaseOffset: 0.6 },
      { id: 'l9-sv2', x: 1022, baseY: 608, w: 44, h: 108, cycleDuration: 3.9, telegraphDuration: 0.75, eruptDuration: 1.15, phaseOffset: 2.4 },
      { id: 'l9-sv3', x: 520, baseY: 422, w: 44, h: 98, cycleDuration: 3.8, telegraphDuration: 0.75, eruptDuration: 1.1, phaseOffset: 1.5 },
    ],
    cascades: [
      { id: 'l9-c1', x: 320, y: 384, w: 38, h: 118 },
      { id: 'l9-c2', x: 922, y: 384, w: 38, h: 118 },
    ],
    hints: [],
  },

  // =========================================================================
  // STAGE 10: Apex Sovereign Alembic (Hard — Finale: All 6 Volatile + Tide + Full Array)
  // =========================================================================
  {
    index: 9,
    name: 'Apex Sovereign Alembic',
    difficulty: 'Hard',
    subtitle: 'Isolate all 6 volatile elixirs under rapid phase shifts, tides, steam, and locks',
    mechanicTag: 'Final Mastery Crucible',
    phaseDuration: 2.75,
    phaseWarningLead: 0.75,
    startingPhase: 'cyan',
    spawn: { x: 640, y: 492 },
    collectorArch: { x: 640, y: 162 },
    siltWaterY: 672,
    siltTideAmplitude: 58,
    siltTidePeriod: 7.2,
    platforms: [
      { id: 'l10-spawn', x: 552, y: 534, w: 176, h: 32, style: 'plinth' },
      { id: 'l10-low-l', x: 64, y: 606, w: 262, h: 28, style: 'arch' },
      { id: 'l10-low-r', x: 954, y: 606, w: 262, h: 28, style: 'arch' },
      { id: 'l10-mid-l', x: 74, y: 472, w: 214, h: 24, oneWay: true, style: 'bridge' },
      { id: 'l10-mid-c', x: 422, y: 422, w: 436, h: 26, style: 'bridge' },
      { id: 'l10-mid-r', x: 992, y: 472, w: 214, h: 24, oneWay: true, style: 'bridge' },
      { id: 'l10-up-l', x: 88, y: 356, w: 276, h: 24, style: 'bridge' },
      { id: 'l10-up-r', x: 916, y: 356, w: 276, h: 24, style: 'bridge' },
      { id: 'l10-crown', x: 462, y: 300, w: 356, h: 24, oneWay: true, style: 'bridge' },
      { id: 'l10-apex', x: 570, y: 222, w: 140, h: 20, oneWay: true, style: 'step' },
    ],
    movingPlatforms: [
      { id: 'l10-barge-l', startX: 332, startY: 562, endX: 420, endY: 464, w: 86, h: 18, period: 3.7, phaseOffset: 0 },
      { id: 'l10-barge-r', startX: 862, startY: 562, endX: 774, endY: 464, w: 86, h: 18, period: 3.7, phaseOffset: 0.5 },
    ],
    alembics: [
      { id: 'l10-n1', label: 'Sovereign West Red', x: 162, baseY: 606, phase: 'red', plumeHeight: 116, pipeTargetX: 570, pipeTargetY: 182, decayRate: 9 },
      { id: 'l10-n2', label: 'Sovereign East Amber', x: 1118, baseY: 606, phase: 'amber', plumeHeight: 116, pipeTargetX: 710, pipeTargetY: 182, decayRate: 9 },
      { id: 'l10-n3', label: 'Confluence Cyan', x: 640, baseY: 422, phase: 'cyan', plumeHeight: 116, pipeTargetX: 626, pipeTargetY: 176, decayRate: 9.5 },
      { id: 'l10-n4', label: 'West Spire Amber', x: 186, baseY: 356, phase: 'amber', plumeHeight: 110, pipeTargetX: 598, pipeTargetY: 178, decayRate: 9 },
      { id: 'l10-n5', label: 'East Spire Cyan', x: 1094, baseY: 356, phase: 'cyan', plumeHeight: 110, pipeTargetX: 682, pipeTargetY: 178, decayRate: 9 },
      { id: 'l10-n6', label: 'Apex Crown Red', x: 640, baseY: 300, phase: 'red', plumeHeight: 102, pipeTargetX: 654, pipeTargetY: 176, decayRate: 9.5 },
    ],
    barriers: [
      { id: 'l10-b1', x: 268, y: 492, w: 16, h: 114, phase: 'red', orientation: 'vertical' },
      { id: 'l10-b2', x: 996, y: 492, w: 16, h: 114, phase: 'amber', orientation: 'vertical' },
      { id: 'l10-b3', x: 458, y: 314, w: 16, h: 108, phase: 'cyan', orientation: 'vertical' },
      { id: 'l10-b4', x: 806, y: 314, w: 16, h: 108, phase: 'cyan', orientation: 'vertical' },
      { id: 'l10-b5', x: 312, y: 242, w: 16, h: 114, phase: 'amber', orientation: 'vertical' },
      { id: 'l10-b6', x: 952, y: 242, w: 16, h: 114, phase: 'red', orientation: 'vertical' },
    ],
    floodgates: [
      { id: 'l10-fg1', kind: 'vertical', x: 132, y: 382, w: 68, h: 160, cycleDuration: 4.1, telegraphDuration: 0.75, surgeDuration: 1.05, phaseOffset: 0.2 },
      { id: 'l10-fg2', kind: 'vertical', x: 1080, y: 382, w: 68, h: 160, cycleDuration: 4.1, telegraphDuration: 0.75, surgeDuration: 1.05, phaseOffset: 2.2 },
      { id: 'l10-fg3', kind: 'horizontal', x: 480, y: 362, w: 320, h: 58, cycleDuration: 4.3, telegraphDuration: 0.75, surgeDuration: 1.05, phaseOffset: 1.1 },
      { id: 'l10-fg4', kind: 'horizontal', x: 480, y: 242, w: 320, h: 56, cycleDuration: 4.5, telegraphDuration: 0.8, surgeDuration: 1.05, phaseOffset: 3.1 },
    ],
    steamVents: [
      { id: 'l10-sv1', x: 210, baseY: 606, w: 44, h: 108, cycleDuration: 3.6, telegraphDuration: 0.7, eruptDuration: 1.1, phaseOffset: 0.4 },
      { id: 'l10-sv2', x: 1026, baseY: 606, w: 44, h: 108, cycleDuration: 3.6, telegraphDuration: 0.7, eruptDuration: 1.1, phaseOffset: 2.1 },
      { id: 'l10-sv3', x: 500, baseY: 422, w: 44, h: 98, cycleDuration: 3.5, telegraphDuration: 0.7, eruptDuration: 1.1, phaseOffset: 1.2 },
      { id: 'l10-sv4', x: 736, baseY: 422, w: 44, h: 98, cycleDuration: 3.5, telegraphDuration: 0.7, eruptDuration: 1.1, phaseOffset: 2.9 },
    ],
    cascades: [
      { id: 'l10-c1', x: 318, y: 380, w: 38, h: 118 },
      { id: 'l10-c2', x: 924, y: 380, w: 38, h: 118 },
      { id: 'l10-c3', x: 620, y: 222, w: 40, h: 78 },
    ],
    hints: [],
  },
];
