import { neon } from '@neondatabase/serverless';
import { verifySessionToken, extractSessionToken, applySecureCors } from './auth.js';

export default async function handler(req, res) {
  applySecureCors(req, res, 'GET, POST, DELETE, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // Proteção LGPD obrigatória: somente administradores autenticados podem ler ou gravar dados de clientes
  const token = extractSessionToken(req);
  if (!verifySessionToken(token)) {
    return res.status(401).json({
      success: false,
      error: 'Acesso restrito. Faça login como administrador para acessar os dados de clientes.'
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

  if (req.method === 'GET') {
    try {
      const { search } = req.query;
      const queryTerm = search ? `%${String(search).trim().slice(0, 100)}%` : null;

      // Consulta enriquecida com histórico real de pedidos pagos (para rotina de recompra 35+ dias)
      const clientes = await sql`
        WITH pedidos_por_cliente AS (
          SELECT
            regexp_replace(COALESCE(cliente_whatsapp, ''), '\\D', '', 'g') AS wpp_digits,
            COUNT(*)::int AS total_pedidos_pagos,
            COALESCE(SUM(GREATEST(0, COALESCE(valor_pago, valor_total, 0) - COALESCE(valor_reembolsado, 0))), 0)::numeric AS total_gasto,
            MAX(COALESCE(pago_em, created_at)) AS ultima_compra_em
          FROM pedidos
          WHERE is_teste = FALSE
            AND status_financeiro IN ('pago', 'reembolsado_parcial')
            AND cliente_whatsapp IS NOT NULL
            AND cliente_whatsapp != ''
          GROUP BY regexp_replace(COALESCE(cliente_whatsapp, ''), '\\D', '', 'g')
        )
        SELECT
          c.*,
          COALESCE(p.total_pedidos_pagos, 0)::int AS total_pedidos_pagos,
          COALESCE(p.total_gasto, 0)::numeric AS total_gasto,
          p.ultima_compra_em,
          CASE
            WHEN p.ultima_compra_em IS NOT NULL THEN FLOOR(EXTRACT(EPOCH FROM (NOW() - p.ultima_compra_em)) / 86400)::int
            WHEN c.created_at IS NOT NULL THEN FLOOR(EXTRACT(EPOCH FROM (NOW() - c.created_at)) / 86400)::int
            ELSE 0
          END AS dias_sem_compra
        FROM clientes c
        LEFT JOIN pedidos_por_cliente p
          ON RIGHT(regexp_replace(COALESCE(c.whatsapp, ''), '\\D', '', 'g'), 10) = RIGHT(p.wpp_digits, 10)
          AND LENGTH(regexp_replace(COALESCE(c.whatsapp, ''), '\\D', '', 'g')) >= 8
        WHERE (${queryTerm}::text IS NULL
          OR c.nome ILIKE ${queryTerm}
          OR c.whatsapp ILIKE ${queryTerm}
          OR c.bairro ILIKE ${queryTerm}
          OR c.aromas_favoritos ILIKE ${queryTerm})
        ORDER BY COALESCE(p.ultima_compra_em, c.created_at) DESC;
      `;

      const prontosRecompra = clientes.filter(c => Number(c.dias_sem_compra || 0) >= 35).length;
      return res.status(200).json({
        success: true,
        count: clientes.length,
        prontos_recompra: prontosRecompra,
        clientes
      });
    } catch (err) {
      console.error('Erro ao consultar clientes:', err);
      return res.status(500).json({ success: false, error: 'Erro interno ao consultar clientes.' });
    }
  }

  if (req.method === 'POST') {
    try {
      const { nome, whatsapp, email, bairro, cidade, aniversario, aromas_favoritos, observacoes } = req.body || {};

      if (!nome || !whatsapp) {
        return res.status(400).json({ success: false, error: 'Nome e WhatsApp são obrigatórios.' });
      }

      // Upsert por WhatsApp para atualizar caso já exista
      const resCliente = await sql`
        INSERT INTO clientes (
          nome, whatsapp, email, bairro, cidade, aniversario, aromas_favoritos, observacoes
        ) VALUES (
          ${String(nome).trim().slice(0, 160)},
          ${String(whatsapp).trim().slice(0, 40)},
          ${email ? String(email).trim().slice(0, 160) : null},
          ${bairro ? String(bairro).trim().slice(0, 100) : null},
          ${cidade ? String(cidade).trim().slice(0, 100) : 'Jaboatão dos Guararapes'},
          ${aniversario ? aniversario : null},
          ${aromas_favoritos ? String(aromas_favoritos).trim().slice(0, 200) : null},
          ${observacoes ? String(observacoes).trim().slice(0, 500) : null}
        )
        ON CONFLICT (whatsapp) DO UPDATE SET
          nome = EXCLUDED.nome,
          email = COALESCE(EXCLUDED.email, clientes.email),
          bairro = COALESCE(EXCLUDED.bairro, clientes.bairro),
          cidade = COALESCE(EXCLUDED.cidade, clientes.cidade),
          aniversario = COALESCE(EXCLUDED.aniversario, clientes.aniversario),
          aromas_favoritos = COALESCE(EXCLUDED.aromas_favoritos, clientes.aromas_favoritos),
          observacoes = COALESCE(EXCLUDED.observacoes, clientes.observacoes)
        RETURNING *;
      `;

      return res.status(201).json({ success: true, cliente: resCliente[0] });
    } catch (err) {
      console.error('Erro ao salvar cliente:', err);
      return res.status(500).json({ success: false, error: 'Erro interno ao salvar cliente.' });
    }
  }

  if (req.method === 'DELETE') {
    try {
      const id = parseInt(req.query?.id || req.body?.id, 10);
      if (!Number.isFinite(id)) {
        return res.status(400).json({ success: false, error: 'ID válido do cliente é obrigatório.' });
      }
      const removed = await sql`DELETE FROM clientes WHERE id = ${id} RETURNING id;`;
      if (removed.length === 0) {
        return res.status(404).json({ success: false, error: 'Cliente não encontrado.' });
      }
      return res.status(200).json({ success: true, id });
    } catch (err) {
      console.error('Erro ao excluir cliente:', err);
      return res.status(500).json({ success: false, error: 'Erro interno ao excluir cliente.' });
    }
  }

  return res.status(405).json({ error: 'Método não permitido.' });
}
