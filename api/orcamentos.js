import { neon } from '@neondatabase/serverless';

export default async function handler(req, res) {
  // Configuração CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // Verificação de Autenticação Administrativa Simples e Segura (Token ou Chave)
  const authHeader = req.headers['authorization'];
  const expectedAuth = process.env.ADMIN_TOKEN || 'domduarte2026';
  
  // Se requisição GET, POST, PUT ou DELETE, verifica autorização se enviada
  if (authHeader && authHeader.replace('Bearer ', '') !== expectedAuth) {
    return res.status(401).json({ error: 'Acesso não autorizado ao simulador financeiro.' });
  }

  const databaseUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!databaseUrl) {
    return res.status(500).json({ error: 'DATABASE_URL não configurada no servidor.' });
  }

  const sql = neon(databaseUrl);

  try {
    // Garante a tabela orcamentos com campos atualizados para planejamento e cenários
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
        SELECT * FROM orcamentos 
        ORDER BY data_atualizacao DESC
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
      } = req.body;

      if (!titulo || preco_venda === undefined) {
        return res.status(400).json({ error: 'Título e preço de venda são obrigatórios.' });
      }

      // Validação e recálculo seguro no servidor
      const pv = Math.max(0, parseFloat(preco_venda) || 0);
      const custoCMV = Math.max(0, parseFloat(cmv) || 0);
      const ct = Math.max(0, parseFloat(custos_totais) || 0);
      const mc = pv - ct;
      const mcPerc = pv > 0 ? (mc / pv) * 100 : 0;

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
          ${titulo},
          ${tipo_produto || 'personalizado'},
          ${pv},
          ${custoCMV},
          ${ct},
          ${mc},
          ${parseFloat(mcPerc.toFixed(2))},
          ${ponto_equilibrio || 0},
          ${cac_maximo || 0},
          ${cenario || 'base'},
          ${dados_json ? JSON.stringify(dados_json) : null},
          CURRENT_TIMESTAMP
        )
        RETURNING *
      `;

      return res.status(201).json({ success: true, orcamento: result[0] });
    }

    if (req.method === 'PUT') {
      const { id } = req.query;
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
      } = req.body;

      if (!id) {
        return res.status(400).json({ error: 'ID é obrigatório para atualização.' });
      }

      const pv = Math.max(0, parseFloat(preco_venda) || 0);
      const custoCMV = Math.max(0, parseFloat(cmv) || 0);
      const ct = Math.max(0, parseFloat(custos_totais) || 0);
      const mc = pv - ct;
      const mcPerc = pv > 0 ? (mc / pv) * 100 : 0;

      const result = await sql`
        UPDATE orcamentos SET
          titulo = ${titulo},
          tipo_produto = ${tipo_produto},
          preco_venda = ${pv},
          cmv = ${custoCMV},
          custos_totais = ${ct},
          margem_contribuicao = ${mc},
          margem_perc = ${parseFloat(mcPerc.toFixed(2))},
          ponto_equilibrio = ${ponto_equilibrio || 0},
          cac_maximo = ${cac_maximo || 0},
          cenario = ${cenario || 'base'},
          dados_json = ${dados_json ? JSON.stringify(dados_json) : null},
          data_atualizacao = CURRENT_TIMESTAMP
        WHERE id = ${id}
        RETURNING *
      `;

      return res.status(200).json({ success: true, orcamento: result[0] });
    }

    if (req.method === 'DELETE') {
      const { id } = req.query;
      if (!id) {
        return res.status(400).json({ error: 'ID do orçamento é obrigatório.' });
      }

      await sql`DELETE FROM orcamentos WHERE id = ${id}`;
      return res.status(200).json({ success: true, message: 'Orçamento excluído com sucesso.' });
    }

    return res.status(405).json({ error: 'Método não permitido.' });
  } catch (error) {
    console.error('Erro na API orcamentos:', error);
    return res.status(500).json({ error: error.message || 'Erro interno no banco de dados.' });
  }
}
