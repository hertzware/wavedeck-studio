/**
 * Curated WaveDrom WaveJSON & BitField CSR template library.
 * Covers simple & complex on-chip protocols (APB4, AXI4, AHB, Q-Channel, P-Channel),
 * RISC-V architecture (3-stage pipeline, PLIC arbitration), PCIe TLP split reads,
 * CDC bug analysis (audio frame drop), standard WaveDrom, and CSR BitFields.
 */

export const TEMPLATES = [
  // =========================================================================
  // START BLANK
  // =========================================================================
  {
    id: 'blank-waveform',
    name: 'Start Blank',
    subtitle: 'Minimal starter waveform (CLK + SIG) to build from scratch',
    badge: 'Blank',
    category: 'Starter',
    isBlank: true,
    source: `{
  head: { tick: 'T0' },
  signal: [
    { name: 'CLK', wave: 'P.......' },
    { name: 'SIG', wave: '01..0...' },
  ],
}`,
  },

  // =========================================================================
  // PROTOCOLS
  // =========================================================================
  {
    id: 'axi4-b2b-read',
    name: 'AXI4 Back-to-Back Read',
    subtitle: '2 pipelined 4-beat INCR bursts with zero-bubble AR & R',
    badge: 'Complex',
    category: 'Protocols',
    source: `{
  // 100% WaveDrom JSON5 + optional Studio publication elements
  head: { tick: 'T0' },
  config: { hscale: 1.15 },
  studio: {
    title: 'AXI4 Back-to-Back Read Transactions',
    subtitle: 'Two pipelined 4-beat INCR read bursts (ARLEN = 0x03, ARSIZE = 4 B) with zero-bubble AR and R transfers',
    phases: [
      { start: 1, end: 2, label: 'Tx 1 AR', color: 'blue', tintRows: [1, 6] },
      { start: 2, end: 3, label: 'Tx 2 AR', color: 'teal', tintRows: [1, 6] },
      { start: 4, end: 8, label: 'Tx 1 Read Data Burst (4 beats)', color: 'blue', tintRows: [7, 12] },
      { start: 8, end: 12, label: 'Tx 2 Read Data Burst (4 beats)', color: 'teal', tintRows: [7, 12] },
    ],
    seams: [
      { cycle: 2, label: '0-gap' },
      { cycle: 8, label: '0-gap' },
    ],
    cards: [
      {
        title: '1. Back-to-Back AR Issue (T2, T3)',
        color: 'blue',
        lines: [
          'ARVALID stays high across T1–T3 while ARREADY = 1.',
          'Tx 2 address transfers 1 cycle after Tx 1 (0-cycle gap).',
        ],
      },
      {
        title: '2. Pipelined Read Latency (T2 → T5)',
        color: 'violet',
        lines: [
          'Tx 2 AR completes before Tx 1 read data begins.',
          'RVALID asserts only after the AR handshake (AXI4 rule).',
        ],
      },
      {
        title: '3. Zero-Bubble R Bursts (T4–T12)',
        color: 'teal',
        lines: [
          'Tx 2 beat D2[0] immediately follows Tx 1 RLAST at T8.',
          'RVALID & RREADY stay continuously high for 8 beats.',
        ],
      },
    ],
  },
  signal: [
    { name: 'ACLK', wave: 'P............' },
    ['READ ADDRESS (AR)',
      { name: 'ARID[3:0]',    dir: 'M->S', wave: 'x34x.........', data: ['0x1', '0x2'] },
      { name: 'ARADDR[31:0]', dir: 'M->S', wave: 'x34x.........', data: ['0x1000', '0x2000'] },
      { name: 'ARLEN[7:0]',   dir: 'M->S', wave: 'x34x.........', data: ['0x03', '0x03'] },
      { name: 'ARBURST[1:0]', dir: 'M->S', wave: 'x34x.........', data: ['INCR', 'INCR'] },
      {
        name: 'ARVALID', dir: 'M->S', wave: '01.0.........',
        fills: { 1: 'blue', 2: 'teal' },
        markers: [{ cycle: 2, color: 'blue' }, { cycle: 3, color: 'teal' }],
      },
      {
        name: 'ARREADY', dir: 'S->M', wave: '1............',
        node: '..ab.........',
        markers: [{ cycle: 2, color: 'blue' }, { cycle: 3, color: 'teal' }],
      },
    ],
    ['READ DATA (R)',
      { name: 'RID[3:0]',    dir: 'S->M', wave: 'x...3...4...x', data: ['0x1', '0x2'], node: '....c...d....' },
      { name: 'RDATA[31:0]', dir: 'S->M', wave: 'x...33334444x', data: ['D1[0]', 'D1[1]', 'D1[2]', 'D1[3]', 'D2[0]', 'D2[1]', 'D2[2]', 'D2[3]'] },
      { name: 'RRESP[1:0]',  dir: 'S->M', wave: 'x...3...4...x', data: ["OKAY (2'b00)", "OKAY (2'b00)"] },
      {
        name: 'RLAST', dir: 'S->M', accent: 'amber', wave: '0......10..10',
        markers: [{ cycle: 8, color: 'amber' }, { cycle: 12, color: 'amber' }],
      },
      {
        name: 'RVALID', dir: 'S->M', wave: '0...1.......0',
        fills: { 4: 'blue', 5: 'blue', 6: 'blue', 7: 'blue', 8: 'teal', 9: 'teal', 10: 'teal', 11: 'teal' },
        markers: [
          { cycle: 5, color: 'blue' }, { cycle: 6, color: 'blue' }, { cycle: 7, color: 'blue' }, { cycle: 8, color: 'blue' },
          { cycle: 9, color: 'teal' }, { cycle: 10, color: 'teal' }, { cycle: 11, color: 'teal' }, { cycle: 12, color: 'teal' },
        ],
      },
      {
        name: 'RREADY', dir: 'M->S', wave: '0..1........0',
        markers: [
          { cycle: 5, color: 'blue' }, { cycle: 6, color: 'blue' }, { cycle: 7, color: 'blue' }, { cycle: 8, color: 'blue' },
          { cycle: 9, color: 'teal' }, { cycle: 10, color: 'teal' }, { cycle: 11, color: 'teal' }, { cycle: 12, color: 'teal' },
        ],
      },
    ],
  ],
  edge: [
    'a~>c Tx 1 AR → R',
    'b~>d Tx 2 AR → R',
  ],
}`,
  },
  {
    id: 'apb4-write-wait',
    name: 'APB4 Write with Wait States',
    subtitle: 'Setup → Access phase with PREADY stall & PSTRB byte lanes',
    badge: 'Simple',
    category: 'Protocols',
    source: `{
  head: { tick: 'T0' },
  config: { hscale: 1.2 },
  studio: {
    title: 'AMBA APB4 Write Transfer with Wait States',
    subtitle: 'Non-pipelined peripheral write: 1-cycle SETUP followed by ACCESS extended by 2 PREADY wait states',
    phases: [
      { start: 1, end: 2, label: 'SETUP', color: 'blue', tintRows: [1, 7] },
      { start: 2, end: 4, label: 'ACCESS (WAIT)', color: 'amber', tintRows: [1, 7] },
      { start: 4, end: 5, label: 'ACCESS (OK)', color: 'teal', tintRows: [1, 7] },
    ],
    cards: [
      {
        title: '1. SETUP Phase (T1 → T2)',
        color: 'blue',
        lines: [
          'PSEL asserts while PENABLE = 0; PADDR, PWDATA, PWRITE, and PSTRB become valid.',
        ],
      },
      {
        title: '2. Wait States (T2 → T4)',
        color: 'amber',
        lines: [
          'PENABLE asserts in ACCESS. Subordinate holds PREADY = 0 for 2 cycles; all control/data signals stay stable.',
        ],
      },
      {
        title: '3. Completion (T5)',
        color: 'teal',
        lines: [
          'PREADY = 1 and PSLVERR = 0 sampled at T5 rising edge; transfer completes and bus returns to IDLE.',
        ],
      },
    ],
  },
  signal: [
    { name: 'PCLK',        wave: 'P......' },
    { name: 'PSEL',        dir: 'M->S', wave: '01...0.' },
    { name: 'PENABLE',     dir: 'M->S', wave: '0.1..0.', fills: { 2: 'amber', 3: 'amber', 4: 'teal' }, markers: [{ cycle: 5, color: 'teal' }] },
    { name: 'PWRITE',      dir: 'M->S', wave: '01...0.' },
    { name: 'PADDR[31:0]', dir: 'M->S', wave: 'x3...x.', data: ['0x4000_0004'] },
    { name: 'PWDATA[31:0]',dir: 'M->S', wave: 'x3...x.', data: ['0xDEAD_BEEF'] },
    { name: 'PSTRB[3:0]',  dir: 'M->S', wave: 'x4...x.', data: ["4'b1111"] },
    { name: 'PREADY',      dir: 'S->M', wave: '0...10.', fills: { 4: 'teal' }, markers: [{ cycle: 5, color: 'teal' }] },
    { name: 'PSLVERR',     dir: 'S->M', wave: '0......' },
  ],
}`,
  },
  {
    id: 'ahb-pipelined-burst',
    name: 'AHB-Lite Pipelined Burst + Wait',
    subtitle: 'Overlapped Address/Data phases with HREADY stall',
    badge: 'Medium',
    category: 'Protocols',
    source: `{
  head: { tick: 'T0' },
  config: { hscale: 1.15 },
  studio: {
    title: 'AMBA AHB-Lite Pipelined Read Burst (INCR4)',
    subtitle: 'Address phase precedes Data phase by 1 cycle; HREADY = 0 stretches both current data and next address',
    phases: [
      { start: 1, end: 2, label: 'Addr 0', color: 'blue' },
      { start: 2, end: 4, label: 'Data 0 / Addr 1 (Stall)', color: 'amber' },
      { start: 4, end: 5, label: 'Data 1 / Addr 2', color: 'teal' },
      { start: 5, end: 6, label: 'Data 2', color: 'violet' },
    ],
    cards: [
      {
        title: '1. Pipelined Address → Data',
        color: 'blue',
        lines: [
          'Address 0x100 (NONSEQ) is sampled at T2; its data D0 is returned in the following cycle.',
        ],
      },
      {
        title: '2. HREADY Wait State (T2 → T3)',
        color: 'amber',
        lines: [
          'Subordinate drives HREADY = 0 during T2, extending Data 0 AND forcing Manager to hold Address 0x104 (SEQ) through T3.',
        ],
      },
      {
        title: '3. Zero-Wait Continuation (T4–T6)',
        color: 'teal',
        lines: [
          'Once HREADY returns high, D0, D1, and D2 complete cleanly on consecutive rising edges T4, T5, and T6.',
        ],
      },
    ],
  },
  signal: [
    { name: 'HCLK',        wave: 'P.......' },
    ['ADDRESS PHASE',
      { name: 'HTRANS[1:0]', dir: 'M->S', wave: 'x34.5x..', data: ['NONSEQ', 'SEQ', 'SEQ'] },
      { name: 'HADDR[31:0]', dir: 'M->S', wave: 'x34.5x..', data: ['0x100', '0x104', '0x108'], node: '..a.b...' },
      { name: 'HWRITE',      dir: 'M->S', wave: '0.......' },
    ],
    ['DATA PHASE',
      { name: 'HREADY',      dir: 'S->M', accent: 'amber', wave: '1.01....', markers: [{ cycle: 4, color: 'blue' }, { cycle: 5, color: 'teal' }, { cycle: 6, color: 'violet' }] },
      { name: 'HRDATA[31:0]',dir: 'S->M', wave: 'x.2345x.', data: ['WAIT', 'D0', 'D1', 'D2'], node: '...c.d..' },
      { name: 'HRESP',       dir: 'S->M', wave: '0.......' },
    ],
  ],
  edge: [
    'a~>c D0 stretched',
    'b~>d D1',
  ],
}`,
  },
  {
    id: 'arm-q-channel',
    name: 'ARM Q-Channel (Accept & Deny)',
    subtitle: 'Low-power quiescence handshake: Q_STOPPED & Q_DENIED flows',
    badge: 'Medium',
    category: 'Protocols',
    source: `{
  head: { tick: 'T0' },
  config: { hscale: 1.15 },
  studio: {
    title: 'ARM LPI Q-Channel — Accept & Deny Handshakes',
    subtitle: '4-phase quiescence protocol (ARM IHI 0068): clock/power gate request accepted (T1–T5) then denied (T7–T11)',
    phases: [
      { start: 0, end: 1, label: 'Q_RUN', color: 'blue' },
      { start: 1, end: 3, label: 'Q_REQ', color: 'amber' },
      { start: 3, end: 5, label: 'Q_STOPPED', color: 'teal' },
      { start: 5, end: 7, label: 'Q_EXIT → RUN', color: 'blue' },
      { start: 7, end: 9, label: 'Q_REQ', color: 'amber' },
      { start: 9, end: 11, label: 'Q_DENIED', color: 'red' },
    ],
    cards: [
      {
        title: '1. Quiescence Accepted (T1 → T5)',
        color: 'teal',
        lines: [
          'Controller drops QREQn = 0 while QACTIVE = 0. Device drains internal state and drops QACCEPTn = 0 (Q_STOPPED).',
        ],
      },
      {
        title: '2. Wakeup & Exit (T5 → T7)',
        color: 'blue',
        lines: [
          'Controller raises QREQn = 1; device responds with QACCEPTn = 1 to re-enter Q_RUN.',
        ],
      },
      {
        title: '3. Request Denied (T7 → T11)',
        color: 'red',
        lines: [
          'Device asserts QACTIVE = 1 (new traffic) and sets QDENY = 1 instead of lowering QACCEPTn. Controller aborts by raising QREQn = 1.',
        ],
      },
    ],
  },
  signal: [
    { name: 'CLK',      wave: 'P...........' },
    { name: 'QACTIVE',  dir: 'S->M', wave: '0......1....' },
    { name: 'QREQn',    dir: 'M->S', wave: '10...1.0..1.', node: '.a...c.e..g.' },
    { name: 'QACCEPTn', dir: 'S->M', wave: '1..0..1.....', fills: { 0: 'blue', 1: 'blue', 2: 'blue', 6: 'blue', 7: 'blue', 8: 'blue', 9: 'blue', 10: 'blue', 11: 'blue' }, node: '...b..d.....' },
    { name: 'QDENY',    dir: 'S->M', accent: 'red', wave: '0........1.0', node: '.........f.h' },
  ],
  edge: [
    'a~>b Accept',
    'c~>d Exit',
    'e~>f Deny',
    'g~>h Continue',
  ],
}`,
  },
  {
    id: 'arm-p-channel',
    name: 'ARM P-Channel Power Transition',
    subtitle: 'Multi-state power domain transition (OFF → ON) with PSTATE',
    badge: 'Medium',
    category: 'Protocols',
    source: `{
  head: { tick: 'T0' },
  config: { hscale: 1.2 },
  studio: {
    title: 'ARM LPI P-Channel — Power State Transition (OFF → ON)',
    subtitle: 'Multi-state power controller handshake (ARM IHI 0068): PSTATE changes while PREQ = 0, accepted via PACCEPT',
    phases: [
      { start: 0, end: 2, label: 'P_STABLE (OFF)', color: 'slate' },
      { start: 2, end: 5, label: 'P_REQUEST (Powering On)', color: 'blue' },
      { start: 5, end: 7, label: 'P_ACCEPT', color: 'teal' },
      { start: 7, end: 9, label: 'P_STABLE (ON)', color: 'teal' },
    ],
    cards: [
      {
        title: '1. Setup PSTATE (T1 → T2)',
        color: 'blue',
        lines: [
          'Controller drives new target PSTATE = ON (0x8) at least 1 cycle before asserting PREQ = 1.',
        ],
      },
      {
        title: '2. Device Handshake (T2 → T6)',
        color: 'teal',
        lines: [
          'Device enables power rails/clocks and asserts PACCEPT = 1 while keeping PDENY = 0.',
        ],
      },
      {
        title: '3. Complete (T6 → T8)',
        color: 'violet',
        lines: [
          'Controller lowers PREQ = 0 upon seeing PACCEPT = 1; device lowers PACCEPT = 0 to return to P_STABLE.',
        ],
      },
    ],
  },
  signal: [
    { name: 'CLK',         wave: 'P........' },
    { name: 'PACTIVE[3:0]',dir: 'S->M', wave: '=4.......', data: ['0x0', '0x8'] },
    { name: 'PSTATE[3:0]', dir: 'M->S', wave: '=3.......', data: ['OFF (0x0)', 'ON (0x8)'] },
    { name: 'PREQ',        dir: 'M->S', wave: '0.1...0..', fills: { 2: 'blue', 3: 'blue', 4: 'blue', 5: 'blue' }, node: '..a...c..' },
    { name: 'PACCEPT',     dir: 'S->M', accent: 'teal', wave: '0....1.0.', node: '.....b.d.' },
    { name: 'PDENY',       dir: 'S->M', wave: '0........' },
  ],
  edge: [
    'a~>b Accepted',
    'c~>d Stable',
  ],
}`,
  },

  // =========================================================================
  // RISC-V ARCHITECTURE
  // =========================================================================
  {
    id: 'riscv-3stage-pipeline',
    name: 'RISC-V 3-Stage Pipeline (Hazard & Flush)',
    subtitle: 'IF / EX / WB with load-use stall bubble & taken-branch flush',
    badge: 'Complex',
    category: 'RISC-V',
    source: `{
  head: { tick: 'T0' },
  config: { hscale: 1.15 },
  studio: {
    title: 'RISC-V 3-Stage Pipeline — Load-Use Stall & Branch Flush',
    subtitle: 'In-order RV32I core (IF → EX → WB): LW→SUB hazard injects 1-cycle bubble; taken BEQ flushes speculative fetch',
    phases: [
      { start: 0, end: 3, label: 'Normal Flow', color: 'blue' },
      { start: 3, end: 4, label: 'Load-Use Stall', color: 'amber' },
      { start: 6, end: 7, label: 'Branch Flush', color: 'red' },
      { start: 7, end: 9, label: 'Target Stream', color: 'teal' },
    ],
    seams: [
      { cycle: 3, label: 'Stall' },
      { cycle: 6, label: 'Flush' },
    ],
    cards: [
      {
        title: '1. Load-Use Hazard (T3)',
        color: 'amber',
        lines: [
          'SUB depends on x5 loaded by LW. Hazard unit asserts STALL = 1, holding SUB in IF and injecting NOP into EX.',
        ],
      },
      {
        title: '2. Taken Branch Resolution (T6)',
        color: 'red',
        lines: [
          'BEQ resolves as taken in EX at T6. FLUSH = 1 squashes speculative AND fetched at T6 and redirects PC to TGT.',
        ],
      },
      {
        title: '3. Target Execution (T7–T8)',
        color: 'teal',
        lines: [
          'Target instruction TGT enters IF at T7 and proceeds cleanly to EX without further bubbles.',
        ],
      },
    ],
  },
  signal: [
    { name: 'CLK',      wave: 'P........' },
    ['PIPELINE STAGES',
      { name: 'IF_INST',  wave: '332.35944', data: ['ADD', 'LW x5', 'SUB(x5)', 'XOR', 'BEQ', 'AND(x)', 'TGT0', 'TGT1'], node: '..a...c..' },
      { name: 'EX_INST',  wave: 'x33223594', data: ['ADD', 'LW x5', 'NOP', 'SUB', 'XOR', 'BEQ', 'NOP', 'TGT0'], node: '...b...d.' },
      { name: 'WB_INST',  wave: 'x.33x235x', data: ['ADD', 'LW x5', 'SUB', 'XOR', 'BEQ'] },
    ],
    ['HAZARD CONTROL',
      { name: 'STALL',    accent: 'amber', wave: '0..10....' },
      { name: 'FLUSH',    accent: 'red',   wave: '0.....10.' },
      { name: 'PC_NEXT',  wave: '333.33444', data: ['0x04', '0x08', '0x0C', '0x10', '0x14', '0x80', '0x84', '0x88'] },
    ],
  ],
  edge: [
    'a~>b Bubble',
    'c~>d Squash',
  ],
}`,
  },
  {
    id: 'riscv-plic-arbitration',
    name: 'RISC-V PLIC Interrupt Arbitration & Claim',
    subtitle: 'Priority arbitration (ID 2 > ID 1), MEIP, CLAIM & COMPLETE',
    badge: 'Complex',
    category: 'RISC-V',
    source: `{
  head: { tick: 'T0' },
  config: { hscale: 1.15 },
  studio: {
    title: 'RISC-V PLIC — External Interrupt Priority Arbitration & Claim/Complete',
    subtitle: 'Source 2 (priority 5) preempts pending Source 1 (priority 2); CPU claims ID 2 first, completes, then claims ID 1',
    phases: [
      { start: 1, end: 3, label: 'Arbitrate (ID2 > ID1)', color: 'violet' },
      { start: 3, end: 7, label: 'Claim & Service ID 2', color: 'violet' },
      { start: 7, end: 11, label: 'Claim & Service ID 1', color: 'blue' },
    ],
    cards: [
      {
        title: '1. Priority Preemption (T1 → T2)',
        color: 'violet',
        lines: [
          'IRQ1 (prio 2) sets MEIP at T1. Before claim, IRQ2 (prio 5) arrives at T2 and wins PLIC_MAX_ID.',
        ],
      },
      {
        title: '2. Atomic CLAIM Read (T3, T7)',
        color: 'teal',
        lines: [
          'Reading PLIC CLAIM atomically returns highest-priority pending ID (ID 2) and clears its IP pending bit.',
        ],
      },
      {
        title: '3. COMPLETE Write (T6, T10)',
        color: 'blue',
        lines: [
          'Writing ID 2 to COMPLETE re-opens Gateway 2. Because IRQ1 is still pending, CPU immediately claims ID 1 next.',
        ],
      },
    ],
  },
  signal: [
    { name: 'CLK',          wave: 'P..........' },
    ['INTERRUPT SOURCES',
      { name: 'IRQ1_IP (P=2)',dir: 'S->M', wave: '01.....0...' },
      { name: 'IRQ2_IP (P=5)',dir: 'S->M', wave: '0.10.......' },
    ],
    ['PLIC ARBITER & CPU',
      { name: 'PLIC_MAX_ID',  dir: 'S->M', wave: '=353...=...', data: ['0', 'ID 1', 'ID 2', 'ID 1', '0'], node: '..a........' },
      { name: 'MEIP',         dir: 'S->M', accent: 'amber', wave: '01.....0...' },
      { name: 'CPU_BUS_OP',   dir: 'M->S', wave: 'x..4x.44x.4', data: ['CLAIM', 'CMPL', 'CLAIM', 'CMPL'], node: '...b..c.d..' },
      { name: 'CPU_DATA',     dir: 'S->M', wave: 'x..5x.53x.3', data: ['ID 2', 'ID 2', 'ID 1', 'ID 1'] },
      { name: 'CPU_STATE',    wave: '=..5..43..=', data: ['MAIN', 'ISR_2', 'TRAP', 'ISR_1', 'MAIN'] },
    ],
  ],
  edge: [
    'a~>b Claim ID 2',
    'c~>d Next ID 1',
  ],
}`,
  },

  // =========================================================================
  // HIGH-SPEED I/O (PCIe)
  // =========================================================================
  {
    id: 'pcie-tlp-split-read',
    name: 'PCIe Gen4 Split Read & Flow Control',
    subtitle: 'Non-Posted MRd TLP, NPH credit decrement & split CplD return',
    badge: 'Complex',
    category: 'High-Speed I/O',
    source: `{
  head: { tick: 'T0' },
  config: { hscale: 1.15 },
  studio: {
    title: 'PCIe Gen4 TLP — Non-Posted Memory Read & Split Completion',
    subtitle: 'Requester issues MRd (Tag=0x3, 64B) consuming 1 NPH credit; Completer returns two 32B CplD TLPs',
    phases: [
      { start: 1, end: 3, label: 'TX MRd (Tag 0x3)', color: 'blue' },
      { start: 5, end: 7, label: 'RX CplD #1 (32B)', color: 'teal' },
      { start: 8, end: 10, label: 'RX CplD #2 (32B)', color: 'teal' },
    ],
    cards: [
      {
        title: '1. Non-Posted Credit Check (T1–T3)',
        color: 'blue',
        lines: [
          'Requester transmits 64B MRd (Tag 0x3) only when NPH credits > 0, decrementing FC_NPH from 4 → 3.',
        ],
      },
      {
        title: '2. Split Completion (T5–T10)',
        color: 'teal',
        lines: [
          'Completer splits 64B payload into two 32B CplD TLPs (ByteCnt 64 → 32) sharing Tag = 0x3.',
        ],
      },
      {
        title: '3. UpdateFC DLLP Return (T10)',
        color: 'violet',
        lines: [
          'After RX buffer drains CplD #2, receiver issues UpdateFC DLLP restoring credits back to 16.',
        ],
      },
    ],
  },
  signal: [
    { name: 'USER_CLK',    wave: 'P..........' },
    ['TX REQUESTER (RQ)',
      { name: 'TX_TVALID',   dir: 'M->S', wave: '01.0.......' },
      { name: 'TX_TLP',      dir: 'M->S', wave: 'x33x.......', data: ['MRd Hdr', 'Addr 64B'], node: '.a.........' },
      { name: 'FC_NPH_CRED', dir: 'S->M', wave: '5.5........', data: ['4', '3'] },
    ],
    ['RX COMPLETER (RC)',
      { name: 'RX_TVALID',   dir: 'S->M', wave: '0....1.01.0' },
      { name: 'RX_TLP',      dir: 'S->M', wave: 'x....44x44x', data: ['CplD#1', '32B[0]', 'CplD#2', '32B[1]'], node: '.....b..c..' },
      { name: 'RX_TLAST',    dir: 'S->M', accent: 'amber', wave: '0.....10.10' },
      { name: 'FC_CPLD_CRED',dir: 'M->S', wave: '5.....5..55', data: ['16', '14', '12', '16 (UpdFC)'] },
    ],
  ],
  edge: [
    'a~>b Tag 0x3 Split #1',
    'b~>c Split #2 (Last)',
  ],
}`,
  },

  // =========================================================================
  // CDC & VERIFICATION BUGS
  // =========================================================================
  {
    id: 'cdc-audio-frame-drop',
    name: 'CDC Bug: Audio Frame Loss (Fast → Slow)',
    subtitle: 'Naive 2-FF sync drops 1-cycle fast-clock I2S audio strobe',
    badge: 'Bug Case',
    category: 'CDC & Bugs',
    source: `{
  head: { tick: 'T0' },
  config: { hscale: 1.2 },
  studio: {
    title: 'Incorrect CDC — Fast-to-Slow Pulse Drop (Audio Frame Loss)',
    subtitle: 'Fast CLK_SRC (2×) sends 1-cycle AUD_STRB into slower CLK_DST via naive 2-FF sync; FRM_1 is missed!',
    phases: [
      { start: 0, end: 3, label: 'FRM_0 Captured', color: 'teal' },
      { start: 3, end: 5, label: 'FRM_1 MISSED!', color: 'red' },
      { start: 5, end: 9, label: 'FRM_2 Captured (Glitch)', color: 'amber' },
    ],
    seams: [
      { cycle: 3.5, label: 'Pulse Lost', color: 'red' },
    ],
    cards: [
      {
        title: '1. Root Cause: Narrow Pulse (T3.5)',
        color: 'red',
        lines: [
          'AUD_STRB for FRM_1 is only 1 CLK_SRC cycle wide and rises/falls completely between two CLK_DST rising edges.',
        ],
      },
      {
        title: '2. Observable Audio Symptom (T5)',
        color: 'amber',
        lines: [
          'DST_FRAME jumps directly from FRM_0 → FRM_2, causing an audible click/pop and I2S FIFO underrun.',
        ],
      },
      {
        title: '3. Proper Fix: Toggle Sync / Async FIFO',
        color: 'teal',
        lines: [
          'Replace 2-FF pulse sync with a toggle-handshake synchronizer (req/ack) or dual-clock Gray-coded async FIFO.',
        ],
      },
    ],
  },
  signal: [
    ['FAST DOMAIN (2×)',
      { name: 'CLK_SRC',    wave: 'p.................', period: 0.5 },
      { name: 'AUD_FRAME',  wave: '4...9...4.........', period: 0.5, data: ['FRM_0', 'FRM_1', 'FRM_2'] },
      { name: 'AUD_STRB',   accent: 'red', wave: '010....10...10....', period: 0.5, node: '.a.....b....e.....' },
    ],
    ['SLOW DOMAIN (0.67×)',
      { name: 'CLK_DST',    wave: 'P.....', period: 1.5, phase: 0.25 },
      { name: 'SYNC_FF1',   wave: '010.10', period: 1.5, phase: 0.25, node: '.c..f.' },
      { name: 'SYNC_FF2',   wave: '0.10.1', period: 1.5, phase: 0.25 },
      { name: 'DST_FRAME',  wave: 'x.4..2', period: 1.5, phase: 0.25, data: ['FRM_0', 'FRM_2 (SKIP!)'] },
      { name: 'FRAME_DROP', accent: 'red', wave: '0..10.', period: 1.5, phase: 0.25, node: '...d..' },
    ],
  ],
  edge: [
    'a~>c Captured',
    'b~>d MISSED!',
    'e~>f Captured',
  ],
}`,
  },

  // =========================================================================
  // STANDARD WAVEDROM
  // =========================================================================
  {
    id: 'spi-mode0',
    name: 'SPI Mode 0 (Pure WaveDrom)',
    subtitle: 'Zero studio extensions — 100% classic WaveDrom JSON',
    badge: 'Simple',
    category: 'WaveDrom Standard',
    source: `{
  // 100% pure standard WaveDrom JSON (zero studio extensions)
  head: {
    text: 'SPI Mode 0 (CPOL=0, CPHA=0) — 8-bit Full-Duplex Transfer',
    tick: 0,
  },
  foot: {
    text: 'Data sampled on rising SCLK edge, shifted on falling SCLK edge',
    tock: 0,
  },
  signal: [
    { name: 'CS_n', wave: '10........1', node: '.a........b' },
    { name: 'SCLK', wave: '0.P.......0' },
    ['DATA LINES',
      { name: 'MOSI', wave: 'z33333333z.', data: ['D7', 'D6', 'D5', 'D4', 'D3', 'D2', 'D1', 'D0'] },
      { name: 'MISO', wave: 'z44444444z.', data: ['Q7', 'Q6', 'Q5', 'Q4', 'Q3', 'Q2', 'Q1', 'Q0'] },
    ],
  ],
  edge: [
    'a<->b Active Frame (8 SCLK cycles)',
  ],
}`,
  },
  {
    id: 'wavedrom-showcase',
    name: 'WaveDrom Full Spec Showcase',
    subtitle: 'All tokens (pPnNlLhH01xz=2-9.|ud), period, phase & edges',
    badge: 'Spec',
    category: 'WaveDrom Standard',
    source: `{
  // Exercises period, phase, gaps (|), weak pulls (u/d), high-Z (z), colors 2-9, and edges
  head: { text: 'WaveDrom Full Spec Compatibility Showcase', tick: 0 },
  config: { hscale: 1 },
  signal: [
    { name: 'CLK_1X',  wave: 'P.......' },
    { name: 'CLK_2X',  wave: 'p...............', period: 0.5 },
    { name: 'CLK_DIV', wave: 'N...', period: 2, phase: 0.5 },
    {},
    ['WAVE TOKENS',
      { name: 'LEVELS',  wave: '01hlHLud', node: '.a....b.' },
      { name: 'COLORS',  wave: '=2345678', data: ['=', '2', '3', '4', '5', '6', '7', '8'] },
      { name: 'GAP_Z_X', wave: 'x.z.3|9.', data: ['DATA', 'END'], node: '....c.d.' },
    ],
  ],
  edge: [
    'a~>c Setup',
    'c-|d Hold',
    'b->d Sync',
  ],
}`,
  },

  // =========================================================================
  // CSR / BITFIELDS
  // =========================================================================
  {
    id: 'csr-ctrl-32',
    name: '32-bit DMA Control Register',
    subtitle: 'Single-lane CSR with RW/RO/W1C attributes & info cards',
    badge: 'CSR',
    category: 'CSR / BitFields',
    source: `{
  // 100% WaveDrom BitField (reg) JSON + optional Studio title & info cards
  studio: {
    title: 'DMA_CTRL — Channel Control & Status Register',
    subtitle: 'Offset 0x0004 · Reset Value: 0x0000_0001 · 32-bit APB/AXI-Lite CSR',
    cards: [
      {
        title: 'EN / START (bits [1:0])',
        color: 'blue',
        lines: [
          'EN enables the DMA channel clock and state machine.',
          'Writing 1 to START triggers a new descriptor fetch.',
        ],
      },
      {
        title: 'BURST_LEN (bits [11:8])',
        color: 'violet',
        lines: [
          'Encoded as AXI ARLEN/AWLEN (beats = BURST_LEN + 1).',
          'Supports 1-beat (0x0) up to 16-beat (0xF) bursts.',
        ],
      },
      {
        title: 'DONE / ERR_IRQ (bits [25:24])',
        color: 'amber',
        lines: [
          'Write-1-to-Clear (W1C) sticky interrupt status flags.',
          'Cleared independently without stalling active transfers.',
        ],
      },
    ],
  },
  reg: [
    { bits: 1, name: 'EN',        attr: ['RW', '0x1'], type: 3 },
    { bits: 1, name: 'START',     attr: ['WO', '0x0'], type: 3 },
    { bits: 2, name: 'MODE',      attr: ['RW', '0x0'], type: 3 },
    { bits: 4,                    attr: 'RSVD' },
    { bits: 4, name: 'BURST_LEN', attr: ['RW', '0x3'], type: 5 },
    { bits: 4, name: 'FIFO_LVL',  attr: ['RO', '0x0'], type: 4 },
    { bits: 8, name: 'DST_ID',    attr: ['RW', '0x00'], type: 3 },
    { bits: 1, name: 'DONE',      attr: 'W1C',         type: 2 },
    { bits: 1, name: 'ERR',       attr: 'W1C',         type: 1 },
    { bits: 6,                    attr: 'RSVD' },
  ],
  config: { bits: 32, lanes: 1, hspace: 1020 },
}`,
  },
  {
    id: 'csr-64-lanes',
    name: '64-bit Scatter-Gather Descriptor',
    subtitle: '2-lane 64-bit WaveDrom BitField layout',
    badge: 'CSR',
    category: 'CSR / BitFields',
    source: `{
  studio: {
    title: 'DMA_DESC_64 — 64-bit Scatter-Gather Descriptor',
    subtitle: '2-lane WaveDrom BitField layout (bits [63:32] upper lane, [31:0] lower lane)',
  },
  reg: [
    { bits: 1,  name: 'V',         attr: 'RW',  type: 3 },
    { bits: 1,  name: 'IRQ',       attr: 'RW',  type: 2 },
    { bits: 2,  name: 'TYPE',      attr: 'RW',  type: 5 },
    { bits: 12, name: 'BYTE_LEN',  attr: 'RW',  type: 4 },
    { bits: 16, name: 'NEXT_PTR_LO', attr: 'RW', type: 3 },
    { bits: 24, name: 'BASE_ADDR_HI', attr: 'RW', type: 3 },
    { bits: 4,  name: 'CACHE',     attr: 'RW',  type: 5 },
    { bits: 4,                     attr: 'RSVD' },
  ],
  config: { bits: 64, lanes: 2, hspace: 1020 },
}`,
  },
];
