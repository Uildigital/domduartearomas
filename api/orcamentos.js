import { neon } from '@neondatabase/serverless';
import { verifySessionToken } from './auth.js';

export default async function handler(req, res) {
  // CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Session-Token');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // Verificação de Autenticação Segura via Sessão Criptografada
  const authHeader = req.headers['authorization'] || '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim() || req.headers['x-session-token'] || '';

  // Para TODAS as operações de gravação (POST, PUT, DELETE) e consulta detalhada, exige sessão válida
  if (!verifySessionToken(token)) {
    return res.status(401).json({ error: 'Acesso restrito. Faça login como administrador para acessar os dados financeiros.' });
  }

  const databaseUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!databaseUrl) {
    return res.status(500).json({ error: 'DATABASE_URL não configurada no servidor.' });
  }

  const sql = neon(databaseUrl);

  try {
    // 1. Tabela de orçamentos e simulações completas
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

    // 2. Tabela de configurações globais persistentes (insumos mestre, parâmetros centrais, despesas e metas)
    await sql`
      CREATE TABLE IF NOT EXISTS config_financeira (
        id VARCHAR(50) PRIMARY KEY,
        dados JSONB NOT NULL,
        data_atualizacao TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `;

    const { type, id } = req.query;

    // Rota para manipulação de Configurações Globais Persistentes (Cadastro Mestre, Metas, Parâmetros)
    if (type === 'config') {
      if (req.method === 'GET') {
        const rows = await sql`SELECT dados, data_atualizacao FROM config_financeira WHERE id = 'global_settings'`;
        if (rows.length === 0) {
          return res.status(200).json({ config: null });
        }
        return res.status(200).json({ config: rows[0].dados, data_atualizacao: rows[0].data_atualizacao });
      }

      if (req.method === 'POST' || req.method === 'PUT') {
        const configData = req.body;
        if (!configData || typeof configData !== 'object') {
          return res.status(400).json({ error: 'Dados de configuração inválidos.' });
        }

        await sql`
          INSERT INTO config_financeira (id, dados, data_atualizacao)
          VALUES ('global_settings', ${JSON.stringify(configData)}, CURRENT_TIMESTAMP)
          ON CONFLICT (id) DO UPDATE
          SET dados = ${JSON.stringify(configData)}, data_atualizacao = CURRENT_TIMESTAMP
        `;

        return res.status(200).json({ success: true, message: 'Configurações globais salvas com sucesso.' });
      }
    }

    // Rotas de Simulações e Orçamentos
    if (req.method === 'GET') {
      if (id) {
        const item = await sql`SELECT * FROM orcamentos WHERE id = ${parseInt(id, 10)}`;
        if (item.length === 0) return res.status(404).json({ error: 'Orçamento não encontrado.' });
        return res.status(200).json({ orcamento: item[0] });
      }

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
        LIMIT 100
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

      // Validação numérica rigorosa (diferenciando 0 de nulo)
      const pv = Number.isFinite(parseFloat(preco_venda)) ? parseFloat(preco_venda) : 0;
      const custoCMV = Number.isFinite(parseFloat(cmv)) ? parseFloat(cmv) : 0;
      const ct = Number.isFinite(parseFloat(custos_totais)) ? parseFloat(custos_totais) : 0;
      const mc = pv - ct;
      const mcPerc = pv > 0 ? (mc / pv) * 100 : 0;
      const pe = Number.isFinite(parseFloat(ponto_equilibrio)) ? parseFloat(ponto_equilibrio) : 0;
      const cacMax = Number.isFinite(parseFloat(cac_maximo)) ? parseFloat(cac_maximo) : 0;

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

      const pv = Number.isFinite(parseFloat(preco_venda)) ? parseFloat(preco_venda) : 0;
      const custoCMV = Number.isFinite(parseFloat(cmv)) ? parseFloat(cmv) : 0;
      const ct = Number.isFinite(parseFloat(custos_totais)) ? parseFloat(custos_totais) : 0;
      const mc = pv - ct;
      const mcPerc = pv > 0 ? (mc / pv) * 100 : 0;
      const pe = Number.isFinite(parseFloat(ponto_equilibrio)) ? parseFloat(ponto_equilibrio) : 0;
      const cacMax = Number.isFinite(parseFloat(cac_maximo)) ? parseFloat(cac_maximo) : 0;

      const result = await sql`
        UPDATE orcamentos SET
          titulo = COALESCE(${titulo ? String(titulo).trim().slice(0, 255) : null}, titulo),
          tipo_produto = COALESCE(${tipo_produto ? String(tipo_produto).slice(0, 50) : null}, tipo_produto),
          preco_venda = ${pv},
          cmv = ${custoCMV},
          custos_totais = ${ct},
          margem_contribuicao = ${mc},
          margem_perc = ${parseFloat(mcPerc.toFixed(2))},
          ponto_equilibrio = ${pe},
          cac_maximo = ${cacMax},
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
