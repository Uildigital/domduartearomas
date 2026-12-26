import { neon } from '@neondatabase/serverless';
import { verifySessionToken, extractSessionToken, applySecureCors } from './auth.js';

let estoqueSchemaReady = false;

// Insumos críticos iniciais da Dom Duarte (populados apenas se a tabela estiver vazia)
const DEFAULT_INSUMOS = [
  { nome: 'Copo Nadir Rocks + Tampa Madeira', categoria: 'Recipiente', unidade: 'un', quantidade_atual: 22, estoque_minimo: 15, observacoes: 'Base das Velas 160g — compra online (pedir ao chegar em 15)' },
  { nome: 'Frasco Vidro Quadrado Difusor 250ml + Tampa', categoria: 'Recipiente', unidade: 'un', quantidade_atual: 24, estoque_minimo: 15, observacoes: 'Base dos Difusores 200ml — compra online (pedir ao chegar em 15)' },
  { nome: 'Frasco Home Spray 115ml Vidro c/ Válvula Dourada', categoria: 'Recipiente', unidade: 'un', quantidade_atual: 10, estoque_minimo: 5, observacoes: 'Lote ML 07/12 (R$ 13,76/un rateado c/ frete+3x)' },
  { nome: 'Cera Vegetal de Coco Pura', categoria: 'Matéria-prima', unidade: 'g', quantidade_atual: 3500, estoque_minimo: 2000, observacoes: '144g por vela (mínimo 2kg = ~13 velas)' },
  { nome: 'Base Veículo para Difusor', categoria: 'Matéria-prima', unidade: 'ml', quantidade_atual: 2000, estoque_minimo: 2000, observacoes: '180ml por difusor (mínimo 2L = ~11 difusores)' },
  { nome: 'Pavio de Madeira + Ilhós', categoria: 'Insumo Vela', unidade: 'un', quantidade_atual: 20, estoque_minimo: 30, observacoes: '1 por vela — compra online (gatilho 30 un)' },
  { nome: 'Kit 6 Varetas Fibra Preta', categoria: 'Insumo Difusor', unidade: 'kit', quantidade_atual: 25, estoque_minimo: 15, observacoes: '1 kit por difusor (mínimo 15 kits)' },
  { nome: 'Sacola Fosca 20x10x25cm c/ Alça', categoria: 'Embalagem', unidade: 'un', quantidade_atual: 10, estoque_minimo: 12, observacoes: 'Sacola oficial dos Kits Essenciais e Riviera (gatilho 12 un)' },
  { nome: 'Caixa Rígida Magnética Preta Yushima', categoria: 'Embalagem', unidade: 'un', quantidade_atual: 5, estoque_minimo: 2, observacoes: 'Kit Grand Luxo (mínimo 2 un)' },
  { nome: 'Cartão Personalizado Cortesia', categoria: 'Embalagem', unidade: 'un', quantidade_atual: 50, estoque_minimo: 20, observacoes: 'Cartão em branco incluso em todos os kits' },
  { nome: 'Acendedor Elétrico de Plasma USB', categoria: 'Acessório', unidade: 'un', quantidade_atual: 5, estoque_minimo: 2, observacoes: 'Upsell / avulso (mínimo 2 un)' },
  { nome: 'Essência Lipossolúvel (Velas) — Chá Branco', categoria: 'Fragrância Vela', unidade: 'ml', quantidade_atual: 100, estoque_minimo: 100, observacoes: 'Curva A — 16g/ml por vela (gatilho 100ml)' },
  { nome: 'Essência Lipossolúvel (Velas) — Bamboo', categoria: 'Fragrância Vela', unidade: 'ml', quantidade_atual: 100, estoque_minimo: 100, observacoes: 'Curva A — 16g/ml por vela (gatilho 100ml)' },
  { nome: 'Essência Lipossolúvel (Velas) — Lavanda Francesa', categoria: 'Fragrância Vela', unidade: 'ml', quantidade_atual: 100, estoque_minimo: 50, observacoes: 'Curva B — 16g/ml por vela' },
  { nome: 'Essência Lipossolúvel (Velas) — Vanilla Bourbon', categoria: 'Fragrância Vela', unidade: 'ml', quantidade_atual: 100, estoque_minimo: 50, observacoes: 'Curva B — 16g/ml por vela' },
  { nome: 'Essência Lipossolúvel (Velas) — Capim-Limão', categoria: 'Fragrância Vela', unidade: 'ml', quantidade_atual: 100, estoque_minimo: 50, observacoes: 'Curva C — 16g/ml por vela' },
  { nome: 'Essência Hidrossolúvel (Difusor) — Chá Branco', categoria: 'Fragrância Difusor', unidade: 'ml', quantidade_atual: 100, estoque_minimo: 100, observacoes: 'Curva A — 20ml por difusor (gatilho 100ml)' },
  { nome: 'Essência Hidrossolúvel (Difusor) — Bamboo', categoria: 'Fragrância Difusor', unidade: 'ml', quantidade_atual: 100, estoque_minimo: 100, observacoes: 'Curva A — 20ml por difusor (gatilho 100ml)' },
  { nome: 'Essência Hidrossolúvel (Difusor) — Lavanda Francesa', categoria: 'Fragrância Difusor', unidade: 'ml', quantidade_atual: 80, estoque_minimo: 50, observacoes: 'Curva B — 20ml por difusor' },
  { nome: 'Essência Hidrossolúvel (Difusor) — Vanilla Bourbon', categoria: 'Fragrância Difusor', unidade: 'ml', quantidade_atual: 80, estoque_minimo: 50, observacoes: 'Curva B — 20ml por difusor' },
  { nome: 'Essência Hidrossolúvel (Difusor) — Capim-Limão', categoria: 'Fragrância Difusor', unidade: 'ml', quantidade_atual: 100, estoque_minimo: 50, observacoes: 'Curva C — 20ml por difusor' }
];

export default async function handler(req, res) {
  applySecureCors(req, res, 'GET, POST, PATCH, DELETE, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const token = extractSessionToken(req);
  if (!verifySessionToken(token)) {
    return res.status(401).json({
      success: false,
      error: 'Acesso restrito. Faça login como administrador para gerenciar o estoque.'
    });
  }

  const databaseUrl = process.env.DATABASE_URL ||
                      process.env.POSTGRES_URL ||
                      process.env.STORAGE_URL ||
                      process.env.NEON_DATABASE_URL;

  if (!databaseUrl) {
    return res.status(500).json({
      success: false,
      error: 'Configuração de banco de dados indisponível no servidor.'
    });
  }

  const sql = neon(databaseUrl);

  try {
    if (!estoqueSchemaReady) {
      await sql`
        CREATE TABLE IF NOT EXISTS estoque_insumos (
          id SERIAL PRIMARY KEY,
          nome VARCHAR(180) UNIQUE NOT NULL,
          categoria VARCHAR(60) DEFAULT 'Geral',
          unidade VARCHAR(20) DEFAULT 'un',
          quantidade_atual NUMERIC(12, 2) NOT NULL DEFAULT 0,
          estoque_minimo NUMERIC(12, 2) NOT NULL DEFAULT 5,
          observacoes VARCHAR(300),
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `;
      estoqueSchemaReady = true;
    }

    // GET: lista insumos (e popula seed inicial se a tabela estiver vazia)
    if (req.method === 'GET') {
      const countRows = await sql`SELECT COUNT(*)::int AS total FROM estoque_insumos;`;
      if ((countRows[0]?.total || 0) === 0) {
        for (const item of DEFAULT_INSUMOS) {
          await sql`
            INSERT INTO estoque_insumos (nome, categoria, unidade, quantidade_atual, estoque_minimo, observacoes)
            VALUES (${item.nome}, ${item.categoria}, ${item.unidade}, ${item.quantidade_atual}, ${item.estoque_minimo}, ${item.observacoes})
            ON CONFLICT (nome) DO NOTHING;
          `;
        }
      }

      const itens = await sql`
        SELECT
          id,
          nome,
          categoria,
          unidade,
          quantidade_atual::numeric AS quantidade_atual,
          estoque_minimo::numeric AS estoque_minimo,
          observacoes,
          updated_at,
          (estoque_minimo > 0 AND quantidade_atual <= estoque_minimo) AS em_alerta,
          (estoque_minimo > 0 AND quantidade_atual <= 0) AS zerado
        FROM estoque_insumos
        ORDER BY (estoque_minimo > 0 AND quantidade_atual <= estoque_minimo) DESC, categoria ASC, nome ASC;
      `;

      const emAlerta = itens.filter(i => i.em_alerta).length;
      const zerados = itens.filter(i => i.zerado).length;

      return res.status(200).json({
        success: true,
        resumo: {
          total_itens: itens.length,
          em_alerta: emAlerta,
          zerados
        },
        itens
      });
    }

    // POST: criar ou atualizar insumo completo
    if (req.method === 'POST') {
      const { nome, categoria = 'Geral', unidade = 'un', quantidade_atual = 0, estoque_minimo = 5, observacoes = '' } = req.body || {};
      if (!nome || !String(nome).trim()) {
        return res.status(400).json({ success: false, error: 'Nome do insumo é obrigatório.' });
      }

      const qtd = Math.max(0, Number.isFinite(parseFloat(quantidade_atual)) ? parseFloat(quantidade_atual) : 0);
      const min = Math.max(0, Number.isFinite(parseFloat(estoque_minimo)) ? parseFloat(estoque_minimo) : 5);

      const saved = await sql`
        INSERT INTO estoque_insumos (nome, categoria, unidade, quantidade_atual, estoque_minimo, observacoes, updated_at)
        VALUES (
          ${String(nome).trim().slice(0, 180)},
          ${String(categoria).trim().slice(0, 60)},
          ${String(unidade).trim().slice(0, 20)},
          ${qtd},
          ${min},
          ${observacoes ? String(observacoes).trim().slice(0, 300) : null},
          CURRENT_TIMESTAMP
        )
        ON CONFLICT (nome) DO UPDATE SET
          categoria = EXCLUDED.categoria,
          unidade = EXCLUDED.unidade,
          quantidade_atual = EXCLUDED.quantidade_atual,
          estoque_minimo = EXCLUDED.estoque_minimo,
          observacoes = EXCLUDED.observacoes,
          updated_at = CURRENT_TIMESTAMP
        RETURNING *;
      `;

      return res.status(201).json({ success: true, item: saved[0] });
    }

    // PATCH: ajuste rápido (delta +/- ou definição direta de quantidade/mínimo)
    if (req.method === 'PATCH') {
      const { id, delta, quantidade_atual, estoque_minimo, observacoes } = req.body || {};
      const itemId = parseInt(id, 10);
      if (!Number.isFinite(itemId)) {
        return res.status(400).json({ success: false, error: 'ID válido do insumo é obrigatório.' });
      }

      if (delta !== undefined && Number.isFinite(parseFloat(delta))) {
        const deltaNum = parseFloat(delta);
        const updated = await sql`
          UPDATE estoque_insumos
          SET quantidade_atual = GREATEST(0, quantidade_atual + ${deltaNum}),
              updated_at = CURRENT_TIMESTAMP
          WHERE id = ${itemId}
          RETURNING *;
        `;
        if (updated.length === 0) {
          return res.status(404).json({ success: false, error: 'Insumo não encontrado.' });
        }
        return res.status(200).json({ success: true, item: updated[0] });
      }

      const qtd = quantidade_atual !== undefined && Number.isFinite(parseFloat(quantidade_atual))
        ? Math.max(0, parseFloat(quantidade_atual))
        : null;
      const min = estoque_minimo !== undefined && Number.isFinite(parseFloat(estoque_minimo))
        ? Math.max(0, parseFloat(estoque_minimo))
        : null;
      const obs = observacoes !== undefined ? String(observacoes).trim().slice(0, 300) : null;

      const updated = await sql`
        UPDATE estoque_insumos
        SET quantidade_atual = COALESCE(${qtd}, quantidade_atual),
            estoque_minimo = COALESCE(${min}, estoque_minimo),
            observacoes = COALESCE(${obs}, observacoes),
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ${itemId}
        RETURNING *;
      `;

      if (updated.length === 0) {
        return res.status(404).json({ success: false, error: 'Insumo não encontrado.' });
      }
      return res.status(200).json({ success: true, item: updated[0] });
    }

    // DELETE: remover insumo
    if (req.method === 'DELETE') {
      const itemId = parseInt(req.query?.id || req.body?.id, 10);
      if (!Number.isFinite(itemId)) {
        return res.status(400).json({ success: false, error: 'ID válido do insumo é obrigatório.' });
      }
      const removed = await sql`DELETE FROM estoque_insumos WHERE id = ${itemId} RETURNING id;`;
      if (removed.length === 0) {
        return res.status(404).json({ success: false, error: 'Insumo não encontrado.' });
      }
      return res.status(200).json({ success: true, id: itemId });
    }

    return res.status(405).json({ success: false, error: 'Método não permitido.' });
  } catch (err) {
    console.error('Erro na API estoque:', err);
    return res.status(500).json({ success: false, error: 'Erro interno ao processar estoque.' });
  }
}
