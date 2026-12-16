'use strict';

const fs = require('fs');
const path = require('path');

const WORKSPACE = process.env.GITHUB_WORKSPACE || process.cwd();
const RESULT_PATH = path.join(WORKSPACE, '.triage', 'result.json');

const START_MARKER = '<!-- issue-triage:start -->';
const END_MARKER = '<!-- issue-triage:end -->';
const MAX_BODY_LENGTH = 65536;
const MAX_AREAS = 3;
const MAX_FILES = 4;
const MAX_REASON_LENGTH = 200;
const MAX_ENV_LENGTH = 40;

const TYPE_LABELS = ['bug', 'enhancement', 'documentation', 'question'];
const AREA_LABELS = ['gameplay', 'skins', 'power-ups', 'ui', 'scoring'];
const ALLOWED_FILES = ['game.js', 'index.html', 'README.md', 'AGENTS.md'];

const LABELS = {
  bug: { color: 'd73a4a', description: 'Algo no funciona' },
  enhancement: { color: 'a2eeef', description: 'Nueva funcionalidad o mejora' },
  documentation: { color: '0075ca', description: 'Mejoras o adiciones a la documentación' },
  question: { color: 'd876e3', description: 'Se solicita más información' },
  'needs-triage': { color: 'fbca04', description: 'Issue nuevo pendiente de revisión' },
  gameplay: { color: '1d76db', description: 'Mecánicas: asteroides, colisiones, niveles, vidas' },
  skins: { color: '5319e7', description: 'Naves y skins' },
  'power-ups': { color: '0e8a16', description: 'Velocidad, triple disparo y escudo' },
  ui: { color: 'c5def5', description: 'Interfaz, HUD, canvas y controles' },
  scoring: { color: 'd93f0b', description: 'Puntuación y multiplicadores' },
};

const DEFAULT_REASONS = {
  bug: 'El reporte describe un comportamiento incorrecto.',
  enhancement: 'El reporte propone una mejora o una funcionalidad nueva.',
  documentation: 'El reporte trata sobre documentación o instrucciones.',
  question: 'El reporte plantea una duda o solicita información.',
  'needs-triage': 'Etiqueta por defecto para issues nuevos.',
  gameplay: 'El reporte menciona mecánicas del juego.',
  skins: 'El reporte menciona naves o skins.',
  'power-ups': 'El reporte menciona power-ups.',
  ui: 'El reporte menciona la interfaz o el HUD.',
  scoring: 'El reporte menciona puntuación o multiplicadores.',
};

const FILE_DESCRIPTIONS = {
  'game.js': 'Lógica del juego: naves, power-ups, puntuación y colisiones.',
  'index.html': 'Punto de entrada y canvas.',
  'README.md': 'Cómo correr, controles y puntuación.',
  'AGENTS.md': 'Reglas y restricciones del proyecto.',
};

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function normalizeText(value, maxLength) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

function normalizeKey(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function readAiResult() {
  try {
    const raw = fs.readFileSync(RESULT_PATH, 'utf8').replace(/^\uFEFF/, '');
    const cleaned = raw
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```\s*$/i, '')
      .trim();
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start === -1 || end <= start) return null;
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
}

function validateAiResult(raw) {
  const result = {
    type: null,
    areas: [],
    reasons: {},
    environment: { browser: null, os: null },
    files: [],
  };

  if (!isPlainObject(raw)) return result;

  const type = normalizeKey(raw.type);
  if (TYPE_LABELS.includes(type)) result.type = type;

  if (Array.isArray(raw.areas)) {
    const seen = new Set();
    for (const value of raw.areas) {
      const area = normalizeKey(value);
      if (AREA_LABELS.includes(area) && !seen.has(area)) {
        seen.add(area);
        result.areas.push(area);
      }
      if (result.areas.length >= MAX_AREAS) break;
    }
  }

  if (isPlainObject(raw.reasons)) {
    for (const [key, value] of Object.entries(raw.reasons)) {
      const label = normalizeKey(key);
      const reason = normalizeText(value, MAX_REASON_LENGTH);
      if (reason) result.reasons[label] = reason;
    }
  }

  if (isPlainObject(raw.environment)) {
    result.environment.browser =
      normalizeText(raw.environment.browser, MAX_ENV_LENGTH) || null;
    result.environment.os =
      normalizeText(raw.environment.os, MAX_ENV_LENGTH) || null;
  }

  if (Array.isArray(raw.files)) {
    const seen = new Set();
    for (const value of raw.files) {
      const file = typeof value === 'string' ? value.trim() : '';
      if (ALLOWED_FILES.includes(file) && !seen.has(file)) {
        seen.add(file);
        result.files.push(file);
      }
      if (result.files.length >= MAX_FILES) break;
    }
  }

  return result;
}

function buildLabels(result) {
  const labels = [];
  if (result.type) labels.push(result.type);
  labels.push(...result.areas);
  labels.push('needs-triage');
  return [...new Set(labels)];
}

function buildReasons(labels, aiReasons) {
  const reasons = {};
  for (const label of labels) {
    reasons[label] =
      normalizeText(aiReasons[label], MAX_REASON_LENGTH) ||
      DEFAULT_REASONS[label] ||
      'Etiqueta aplicada automáticamente.';
  }
  return reasons;
}

function buildFiles(aiFiles) {
  return aiFiles.length > 0 ? aiFiles : ['game.js', 'index.html', 'README.md'];
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'No disponible';
  return `${date.toISOString().replace('T', ' ').slice(0, 16)} UTC`;
}

function buildBlock({
  issue,
  labels,
  reasons,
  environment,
  files,
  labelsApplied,
  aiSucceeded,
  sha,
  serverUrl,
  owner,
  repo,
}) {
  const ref = sha || 'main';
  const lines = [
    START_MARKER,
    '---',
    '',
    '## 🤖 Información para la revisión',
    '',
    '> Bloque generado automáticamente; el texto original de arriba no se modifica.',
    '',
    '| Campo | Valor |',
    '| --- | --- |',
    `| Issue | #${issue.number} |`,
    `| Autor | @${issue.user?.login ?? 'desconocido'} |`,
    `| Creado | ${formatDate(issue.created_at)} |`,
  ];

  if (sha) {
    lines.push(
      `| Commit | [\`${sha.slice(0, 7)}\`](${serverUrl}/${owner}/${repo}/commit/${sha}) |`
    );
  }

  lines.push(
    '',
    `### 🏷️ ${labelsApplied ? 'Etiquetas aplicadas' : 'Etiquetas detectadas'}`,
    labels.map(label => `\`${label}\``).join(' · '),
    '',
    '<details>',
    '<summary>¿Por qué estas etiquetas?</summary>',
    ''
  );

  for (const label of labels) {
    lines.push(`- \`${label}\`: ${reasons[label]}`);
  }

  lines.push('', '</details>', '', '### 🖥️ Entorno mencionado');

  if (environment.browser || environment.os) {
    const parts = [];
    if (environment.browser) parts.push(`Navegador: ${environment.browser}`);
    if (environment.os) parts.push(`Sistema: ${environment.os}`);
    lines.push(parts.join(' · '));
  } else {
    lines.push('No se menciona en el reporte.');
  }

  lines.push('', '### 📁 Archivos relevantes');

  for (const file of files) {
    lines.push(
      `- [\`${file}\`](${serverUrl}/${owner}/${repo}/blob/${ref}/${file}) — ${FILE_DESCRIPTIONS[file]}`
    );
  }

  lines.push(
    '',
    '### ✅ Checklist de revisión',
    '- [ ] Reproducir con `index.html` o `npx serve .`',
    '- [ ] Revisar errores en la consola del navegador',
    '- [ ] Confirmar navegador y sistema del autor',
    '- [ ] Verificar impacto en puntuación, vidas o nivel',
    '- [ ] Ajustar etiquetas si la detección automática falló',
    `- [ ] Cerrar con un PR que incluya \`Closes #${issue.number}\``,
    ''
  );

  if (!aiSucceeded) {
    lines.push('> ⚠️ No se pudo generar el análisis automático; revisar manualmente.');
    lines.push('');
  }

  if (!labelsApplied) {
    lines.push('> ⚠️ No se pudieron aplicar las etiquetas automáticamente; revisar manualmente.');
    lines.push('');
  }

  lines.push(
    aiSucceeded
      ? '<sub>Análisis generado con IA. Puede contener errores; ajusta las etiquetas si es necesario.</sub>'
      : '<sub>Bloque generado automáticamente.</sub>'
  );
  lines.push(END_MARKER);

  return lines.join('\n');
}

function buildBody(originalBody, block) {
  const body = typeof originalBody === 'string' ? originalBody : '';
  const startIndex = body.indexOf(START_MARKER);
  let preserved = body;
  let suffix = '';

  if (startIndex >= 0) {
    const prefix = body.slice(0, startIndex);
    // Quita solo el separador que agrega este script; el resto queda intacto.
    preserved = prefix.endsWith('\n\n') ? prefix.slice(0, -2) : prefix;

    const endIndex = body.indexOf(END_MARKER, startIndex + START_MARKER.length);
    if (endIndex >= 0) {
      // Conserva cualquier texto que se haya añadido después del bloque.
      suffix = body.slice(endIndex + END_MARKER.length).replace(/^\n+/, '');
    }
  }

  if (!preserved) preserved = '_Sin descripción._';
  return `${preserved}\n\n${block}${suffix ? `\n\n${suffix}` : ''}\n`;
}

async function ensureLabels(github, owner, repo, labels, core) {
  const existing = new Set();

  try {
    const repoLabels = await github.paginate(github.rest.issues.listLabelsForRepo, {
      owner,
      repo,
      per_page: 100,
    });
    for (const label of repoLabels) existing.add(label.name.toLowerCase());
  } catch (error) {
    core.warning(`No se pudieron listar las etiquetas del repositorio: ${error.message}`);
    return;
  }

  for (const name of labels) {
    if (existing.has(name.toLowerCase())) continue;
    const meta = LABELS[name];
    if (!meta) continue;

    try {
      await github.rest.issues.createLabel({
        owner,
        repo,
        name,
        color: meta.color,
        description: meta.description,
      });
      existing.add(name.toLowerCase());
      core.info(`Etiqueta creada: ${name}`);
    } catch (error) {
      // 422: la etiqueta ya existe (otra ejecución pudo crearla antes).
      if (error.status !== 422) {
        core.warning(`No se pudo crear la etiqueta ${name}: ${error.message}`);
      }
    }
  }
}

async function applyLabels(github, owner, repo, issueNumber, labels, core) {
  try {
    await github.rest.issues.addLabels({
      owner,
      repo,
      issue_number: issueNumber,
      labels,
    });
    return true;
  } catch (error) {
    core.warning(`No se pudieron aplicar las etiquetas: ${error.message}`);
    return false;
  }
}

async function updateBody(github, owner, repo, issueNumber, body, core) {
  if (body.length > MAX_BODY_LENGTH) {
    core.warning(
      `El body resultante tiene ${body.length} caracteres y supera el límite de ${MAX_BODY_LENGTH}; se omite la edición.`
    );
    return false;
  }

  await github.rest.issues.update({
    owner,
    repo,
    issue_number: issueNumber,
    body,
  });
  return true;
}

module.exports = async ({ github, context, core }) => {
  const { owner, repo } = context.repo;
  const issueNumber = Number(process.env.ISSUE_NUMBER || context.issue?.number);

  if (!Number.isInteger(issueNumber) || issueNumber <= 0) {
    core.setFailed('No se recibió un número de issue válido.');
    return;
  }

  const { data: issue } = await github.rest.issues.get({
    owner,
    repo,
    issue_number: issueNumber,
  });

  if (issue.pull_request) {
    core.info(`#${issueNumber} es un pull request; se omite el triage.`);
    return;
  }

  const rawResult = readAiResult();
  const aiSucceeded = isPlainObject(rawResult);
  const result = validateAiResult(rawResult);
  const labels = buildLabels(result);
  const reasons = buildReasons(labels, result.reasons);
  const files = buildFiles(result.files);

  if (!aiSucceeded) {
    core.warning('No se encontró un resultado válido de la IA; se aplicará el fallback.');
  }

  await ensureLabels(github, owner, repo, labels, core);
  const labelsApplied = await applyLabels(github, owner, repo, issueNumber, labels, core);

  const block = buildBlock({
    issue,
    labels,
    reasons,
    environment: result.environment,
    files,
    labelsApplied,
    aiSucceeded,
    sha: context.sha,
    serverUrl: context.serverUrl || 'https://github.com',
    owner,
    repo,
  });

  const newBody = buildBody(issue.body, block);
  if (newBody === issue.body) {
    core.info('El body ya está actualizado; no se modifica.');
    return;
  }

  const updated = await updateBody(github, owner, repo, issueNumber, newBody, core);
  if (updated) {
    core.info(`Issue #${issueNumber} actualizado. Etiquetas: ${labels.join(', ')}.`);
  }
};
