import { neon } from '@neondatabase/serverless';
import { verifySessionToken, extractSessionToken, applySecureCors } from './auth.js';

export default async function handler(req, res) {
  applySecureCors(req, res, 'GET, POST, OPTIONS');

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
      let clientes;
      if (search) {
        const queryTerm = `%${String(search).trim().slice(0, 100)}%`;
        clientes = await sql`
          SELECT * FROM clientes
          WHERE nome ILIKE ${queryTerm} OR whatsapp ILIKE ${queryTerm} OR bairro ILIKE ${queryTerm}
          ORDER BY created_at DESC;
        `;
      } else {
        clientes = await sql`
          SELECT * FROM clientes
          ORDER BY created_at DESC;
        `;
      }
      return res.status(200).json({ success: true, count: clientes.length, clientes });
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

  return res.status(405).json({ error: 'Método não permitido.' });
}
