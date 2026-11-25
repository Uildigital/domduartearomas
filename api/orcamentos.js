import { neon } from '@neondatabase/serverless';

export default async function handler(req, res) {
  // CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Admin-Key');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // Autenticação Administrativa Segura
  // Aceita header Authorization: Bearer <token> ou X-Admin-Key
  const authHeader = req.headers['authorization'];
  const customKey = req.headers['x-admin-key'];
  const token = authHeader ? authHeader.replace(/^Bearer\s+/i, '').trim() : (customKey ? String(customKey).trim() : '');
  const expectedAuth = process.env.ADMIN_TOKEN || 'domduarte2026';

  // Se for método modificador (POST, PUT, DELETE), exige autenticação válida
  if (['POST', 'PUT', 'DELETE'].includes(req.method)) {
    if (!token || token !== expectedAuth) {
      return res.status(401).json({ error: 'Acesso não autorizado. Chave administrativa inválida.' });
    }
  }

  const databaseUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!databaseUrl) {
    return res.status(500).json({ error: 'DATABASE_URL não configurada no servidor.' });
  }

  const sql = neon(databaseUrl);

  try {
    // Garante que a tabela orcamentos existe com campos estruturados
    await sql`
      CREATE TABLE IF NOT EXISTS orcamentos (
        id SERIAL PRIMARY KEY,
        titulo VARCHAR(255) NOT NULL,
        tipo_produto VARCHAR(50) NOT NULL,
        preco_venda NUMERIC(10, 2) NOT NULL,
        cmv NUMERIC(10, 2) NOT NULL,
        custos_totais NUMERIC(10, 2) NOT NULL,
        margem_contribuicao NUMERIC(10, 2) NOT NULL,
        margem_perc NUMERIC(5, 2) NOT NULL,
        ponto_equilibrio NUMERIC(10, 2) DEFAULT 0,
        cac_maximo NUMERIC(10, 2) DEFAULT 0,
        cenario VARCHAR(50) DEFAULT 'base',
        dados_json JSONB,
        data_criacao TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        data_atualizacao TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `;

    if (req.method === 'GET') {
      const orcamentos = await sql`
        SELECT 
          id,
          titulo,
          tipo_produto,
          preco_venda,
          cmv,
          custos_totais,
          margem_contribuicao,
          margem_perc,
          ponto_equilibrio,
          cac_maximo,
          cenario,
          dados_json,
          data_criacao,
          data_atualizacao
        FROM orcamentos 
        ORDER BY data_atualizacao DESC 
        LIMIT 50
      `;
      return res.status(200).json({ orcamentos });
    }

    if (req.method === 'POST') {
      const {
        titulo,
        tipo_produto,
        preco_venda,
        cmv,
        custos_totais,
        margem_contribuicao,
        margem_perc,
        ponto_equilibrio,
        cac_maximo,
        cenario,
        dados_json
      } = req.body || {};

      if (!titulo || typeof titulo !== 'string' || !titulo.trim()) {
        return res.status(400).json({ error: 'Título do orçamento é obrigatório.' });
      }

      // Validação estrita e recálculo dinâmico matemático no backend
      const pv = Math.max(0, parseFloat(preco_venda) || 0);
      const custoCMV = Math.max(0, parseFloat(cmv) || 0);
      const ct = Math.max(0, parseFloat(custos_totais) || 0);
      const mc = pv - ct;
      const mcPerc = pv > 0 ? (mc / pv) * 100 : 0;
      const pe = Math.max(0, parseFloat(ponto_equilibrio) || 0);
      const cacMax = Math.max(0, parseFloat(cac_maximo) || 0);
      const safeTitulo = titulo.trim().slice(0, 255);
      const safeTipo = (tipo_produto || 'personalizado').toString().slice(0, 50);
      const safeCenario = (cenario || 'base').toString().slice(0, 50);

      const result = await sql`
        INSERT INTO orcamentos (
          titulo,
          tipo_produto,
          preco_venda,
          cmv,
          custos_totais,
          margem_contribuicao,
          margem_perc,
          ponto_equilibrio,
          cac_maximo,
          cenario,
          dados_json,
          data_atualizacao
        ) VALUES (
          ${safeTitulo},
          ${safeTipo},
          ${pv},
          ${custoCMV},
          ${ct},
          ${mc},
          ${parseFloat(mcPerc.toFixed(2))},
          ${pe},
          ${cacMax},
          ${safeCenario},
          ${dados_json ? JSON.stringify(dados_json) : null},
          CURRENT_TIMESTAMP
        )
        RETURNING *
      `;

      return res.status(201).json({ success: true, orcamento: result[0] });
    }

    if (req.method === 'PUT') {
      const { id } = req.query;
      if (!id || isNaN(parseInt(id, 10))) {
        return res.status(400).json({ error: 'ID válido é obrigatório para atualização.' });
      }

      const {
        titulo,
        tipo_produto,
        preco_venda,
        cmv,
        custos_totais,
        ponto_equilibrio,
        cac_maximo,
        cenario,
        dados_json
      } = req.body || {};

      const pv = Math.max(0, parseFloat(preco_venda) || 0);
      const custoCMV = Math.max(0, parseFloat(cmv) || 0);
      const ct = Math.max(0, parseFloat(custos_totais) || 0);
      const mc = pv - ct;
      const mcPerc = pv > 0 ? (mc / pv) * 100 : 0;

      const result = await sql`
        UPDATE orcamentos SET
          titulo = COALESCE(${titulo ? String(titulo).trim().slice(0, 255) : null}, titulo),
          tipo_produto = COALESCE(${tipo_produto ? String(tipo_produto).slice(0, 50) : null}, tipo_produto),
          preco_venda = ${pv},
          cmv = ${custoCMV},
          custos_totais = ${ct},
          margem_contribuicao = ${mc},
          margem_perc = ${parseFloat(mcPerc.toFixed(2))},
          ponto_equilibrio = ${Math.max(0, parseFloat(ponto_equilibrio) || 0)},
          cac_maximo = ${Math.max(0, parseFloat(cac_maximo) || 0)},
          cenario = COALESCE(${cenario ? String(cenario).slice(0, 50) : null}, cenario),
          dados_json = COALESCE(${dados_json ? JSON.stringify(dados_json) : null}, dados_json),
          data_atualizacao = CURRENT_TIMESTAMP
        WHERE id = ${parseInt(id, 10)}
        RETURNING *
      `;

      if (result.length === 0) {
        return res.status(404).json({ error: 'Orçamento não encontrado.' });
      }

      return res.status(200).json({ success: true, orcamento: result[0] });
    }

    if (req.method === 'DELETE') {
      const { id } = req.query;
      if (!id || isNaN(parseInt(id, 10))) {
        return res.status(400).json({ error: 'ID válido do orçamento é obrigatório.' });
      }

      const result = await sql`DELETE FROM orcamentos WHERE id = ${parseInt(id, 10)} RETURNING id`;
      if (result.length === 0) {
        return res.status(404).json({ error: 'Orçamento não encontrado ou já excluído.' });
      }
      return res.status(200).json({ success: true, message: 'Orçamento excluído com sucesso.' });
    }

    return res.status(405).json({ error: 'Método não permitido.' });
  } catch (error) {
    console.error('Erro na API orcamentos:', error);
    return res.status(500).json({ error: error.message || 'Erro interno no banco de dados.' });
  }
}
