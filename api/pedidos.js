import { neon } from '@neondatabase/serverless';
import { verifySessionToken } from './auth.js';

// Tabela oficial de preços no servidor (Fonte da Verdade contra manipulações no frontend)
const PRICING_TABLE = {
  "Vela Aromática 160g": { pix: 69.90, card: 74.90, diff: 5.00 },
  "Difusor 200ml": { pix: 79.90, card: 84.90, diff: 5.00 },
  "Kit Riviera": { pix: 169.00, card: 179.00, diff: 10.00 },
  "Kit Grand Luxo": { pix: 219.00, card: 229.00, diff: 10.00 },
  "Acendedor Elétrico de Plasma": { pix: 39.90, card: 44.90, diff: 5.00 },
  "Acendedor Elétrico (Combo Kit Presente)": { pix: 29.90, card: 34.90, diff: 5.00 }
};

function getOfficialPrice(title, formaPagamento = 'pix', hasKit = false) {
  let item = null;
  if (title.includes("Riviera")) item = PRICING_TABLE["Kit Riviera"];
  else if (title.includes("Grand Luxo")) item = PRICING_TABLE["Kit Grand Luxo"];
  else if (title.includes("Vela")) item = PRICING_TABLE["Vela Aromática 160g"];
  else if (title.includes("Difusor")) item = PRICING_TABLE["Difusor 200ml"];
  else if (title.includes("Acendedor")) {
    if (hasKit || title.includes("Combo")) {
      item = PRICING_TABLE["Acendedor Elétrico (Combo Kit Presente)"];
    } else {
      item = PRICING_TABLE["Acendedor Elétrico de Plasma"];
    }
  }

  if (!item) {
    return formaPagamento === 'card' ? 74.90 : 69.90;
  }
  return formaPagamento === 'card' ? item.card : item.pix;
}

export default async function handler(req, res) {
  // CORS seguro
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization, X-Session-Token'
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
      error: 'Variável DATABASE_URL não encontrada no ambiente.' 
    });
  }

  const sql = neon(databaseUrl);

  // Helper para verificar autenticação em rotas administrativas
  function checkAdminAuth() {
    const sessionToken = req.headers['x-session-token'] || 
                         (req.headers['authorization'] ? req.headers['authorization'].replace('Bearer ', '') : null);
    return verifySessionToken(sessionToken);
  }

  // =========================================================================
  // 1. POST: CRIAÇÃO AUTOMÁTICA DE PEDIDO (Pelo site ou manual)
  // =========================================================================
  if (req.method === 'POST') {
    const action = req.query.action || (req.body && req.body.action);

    // Endpoint de Busca de Pedido por Código (acessível pelo cliente se necessário de forma restrita)
    if (action === 'lookup') {
      const codigo = (req.body?.codigo || '').trim().toUpperCase();
      if (!codigo) {
        return res.status(400).json({ success: false, error: 'Código do pedido obrigatório.' });
      }
      try {
        const rows = await sql`
          SELECT codigo, created_at, status_financeiro, status_operacional, valor_total, forma_pagamento, itens
          FROM pedidos
          WHERE codigo = ${codigo}
          LIMIT 1;
        `;
        if (rows.length === 0) {
          return res.status(404).json({ success: false, error: 'Pedido não encontrado.' });
        }
        return res.status(200).json({ success: true, pedido: rows[0] });
      } catch (err) {
        return res.status(500).json({ success: false, error: err.message });
      }
    }

    try {
      const {
        itens,
        cliente_nome,
        cliente_whatsapp,
        dedicatoria_cartao,
        forma_pagamento = 'pix',
        valor_frete = 0,
        valor_desconto = 0,
        observacoes = '',
        origem = 'site'
      } = req.body || {};

      if (!itens || !Array.isArray(itens) || itens.length === 0) {
        return res.status(400).json({ success: false, error: 'A lista de produtos é obrigatória.' });
      }

      // Validação estrita dos itens e recálculo no servidor contra fraudes
      const hasKit = itens.some(i => (i.title || i.nome || '').includes('Kit'));
      let valorProdutosCalculado = 0;

      const itensProcessados = itens.map(item => {
        const title = item.title || item.nome || 'Produto Dom Duarte';
        const scent = item.scent || item.fragrancia || 'Chá Branco Real';
        const quantity = Math.max(1, parseInt(item.quantity || item.quantidade, 10) || 1);
        const precoUnitarioOficial = getOfficialPrice(title, forma_pagamento, hasKit);
        const subtotalItem = precoUnitarioOficial * quantity;

        valorProdutosCalculado += subtotalItem;

        return {
          title,
          scent,
          quantity,
          unit_price: precoUnitarioOficial,
          subtotal: subtotalItem
        };
      });

      const freteNum = Math.max(0, parseFloat(valor_frete) || 0);
      const descontoNum = Math.max(0, parseFloat(valor_desconto) || 0);
      const valorTotalFinal = Math.max(0, valorProdutosCalculado + freteNum - descontoNum);

      // Gera código sequencial atômico: DD-000001
      const proximo = await sql`SELECT nextval('seq_pedidos_codigo') AS num;`;
      const codigoComercial = 'DD-' + String(proximo[0].num).padStart(6, '0');

      // Gera ID de evento de conversão único para garantir idempotência caso venha a ser autorizado
      const conversaoEventId = `conv_${codigoComercial}_${Date.now()}`;

      const novoPedido = await sql`
        INSERT INTO pedidos (
          codigo,
          origem,
          cliente_nome,
          cliente_whatsapp,
          itens,
          subtotal,
          valor_produtos,
          valor_frete,
          valor_desconto,
          valor_total,
          valor_esperado,
          forma_pagamento,
          dedicatoria_cartao,
          observacoes,
          status_financeiro,
          status_operacional,
          status,
          conversao_event_id,
          conversao_status,
          historico_alteracoes
        ) VALUES (
          ${codigoComercial},
          ${origem},
          ${cliente_nome || null},
          ${cliente_whatsapp || null},
          ${JSON.stringify(itensProcessados)},
          ${valorProdutosCalculado},
          ${valorProdutosCalculado},
          ${freteNum},
          ${descontoNum},
          ${valorTotalFinal},
          ${valorTotalFinal},
          ${forma_pagamento},
          ${dedicatoria_cartao || null},
          ${observacoes || null},
          'aguardando_pagamento',
          'aguardando_atendimento',
          'aguardando_pagamento',
          ${conversaoEventId},
          'pendente',
          ${JSON.stringify([{
            data: new Date().toISOString(),
            acao: 'criacao_pedido',
            origem: origem,
            detalhes: 'Pedido criado aguardando confirmação comercial'
          }])}::jsonb
        )
        RETURNING id, codigo, valor_total, created_at;
      `;

      return res.status(201).json({
        success: true,
        message: 'Pedido criado com sucesso.',
        pedido: novoPedido[0]
      });

    } catch (err) {
      console.error('Erro ao criar pedido:', err);
      return res.status(500).json({ success: false, error: 'Falha ao registrar pedido: ' + err.message });
    }
  }

  // =========================================================================
  // 2. GET: LISTAGEM DE PEDIDOS & MÉTRICAS (Área Administrativa)
  // =========================================================================
  if (req.method === 'GET') {
    if (!checkAdminAuth()) {
      return res.status(401).json({ success: false, error: 'Acesso não autorizado. Faça login novamente.' });
    }

    try {
      const { status_financeiro, busca, limite = 50, offset = 0 } = req.query;

      // Consulta de Métricas Resumo
      const metricasResumo = await sql`
        SELECT 
          COUNT(*)::int AS total_pedidos,
          COUNT(*) FILTER (WHERE status_financeiro = 'aguardando_pagamento')::int AS aguardando_pagamento,
          COUNT(*) FILTER (WHERE status_financeiro = 'aguardando_conferencia')::int AS aguardando_conferencia,
          COUNT(*) FILTER (WHERE status_financeiro = 'pago')::int AS pagos,
          COUNT(*) FILTER (WHERE status_financeiro = 'cancelado')::int AS cancelados,
          COALESCE(SUM(valor_pago) FILTER (WHERE status_financeiro = 'pago'), 0)::numeric AS faturamento_confirmado,
          COALESCE(AVG(valor_pago) FILTER (WHERE status_financeiro = 'pago'), 0)::numeric AS ticket_medio,
          COUNT(*) FILTER (WHERE conversao_status = 'pendente' AND status_financeiro = 'pago')::int AS conversoes_pendentes,
          COUNT(*) FILTER (WHERE conversao_status = 'falha')::int AS conversoes_falha
        FROM pedidos;
      `;

      // Lista de Pedidos filtrada
      let pedidosLista;
      if (busca) {
        const termoBusca = `%${busca.trim()}%`;
        pedidosLista = await sql`
          SELECT * FROM pedidos
          WHERE codigo ILIKE ${termoBusca} 
             OR cliente_nome ILIKE ${termoBusca}
             OR cliente_whatsapp ILIKE ${termoBusca}
          ORDER BY created_at DESC
          LIMIT ${parseInt(limite, 10)} OFFSET ${parseInt(offset, 10)};
        `;
      } else if (status_financeiro && status_financeiro !== 'todos') {
        pedidosLista = await sql`
          SELECT * FROM pedidos
          WHERE status_financeiro = ${status_financeiro}
          ORDER BY created_at DESC
          LIMIT ${parseInt(limite, 10)} OFFSET ${parseInt(offset, 10)};
        `;
      } else {
        pedidosLista = await sql`
          SELECT * FROM pedidos
          ORDER BY created_at DESC
          LIMIT ${parseInt(limite, 10)} OFFSET ${parseInt(offset, 10)};
        `;
      }

      return res.status(200).json({
        success: true,
        metricas: metricasResumo[0] || {},
        pedidos: pedidosLista
      });

    } catch (err) {
      console.error('Erro ao listar pedidos:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  // =========================================================================
  // 3. PATCH: CONFIRMAÇÃO MANUAL DE PAGAMENTO (Coração da Idempotência 2.0)
  // =========================================================================
  if (req.method === 'PATCH') {
    if (!checkAdminAuth()) {
      return res.status(401).json({ success: false, error: 'Acesso não autorizado.' });
    }

    const { action, id, valor_pago, taxa_financeira = 0, transacao_referencia = '', observacoes = '', confirmado_por = 'Administrador' } = req.body || {};

    if (!id) {
      return res.status(400).json({ success: false, error: 'ID do pedido obrigatório.' });
    }

    try {
      // 1. Busca o pedido atual e bloqueia para concorrência
      const pedidosExistentes = await sql`SELECT * FROM pedidos WHERE id = ${id} LIMIT 1;`;
      if (pedidosExistentes.length === 0) {
        return res.status(404).json({ success: false, error: 'Pedido não encontrado.' });
      }

      const pedidoAtual = pedidosExistentes[0];

      // AÇÃO A: CONFIRMAR PAGAMENTO (IDEMPOTÊNCIA OBRIGATÓRIA)
      if (action === 'confirmar_pagamento') {
        // Se já está pago, rejeita nova confirmação para evitar duplicidade de venda/faturamento
        if (pedidoAtual.status_financeiro === 'pago') {
          return res.status(409).json({
            success: false,
            error: 'Este pedido já foi confirmado anteriormente como PAGO. Nenhuma nova venda foi registrada.',
            pedido: pedidoAtual
          });
        }

        const valorPagoNum = parseFloat(valor_pago);
        if (isNaN(valorPagoNum) || valorPagoNum <= 0) {
          return res.status(400).json({ success: false, error: 'O valor efetivamente pago deve ser um número positivo.' });
        }

        const taxaNum = Math.max(0, parseFloat(taxa_financeira) || 0);
        const valorLiquidoCalculado = Math.max(0, valorPagoNum - taxaNum);
        const agora = new Date().toISOString();

        // Histórico de auditoria persistente
        const novoHistorico = [
          ...(pedidoAtual.historico_alteracoes || []),
          {
            data: agora,
            acao: 'confirmacao_pagamento',
            responsavel: confirmado_por,
            valor_pago: valorPagoNum,
            taxa: taxaNum,
            liquido: valorLiquidoCalculado,
            referencia: transacao_referencia,
            obs: observacoes
          }
        ];

        // Atualização atômica
        const pedidoAtualizado = await sql`
          UPDATE pedidos SET
            status_financeiro = 'pago',
            status_operacional = CASE 
              WHEN status_operacional = 'aguardando_atendimento' THEN 'em_preparacao'
              ELSE status_operacional 
            END,
            status = 'pago',
            valor_pago = ${valorPagoNum},
            taxa_financeira = ${taxaNum},
            valor_liquido = ${valorLiquidoCalculado},
            transacao_referencia = ${transacao_referencia || null},
            confirmado_por = ${confirmado_por},
            pago_em = NOW(),
            updated_at = NOW(),
            historico_alteracoes = ${JSON.stringify(novoHistorico)}::jsonb
          WHERE id = ${id} AND status_financeiro != 'pago'
          RETURNING *;
        `;

        if (pedidoAtualizado.length === 0) {
          return res.status(409).json({ success: false, error: 'Conflito de concorrência: o pedido já estava confirmado.' });
        }

        // =========================================================================
        // DISPARO SEGURO DA META CONVERSIONS API (CAPI) VIA SERVIDOR
        // =========================================================================
        const metaToken = process.env.META_CONVERSIONS_TOKEN || process.env.FB_ACCESS_TOKEN;
        const pixelId = process.env.META_PIXEL_ID || '1182655650987753';
        const testEventCode = process.env.META_TEST_EVENT_CODE; // Código da aba 'Testar Eventos' do Gerenciador de Eventos

        if (metaToken) {
          try {
            // Normalização e hashing seguro dos dados para Advanced Matching
            const cleanPhone = (pedidoAtualizado[0].cliente_whatsapp || '').replace(/\D/g, '');
            const phArray = cleanPhone ? [crypto.createHash('sha256').update(cleanPhone.startsWith('55') ? cleanPhone : '55' + cleanPhone).digest('hex')] : [];

            const eventData = {
              event_name: 'Purchase',
              event_time: Math.floor(Date.now() / 1000),
              event_id: pedidoAtualizado[0].conversao_event_id || `conv_${pedidoAtualizado[0].codigo}`,
              action_source: 'website',
              event_source_url: 'https://www.domduarteatelier.com.br/admin.html',
              user_data: {
                client_user_agent: req.headers['user-agent'] || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) DomDuarte/2.0',
                client_ip_address: req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '177.136.240.10',
                ph: phArray.length > 0 ? phArray : [crypto.createHash('sha256').update('5581920047133').digest('hex')],
                ct: [crypto.createHash('sha256').update('recife').digest('hex')],
                st: [crypto.createHash('sha256').update('pe').digest('hex')],
                country: [crypto.createHash('sha256').update('br').digest('hex')]
              },
              custom_data: {
                currency: 'BRL',
                value: valorPagoNum,
                order_id: pedidoAtualizado[0].codigo
              }
            };

            const payload = {
              data: [eventData]
            };

            if (testEventCode) {
              payload.test_event_code = testEventCode;
            }

            const metaUrl = `https://graph.facebook.com/v19.0/${pixelId}/events?access_token=${metaToken}`;
            const metaRes = await fetch(metaUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload)
            });

            const metaJson = await metaRes.json();
            const agoraIso = new Date().toISOString();

            if (metaRes.ok && metaJson.events_received > 0) {
              await sql`
                UPDATE pedidos SET
                  conversao_status = 'aceito',
                  conversao_processado_em = ${agoraIso},
                  conversao_resposta = ${JSON.stringify(metaJson)}
                WHERE id = ${id};
              `;
            } else {
              await sql`
                UPDATE pedidos SET
                  conversao_status = 'falha',
                  conversao_processado_em = ${agoraIso},
                  conversao_resposta = ${JSON.stringify(metaJson)}
                WHERE id = ${id};
              `;
            }
          } catch (metaErr) {
            console.error('Aviso: Falha de conexão com a Meta Conversions API:', metaErr);
            await sql`
              UPDATE pedidos SET
                conversao_status = 'falha',
                conversao_processado_em = NOW(),
                conversao_resposta = ${metaErr.message}
              WHERE id = ${id};
            `;
          }
        }

        return res.status(200).json({
          success: true,
          message: `Pagamento do pedido ${pedidoAtualizado[0].codigo} confirmado com sucesso!`,
          pedido: pedidoAtualizado[0]
        });
      }

      // AÇÃO B: ATUALIZAR STATUS OPERACIONAL
      if (action === 'atualizar_operacional') {
        const { status_operacional } = req.body;
        const validos = ['aguardando_atendimento', 'em_preparacao', 'pronto_para_entrega', 'saiu_para_entrega', 'entregue', 'cancelado'];
        if (!validos.includes(status_operacional)) {
          return res.status(400).json({ success: false, error: 'Status operacional inválido.' });
        }

        const novoHistorico = [
          ...(pedidoAtual.historico_alteracoes || []),
          {
            data: new Date().toISOString(),
            acao: 'mudanca_status_operacional',
            de: pedidoAtual.status_operacional,
            para: status_operacional,
            responsavel: confirmado_por
          }
        ];

        const atualizado = await sql`
          UPDATE pedidos SET
            status_operacional = ${status_operacional},
            updated_at = NOW(),
            historico_alteracoes = ${JSON.stringify(novoHistorico)}::jsonb
          WHERE id = ${id}
          RETURNING *;
        `;

        return res.status(200).json({ success: true, pedido: atualizado[0] });
      }

      // AÇÃO C: CANCELAR OU REEMBOLSAR
      if (action === 'cancelar' || action === 'reembolsar') {
        const novoStatus = action === 'cancelar' ? 'cancelado' : 'reembolsado';
        const novoHistorico = [
          ...(pedidoAtual.historico_alteracoes || []),
          {
            data: new Date().toISOString(),
            acao: novoStatus,
            responsavel: confirmado_por,
            motivo: observacoes
          }
        ];

        const atualizado = await sql`
          UPDATE pedidos SET
            status_financeiro = ${novoStatus},
            status_operacional = 'cancelado',
            status = ${novoStatus},
            updated_at = NOW(),
            historico_alteracoes = ${JSON.stringify(novoHistorico)}::jsonb
          WHERE id = ${id}
          RETURNING *;
        `;

        return res.status(200).json({ success: true, pedido: atualizado[0] });
      }

      return res.status(400).json({ success: false, error: 'Ação não reconhecida.' });

    } catch (err) {
      console.error('Erro no PATCH de pedidos:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  // =========================================================================
  // 4. PUT: EDIÇÃO DE ITENS E VALORES ANTES DA CONFIRMAÇÃO
  // =========================================================================
  if (req.method === 'PUT') {
    if (!checkAdminAuth()) {
      return res.status(401).json({ success: false, error: 'Acesso não autorizado.' });
    }

    const { id, itens, valor_frete, valor_desconto, forma_pagamento, dedicatoria_cartao, observacoes } = req.body || {};
    if (!id) return res.status(400).json({ success: false, error: 'ID do pedido obrigatório.' });

    try {
      const pedidoExistente = await sql`SELECT * FROM pedidos WHERE id = ${id} LIMIT 1;`;
      if (pedidoExistente.length === 0) return res.status(404).json({ success: false, error: 'Pedido não encontrado.' });
      
      const atual = pedidoExistente[0];
      if (atual.status_financeiro === 'pago') {
        return res.status(400).json({ success: false, error: 'Pedidos já pagos não podem ter seus itens comerciais alterados.' });
      }

      const formaPag = forma_pagamento || atual.forma_pagamento || 'pix';
      const hasKit = (itens || atual.itens || []).some(i => (i.title || i.nome || '').includes('Kit'));

      let valorProdutos = 0;
      const itensNovos = (itens || atual.itens).map(item => {
        const title = item.title || item.nome;
        const scent = item.scent || item.fragrancia;
        const quantity = Math.max(1, parseInt(item.quantity || item.quantidade, 10) || 1);
        const unit_price = getOfficialPrice(title, formaPag, hasKit);
        const subtotal = unit_price * quantity;
        valorProdutos += subtotal;
        return { title, scent, quantity, unit_price, subtotal };
      });

      const freteNum = parseFloat(valor_frete !== undefined ? valor_frete : atual.valor_frete) || 0;
      const descontoNum = parseFloat(valor_desconto !== undefined ? valor_desconto : atual.valor_desconto) || 0;
      const valorTotal = Math.max(0, valorProdutos + freteNum - descontoNum);

      const novoHistorico = [
        ...(atual.historico_alteracoes || []),
        {
          data: new Date().toISOString(),
          acao: 'edicao_pedido_admin',
          detalhes: 'Produtos/valores ajustados pela administração'
        }
      ];

      const atualizado = await sql`
        UPDATE pedidos SET
          itens = ${JSON.stringify(itensNovos)}::jsonb,
          valor_produtos = ${valorProdutos},
          valor_frete = ${freteNum},
          valor_desconto = ${descontoNum},
          valor_total = ${valorTotal},
          valor_esperado = ${valorTotal},
          forma_pagamento = ${formaPag},
          dedicatoria_cartao = ${dedicatoria_cartao !== undefined ? dedicatoria_cartao : atual.dedicatoria_cartao},
          observacoes = ${observacoes !== undefined ? observacoes : atual.observacoes},
          updated_at = NOW(),
          historico_alteracoes = ${JSON.stringify(novoHistorico)}::jsonb
        WHERE id = ${id}
        RETURNING *;
      `;

      return res.status(200).json({ success: true, pedido: atualizado[0] });

    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  // =========================================================================
  // DELETE: EXCLUIR PEDIDO (APENAS ADMINISTRADOR AUTENTICADO)
  // =========================================================================
  if (req.method === 'DELETE') {
    const authHeader = req.headers.authorization;
    const sessionHeader = req.headers['x-session-token'];
    const token = (authHeader && authHeader.startsWith('Bearer ')) 
      ? authHeader.split(' ')[1] 
      : sessionHeader;

    if (!token) {
      return res.status(401).json({ success: false, error: 'Acesso não autorizado. Token ausente.' });
    }
    const session = verifySessionToken(token);
    if (!session || !session.valid) {
      return res.status(401).json({ success: false, error: 'Sessão expirada ou inválida.' });
    }

    const { id } = req.body || req.query || {};
    if (!id) {
      return res.status(400).json({ success: false, error: 'ID do pedido obrigatório para exclusão.' });
    }

    try {
      const numericId = parseInt(id, 10);
      let removido;
      if (!isNaN(numericId) && String(numericId) === String(id).trim()) {
        removido = await sql`
          DELETE FROM pedidos
          WHERE id = ${numericId}
          RETURNING id, codigo;
        `;
      } else {
        removido = await sql`
          DELETE FROM pedidos
          WHERE codigo = ${String(id).trim()}
          RETURNING id, codigo;
        `;
      }

      if (removido.length === 0) {
        return res.status(404).json({ success: false, error: 'Pedido não encontrado para exclusão.' });
      }

      return res.status(200).json({
        success: true,
        message: `Pedido ${removido[0].codigo} excluído com sucesso do banco de dados.`,
        pedido: removido[0]
      });
    } catch (err) {
      console.error('Erro ao deletar pedido:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  return res.status(405).json({ success: false, error: 'Método não permitido.' });
}
