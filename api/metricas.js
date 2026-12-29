import { neon } from '@neondatabase/serverless';
import { verifySessionToken, extractSessionToken, applySecureCors } from './auth.js';

let metricasSchemaReady = false;

export const ORIGENS_SUGERIDAS = [
  'AD 08 Compra',
  'AD 07',
  'Carrossel Premium',
  'Hook Indecisa',
  'Orgânico',
  'Outro'
];

export const OCASIOES_PERMITIDAS = new Set([
  'aniversário',
  'agradecimento',
  'corporativo',
  'uso próprio',
  'outra',
  'não informou'
]);

export const PRODUTOS_PERMITIDOS = new Set([
  'Kit Riviera',
  'Kit Essencial Vela',
  'Kit Essencial Difusor',
  'Kit Grand Luxo',
  'vela avulsa',
  'difusor avulso',
  'outro'
]);

export const DESFECHOS_PERMITIDOS = new Set([
  'em conversa',
  'silêncio',
  'preço travou',
  'vai decidir',
  'comprou',
  'recusou'
]);

export const FORMAS_PAGAMENTO_PERMITIDAS = new Set([
  'Pix',
  'cartão',
  'outro'
]);

function sanitizeText(val, maxLen = 120) {
  if (val === null || val === undefined) return '';
  return String(val).replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function parseBooleanStrict(val, fallback = false) {
  if (typeof val === 'boolean') return val;
  if (val === 'true' || val === '1' || val === 1 || val === 'sim') return true;
  if (val === 'false' || val === '0' || val === 0 || val === 'não' || val === 'nao') return false;
  return fallback;
}

function parseMoney(val) {
  if (val === null || val === undefined || val === '') return 0;
  const cleaned = typeof val === 'string' ? val.replace(',', '.').trim() : val;
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return NaN;
  return Number(num.toFixed(2));
}

export function isValidIsoDate(str) {
  if (typeof str !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const [y, m, d] = str.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function getRecifeDateStr(dateObj = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Recife',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(dateObj);
  const map = {};
  for (const p of parts) map[p.type] = p.value;
  return `${map.year}-${map.month}-${map.day}`;
}

function shiftIsoDate(isoDate, deltaDays) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function validateConversaPayload(body = {}) {
  const origem = sanitizeText(body.origem, 120);
  if (!origem) {
    return { ok: false, error: 'Origem / criativo é obrigatório.' };
  }

  let dataHoraIso = new Date().toISOString();
  if (body.data_hora !== undefined && body.data_hora !== null && String(body.data_hora).trim() !== '') {
    const rawDt = String(body.data_hora).trim();
    // Se vier no formato datetime-local sem fuso (YYYY-MM-DDTHH:mm), interpreta no fuso oficial de Recife (-03:00)
    const normalizedDt = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(rawDt)
      ? `${rawDt}${rawDt.length === 16 ? ':00' : ''}-03:00`
      : rawDt;
    const parsed = new Date(normalizedDt);
    if (Number.isNaN(parsed.getTime())) {
      return { ok: false, error: 'Data/hora da conversa inválida.' };
    }
    dataHoraIso = parsed.toISOString();
  }

  const nomeApelido = sanitizeText(body.nome_apelido, 120) || null;
  const respondeu = parseBooleanStrict(body.respondeu, false);
  const qualificada = parseBooleanStrict(body.qualificada, false);
  const bairro = sanitizeText(body.bairro, 120) || null;

  const ocasiaoRaw = sanitizeText(body.ocasiao, 60) || 'não informou';
  if (!OCASIOES_PERMITIDAS.has(ocasiaoRaw)) {
    return { ok: false, error: 'Ocasião inválida.' };
  }

  const produtoRaw = sanitizeText(body.produto_interesse, 80) || 'outro';
  if (!PRODUTOS_PERMITIDOS.has(produtoRaw)) {
    return { ok: false, error: 'Produto de interesse inválido.' };
  }

  const desfechoRaw = sanitizeText(body.desfecho, 40) || 'em conversa';
  if (!DESFECHOS_PERMITIDOS.has(desfechoRaw)) {
    return { ok: false, error: 'Desfecho inválido.' };
  }

  let valorCompra = parseMoney(body.valor_compra);
  if (!Number.isFinite(valorCompra) || valorCompra < 0 || valorCompra > 999999.99) {
    return { ok: false, error: 'Valor da compra inválido.' };
  }

  let formaPagamento = sanitizeText(body.forma_pagamento, 30) || null;
  if (formaPagamento && !FORMAS_PAGAMENTO_PERMITIDAS.has(formaPagamento)) {
    return { ok: false, error: 'Forma de pagamento inválida (use Pix, cartão ou outro).' };
  }

  if (desfechoRaw === 'comprou') {
    if (valorCompra <= 0) {
      return { ok: false, error: 'Informe um valor de compra maior que zero quando o desfecho for "comprou".' };
    }
    if (!formaPagamento) {
      formaPagamento = 'Pix';
    }
  } else {
    valorCompra = 0;
    formaPagamento = null;
  }

  const observacao = sanitizeText(body.observacao, 400) || null;

  return {
    ok: true,
    data: {
      data_hora: dataHoraIso,
      nome_apelido: nomeApelido,
      origem,
      respondeu,
      qualificada,
      bairro,
      ocasiao: ocasiaoRaw,
      produto_interesse: produtoRaw,
      desfecho: desfechoRaw,
      valor_compra: valorCompra,
      forma_pagamento: formaPagamento,
      observacao
    }
  };
}

export function validateGastoPayload(body = {}) {
  const dataDia = sanitizeText(body.data_dia, 20);
  if (!isValidIsoDate(dataDia)) {
    return { ok: false, error: 'Data do gasto inválida (use YYYY-MM-DD).' };
  }

  const origem = sanitizeText(body.origem, 120);
  if (!origem) {
    return { ok: false, error: 'Campanha / criativo do gasto é obrigatório.' };
  }

  const valorGasto = parseMoney(body.valor_gasto);
  if (!Number.isFinite(valorGasto) || valorGasto < 0 || valorGasto > 999999.99) {
    return { ok: false, error: 'Valor gasto inválido (informe um número maior ou igual a zero).' };
  }

  const observacoes = sanitizeText(body.observacoes, 400) || null;

  return {
    ok: true,
    data: {
      data_dia: dataDia,
      origem,
      valor_gasto: valorGasto,
      observacoes
    }
  };
}

function safeDiv(num, den, decimals = 2) {
  if (!Number.isFinite(num) || !Number.isFinite(den) || den <= 0) return null;
  return Number((num / den).toFixed(decimals));
}

function safeRatePct(num, den) {
  if (!Number.isFinite(num) || !Number.isFinite(den) || den <= 0) return null;
  return Number(((num / den) * 100).toFixed(1));
}

function computeBucketMetrics(conversasList, gastosTotal) {
  const iniciadas = conversasList.length;
  let responderam = 0;
  let qualificadas = 0;
  let compras = 0;
  let receita = 0;

  for (const c of conversasList) {
    if (c.respondeu === true) responderam += 1;
    // Regra estrita: conversa qualificada é somente a marcada como qualificada no registro
    if (c.qualificada === true) qualificadas += 1;
    // Regra estrita: compra é somente desfecho "comprou" com valor > 0
    const val = Number(c.valor_compra) || 0;
    if (c.desfecho === 'comprou' && val > 0) {
      compras += 1;
      receita += val;
    }
  }

  receita = Number(receita.toFixed(2));
  const gasto = Number((Number(gastosTotal) || 0).toFixed(2));

  return {
    conversas_iniciadas: iniciadas,
    responderam,
    taxa_resposta_inicial: safeRatePct(responderam, iniciadas),
    conversas_qualificadas: qualificadas,
    taxa_qualificacao: safeRatePct(qualificadas, iniciadas),
    compras,
    taxa_fechamento_iniciadas: safeRatePct(compras, iniciadas),
    taxa_fechamento_qualificadas: safeRatePct(compras, qualificadas),
    receita,
    ticket_medio: safeDiv(receita, compras, 2),
    gasto_midia: gasto,
    custo_por_conversa: safeDiv(gasto, iniciadas, 2),
    custo_por_respondeu: safeDiv(gasto, responderam, 2),
    custo_por_qualificada: safeDiv(gasto, qualificadas, 2),
    custo_por_compra: safeDiv(gasto, compras, 2)
  };
}

export function calcularResumoMetricas(conversas = [], gastos = [], { inicio = null, fim = null, origem = 'todas' } = {}) {
  const origemFiltro = origem && origem !== 'todas' ? String(origem).trim() : null;

  const conversasFiltradas = origemFiltro
    ? conversas.filter(c => String(c.origem || '').trim() === origemFiltro)
    : conversas;

  const gastosFiltrados = origemFiltro
    ? gastos.filter(g => String(g.origem || '').trim() === origemFiltro)
    : gastos;

  const gastoTotal = gastosFiltrados.reduce((acc, g) => acc + (Number(g.valor_gasto) || 0), 0);
  const resumo = computeBucketMetrics(conversasFiltradas, gastoTotal);

  // Agrupamento comparativo por origem (inclui origens com conversas OU gastos no período)
  const origemMap = new Map();
  for (const c of conversasFiltradas) {
    const key = String(c.origem || 'Outro').trim() || 'Outro';
    if (!origemMap.has(key)) origemMap.set(key, { conversas: [], gasto: 0 });
    origemMap.get(key).conversas.push(c);
  }
  for (const g of gastosFiltrados) {
    const key = String(g.origem || 'Outro').trim() || 'Outro';
    if (!origemMap.has(key)) origemMap.set(key, { conversas: [], gasto: 0 });
    origemMap.get(key).gasto += Number(g.valor_gasto) || 0;
  }

  const por_origem = [...origemMap.entries()]
    .map(([origName, bucket]) => ({
      origem: origName,
      ...computeBucketMetrics(bucket.conversas, bucket.gasto)
    }))
    .sort((a, b) =>
      (b.compras - a.compras) ||
      (b.conversas_iniciadas - a.conversas_iniciadas) ||
      (b.gasto_midia - a.gasto_midia) ||
      a.origem.localeCompare(b.origem, 'pt-BR')
    );

  // Série diária para gráfico de barras: conversas, qualificadas e compras
  const diaMap = new Map();
  for (const c of conversasFiltradas) {
    const dia = c.data_dia_local || getRecifeDateStr(new Date(c.data_hora));
    if (!diaMap.has(dia)) diaMap.set(dia, { data: dia, conversas: 0, qualificadas: 0, compras: 0 });
    const entry = diaMap.get(dia);
    entry.conversas += 1;
    if (c.qualificada === true) entry.qualificadas += 1;
    if (c.desfecho === 'comprou' && (Number(c.valor_compra) || 0) > 0) entry.compras += 1;
  }

  let serie_diaria = [];
  if (inicio && fim && isValidIsoDate(inicio) && isValidIsoDate(fim) && inicio <= fim) {
    const [y1, m1, d1] = inicio.split('-').map(Number);
    const [y2, m2, d2] = fim.split('-').map(Number);
    const diffDays = Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
    if (diffDays <= 31) {
      for (let i = 0; i <= diffDays; i++) {
        const dStr = shiftIsoDate(inicio, i);
        serie_diaria.push(diaMap.get(dStr) || { data: dStr, conversas: 0, qualificadas: 0, compras: 0 });
      }
    } else {
      serie_diaria = [...diaMap.values()].sort((a, b) => a.data.localeCompare(b.data));
    }
  } else {
    serie_diaria = [...diaMap.values()].sort((a, b) => a.data.localeCompare(b.data));
  }

  return {
    periodo: {
      inicio: inicio || null,
      fim: fim || null,
      origem: origemFiltro || 'todas'
    },
    resumo,
    por_origem,
    serie_diaria
  };
}

export async function ensureMetricasSchema(sql) {
  if (metricasSchemaReady) return;

  await sql`
    CREATE TABLE IF NOT EXISTS metricas_conversas (
      id SERIAL PRIMARY KEY,
      data_hora TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
      nome_apelido VARCHAR(120),
      origem VARCHAR(120) NOT NULL,
      respondeu BOOLEAN NOT NULL DEFAULT FALSE,
      qualificada BOOLEAN NOT NULL DEFAULT FALSE,
      bairro VARCHAR(120),
      ocasiao VARCHAR(60) NOT NULL DEFAULT 'não informou',
      produto_interesse VARCHAR(80) NOT NULL DEFAULT 'outro',
      desfecho VARCHAR(40) NOT NULL DEFAULT 'em conversa',
      valor_compra NUMERIC(12, 2) NOT NULL DEFAULT 0,
      forma_pagamento VARCHAR(30),
      observacao VARCHAR(400),
      criado_em TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
      atualizado_em TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `;
  await sql`CREATE INDEX IF NOT EXISTS idx_metricas_conversas_data_hora ON metricas_conversas (data_hora DESC);`;
  await sql`CREATE INDEX IF NOT EXISTS idx_metricas_conversas_origem ON metricas_conversas (origem);`;

  await sql`
    CREATE TABLE IF NOT EXISTS metricas_gastos_midia (
      id SERIAL PRIMARY KEY,
      data_dia DATE NOT NULL,
      origem VARCHAR(120) NOT NULL,
      valor_gasto NUMERIC(12, 2) NOT NULL DEFAULT 0,
      observacoes VARCHAR(400),
      criado_em TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
      atualizado_em TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT uq_metricas_gastos_dia_origem UNIQUE (data_dia, origem)
    );
  `;
  await sql`CREATE INDEX IF NOT EXISTS idx_metricas_gastos_data_dia ON metricas_gastos_midia (data_dia DESC);`;
  await sql`CREATE INDEX IF NOT EXISTS idx_metricas_gastos_origem ON metricas_gastos_midia (origem);`;

  metricasSchemaReady = true;
}

function getDbUrl() {
  return process.env.DATABASE_URL ||
         process.env.POSTGRES_URL ||
         process.env.STORAGE_URL ||
         process.env.NEON_DATABASE_URL;
}

export default async function handler(req, res) {
  applySecureCors(req, res, 'GET, POST, PUT, PATCH, DELETE, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // Autenticação obrigatória reutilizando o mesmo mecanismo do Admin
  const token = extractSessionToken(req);
  if (!verifySessionToken(token)) {
    return res.status(401).json({
      success: false,
      error: 'Acesso restrito. Faça login como administrador para acessar as métricas.'
    });
  }

  const databaseUrl = getDbUrl();
  if (!databaseUrl) {
    return res.status(500).json({
      success: false,
      error: 'Configuração de banco de dados indisponível no servidor.'
    });
  }

  const sql = neon(databaseUrl);

  try {
    await ensureMetricasSchema(sql);

    const query = req.query || {};
    const tipo = sanitizeText(query.tipo || query.recurso || 'resumo', 30).toLowerCase();

    // =========================================================================
    // GET: resumo consolidado, conversas filtradas ou gastos filtrados
    // =========================================================================
    if (req.method === 'GET') {
      const hoje = getRecifeDateStr();
      const inicio = isValidIsoDate(query.inicio) ? query.inicio : shiftIsoDate(hoje, -6);
      const fim = isValidIsoDate(query.fim) ? query.fim : hoje;
      if (inicio > fim) {
        return res.status(400).json({
          success: false,
          error: 'Data inicial não pode ser maior que a data final.'
        });
      }

      const origemParam = sanitizeText(query.origem, 120);
      const origemFiltro = origemParam && origemParam.toLowerCase() !== 'todas' ? origemParam : null;

      if (tipo === 'conversas') {
        const conversas = origemFiltro
          ? await sql`
              SELECT id, data_hora,
                     TO_CHAR((data_hora AT TIME ZONE 'America/Recife')::date, 'YYYY-MM-DD') AS data_dia_local,
                     nome_apelido, origem, respondeu, qualificada, bairro, ocasiao,
                     produto_interesse, desfecho, valor_compra::numeric AS valor_compra,
                     forma_pagamento, observacao, criado_em, atualizado_em
              FROM metricas_conversas
              WHERE (data_hora AT TIME ZONE 'America/Recife')::date BETWEEN ${inicio}::date AND ${fim}::date
                AND origem = ${origemFiltro}
              ORDER BY data_hora DESC, id DESC
              LIMIT 500;
            `
          : await sql`
              SELECT id, data_hora,
                     TO_CHAR((data_hora AT TIME ZONE 'America/Recife')::date, 'YYYY-MM-DD') AS data_dia_local,
                     nome_apelido, origem, respondeu, qualificada, bairro, ocasiao,
                     produto_interesse, desfecho, valor_compra::numeric AS valor_compra,
                     forma_pagamento, observacao, criado_em, atualizado_em
              FROM metricas_conversas
              WHERE (data_hora AT TIME ZONE 'America/Recife')::date BETWEEN ${inicio}::date AND ${fim}::date
              ORDER BY data_hora DESC, id DESC
              LIMIT 500;
            `;
        return res.status(200).json({
          success: true,
          periodo: { inicio, fim, origem: origemFiltro || 'todas' },
          conversas
        });
      }

      if (tipo === 'gastos') {
        const gastos = origemFiltro
          ? await sql`
              SELECT id, TO_CHAR(data_dia, 'YYYY-MM-DD') AS data_dia, origem,
                     valor_gasto::numeric AS valor_gasto, observacoes, criado_em, atualizado_em
              FROM metricas_gastos_midia
              WHERE data_dia BETWEEN ${inicio}::date AND ${fim}::date
                AND origem = ${origemFiltro}
              ORDER BY data_dia DESC, origem ASC;
            `
          : await sql`
              SELECT id, TO_CHAR(data_dia, 'YYYY-MM-DD') AS data_dia, origem,
                     valor_gasto::numeric AS valor_gasto, observacoes, criado_em, atualizado_em
              FROM metricas_gastos_midia
              WHERE data_dia BETWEEN ${inicio}::date AND ${fim}::date
              ORDER BY data_dia DESC, origem ASC;
            `;
        return res.status(200).json({
          success: true,
          periodo: { inicio, fim, origem: origemFiltro || 'todas' },
          gastos
        });
      }

      // Default: resumo completo (métricas + tabela por origem + série diária + listas filtradas + origens disponíveis)
      const [conversas, gastos, origensConv, origensGast] = await Promise.all([
        origemFiltro
          ? sql`
              SELECT id, data_hora,
                     TO_CHAR((data_hora AT TIME ZONE 'America/Recife')::date, 'YYYY-MM-DD') AS data_dia_local,
                     nome_apelido, origem, respondeu, qualificada, bairro, ocasiao,
                     produto_interesse, desfecho, valor_compra::numeric AS valor_compra,
                     forma_pagamento, observacao, criado_em, atualizado_em
              FROM metricas_conversas
              WHERE (data_hora AT TIME ZONE 'America/Recife')::date BETWEEN ${inicio}::date AND ${fim}::date
                AND origem = ${origemFiltro}
              ORDER BY data_hora DESC, id DESC
              LIMIT 500;
            `
          : sql`
              SELECT id, data_hora,
                     TO_CHAR((data_hora AT TIME ZONE 'America/Recife')::date, 'YYYY-MM-DD') AS data_dia_local,
                     nome_apelido, origem, respondeu, qualificada, bairro, ocasiao,
                     produto_interesse, desfecho, valor_compra::numeric AS valor_compra,
                     forma_pagamento, observacao, criado_em, atualizado_em
              FROM metricas_conversas
              WHERE (data_hora AT TIME ZONE 'America/Recife')::date BETWEEN ${inicio}::date AND ${fim}::date
              ORDER BY data_hora DESC, id DESC
              LIMIT 500;
            `,
        origemFiltro
          ? sql`
              SELECT id, TO_CHAR(data_dia, 'YYYY-MM-DD') AS data_dia, origem,
                     valor_gasto::numeric AS valor_gasto, observacoes, criado_em, atualizado_em
              FROM metricas_gastos_midia
              WHERE data_dia BETWEEN ${inicio}::date AND ${fim}::date
                AND origem = ${origemFiltro}
              ORDER BY data_dia DESC, origem ASC;
            `
          : sql`
              SELECT id, TO_CHAR(data_dia, 'YYYY-MM-DD') AS data_dia, origem,
                     valor_gasto::numeric AS valor_gasto, observacoes, criado_em, atualizado_em
              FROM metricas_gastos_midia
              WHERE data_dia BETWEEN ${inicio}::date AND ${fim}::date
              ORDER BY data_dia DESC, origem ASC;
            `,
        sql`SELECT DISTINCT origem FROM metricas_conversas ORDER BY origem ASC;`,
        sql`SELECT DISTINCT origem FROM metricas_gastos_midia ORDER BY origem ASC;`
      ]);

      const origensSet = new Set(ORIGENS_SUGERIDAS);
      for (const r of origensConv) if (r.origem) origensSet.add(r.origem);
      for (const r of origensGast) if (r.origem) origensSet.add(r.origem);

      const calculado = calcularResumoMetricas(conversas, gastos, {
        inicio,
        fim,
        origem: origemFiltro || 'todas'
      });

      return res.status(200).json({
        success: true,
        ...calculado,
        origens_disponiveis: [...origensSet],
        conversas,
        gastos
      });
    }

    // =========================================================================
    // POST: criar conversa ou criar/atualizar gasto diário (UPSERT por dia + origem)
    // =========================================================================
    if (req.method === 'POST') {
      const recurso = sanitizeText(req.body?.recurso || query.recurso || 'conversa', 30).toLowerCase();

      if (recurso === 'gasto') {
        const val = validateGastoPayload(req.body);
        if (!val.ok) {
          return res.status(400).json({ success: false, error: val.error });
        }
        const g = val.data;
        const saved = await sql`
          INSERT INTO metricas_gastos_midia (data_dia, origem, valor_gasto, observacoes, atualizado_em)
          VALUES (${g.data_dia}::date, ${g.origem}, ${g.valor_gasto}, ${g.observacoes}, CURRENT_TIMESTAMP)
          ON CONFLICT (data_dia, origem) DO UPDATE SET
            valor_gasto = EXCLUDED.valor_gasto,
            observacoes = EXCLUDED.observacoes,
            atualizado_em = CURRENT_TIMESTAMP
          RETURNING id, TO_CHAR(data_dia, 'YYYY-MM-DD') AS data_dia, origem,
                    valor_gasto::numeric AS valor_gasto, observacoes, criado_em, atualizado_em;
        `;
        return res.status(201).json({ success: true, gasto: saved[0] });
      }

      if (recurso === 'conversa') {
        const val = validateConversaPayload(req.body);
        if (!val.ok) {
          return res.status(400).json({ success: false, error: val.error });
        }
        const c = val.data;
        const saved = await sql`
          INSERT INTO metricas_conversas (
            data_hora, nome_apelido, origem, respondeu, qualificada, bairro,
            ocasiao, produto_interesse, desfecho, valor_compra, forma_pagamento,
            observacao, atualizado_em
          )
          VALUES (
            ${c.data_hora}::timestamptz, ${c.nome_apelido}, ${c.origem}, ${c.respondeu},
            ${c.qualificada}, ${c.bairro}, ${c.ocasiao}, ${c.produto_interesse},
            ${c.desfecho}, ${c.valor_compra}, ${c.forma_pagamento}, ${c.observacao},
            CURRENT_TIMESTAMP
          )
          RETURNING id, data_hora,
                    TO_CHAR((data_hora AT TIME ZONE 'America/Recife')::date, 'YYYY-MM-DD') AS data_dia_local,
                    nome_apelido, origem, respondeu, qualificada, bairro, ocasiao,
                    produto_interesse, desfecho, valor_compra::numeric AS valor_compra,
                    forma_pagamento, observacao, criado_em, atualizado_em;
        `;
        return res.status(201).json({ success: true, conversa: saved[0] });
      }

      return res.status(400).json({ success: false, error: 'Recurso inválido (use conversa ou gasto).' });
    }

    // =========================================================================
    // PATCH / PUT: editar conversa ou editar gasto diário
    // =========================================================================
    if (req.method === 'PATCH' || req.method === 'PUT') {
      const recurso = sanitizeText(req.body?.recurso || query.recurso || 'conversa', 30).toLowerCase();
      const id = parseInt(req.body?.id ?? query.id, 10);
      if (!Number.isFinite(id) || id <= 0) {
        return res.status(400).json({ success: false, error: 'ID válido é obrigatório.' });
      }

      if (recurso === 'gasto') {
        const val = validateGastoPayload(req.body);
        if (!val.ok) {
          return res.status(400).json({ success: false, error: val.error });
        }
        const g = val.data;
        try {
          const updated = await sql`
            UPDATE metricas_gastos_midia
            SET data_dia = ${g.data_dia}::date,
                origem = ${g.origem},
                valor_gasto = ${g.valor_gasto},
                observacoes = ${g.observacoes},
                atualizado_em = CURRENT_TIMESTAMP
            WHERE id = ${id}
            RETURNING id, TO_CHAR(data_dia, 'YYYY-MM-DD') AS data_dia, origem,
                      valor_gasto::numeric AS valor_gasto, observacoes, criado_em, atualizado_em;
          `;
          if (updated.length === 0) {
            return res.status(404).json({ success: false, error: 'Registro de gasto não encontrado.' });
          }
          return res.status(200).json({ success: true, gasto: updated[0] });
        } catch (dbErr) {
          if (dbErr?.code === '23505') {
            return res.status(409).json({
              success: false,
              error: 'Já existe um lançamento de gasto para este dia e criativo. Edite o registro existente.'
            });
          }
          throw dbErr;
        }
      }

      if (recurso === 'conversa') {
        const existingRows = await sql`SELECT * FROM metricas_conversas WHERE id = ${id} LIMIT 1;`;
        if (existingRows.length === 0) {
          return res.status(404).json({ success: false, error: 'Conversa não encontrada.' });
        }
        const curr = existingRows[0];
        const merged = {
          data_hora: req.body?.data_hora !== undefined ? req.body.data_hora : curr.data_hora,
          nome_apelido: req.body?.nome_apelido !== undefined ? req.body.nome_apelido : curr.nome_apelido,
          origem: req.body?.origem !== undefined ? req.body.origem : curr.origem,
          respondeu: req.body?.respondeu !== undefined ? req.body.respondeu : curr.respondeu,
          qualificada: req.body?.qualificada !== undefined ? req.body.qualificada : curr.qualificada,
          bairro: req.body?.bairro !== undefined ? req.body.bairro : curr.bairro,
          ocasiao: req.body?.ocasiao !== undefined ? req.body.ocasiao : curr.ocasiao,
          produto_interesse: req.body?.produto_interesse !== undefined ? req.body.produto_interesse : curr.produto_interesse,
          desfecho: req.body?.desfecho !== undefined ? req.body.desfecho : curr.desfecho,
          valor_compra: req.body?.valor_compra !== undefined ? req.body.valor_compra : curr.valor_compra,
          forma_pagamento: req.body?.forma_pagamento !== undefined ? req.body.forma_pagamento : curr.forma_pagamento,
          observacao: req.body?.observacao !== undefined ? req.body.observacao : curr.observacao
        };

        const val = validateConversaPayload(merged);
        if (!val.ok) {
          return res.status(400).json({ success: false, error: val.error });
        }
        const c = val.data;
        const updated = await sql`
          UPDATE metricas_conversas
          SET data_hora = ${c.data_hora}::timestamptz,
              nome_apelido = ${c.nome_apelido},
              origem = ${c.origem},
              respondeu = ${c.respondeu},
              qualificada = ${c.qualificada},
              bairro = ${c.bairro},
              ocasiao = ${c.ocasiao},
              produto_interesse = ${c.produto_interesse},
              desfecho = ${c.desfecho},
              valor_compra = ${c.valor_compra},
              forma_pagamento = ${c.forma_pagamento},
              observacao = ${c.observacao},
              atualizado_em = CURRENT_TIMESTAMP
          WHERE id = ${id}
          RETURNING id, data_hora,
                    TO_CHAR((data_hora AT TIME ZONE 'America/Recife')::date, 'YYYY-MM-DD') AS data_dia_local,
                    nome_apelido, origem, respondeu, qualificada, bairro, ocasiao,
                    produto_interesse, desfecho, valor_compra::numeric AS valor_compra,
                    forma_pagamento, observacao, criado_em, atualizado_em;
        `;
        return res.status(200).json({ success: true, conversa: updated[0] });
      }

      return res.status(400).json({ success: false, error: 'Recurso inválido (use conversa ou gasto).' });
    }

    // =========================================================================
    // DELETE: excluir conversa ou gasto diário
    // =========================================================================
    if (req.method === 'DELETE') {
      const recurso = sanitizeText(query.recurso || req.body?.recurso || 'conversa', 30).toLowerCase();
      const id = parseInt(query.id ?? req.body?.id, 10);
      if (!Number.isFinite(id) || id <= 0) {
        return res.status(400).json({ success: false, error: 'ID válido é obrigatório.' });
      }

      if (recurso === 'gasto') {
        const deleted = await sql`DELETE FROM metricas_gastos_midia WHERE id = ${id} RETURNING id;`;
        if (deleted.length === 0) {
          return res.status(404).json({ success: false, error: 'Registro de gasto não encontrado.' });
        }
        return res.status(200).json({ success: true, deleted_id: id });
      }

      if (recurso === 'conversa') {
        const deleted = await sql`DELETE FROM metricas_conversas WHERE id = ${id} RETURNING id;`;
        if (deleted.length === 0) {
          return res.status(404).json({ success: false, error: 'Conversa não encontrada.' });
        }
        return res.status(200).json({ success: true, deleted_id: id });
      }

      return res.status(400).json({ success: false, error: 'Recurso inválido (use conversa ou gasto).' });
    }

    return res.status(405).json({ success: false, error: 'Método não permitido.' });
  } catch (err) {
    console.error('Erro em /api/metricas:', err);
    return res.status(500).json({
      success: false,
      error: 'Erro interno ao processar métricas de conversas.'
    });
  }
}
