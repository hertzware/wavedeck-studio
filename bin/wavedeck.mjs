#!/usr/bin/env node
/**
 * WaveDeck Studio CLI — zero-dependency WaveDrom WaveJSON & CSR BitField renderer.
 *
 * Usage:
 *   wavedeck render <file.json5|-> [-o out.svg] [--theme studio-light|studio-dark|classic] [--no-grid] [--no-tcq] [--strict]
 *   wavedeck validate <file.json5|->
 *   wavedeck strict <file.json5|-> [-o strict.json]
 *   wavedeck link <file.json5|->
 *   wavedeck templates [id]
 */

import fs from 'node:fs';
import path from 'node:path';
import { toStrictWaveDromJSON } from '../src/parser/json5.js';
import { validateDiagram, renderDiagramFromJSON5, buildShareUrl } from '../src/parser/validate.js';
import { getSchema } from '../src/parser/schema.js';
import { TEMPLATES } from '../src/data/templates.js';

function readSource(inputArg) {
  if (!inputArg || inputArg === '-') {
    return fs.readFileSync(0, 'utf8');
  }
  return fs.readFileSync(path.resolve(inputArg), 'utf8');
}

function parseFlags(argv) {
  const pos = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-o' || a === '--out') {
      flags.out = argv[++i];
    } else if (a === '--theme') {
      flags.theme = argv[++i];
    } else if (a === '--no-grid') {
      flags.showGrid = false;
    } else if (a === '--no-tcq') {
      flags.tcqSlope = false;
    } else if (a === '--no-arrows') {
      flags.showClockArrows = false;
    } else if (a === '--strict') {
      flags.strict = true;
    } else if (a === '--json') {
      flags.json = true;
    } else if (a === '-h' || a === '--help') {
      flags.help = true;
    } else {
      pos.push(a);
    }
  }
  return { pos, flags };
}

function printHelp() {
  console.log(`WaveDeck Studio CLI

Commands:
  render <file|-> [-o out.svg] [options]   Render WaveJSON or CSR BitField JSON5 to SVG
  validate <file|->                        Validate syntax, bus data lengths, edges & CSR widths
  inspect <file|->                         Print cycle truth table (WaveJSON) or bit map (CSR) + warnings
  schema [all|wavejson|csr|studio]         Print self-describing JSON schema and syntax reference
  strict <file|-> [-o out.json]            Strip optional studio fields to strict WaveDrom JSON
  link <file|->                            Generate a https://wavedeck.hertzware.dev/#wd=... URL
  templates [id]                           List all built-in templates or print one by id

Options:
  --theme <studio-light|studio-dark|classic>   Diagram theme (default: studio-light)
  --no-grid                                    Hide vertical cycle grid
  --no-tcq                                     Disable sloped t_cq transitions
  --no-arrows                                  Hide clock rising/falling edge arrows
  --strict                                     Strip optional studio fields before rendering
  --json                                       Output machine-readable JSON metadata
`);
}

function main() {
  const { pos, flags } = parseFlags(process.argv.slice(2));
  const cmd = pos[0];

  if (!cmd || flags.help) {
    printHelp();
    process.exit(0);
  }

  try {
    if (cmd === 'templates') {
      const id = pos[1];
      if (!id) {
        const list = TEMPLATES.map((t) => ({ id: t.id, name: t.name, category: t.category, subtitle: t.subtitle }));
        if (flags.json) {
          console.log(JSON.stringify(list, null, 2));
        } else {
          for (const t of list) {
            console.log(`${t.id.padEnd(24)} [${t.category}] ${t.name}`);
          }
        }
        return;
      }
      const tpl = TEMPLATES.find((t) => t.id === id);
      if (!tpl) {
        console.error(`Template not found: ${id}`);
        process.exit(1);
      }
      console.log(tpl.source);
      return;
    }

    if (cmd === 'schema') {
      const topic = pos[1] || 'all';
      console.log(JSON.stringify(getSchema(topic), null, 2));
      return;
    }

    if (cmd === 'inspect') {
      const src = readSource(pos[1]);
      const res = validateDiagram(src);
      if (!res.valid) {
        console.error(res.errors.map((e) => e.message).join('\n'));
        process.exit(1);
      }
      console.log(res.table);
      if (res.warnings.length > 0) {
        console.log('\nWarnings:');
        for (const w of res.warnings) console.log(`  - ${w}`);
      }
      return;
    }

    if (cmd === 'validate') {
      const src = readSource(pos[1]);
      const res = validateDiagram(src);
      console.log(
        JSON.stringify(
          { valid: res.valid, mode: res.mode, errors: res.errors, warnings: res.warnings, table: res.table },
          null,
          2
        )
      );
      process.exit(res.valid ? 0 : 1);
    }

    if (cmd === 'strict') {
      const src = readSource(pos[1]);
      const res = validateDiagram(src);
      if (!res.valid) {
        console.error(res.errors.map((e) => e.message).join('\n'));
        process.exit(1);
      }
      const outJson = JSON.stringify(toStrictWaveDromJSON(res.doc), null, 2) + '\n';
      if (flags.out) {
        fs.mkdirSync(path.dirname(path.resolve(flags.out)), { recursive: true });
        fs.writeFileSync(path.resolve(flags.out), outJson, 'utf8');
      } else {
        process.stdout.write(outJson);
      }
      return;
    }

    if (cmd === 'link') {
      const src = readSource(pos[1]);
      const res = validateDiagram(src);
      if (!res.valid) {
        console.error(res.errors.map((e) => e.message).join('\n'));
        process.exit(1);
      }
      console.log(buildShareUrl(src));
      return;
    }

    if (cmd === 'render') {
      const src = readSource(pos[1]);
      const rendered = renderDiagramFromJSON5(src, flags);
      if (flags.out) {
        const dest = path.resolve(flags.out);
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, rendered.svg, 'utf8');
        if (flags.json) {
          console.log(
            JSON.stringify(
              {
                output: dest,
                mode: rendered.mode,
                width: rendered.width,
                height: rendered.height,
                warnings: rendered.warnings,
                shareUrl: rendered.shareUrl,
              },
              null,
              2
            )
          );
        } else {
          console.error(`Wrote ${dest} (${rendered.width}x${rendered.height}, ${rendered.mode})`);
        }
      } else {
        process.stdout.write(rendered.svg);
      }
      return;
    }

    console.error(`Unknown command: ${cmd}`);
    printHelp();
    process.exit(1);
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(1);
  }
}

main();
