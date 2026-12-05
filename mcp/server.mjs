#!/usr/bin/env node
/**
 * Zero-dependency MCP (Model Context Protocol) stdio server for WaveDeck Studio.
 * Compatible with Antigravity, Claude Code, Codex, Cursor, and any MCP client.
 *
 * Transport: newline-delimited JSON-RPC 2.0 over stdin/stdout (MCP 2024-11-05).
 */

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { toStrictWaveDromJSON } from '../src/parser/json5.js';
import { validateDiagram, renderDiagramFromJSON5 } from '../src/parser/validate.js';
import { getSchema } from '../src/parser/schema.js';
import { TEMPLATES } from '../src/data/templates.js';

const SERVER_INFO = {
  name: 'wavedeck-studio',
  version: '1.0.0',
};

const TOOLS = [
  {
    name: 'render_diagram',
    description:
      'Render a WaveDrom WaveJSON timing diagram or BitField (reg) CSR diagram to a standalone SVG file and generate a live WaveDeck Studio share link.',
    inputSchema: {
      type: 'object',
      properties: {
        json5: {
          type: 'string',
          description: 'WaveDrom WaveJSON or BitField (reg) document in JSON or JSON5 format.',
        },
        output_path: {
          type: 'string',
          description: 'Optional absolute or relative path to write the rendered .svg file.',
        },
        theme: {
          type: 'string',
          enum: ['studio-light', 'studio-dark', 'classic'],
          description: 'Visual theme (default: studio-light).',
        },
        show_grid: { type: 'boolean', description: 'Show vertical cycle grid lines (default: true).' },
        tcq_slope: { type: 'boolean', description: 'Use sloped t_cq transitions (default: true).' },
        strict: { type: 'boolean', description: 'Strip optional studio extensions before rendering (default: false).' },
        include_svg: {
          type: 'boolean',
          description: 'Include raw SVG XML in the tool response (defaults to true when output_path is omitted).',
        },
      },
      required: ['json5'],
    },
  },
  {
    name: 'validate_diagram',
    description:
      'Validate WaveDrom JSON5 syntax, check for timing/CSR warnings, and return a cycle-by-cycle truth table (WaveJSON) or bit-range map (CSR) so you can verify alignment without reading SVG XML.',
    inputSchema: {
      type: 'object',
      properties: {
        json5: { type: 'string', description: 'WaveDrom JSON5 source to validate.' },
      },
      required: ['json5'],
    },
  },
  {
    name: 'get_schema',
    description:
      'Query the authoritative WaveDeck schema for WaveJSON, BitField CSR (`reg`), or optional `studio` extensions (phases, seams, cards, dir, fills, markers, named colors).',
    inputSchema: {
      type: 'object',
      properties: {
        topic: {
          type: 'string',
          enum: ['all', 'wavejson', 'csr', 'studio'],
          description: 'Schema section to retrieve (default: all).',
        },
      },
    },
  },
  {
    name: 'list_templates',
    description:
      'List built-in WaveDeck Studio templates (AXI4, APB4, AHB-Lite, ARM Q/P-Channel, RISC-V pipeline & PLIC, PCIe Gen4, CDC bug, SPI, CSRs).',
    inputSchema: {
      type: 'object',
      properties: {
        category: { type: 'string', description: 'Optional category filter (e.g. Protocols, RISC-V, CSR / BitFields).' },
      },
    },
  },
  {
    name: 'get_template',
    description: 'Fetch the full WaveDrom JSON5 source of a built-in template by its id.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Template id from list_templates (e.g. axi4-b2b-read, apb4-write-wait, csr-ctrl-32).' },
      },
      required: ['id'],
    },
  },
  {
    name: 'to_strict_wavedrom',
    description: 'Strip optional WaveDeck studio extensions and return 100% strict standard WaveDrom JSON.',
    inputSchema: {
      type: 'object',
      properties: {
        json5: { type: 'string', description: 'WaveDrom JSON5 source to convert.' },
      },
      required: ['json5'],
    },
  },
];

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + '\n');
}

function sendResult(id, result) {
  send({ jsonrpc: '2.0', id, result });
}

function sendError(id, code, message) {
  send({ jsonrpc: '2.0', id, error: { code, message } });
}

function handleToolCall(name, args = {}) {
  if (name === 'list_templates') {
    const cat = args.category ? String(args.category).toLowerCase() : null;
    const items = TEMPLATES.filter((t) => !cat || t.category.toLowerCase().includes(cat)).map((t) => ({
      id: t.id,
      name: t.name,
      category: t.category,
      subtitle: t.subtitle,
    }));
    return { content: [{ type: 'text', text: JSON.stringify(items, null, 2) }] };
  }

  if (name === 'get_template') {
    const tpl = TEMPLATES.find((t) => t.id === args.id);
    if (!tpl) {
      return { isError: true, content: [{ type: 'text', text: `Template not found: ${args.id}` }] };
    }
    return { content: [{ type: 'text', text: tpl.source }] };
  }

  if (name === 'get_schema') {
    try {
      const schema = getSchema(args.topic || 'all');
      return { content: [{ type: 'text', text: JSON.stringify(schema, null, 2) }] };
    } catch (err) {
      return { isError: true, content: [{ type: 'text', text: err.message }] };
    }
  }

  if (name === 'validate_diagram') {
    const res = validateDiagram(args.json5);
    return {
      isError: !res.valid,
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            { valid: res.valid, mode: res.mode, errors: res.errors, warnings: res.warnings, table: res.table },
            null,
            2
          ),
        },
      ],
    };
  }

  if (name === 'to_strict_wavedrom') {
    const res = validateDiagram(args.json5);
    if (!res.valid) {
      return { isError: true, content: [{ type: 'text', text: JSON.stringify(res.errors, null, 2) }] };
    }
    const strict = JSON.stringify(toStrictWaveDromJSON(res.doc), null, 2);
    return { content: [{ type: 'text', text: strict }] };
  }

  if (name === 'render_diagram') {
    try {
      const rendered = renderDiagramFromJSON5(args.json5, {
        theme: args.theme,
        showGrid: args.show_grid,
        tcqSlope: args.tcq_slope,
        strict: args.strict,
      });

      let savedPath = null;
      if (args.output_path) {
        savedPath = path.resolve(args.output_path);
        fs.mkdirSync(path.dirname(savedPath), { recursive: true });
        fs.writeFileSync(savedPath, rendered.svg, 'utf8');
      }

      const payload = {
        mode: rendered.mode,
        width: rendered.width,
        height: rendered.height,
        cycles: rendered.cycles,
        signalCount: rendered.signalCount,
        totalBits: rendered.totalBits,
        fieldCount: rendered.fieldCount,
        output_path: savedPath,
        warnings: rendered.warnings,
        share_url: rendered.shareUrl,
      };
      if (args.include_svg === true || !savedPath) {
        payload.svg = rendered.svg;
      }

      return { content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }] };
    } catch (err) {
      return { isError: true, content: [{ type: 'text', text: `Render failed: ${err.message}` }] };
    }
  }

  return { isError: true, content: [{ type: 'text', text: `Unknown tool: ${name}` }] };
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });

rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let req;
  try {
    req = JSON.parse(trimmed);
  } catch {
    return;
  }

  const { id, method, params } = req;
  // Notifications have no id
  if (id === undefined || id === null) return;

  if (method === 'initialize') {
    sendResult(id, {
      protocolVersion: '2024-11-05',
      capabilities: { tools: {} },
      serverInfo: SERVER_INFO,
    });
  } else if (method === 'ping') {
    sendResult(id, {});
  } else if (method === 'tools/list') {
    sendResult(id, { tools: TOOLS });
  } else if (method === 'tools/call') {
    const result = handleToolCall(params?.name, params?.arguments);
    sendResult(id, result);
  } else {
    sendError(id, -32601, `Method not found: ${method}`);
  }
});
