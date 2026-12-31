import { neon } from '@neondatabase/serverless';
import { verifySessionToken, extractSessionToken, applySecureCors } from './auth.js';

let lojaSchemaReady = false;

export const DEFAULT_LOJA_CONFIG = {
  versao: '3.0.0',
  atualizado_em: '2026-12-24',
  produtos: [
    {
      id: 'vela_160g',
      chave: 'Vela Aromática 160g',
      nome: 'Vela Aromática 160g (Avulsa)',
      categoria: 'Avulso',
      preco_pix: 69.90,
      preco_cartao: 74.90,
      parcelas: 3,
      ativo: true,
      usa_vela: true,
      usa_difusor: false,
      estoque_por_aroma: {
        cha_branco: 0,
        bamboo: 0,
        lavanda: 0,
        vanilla: 0,
        capim_limao: 0
      }
    },
    {
      id: 'difusor_200ml',
      chave: 'Difusor 200ml',
      nome: 'Difusor de Ambientes 200ml (Avulso)',
      categoria: 'Avulso',
      preco_pix: 79.90,
      preco_cartao: 84.90,
      parcelas: 3,
      ativo: true,
      usa_vela: false,
      usa_difusor: true,
      estoque_por_aroma: {
        cha_branco: 0,
        bamboo: 0,
        lavanda: 0,
        vanilla: 0,
        capim_limao: 0
      }
    },
    {
      id: 'home_spray_115ml',
      chave: 'Home Spray 115ml',
      nome: 'Home Spray 115ml (Interno/Admin)',
      categoria: 'Avulso',
      preco_pix: 59.90,
      preco_cartao: 64.90,
      parcelas: 3,
      ativo: false,
      usa_vela: false,
      usa_difusor: false,
      estoque_por_aroma: {
        cha_branco: 0,
        bamboo: 0,
        lavanda: 0,
        vanilla: 0,
        capim_limao: 0
      }
    },
    {
      id: 'kit_essencial_vela',
      chave: 'Kit Essencial Vela',
      nome: 'Kit Essencial Vela (Sacola + Cartão)',
      categoria: 'Kit Presente',
      preco_pix: 81.90,
      preco_cartao: 86.90,
      parcelas: 3,
      ativo: true,
      usa_vela: true,
      usa_difusor: false
    },
    {
      id: 'kit_essencial_difusor',
      chave: 'Kit Essencial Difusor',
      nome: 'Kit Essencial Difusor (Sacola + Cartão)',
      categoria: 'Kit Presente',
      preco_pix: 91.90,
      preco_cartao: 96.90,
      parcelas: 3,
      ativo: true,
      usa_vela: false,
      usa_difusor: true
    },
    {
      id: 'kit_riviera',
      chave: 'Kit Riviera',
      nome: 'Kit Riviera (Vela + Difusor na Sacola)',
      categoria: 'Kit Presente',
      preco_pix: 169.00,
      preco_cartao: 179.00,
      parcelas: 3,
      ativo: true,
      usa_vela: true,
      usa_difusor: true
    },
    {
      id: 'kit_grand_luxo',
      chave: 'Kit Grand Luxo',
      nome: 'Kit Grand Luxo (Caixa Rígida Magnética)',
      categoria: 'Kit Presente',
      preco_pix: 219.00,
      preco_cartao: 229.00,
      parcelas: 3,
      ativo: true,
      usa_vela: true,
      usa_difusor: true
    },
    {
      id: 'acendedor_usb',
      chave: 'Acendedor Elétrico de Plasma',
      nome: 'Acendedor Elétrico de Plasma USB',
      categoria: 'Acessório',
      preco_pix: 39.90,
      preco_cartao: 44.90,
      parcelas: 3,
      ativo: true,
      usa_vela: false,
      usa_difusor: false,
      estoque_geral: 0
    }
  ],
  // Padrão de emergência neutro e seguro: estoque 0 até confirmação do banco Neon (loja_config)
  estoque_produtos_prontos: {
    velas: { cha_branco: 0, bamboo: 0, lavanda: 0, vanilla: 0, capim_limao: 0 },
    difusores: { cha_branco: 0, bamboo: 0, lavanda: 0, vanilla: 0, capim_limao: 0 },
    home_spray: { cha_branco: 0, bamboo: 0, lavanda: 0, vanilla: 0, capim_limao: 0 },
    acendedor: 0
  },
  estoque_minimo_produtos_prontos: {
    velas: { cha_branco: 4, bamboo: 3, lavanda: 2, vanilla: 2, capim_limao: 1 },
    difusores: { cha_branco: 4, bamboo: 3, lavanda: 2, vanilla: 2, capim_limao: 1 },
    home_spray: { cha_branco: 0, bamboo: 0, lavanda: 0, vanilla: 0, capim_limao: 0 },
    acendedor: 2
  },
  ofertas: {
    upsell_acendedor: {
      ativo: true,
      apenas_com_vela: true,
      preco_combo_pix: 29.90,
      preco_combo_cartao: 34.90,
      badge_kit: '✦ Condição Especial com seu Kit (Economize R$ 10)',
      badge_avulso: '✦ Complete seu Ritual de Presente',
      descricao_kit: 'Presente completo pronto para acender. Recarregável via USB.',
      descricao_avulso: 'Haste 360°, recarregável e à prova de vento.'
    },
    upsell_kit_essencial: {
      ativo: true,
      titulo: 'Vai presentear? Transforme em Kit Essencial (+R$ 12)',
      texto: 'Itens avulsos vão em embalagem simples de proteção (sem sacola de presente e sem cartão). Para receber pronto para presentear na sacola fosca translúcida com logo D, alça de couro, laço verde liso e cartão:',
      texto_botao: 'Transformar em Kit Essencial'
    },
    downsell: {
      ativo: true,
      exibir_sacola_vazia: true,
      exibir_ao_remover_kit: true,
      badge: '✦ Opção Presente Pronto abaixo de R$ 100',
      titulo: 'Prefere começar com um presente pronto mais acessível?',
      descricao: 'Leve o Kit Essencial Vela (160g + Sacola Fosca Translúcida + Laço Verde Liso + Cartão) por R$ 81,90 no Pix ou o Kit Essencial Difusor por R$ 91,90 no Pix.',
      produto_id: 'kit_essencial_difusor',
      aroma_padrao: 'Chá Branco Real',
      texto_botao: '+ Adicionar Kit Essencial na Sacola'
    }
  },
  whatsapp: {
    numero: '5581920047133',
    saudacao_inicial: 'Olá, Dom Duarte! Gostaria de finalizar meu pedido.',
    apresentacao_avulso: 'Produto avulso (embalagem simples — sem sacola de presente e sem cartão)',
    apresentacao_kit: 'Kit pronto para presentear (embalagem presenteável + cartão cortesia)',
    rodape_embalagem_avulso: 'Produto avulso (uso próprio — sem sacola de presente e sem cartão)',
    rodape_final: 'Aguardo a confirmação da disponibilidade e do valor da entrega.',
    msg_botao_flutuante: 'Olá! Gostaria de tirar uma dúvida sobre os presentes prontos da Dom Duarte.',
    msg_entrega: 'Olá! Gostaria de consultar a disponibilidade de entrega expressa para o meu bairro.'
  }
};

function sanitizeStr(val, maxLen = 300, fallback = '') {
  if (typeof val !== 'string') return fallback;
  return val.trim().slice(0, maxLen);
}

function sanitizeNum(val, min = 0, max = 99999, fallback = 0) {
  const n = parseFloat(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Number(n.toFixed(2))));
}

function sanitizeInt(val, min = 0, max = 99999, fallback = 0) {
  const n = parseInt(val, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function normalizeLojaConfig(raw) {
  const base = JSON.parse(JSON.stringify(DEFAULT_LOJA_CONFIG));
  if (!raw || typeof raw !== 'object') return base;

  // Produtos
  if (Array.isArray(raw.produtos) && raw.produtos.length > 0) {
    const byId = new Map(raw.produtos.map(p => [p.id, p]));
    base.produtos = base.produtos.map(def => {
      const inc = byId.get(def.id);
      if (!inc) return def;
      return {
        ...def,
        nome: sanitizeStr(inc.nome, 120, def.nome),
        categoria: sanitizeStr(inc.categoria, 40, def.categoria),
        preco_pix: sanitizeNum(inc.preco_pix, 1, 50000, def.preco_pix),
        preco_cartao: sanitizeNum(inc.preco_cartao, 1, 50000, def.preco_cartao),
        parcelas: sanitizeInt(inc.parcelas, 1, 12, def.parcelas || 3),
        ativo: inc.ativo !== undefined ? Boolean(inc.ativo) : def.ativo
      };
    });
    // Permite também produtos novos criados pelo administrador no Gerenciador
    for (const inc of raw.produtos) {
      if (inc && inc.id && !base.produtos.some(p => p.id === inc.id)) {
        const cleanId = sanitizeStr(String(inc.id), 60).replace(/[^a-z0-9_-]/gi, '_').toLowerCase();
        const nome = sanitizeStr(inc.nome, 120);
        if (cleanId && nome) {
          base.produtos.push({
            id: cleanId,
            chave: sanitizeStr(inc.chave || nome, 120),
            nome,
            categoria: sanitizeStr(inc.categoria || 'Avulso', 40),
            preco_pix: sanitizeNum(inc.preco_pix, 1, 50000, 69.90),
            preco_cartao: sanitizeNum(inc.preco_cartao, 1, 50000, 74.90),
            parcelas: sanitizeInt(inc.parcelas, 1, 12, 3),
            ativo: inc.ativo !== false,
            usa_vela: Boolean(inc.usa_vela),
            usa_difusor: Boolean(inc.usa_difusor),
            custom: true
          });
        }
      }
    }
  }

  // Estoque de produtos prontos por aroma
  const aromas = ['cha_branco', 'bamboo', 'lavanda', 'vanilla', 'capim_limao'];
  if (raw.estoque_produtos_prontos && typeof raw.estoque_produtos_prontos === 'object') {
    for (const grp of ['velas', 'difusores', 'home_spray']) {
      if (raw.estoque_produtos_prontos[grp] && typeof raw.estoque_produtos_prontos[grp] === 'object') {
        for (const a of aromas) {
          if (raw.estoque_produtos_prontos[grp][a] !== undefined) {
            base.estoque_produtos_prontos[grp][a] = sanitizeInt(raw.estoque_produtos_prontos[grp][a], 0, 9999, base.estoque_produtos_prontos[grp][a]);
          }
        }
      }
    }
    if (raw.estoque_produtos_prontos.acendedor !== undefined) {
      base.estoque_produtos_prontos.acendedor = sanitizeInt(raw.estoque_produtos_prontos.acendedor, 0, 9999, base.estoque_produtos_prontos.acendedor);
    }
  }

  // Estoque mínimo de alerta para produtos prontos por aroma
  if (raw.estoque_minimo_produtos_prontos && typeof raw.estoque_minimo_produtos_prontos === 'object') {
    for (const grp of ['velas', 'difusores', 'home_spray']) {
      if (raw.estoque_minimo_produtos_prontos[grp] && typeof raw.estoque_minimo_produtos_prontos[grp] === 'object') {
        for (const a of aromas) {
          if (raw.estoque_minimo_produtos_prontos[grp][a] !== undefined) {
            base.estoque_minimo_produtos_prontos[grp][a] = sanitizeInt(raw.estoque_minimo_produtos_prontos[grp][a], 0, 9999, base.estoque_minimo_produtos_prontos[grp][a]);
          }
        }
      }
    }
    if (raw.estoque_minimo_produtos_prontos.acendedor !== undefined) {
      base.estoque_minimo_produtos_prontos.acendedor = sanitizeInt(raw.estoque_minimo_produtos_prontos.acendedor, 0, 9999, base.estoque_minimo_produtos_prontos.acendedor);
    }
  }

  // Ofertas (Upsell & Downsell)
  if (raw.ofertas && typeof raw.ofertas === 'object') {
    if (raw.ofertas.upsell_acendedor) {
      const ua = raw.ofertas.upsell_acendedor;
      base.ofertas.upsell_acendedor = {
        ativo: ua.ativo !== undefined ? Boolean(ua.ativo) : base.ofertas.upsell_acendedor.ativo,
        apenas_com_vela: ua.apenas_com_vela !== undefined ? Boolean(ua.apenas_com_vela) : base.ofertas.upsell_acendedor.apenas_com_vela,
        preco_combo_pix: sanitizeNum(ua.preco_combo_pix, 1, 5000, base.ofertas.upsell_acendedor.preco_combo_pix),
        preco_combo_cartao: sanitizeNum(ua.preco_combo_cartao, 1, 5000, base.ofertas.upsell_acendedor.preco_combo_cartao),
        badge_kit: sanitizeStr(ua.badge_kit, 120, base.ofertas.upsell_acendedor.badge_kit),
        badge_avulso: sanitizeStr(ua.badge_avulso, 120, base.ofertas.upsell_acendedor.badge_avulso),
        descricao_kit: sanitizeStr(ua.descricao_kit, 180, base.ofertas.upsell_acendedor.descricao_kit),
        descricao_avulso: sanitizeStr(ua.descricao_avulso, 180, base.ofertas.upsell_acendedor.descricao_avulso)
      };
    }
    if (raw.ofertas.upsell_kit_essencial) {
      const uk = raw.ofertas.upsell_kit_essencial;
      base.ofertas.upsell_kit_essencial = {
        ativo: uk.ativo !== undefined ? Boolean(uk.ativo) : base.ofertas.upsell_kit_essencial.ativo,
        titulo: sanitizeStr(uk.titulo, 140, base.ofertas.upsell_kit_essencial.titulo),
        texto: sanitizeStr(uk.texto, 300, base.ofertas.upsell_kit_essencial.texto),
        texto_botao: sanitizeStr(uk.texto_botao, 80, base.ofertas.upsell_kit_essencial.texto_botao)
      };
    }
    if (raw.ofertas.downsell) {
      const ds = raw.ofertas.downsell;
      base.ofertas.downsell = {
        ativo: ds.ativo !== undefined ? Boolean(ds.ativo) : base.ofertas.downsell.ativo,
        exibir_sacola_vazia: ds.exibir_sacola_vazia !== undefined ? Boolean(ds.exibir_sacola_vazia) : base.ofertas.downsell.exibir_sacola_vazia,
        exibir_ao_remover_kit: ds.exibir_ao_remover_kit !== undefined ? Boolean(ds.exibir_ao_remover_kit) : base.ofertas.downsell.exibir_ao_remover_kit,
        badge: sanitizeStr(ds.badge, 120, base.ofertas.downsell.badge),
        titulo: sanitizeStr(ds.titulo, 140, base.ofertas.downsell.titulo),
        descricao: sanitizeStr(ds.descricao, 320, base.ofertas.downsell.descricao),
        produto_id: sanitizeStr(ds.produto_id, 60, base.ofertas.downsell.produto_id),
        aroma_padrao: sanitizeStr(ds.aroma_padrao, 60, base.ofertas.downsell.aroma_padrao),
        texto_botao: sanitizeStr(ds.texto_botao, 80, base.ofertas.downsell.texto_botao)
      };
    }
  }

  // WhatsApp
  if (raw.whatsapp && typeof raw.whatsapp === 'object') {
    const w = raw.whatsapp;
    let digits = String(w.numero || base.whatsapp.numero).replace(/\D/g, '');
    if (digits.startsWith('0')) digits = digits.slice(1);
    if (digits.length === 10 || digits.length === 11) digits = '55' + digits;
    base.whatsapp = {
      numero: digits.length >= 12 && digits.length <= 15 ? digits : base.whatsapp.numero,
      saudacao_inicial: sanitizeStr(w.saudacao_inicial, 260, base.whatsapp.saudacao_inicial),
      apresentacao_avulso: sanitizeStr(w.apresentacao_avulso, 220, base.whatsapp.apresentacao_avulso),
      apresentacao_kit: sanitizeStr(w.apresentacao_kit, 220, base.whatsapp.apresentacao_kit),
      rodape_embalagem_avulso: sanitizeStr(w.rodape_embalagem_avulso, 220, base.whatsapp.rodape_embalagem_avulso),
      rodape_final: sanitizeStr(w.rodape_final, 260, base.whatsapp.rodape_final),
      msg_botao_flutuante: sanitizeStr(w.msg_botao_flutuante, 240, base.whatsapp.msg_botao_flutuante),
      msg_entrega: sanitizeStr(w.msg_entrega, 240, base.whatsapp.msg_entrega)
    };
  }

  base.atualizado_em = new Date().toISOString();
  return base;
}

export async function ensureLojaSchema(sql) {
  if (lojaSchemaReady) return;
  await sql`
    CREATE TABLE IF NOT EXISTS loja_config (
      id VARCHAR(50) PRIMARY KEY,
      dados JSONB NOT NULL,
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );
  `;
  lojaSchemaReady = true;
}

export async function loadLojaConfigFromDb(sql) {
  await ensureLojaSchema(sql);
  const rows = await sql`SELECT dados, updated_at FROM loja_config WHERE id = 'storefront_v1' LIMIT 1;`;
  if (rows.length === 0) {
    return {
      config: DEFAULT_LOJA_CONFIG,
      updated_at: null,
      source: 'default',
      estoque_sincronizado: false
    };
  }
  return {
    config: normalizeLojaConfig(rows[0].dados),
    updated_at: rows[0].updated_at,
    source: 'database',
    estoque_sincronizado: true
  };
}

export default async function handler(req, res) {
  applySecureCors(req, res, 'GET, POST, PUT, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const databaseUrl = process.env.DATABASE_URL ||
                      process.env.POSTGRES_URL ||
                      process.env.STORAGE_URL ||
                      process.env.NEON_DATABASE_URL;

  if (!databaseUrl) {
    if (req.method === 'GET') {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      return res.status(503).json({
        success: false,
        source: 'fallback_no_db',
        estoque_sincronizado: false,
        error: 'Estoque indisponível no momento (banco de dados não configurado).',
        config: DEFAULT_LOJA_CONFIG
      });
    }
    return res.status(500).json({ success: false, error: 'Configuração de banco de dados indisponível no servidor.' });
  }

  const sql = neon(databaseUrl);

  try {
    // GET público para a vitrine carregar preços, disponibilidade, upsell/downsell e textos WhatsApp
    if (req.method === 'GET') {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      const { config, updated_at, source, estoque_sincronizado } = await loadLojaConfigFromDb(sql);
      return res.status(200).json({
        success: true,
        source,
        estoque_sincronizado,
        updated_at,
        config
      });
    }

    // POST / PUT: somente administrador autenticado pode salvar alterações da loja
    if (req.method === 'POST' || req.method === 'PUT') {
      const token = extractSessionToken(req);
      if (!verifySessionToken(token)) {
        return res.status(401).json({
          success: false,
          error: 'Acesso restrito. Faça login como administrador para alterar as configurações da loja.'
        });
      }

      const incoming = req.body?.config || req.body;
      if (!incoming || typeof incoming !== 'object') {
        return res.status(400).json({ success: false, error: 'Dados da configuração da loja inválidos.' });
      }

      const normalized = normalizeLojaConfig(incoming);
      await ensureLojaSchema(sql);

      await sql`
        INSERT INTO loja_config (id, dados, updated_at)
        VALUES ('storefront_v1', ${JSON.stringify(normalized)}, CURRENT_TIMESTAMP)
        ON CONFLICT (id) DO UPDATE
        SET dados = ${JSON.stringify(normalized)}, updated_at = CURRENT_TIMESTAMP;
      `;

      return res.status(200).json({
        success: true,
        message: 'Configurações da loja salvas e aplicadas em tempo real!',
        config: normalized
      });
    }

    return res.status(405).json({ success: false, error: 'Método não permitido.' });
  } catch (err) {
    console.error('Erro na API loja:', err);
    return res.status(500).json({ success: false, error: 'Erro interno ao processar configurações da loja.' });
  }
}
