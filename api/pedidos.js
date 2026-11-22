import { neon } from '@neondatabase/serverless';

export default async function handler(req, res) {
  // Configuração de CORS para requisições seguras
  res.setHeader('Access-Control-Allow-Credentials', true);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
  );

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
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
      const pedidos = await sql`
        SELECT id, created_at, itens, subtotal, dedicatoria_cartao, status
        FROM pedidos
        ORDER BY created_at DESC
        LIMIT 20;
      `;
      return res.status(200).json({ success: true, count: pedidos.length, pedidos });
    } catch (err) {
      console.error('Erro ao buscar pedidos:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  if (req.method === 'POST') {
    try {
      const { itens, subtotal, dedicatoria_cartao, cliente_nome, cliente_whatsapp } = req.body || {};

      if (!itens || !Array.isArray(itens) || itens.length === 0) {
        return res.status(400).json({ success: false, error: 'A lista de itens é obrigatória.' });
      }

      const parsedSubtotal = parseFloat(subtotal) || 0;

      const resultado = await sql`
        INSERT INTO pedidos (
          cliente_nome,
          cliente_whatsapp,
          itens,
          subtotal,
          dedicatoria_cartao,
          status
        ) VALUES (
          ${cliente_nome || null},
          ${cliente_whatsapp || null},
          ${JSON.stringify(itens)},
          ${parsedSubtotal},
          ${dedicatoria_cartao || null},
          'iniciado_whatsapp'
        )
        RETURNING id, created_at;
      `;

      return res.status(201).json({
        success: true,
        message: 'Pedido registrado com sucesso no Neon Postgres!',
        pedidoId: resultado[0].id,
        created_at: resultado[0].created_at
      });
    } catch (err) {
      console.error('Erro ao registrar pedido:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  return res.status(405).json({ error: 'Método não permitido.' });
}
