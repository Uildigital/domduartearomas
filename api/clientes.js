import { neon } from '@neondatabase/serverless';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Credentials', true);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,POST,PUT,DELETE');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
  );

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const databaseUrl = process.env.DATABASE_URL || 
                      process.env.POSTGRES_URL || 
                      process.env.STORAGE_URL || 
                      process.env.NEON_DATABASE_URL;

  if (!databaseUrl) {
    return res.status(500).json({ 
      success: false, 
      error: 'Variável de conexão DATABASE_URL não encontrada no ambiente da Vercel. Configure DATABASE_URL em Settings > Environment Variables.' 
    });
  }

  const sql = neon(databaseUrl);

  if (req.method === 'GET') {
    try {
      const { search } = req.query;
      let clientes;
      if (search) {
        const queryTerm = `%${search}%`;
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
      return res.status(500).json({ success: false, error: err.message });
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
          ${nome}, ${whatsapp}, ${email || null}, ${bairro || null}, ${cidade || 'Jaboatão dos Guararapes'},
          ${aniversario ? aniversario : null}, ${aromas_favoritos || null}, ${observacoes || null}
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
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  return res.status(405).json({ error: 'Método não permitido.' });
}
