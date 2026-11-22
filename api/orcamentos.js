import { neon } from '@neondatabase/serverless';

export default async function handler(req, res) {
  // CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const databaseUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!databaseUrl) {
    return res.status(500).json({ error: 'DATABASE_URL não configurada no servidor.' });
  }

  const sql = neon(databaseUrl);

  try {
    // Garante que a tabela exista
    await sql`
      CREATE TABLE IF NOT EXISTS orcamentos (
        id SERIAL PRIMARY KEY,
        titulo VARCHAR(255) NOT NULL,
        tipo_produto VARCHAR(50) NOT NULL,
        preco_venda NUMERIC(10, 2) NOT NULL,
        cmv NUMERIC(10, 2) NOT NULL,
        custos_totais NUMERIC(10, 2) NOT NULL,
        lucro_liquido NUMERIC(10, 2) NOT NULL,
        margem_perc NUMERIC(5, 2) NOT NULL,
        dados_json JSONB,
        data_criacao TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `;

    if (req.method === 'GET') {
      const orcamentos = await sql`
        SELECT * FROM orcamentos 
        ORDER BY data_criacao DESC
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
        lucro_liquido,
        margem_perc,
        dados_json
      } = req.body;

      if (!titulo || !preco_venda) {
        return res.status(400).json({ error: 'Título e preço de venda são obrigatórios.' });
      }

      const result = await sql`
        INSERT INTO orcamentos (
          titulo,
          tipo_produto,
          preco_venda,
          cmv,
          custos_totais,
          lucro_liquido,
          margem_perc,
          dados_json
        ) VALUES (
          ${titulo},
          ${tipo_produto || 'personalizado'},
          ${preco_venda},
          ${cmv || 0},
          ${custos_totais || 0},
          ${lucro_liquido || 0},
          ${margem_perc || 0},
          ${dados_json ? JSON.stringify(dados_json) : null}
        )
        RETURNING *
      `;

      return res.status(201).json({ success: true, orcamento: result[0] });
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
