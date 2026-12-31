import crypto from 'crypto';
import fs from 'fs';
import { neon } from '@neondatabase/serverless';
import { verifySessionToken, extractSessionToken, applySecureCors } from './auth.js';
import { loadLojaConfigFromDb, DEFAULT_LOJA_CONFIG } from './loja.js';

// Tabela oficial de preços no servidor carregada da fonte única data/catalogo.json
const FALLBACK_PRICING_TABLE = {
  "Vela Aromática 160g": { pix: 69.90, card: 74.90, diff: 5.00 },
  "Difusor 200ml": { pix: 79.90, card: 84.90, diff: 5.00 },
  "Home Spray 115ml": { pix: 59.90, card: 64.90, diff: 5.00 },
  "Kit Essencial Vela": { pix: 81.90, card: 86.90, diff: 5.00 },
  "Kit Essencial Difusor": { pix: 91.90, card: 96.90, diff: 5.00 },
  "Kit Riviera": { pix: 169.00, card: 179.00, diff: 10.00 },
  "Kit Riviera (Difusor + Home Spray)": { pix: 169.00, card: 179.00, diff: 10.00 },
  "Kit Grand Luxo": { pix: 219.00, card: 229.00, diff: 10.00 },
  "Acendedor Elétrico de Plasma": { pix: 39.90, card: 44.90, diff: 5.00 },
  "Acendedor Elétrico (Combo Kit Presente)": { pix: 29.90, card: 34.90, diff: 5.00 }
};

let PRICING_TABLE = FALLBACK_PRICING_TABLE;
try {
  const catalogRaw = fs.readFileSync(new URL('../data/catalogo.json', import.meta.url), 'utf8');
  const parsedCatalog = JSON.parse(catalogRaw);
  if (parsedCatalog && parsedCatalog.pricing_table) {
    PRICING_TABLE = parsedCatalog.pricing_table;
  }
} catch (catalogErr) {
  console.warn('Aviso: usando tabela fallback de preços:', catalogErr.message);
}

function buildDynamicPricingTable(lojaConfig) {
  const table = { ...PRICING_TABLE };
  const cfg = lojaConfig && typeof lojaConfig === 'object' ? lojaConfig : DEFAULT_LOJA_CONFIG;
  if (Array.isArray(cfg.produtos)) {
    for (const p of cfg.produtos) {
      if (!p || (!p.chave && !p.nome)) continue;
      const pix = parseFloat(p.preco_pix);
      const card = parseFloat(p.preco_cartao);
      if (!Number.isFinite(pix) || !Number.isFinite(card)) continue;
      const entry = {
        pix: Number(pix.toFixed(2)),
        card: Number(card.toFixed(2)),
        diff: Number(Math.max(0, card - pix).toFixed(2))
      };
      if (p.chave) table[p.chave] = entry;
      if (p.nome) table[p.nome] = entry;
      if (p.id === 'kit_riviera') {
        table['Kit Riviera (Difusor + Home Spray)'] = entry;
      }
    }
  }
  const ua = cfg.ofertas?.upsell_acendedor;
  if (ua && Number.isFinite(parseFloat(ua.preco_combo_pix)) && Number.isFinite(parseFloat(ua.preco_combo_cartao))) {
    const cPix = Number(parseFloat(ua.preco_combo_pix).toFixed(2));
    const cCard = Number(parseFloat(ua.preco_combo_cartao).toFixed(2));
    table['Acendedor Elétrico (Combo Kit Presente)'] = {
      pix: cPix,
      card: cCard,
      diff: Number(Math.max(0, cCard - cPix).toFixed(2))
    };
  }
  return table;
}

function getScentKeyServer(text) {
  const s = String(text || '').toLowerCase();
  if (/ch[aá]\s*branco/.test(s)) return 'cha_branco';
  if (/bamboo|bambu/.test(s)) return 'bamboo';
  if (/lavanda/.test(s)) return 'lavanda';
  if (/vanilla|baunilha/.test(s)) return 'vanilla';
  if (/capim/.test(s)) return 'capim_limao';
  return null;
}

function checkItemAvailabilityServer(item, lojaConfig) {
  const cfg = lojaConfig && typeof lojaConfig === 'object' ? lojaConfig : DEFAULT_LOJA_CONFIG;
  const est = cfg.estoque_produtos_prontos || DEFAULT_LOJA_CONFIG.estoque_produtos_prontos;
  const produtos = Array.isArray(cfg.produtos) ? cfg.produtos : DEFAULT_LOJA_CONFIG.produtos;
  const findProd = (id) => produtos.find(p => p.id === id);

  const title = String(item.title || item.nome || '');
  const scentText = String(item.scent || item.fragrancia || title);
  const scentKey = getScentKeyServer(scentText) || getScentKeyServer(title);

  // Acendedor
  if (title.includes('Acendedor')) {
    const prod = findProd('acendedor_usb');
    if (prod && prod.ativo === false) return 'O Acendedor Elétrico de Plasma está temporariamente pausado na loja.';
    if (Number(est.acendedor ?? 0) <= 0) return 'O Acendedor Elétrico de Plasma está temporariamente esgotado.';
    return null;
  }

  // Kit Essencial Vela
  if (title.includes('Essencial') && title.includes('Vela')) {
    const prod = findProd('kit_essencial_vela');
    if (prod && prod.ativo === false) return 'O Kit Essencial Vela está temporariamente indisponível.';
    if (scentKey && Number(est.velas?.[scentKey] ?? 0) <= 0) {
      return `A Vela ${scentText} está temporariamente esgotada neste kit. Escolha outra fragrância disponível.`;
    }
    return null;
  }

  // Kit Essencial Difusor
  if (title.includes('Essencial') && title.includes('Difusor')) {
    const prod = findProd('kit_essencial_difusor');
    if (prod && prod.ativo === false) return 'O Kit Essencial Difusor está temporariamente indisponível.';
    if (scentKey && Number(est.difusores?.[scentKey] ?? 0) <= 0) {
      return `O Difusor ${scentText} está temporariamente esgotado neste kit. Escolha outra fragrância disponível.`;
    }
    return null;
  }

  // Kit Riviera (Difusor + Home Spray)
  if (title.includes('Riviera') && title.includes('Home Spray')) {
    if (scentKey && Number(est.difusores?.[scentKey] ?? 0) <= 0) {
      return `O Difusor ${scentText} está temporariamente esgotado.`;
    }
    return null;
  }

  // Kit Riviera / Kit Grand Luxo (levam Vela + Difusor)
  if (title.includes('Riviera') || title.includes('Grand Luxo')) {
    const prodId = title.includes('Grand Luxo') ? 'kit_grand_luxo' : 'kit_riviera';
    const prod = findProd(prodId);
    if (prod && prod.ativo === false) return `${prod.chave || title} está temporariamente indisponível.`;
    if (scentKey && Number(est.velas?.[scentKey] ?? 0) <= 0) {
      return `A Vela ${scentText} está temporariamente esgotada neste kit. Escolha outra fragrância disponível.`;
    }
    if (scentKey && Number(est.difusores?.[scentKey] ?? 0) <= 0) {
      return `O Difusor ${scentText} está temporariamente esgotado neste kit. Escolha outra fragrância disponível.`;
    }
    return null;
  }

  // Home Spray
  if (title.includes('Home Spray')) {
    const prod = findProd('home_spray_115ml');
    if (prod && prod.ativo === false) return 'O Home Spray 115ml ainda não está liberado para compra na vitrine.';
    if (scentKey && Number(est.home_spray?.[scentKey] ?? 0) <= 0) {
      return `O Home Spray ${scentText} está temporariamente esgotado.`;
    }
    return null;
  }

  // Vela Avulsa
  if (title.includes('Vela')) {
    const prod = findProd('vela_160g');
    if (prod && prod.ativo === false) return 'As Velas Aromáticas 160g estão temporariamente pausadas.';
    if (scentKey && Number(est.velas?.[scentKey] ?? 0) <= 0) {
      return `A Vela ${scentText} está temporariamente esgotada. Escolha outra fragrância disponível.`;
    }
    return null;
  }

  // Difusor Avulso
  if (title.includes('Difusor')) {
    const prod = findProd('difusor_200ml');
    if (prod && prod.ativo === false) return 'Os Difusores 200ml estão temporariamente pausados.';
    if (scentKey && Number(est.difusores?.[scentKey] ?? 0) <= 0) {
      return `O Difusor ${scentText} está temporariamente esgotado. Escolha outra fragrância disponível.`;
    }
    return null;
  }

  return null;
}

function getOfficialPrice(title, formaPagamento = 'pix', hasKit = false, pricingTable = PRICING_TABLE) {
  const table = pricingTable || PRICING_TABLE;
  let item = table[title] || null;
  if (!item) {
    if (title.includes("Essencial") && title.includes("Vela")) item = table["Kit Essencial Vela"];
    else if (title.includes("Essencial") && title.includes("Difusor")) item = table["Kit Essencial Difusor"];
    else if (title.includes("Riviera") && title.includes("Home Spray")) item = table["Kit Riviera (Difusor + Home Spray)"];
    else if (title.includes("Riviera")) item = table["Kit Riviera"];
    else if (title.includes("Grand Luxo")) item = table["Kit Grand Luxo"];
    else if (title.includes("Home Spray")) item = table["Home Spray 115ml"] || table["Home Spray 200ml"];
    else if (title.includes("Vela")) item = table["Vela Aromática 160g"];
    else if (title.includes("Difusor")) item = table["Difusor 200ml"];
    else if (title.includes("Acendedor")) {
      if (hasKit) {
        item = table["Acendedor Elétrico (Combo Kit Presente)"];
      } else {
        item = table["Acendedor Elétrico de Plasma"];
      }
    }
  }

  if (!item) {
    return formaPagamento === 'card' ? 74.90 : 69.90;
  }
  return formaPagamento === 'card' ? item.card : item.pix;
}

// =========================================================================
// HELPERS DE SANITIZAÇÃO, ORIGEM COMERCIAL E FORMATAÇÃO GOOGLE ADS
// =========================================================================
function sanitizeClickId(val) {
  if (!val || typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (!/^[A-Za-z0-9_\-.]{5,255}$/.test(trimmed)) return null;
  return trimmed;
}

function sanitizeTextParam(val, maxLen = 180) {
  if (!val || typeof val !== 'string') return null;
  const cleaned = val.replace(/[\r\n\t\0]/g, ' ').trim().slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : null;
}

/**
 * Classifica a origem comercial sem jamais inventar atribuição.
 * Se atribuicao_consentida !== true, descarta obrigatoriamente todos os click IDs e UTMs.
 */
function classifyOrigin({
  origem = 'site',
  origem_declarada = null,
  atribuicao_consentida = false,
  consentimento_status = null,
  atribuicao = null
}) {
  const declarada = sanitizeTextParam(origem_declarada, 80);

  if (atribuicao_consentida !== true) {
    const isManual = origem === 'manual_whatsapp';
    let identificada = 'desconhecida';
    if (isManual) {
      identificada = declarada || 'manual_whatsapp';
    } else if (consentimento_status === 'rejected') {
      identificada = 'consentimento_recusado';
    }

    return {
      atribuicao_consentida: false,
      origem_tipo: isManual ? 'manual_whatsapp' : 'desconhecida',
      origem_declarada: declarada,
      origem_identificada: identificada,
      gclid: null,
      gbraid: null,
      wbraid: null,
      fbclid: null,
      utm_source: null,
      utm_medium: null,
      utm_campaign: null,
      utm_term: null,
      utm_content: null,
      referrer_host: null,
      landing_path: null
    };
  }

  const attr = (atribuicao && typeof atribuicao === 'object') ? atribuicao : {};
  const gclid = sanitizeClickId(attr.gclid);
  const gbraid = sanitizeClickId(attr.gbraid);
  const wbraid = sanitizeClickId(attr.wbraid);
  const fbclid = sanitizeClickId(attr.fbclid);
  const utm_source = sanitizeTextParam(attr.utm_source, 120);
  const utm_medium = sanitizeTextParam(attr.utm_medium, 120);
  const utm_campaign = sanitizeTextParam(attr.utm_campaign, 180);
  const utm_term = sanitizeTextParam(attr.utm_term, 180);
  const utm_content = sanitizeTextParam(attr.utm_content, 180);
  const referrer_host = sanitizeTextParam(attr.referrer_host, 180);
  const landing_path = sanitizeTextParam(attr.landing_path, 180);

  const src = (utm_source || '').toLowerCase();
  const med = (utm_medium || '').toLowerCase();
  const ref = (referrer_host || '').toLowerCase();
  const paidMedia = ['cpc', 'ppc', 'paid', 'paidsearch', 'paidsocial', 'pmax', 'shopping', 'display', 'ads'];
  const isPaidMedium = paidMedia.includes(med);
  const searchEngines = ['google.', 'bing.com', 'yahoo.com', 'duckduckgo.com', 'ecosia.org'];
  const isSearchEngineRef = searchEngines.some(se => ref.includes(se));

  let origem_tipo = 'desconhecida';
  let origem_identificada = 'desconhecida';

  // Regra estrita: nunca classificar como Google Ads apenas por referrer google.com sem gclid/braid ou mídia paga explícita
  if (gclid || gbraid || wbraid || (src.includes('google') && isPaidMedium)) {
    origem_tipo = 'publicitario_google';
    origem_identificada = gclid ? 'google_ads_gclid' : (gbraid || wbraid) ? 'google_ads_braid' : 'google_ads_utm';
  } else if (fbclid || ((src.includes('facebook') || src.includes('instagram') || src === 'fb' || src === 'ig' || src === 'meta') && isPaidMedium)) {
    origem_tipo = 'publicitario_meta';
    origem_identificada = fbclid ? 'meta_ads_fbclid' : 'meta_ads_utm';
  } else if (isPaidMedium) {
    origem_tipo = 'publicitario_outro';
    origem_identificada = src || 'anuncio_externo';
  } else if (med === 'bio' || med === 'social' || med === 'organic' || isSearchEngineRef) {
    origem_tipo = 'organico';
    if (src.includes('instagram') && med === 'bio') {
      origem_identificada = 'instagram_bio';
    } else if (src) {
      origem_identificada = med ? `${src}_${med}` : src;
    } else {
      origem_identificada = ref.includes('google.') ? 'google_organico' : (ref || 'organico');
    }
  } else if (ref) {
    origem_tipo = 'referencia';
    origem_identificada = ref;
  } else if (origem === 'manual_whatsapp') {
    origem_tipo = 'manual_whatsapp';
    origem_identificada = declarada || 'manual_whatsapp';
  } else if (origem === 'site') {
    origem_tipo = 'direto';
    origem_identificada = 'direto';
  }

  return {
    atribuicao_consentida: true,
    origem_tipo,
    origem_declarada: declarada,
    origem_identificada,
    gclid,
    gbraid,
    wbraid,
    fbclid,
    utm_source,
    utm_medium,
    utm_campaign,
    utm_term,
    utm_content,
    referrer_host,
    landing_path
  };
}

/**
 * Formata timestamp no fuso fixo America/Recife (UTC-03:00, sem horário de verão)
 * compatível com Parameters:TimeZone=-0300 do Google Ads Offline Conversions.
 */
function formatGoogleAdsTime(dateInput, includeOffset = false) {
  const d = dateInput ? new Date(dateInput) : new Date();
  if (isNaN(d.getTime())) return '';
  const utcMinus3 = new Date(d.getTime() - 3 * 60 * 60 * 1000);
  const pad = n => String(n).padStart(2, '0');
  const yyyy = utcMinus3.getUTCFullYear();
  const mm = pad(utcMinus3.getUTCMonth() + 1);
  const dd = pad(utcMinus3.getUTCDate());
  const hh = pad(utcMinus3.getUTCHours());
  const mi = pad(utcMinus3.getUTCMinutes());
  const ss = pad(utcMinus3.getUTCSeconds());
  return includeOffset ? `${yyyy}-${mm}-${dd} ${hh}:${mi}:${ss}-03:00` : `${yyyy}-${mm}-${dd} ${hh}:${mi}:${ss}`;
}

function csvSafeCell(val) {
  if (val === null || val === undefined || val === '') return '';
  let str = String(val).replace(/[\r\n]+/g, ' ').trim();
  // Proteção contra formula injection em planilhas
  if (/^[=+\-@]/.test(str)) str = "'" + str;
  if (/[",]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

// =========================================================================
// HELPERS META CONVERSIONS API (CAPI) — WHATSAPP (CHAT) & SITE
// =========================================================================
let metaSignalsSchemaReady = false;

export async function ensureMetaSignalsSchema(sql) {
  if (metaSignalsSchemaReady) return;
  await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS meta_fbp TEXT;`;
  await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS meta_fbc TEXT;`;
  await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS meta_client_ip VARCHAR(100);`;
  await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS meta_user_agent TEXT;`;
  await sql`ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS meta_source_url TEXT;`;
  metaSignalsSchemaReady = true;
}

export function getVisitorClientIp(req) {
  const candidates = [];
  const xff = req?.headers?.['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    xff.split(',').forEach(part => {
      const clean = part.trim();
      if (clean) candidates.push(clean);
    });
  }
  const vercelXff = req?.headers?.['x-vercel-forwarded-for'];
  if (typeof vercelXff === 'string' && vercelXff.trim()) {
    vercelXff.split(',').forEach(part => {
      const clean = part.trim();
      if (clean) candidates.push(clean);
    });
  }
  const realIp = req?.headers?.['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    candidates.push(realIp.trim());
  }
  if (req?.socket?.remoteAddress) {
    candidates.push(String(req.socket.remoteAddress).trim());
  }

  const normalized = candidates
    .map(ip => ip.replace(/^::ffff:/i, '').trim())
    .filter(ip => ip && ip.length <= 100 && !/^(127\.|::1$|10\.|192\.168\.)/.test(ip));

  if (normalized.length === 0) {
    const rawFirst = candidates[0]?.replace(/^::ffff:/i, '').trim();
    return rawFirst && rawFirst.length <= 100 ? rawFirst : null;
  }

  // Preferir IPv6 real do visitante quando presente nos cabeçalhos (recomendação oficial Meta CAPI)
  const ipv6 = normalized.find(ip => ip.includes(':'));
  return ipv6 || normalized[0];
}

function sanitizeMetaCookie(val, prefix, maxLen = 220) {
  if (!val || typeof val !== 'string') return null;
  const cleaned = val.trim().slice(0, maxLen);
  if (!cleaned.startsWith(prefix)) return null;
  if (!/^fb\.\d+\.\d+\.[A-Za-z0-9_.-]+$/.test(cleaned)) return null;
  return cleaned;
}

function sanitizeMetaSourceUrl(rawUrl) {
  const fallback = 'https://www.domduarteatelier.com.br/';
  if (!rawUrl || typeof rawUrl !== 'string') return fallback;
  try {
    const parsed = new URL(rawUrl.trim());
    if (
      parsed.hostname === 'www.domduarteatelier.com.br' ||
      parsed.hostname === 'domduarteatelier.com.br'
    ) {
      return parsed.toString().slice(0, 500);
    }
  } catch (e) {}
  return fallback;
}

function sha256Meta(val) {
  if (!val || typeof val !== 'string') return null;
  const norm = val
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  if (!norm) return null;
  return crypto.createHash('sha256').update(norm).digest('hex');
}

/**
 * Normaliza cidade estritamente no padrão Meta CAPI (`ct`):
 * minúsculas, sem acentos, sem espaços, sem pontuação ou números (ex: "jaboataodosguararapes").
 */
export function normalizeCityForMeta(rawCity) {
  if (!rawCity || typeof rawCity !== 'string') return null;
  const norm = rawCity
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '');
  return norm.length >= 2 ? norm : null;
}

/**
 * Detecta a cidade real da cliente a partir do endereço/observações do pedido e cadastro CRM.
 * Retorna null quando não houver informação confiável (evita enviar 'recife' falso).
 */
export function detectCityFromOrderContext(pedido, clienteRecord = null) {
  const sources = [
    pedido?.observacoes,
    pedido?.cliente_cidade,
    pedido?.cliente_bairro,
    clienteRecord?.cidade,
    clienteRecord?.bairro,
    clienteRecord?.observacoes
  ].filter(v => typeof v === 'string' && v.trim().length > 0);

  if (sources.length === 0) return null;
  const rawJoined = sources.join(' | ');
  const text = rawJoined
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  // 1. Cidades explícitas e bairros de Cabo de Santo Agostinho (inclui Reserva do Paiva)
  if (/\b(cabo de santo agostinho|reserva do paiva|paiva|enseada dos corais|gaibu|suape)\b/.test(text)) {
    return 'Cabo de Santo Agostinho';
  }
  // 2. Jaboatão dos Guararapes e bairros locais atendidos
  if (/\b(jaboatao dos guararapes|jaboatao|piedade|candeias|barra de jangada|prazeres|cajueiro seco|cavaleiro|curado|muribeca|socorro|guararapes)\b/.test(text)) {
    return 'Jaboatão dos Guararapes';
  }
  // 3. Olinda
  if (/\b(olinda|casa caiada|bairro novo|rio doce|jardim atlantico|ouro preto)\b/.test(text)) {
    return 'Olinda';
  }
  // 4. Paulista
  if (/\b(paulista|janga|pau amarelo|maria farinha|maranguape)\b/.test(text)) {
    return 'Paulista';
  }
  // 5. Outros municípios da RMR / PE
  if (/\b(camaragibe|aldeia)\b/.test(text)) return 'Camaragibe';
  if (/\bsao lourenco da mata\b/.test(text)) return 'São Lourenço da Mata';
  if (/\bigarassu\b/.test(text)) return 'Igarassu';
  if (/\babreu e lima\b/.test(text)) return 'Abreu e Lima';
  if (/\bmoreno\b/.test(text)) return 'Moreno';
  if (/\bcaruaru\b/.test(text)) return 'Caruaru';
  if (/\bgaranhuns\b/.test(text)) return 'Garanhuns';
  if (/\bpetrolina\b/.test(text) && !/\brua\s+petrolina\b/.test(text)) return 'Petrolina';
  // 6. Recife e bairros do Recife
  if (/\b(recife|boa viagem|pina|setubal|casa forte|gracas|espinheiro|parnamirim|aflitos|jaqueira|madalena|torre|derby|ilha do leite|boa vista|santo amaro|poco da panela|monteiro|santana|apipucos|casa amarela|tamarineira|rosarinho|encruzilhada|prado|cordeiro|varzea|iputinga|afogados|imbiribeira|ipsep|san martin|espinheiro|torreao|caxanga|dois irmaos|ibiribeira|recife antigo)\b/.test(text)) {
    return 'Recife';
  }

  // 7. Se o cliente tiver cidade cadastrada diretamente no CRM (ex: outra cidade do Brasil)
  if (clienteRecord?.cidade && typeof clienteRecord.cidade === 'string' && clienteRecord.cidade.trim().length >= 2) {
    return clienteRecord.cidade.trim();
  }

  return null;
}

function normalizeBrPhoneForMeta(rawPhone) {
  if (!rawPhone || typeof rawPhone !== 'string') return null;
  let digits = rawPhone.replace(/\D/g, '');
  if (digits.startsWith('0')) digits = digits.slice(1);
  if (digits.length === 10 || digits.length === 11) {
    digits = '55' + digits;
  }
  // Exige no mínimo DDI (2) + DDD (2) + número (8) = 12 dígitos
  if (digits.length < 12 || digits.length > 15) return null;
  // Proteção extra: nunca enviar o telefone da própria loja como se fosse o cliente
  if (digits === '5581920047133' || digits === '558120047133') return null;
  return digits;
}

function splitFirstLastName(rawName) {
  if (!rawName || typeof rawName !== 'string') return { fn: null, ln: null };
  const cleaned = rawName
    .replace(/[\d()\-+]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return { fn: null, ln: null };
  const parts = cleaned.split(' ').filter(p => p.length >= 2);
  if (parts.length === 0) return { fn: null, ln: null };
  return {
    fn: parts[0],
    ln: parts.length > 1 ? parts[parts.length - 1] : null
  };
}

function extractEmail(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const m = raw.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  return m ? m[0].toLowerCase().trim() : null;
}

export function buildMetaCapiPurchasePayload(pedido, valorPagoNum, clienteRecord = null) {
  // Extrai dados reais do comprador (WhatsApp pode vir em cliente_whatsapp ou legado em cliente_nome)
  const phoneNormalized =
    normalizeBrPhoneForMeta(pedido.cliente_whatsapp) ||
    normalizeBrPhoneForMeta(pedido.cliente_nome);
  const { fn, ln } = splitFirstLastName(pedido.cliente_nome);
  const email = extractEmail(pedido.observacoes) || extractEmail(pedido.cliente_nome) || extractEmail(clienteRecord?.email);

  const isWhatsappChat = pedido.origem === 'manual_whatsapp' || pedido.origem_tipo === 'manual_whatsapp';

  const fbp = !isWhatsappChat ? sanitizeMetaCookie(pedido.meta_fbp, 'fb.') : null;
  const fbcStored = !isWhatsappChat ? sanitizeMetaCookie(pedido.meta_fbc, 'fb.') : null;
  const fbc = fbcStored || (pedido.fbclid
    ? `fb.1.${new Date(pedido.created_at || Date.now()).getTime()}.${pedido.fbclid}`
    : null);
  const clientIp = !isWhatsappChat && pedido.meta_client_ip ? String(pedido.meta_client_ip).trim().slice(0, 100) : null;
  const clientUa = !isWhatsappChat && pedido.meta_user_agent ? String(pedido.meta_user_agent).trim().slice(0, 400) : null;

  const detectedCity = detectCityFromOrderContext(pedido, clienteRecord);
  const normalizedCity = normalizeCityForMeta(detectedCity);

  const hasMatchSignal = Boolean(phoneNormalized || fn || email || fbc || fbp || (clientIp && clientUa));
  if (!hasMatchSignal) {
    return {
      ok: false,
      reason: 'sem_dados_cliente',
      detectedCity,
      normalizedCity,
      eventData: null
    };
  }

  const userData = {
    st: [sha256Meta('pe')],
    country: [sha256Meta('br')]
  };

  if (normalizedCity) {
    userData.ct = [crypto.createHash('sha256').update(normalizedCity).digest('hex')];
  }

  if (phoneNormalized) {
    userData.ph = [crypto.createHash('sha256').update(phoneNormalized).digest('hex')];
    userData.external_id = [crypto.createHash('sha256').update(phoneNormalized).digest('hex')];
  } else {
    userData.external_id = [sha256Meta(pedido.codigo || String(pedido.id))];
  }
  if (fn) userData.fn = [sha256Meta(fn)];
  if (ln) userData.ln = [sha256Meta(ln)];
  if (email) userData.em = [sha256Meta(email)];
  if (fbp) userData.fbp = fbp;
  if (fbc) userData.fbc = fbc;
  if (clientIp) userData.client_ip_address = clientIp;
  if (clientUa) userData.client_user_agent = clientUa;

  const itensArr = Array.isArray(pedido.itens) ? pedido.itens : [];
  const contents = itensArr.map((it, idx) => ({
    id: (it.title || it.nome || `item_${idx + 1}`).slice(0, 60),
    quantity: Math.max(1, parseInt(it.quantity || it.quantidade, 10) || 1),
    item_price: parseFloat(it.unit_price || it.preco || 0) || undefined
  }));
  const numItems = contents.reduce((acc, c) => acc + c.quantity, 0) || 1;

  const eventData = {
    event_name: 'Purchase',
    event_time: Math.floor(new Date(pedido.pago_em || Date.now()).getTime() / 1000),
    event_id: pedido.conversao_event_id || `conv_${pedido.codigo}`,
    action_source: isWhatsappChat ? 'chat' : 'website',
    user_data: userData,
    custom_data: {
      currency: pedido.moeda || 'BRL',
      value: parseFloat(valorPagoNum),
      order_id: pedido.codigo,
      content_type: 'product',
      num_items: numItems,
      ...(contents.length > 0 ? { contents } : {})
    }
  };

  if (!isWhatsappChat) {
    eventData.event_source_url = sanitizeMetaSourceUrl(pedido.meta_source_url);
  }

  return {
    ok: true,
    detectedCity,
    normalizedCity,
    signals: {
      has_fbp: Boolean(fbp),
      has_fbc: Boolean(fbc),
      has_ip: Boolean(clientIp),
      has_ua: Boolean(clientUa),
      has_phone: Boolean(phoneNormalized),
      city: detectedCity || null
    },
    eventData
  };
}

async function dispararMetaCapiPurchase(sql, pedido, valorPagoNum) {
  const metaToken = process.env.META_CONVERSIONS_TOKEN || process.env.FB_ACCESS_TOKEN;
  const pixelId = process.env.META_PIXEL_ID || '1182655650987753';
  const testEventCode = process.env.META_TEST_EVENT_CODE;

  if (pedido.is_teste || pedido.origem_identificada === 'consentimento_recusado') {
    return { status: 'ignorado', detail: 'Pedido de teste ou sem consentimento.' };
  }

  if (!metaToken) {
    await sql`
      UPDATE pedidos SET
        conversao_status = 'sem_token',
        conversao_processado_em = NOW(),
        conversao_resposta = 'META_CONVERSIONS_TOKEN não configurado na Vercel'
      WHERE id = ${pedido.id};
    `;
    return { status: 'sem_token', detail: 'Variável META_CONVERSIONS_TOKEN não configurada na Vercel.' };
  }

  // Busca dados complementares da cliente no CRM (cidade/bairro/e-mail) quando houver WhatsApp
  let clienteRecord = null;
  try {
    const wppDigits = String(pedido.cliente_whatsapp || '').replace(/\D/g, '');
    if (wppDigits.length >= 10) {
      const cliRows = await sql`
        SELECT cidade, bairro, email, observacoes
        FROM clientes
        WHERE regexp_replace(COALESCE(whatsapp, ''), '\D', '', 'g') = ${wppDigits}
           OR right(regexp_replace(COALESCE(whatsapp, ''), '\D', '', 'g'), 10) = ${wppDigits.slice(-10)}
        LIMIT 1;
      `;
      if (cliRows.length > 0) clienteRecord = cliRows[0];
    }
  } catch (cliLookupErr) {
    console.warn('Aviso: falha opcional ao buscar cidade do cliente no CRM:', cliLookupErr.message);
  }

  const built = buildMetaCapiPurchasePayload(pedido, valorPagoNum, clienteRecord);
  if (!built.ok || !built.eventData) {
    await sql`
      UPDATE pedidos SET
        conversao_status = 'sem_dados_cliente',
        conversao_processado_em = NOW(),
        conversao_resposta = 'Informe o WhatsApp, nome real do cliente ou sinais do site para enviar à Meta CAPI'
      WHERE id = ${pedido.id};
    `;
    return { status: 'sem_dados_cliente', detail: 'Pedido sem WhatsApp/nome ou sinais do navegador para match na Meta.' };
  }

  const payload = { data: [built.eventData] };
  if (testEventCode) payload.test_event_code = testEventCode;

  try {
    const metaUrl = `https://graph.facebook.com/v19.0/${pixelId}/events?access_token=${metaToken}`;
    const metaRes = await fetch(metaUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const metaJson = await metaRes.json();
    const agoraIso = new Date().toISOString();

    if (metaRes.ok && metaJson.events_received > 0) {
      const resumoResposta = {
        ...metaJson,
        _sinais: built.signals
      };
      await sql`
        UPDATE pedidos SET
          conversao_status = 'aceito',
          conversao_processado_em = ${agoraIso},
          conversao_resposta = ${JSON.stringify(resumoResposta)}
        WHERE id = ${pedido.id};
      `;
      return {
        status: 'aceito',
        detail: `Evento Purchase aceito pela Meta CAPI${built.detectedCity ? ` (cidade: ${built.detectedCity})` : ''}.`,
        signals: built.signals,
        response: metaJson
      };
    } else {
      await sql`
        UPDATE pedidos SET
          conversao_status = 'falha',
          conversao_processado_em = ${agoraIso},
          conversao_resposta = ${JSON.stringify(metaJson)}
        WHERE id = ${pedido.id};
      `;
      return { status: 'falha', detail: metaJson?.error?.message || 'Meta rejeitou o evento.', response: metaJson };
    }
  } catch (metaErr) {
    console.error('Aviso: Falha de conexão com a Meta Conversions API:', metaErr);
    await sql`
      UPDATE pedidos SET
        conversao_status = 'falha',
        conversao_processado_em = NOW(),
        conversao_resposta = ${metaErr.message}
      WHERE id = ${pedido.id};
    `;
    return { status: 'falha', detail: metaErr.message };
  }
}

export default async function handler(req, res) {
  applySecureCors(req, res, 'GET, OPTIONS, PATCH, DELETE, POST, PUT');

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
      error: 'Configuração de banco de dados indisponível no servidor.'
    });
  }

  const sql = neon(databaseUrl);

  // Helper para verificar autenticação em rotas administrativas
  function checkAdminAuth() {
    const sessionToken = extractSessionToken(req);
    return verifySessionToken(sessionToken);
  }

  // =========================================================================
  // 1. POST: CRIAÇÃO DE PEDIDO, LOOKUP OU EXPORTAÇÃO GOOGLE ADS
  // =========================================================================
  if (req.method === 'POST') {
    const action = req.query.action || (req.body && req.body.action);

    // 1A. Busca restrita de pedido por código (não expõe dados sensíveis nem click IDs)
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
        console.error('Erro no lookup de pedido:', err);
        return res.status(500).json({ success: false, error: 'Erro interno ao consultar pedido.' });
      }
    }

    // 1B. EXPORTAÇÃO OFICIAL DE CONVERSÕES OFFLINE GOOGLE ADS (CSV GCLID + ORDER ID)
    if (action === 'exportar_google_ads') {
      if (!checkAdminAuth()) {
        return res.status(401).json({ success: false, error: 'Acesso não autorizado.' });
      }

      const conversionName = sanitizeTextParam(req.body?.conversion_name, 100) || 'Compra Confirmada Dom Duarte';
      const incluirJaExportadas = req.body?.incluir_ja_exportadas === true;
      const modo = req.body?.modo === 'preview' ? 'preview' : 'exportar';

      try {
        let elegiveis;
        if (incluirJaExportadas) {
          elegiveis = await sql`
            SELECT id, codigo, gclid, valor_pago, valor_reembolsado, moeda, pago_em,
                   google_conversion_id, google_conversion_status, google_conversion_exportacoes, historico_alteracoes
            FROM pedidos
            WHERE status_financeiro = 'pago'
              AND is_teste = FALSE
              AND atribuicao_consentida = TRUE
              AND gclid IS NOT NULL AND gclid != ''
              AND google_conversion_status IN ('elegivel', 'exportada', 'importacao_pendente')
            ORDER BY pago_em ASC;
          `;
        } else {
          elegiveis = await sql`
            SELECT id, codigo, gclid, valor_pago, valor_reembolsado, moeda, pago_em,
                   google_conversion_id, google_conversion_status, google_conversion_exportacoes, historico_alteracoes
            FROM pedidos
            WHERE status_financeiro = 'pago'
              AND is_teste = FALSE
              AND atribuicao_consentida = TRUE
              AND gclid IS NOT NULL AND gclid != ''
              AND google_conversion_status = 'elegivel'
            ORDER BY pago_em ASC;
          `;
        }

        const headerLines = [
          'Parameters:TimeZone=-0300',
          'Google Click ID,Conversion Name,Conversion Time,Conversion Value,Conversion Currency,Order ID'
        ];

        const dataLines = elegiveis.map(p => {
          const valorConfirmado = Math.max(0, parseFloat(p.valor_pago || 0)).toFixed(2);
          const convTime = formatGoogleAdsTime(p.pago_em, false);
          return [
            csvSafeCell(p.gclid),
            csvSafeCell(conversionName),
            csvSafeCell(convTime),
            csvSafeCell(valorConfirmado),
            csvSafeCell(p.moeda || 'BRL'),
            csvSafeCell(p.codigo)
          ].join(',');
        });

        const csv = [...headerLines, ...dataLines].join('\r\n');
        const agoraIso = new Date().toISOString();
        const loteId = `LOTE-GADS-${agoraIso.slice(0, 19).replace(/[-:T]/g, '')}`;

        if (modo === 'exportar' && elegiveis.length > 0) {
          for (const p of elegiveis) {
            const novoStatus = p.google_conversion_status === 'elegivel' ? 'exportada' : p.google_conversion_status;
            const novoHistorico = [
              ...(p.historico_alteracoes || []),
              {
                data: agoraIso,
                acao: 'exportacao_google_ads',
                lote_id: loteId,
                conversion_name: conversionName,
                order_id: p.codigo,
                valor_exportado: parseFloat(p.valor_pago || 0),
                reexportacao: p.google_conversion_status !== 'elegivel'
              }
            ];

            await sql`
              UPDATE pedidos SET
                google_conversion_status = ${novoStatus},
                google_conversion_exportado_em = NOW(),
                google_conversion_exportacoes = COALESCE(google_conversion_exportacoes, 0) + 1,
                google_conversion_lote_id = ${loteId},
                updated_at = NOW(),
                historico_alteracoes = ${JSON.stringify(novoHistorico)}::jsonb
              WHERE id = ${p.id};
            `;
          }
        }

        return res.status(200).json({
          success: true,
          modo,
          lote_id: elegiveis.length > 0 ? loteId : null,
          conversion_name: conversionName,
          total_exportados: elegiveis.length,
          csv,
          pedidos_exportados: elegiveis.map(p => ({
            id: p.id,
            codigo: p.codigo,
            valor_pago: parseFloat(p.valor_pago || 0),
            pago_em: p.pago_em
          }))
        });
      } catch (err) {
        console.error('Erro ao exportar conversões Google Ads:', err);
        return res.status(500).json({ success: false, error: 'Erro interno ao exportar conversões.' });
      }
    }

    // 1C. EXPORTAÇÃO OFICIAL DE AJUSTES GOOGLE ADS (RETRACT / RESTATE PARA CANCELAMENTOS E REEMBOLSOS)
    if (action === 'exportar_google_ajustes') {
      if (!checkAdminAuth()) {
        return res.status(401).json({ success: false, error: 'Acesso não autorizado.' });
      }

      const conversionName = sanitizeTextParam(req.body?.conversion_name, 100) || 'Compra Confirmada Dom Duarte';
      const modo = req.body?.modo === 'preview' ? 'preview' : 'exportar';

      try {
        const pendentes = await sql`
          SELECT id, codigo, valor_pago, valor_reembolsado, moeda, status_financeiro,
                 tipo_cancelamento, cancelado_em, updated_at, historico_alteracoes
          FROM pedidos
          WHERE is_teste = FALSE
            AND google_conversion_status = 'ajuste_pendente'
          ORDER BY updated_at ASC;
        `;

        const headerLines = [
          'Parameters:TimeZone=-0300',
          'Order ID,Conversion Name,Adjustment Time,Adjustment Type,Conversion Value,Conversion Currency'
        ];

        const dataLines = pendentes.map(p => {
          const isPartial = p.tipo_cancelamento === 'reembolso_parcial' || p.status_financeiro === 'reembolsado_parcial';
          const adjType = isPartial ? 'RESTATE' : 'RETRACT';
          const adjTime = formatGoogleAdsTime(p.cancelado_em || p.updated_at, true);
          const remainingValue = isPartial
            ? Math.max(0, parseFloat(p.valor_pago || 0) - parseFloat(p.valor_reembolsado || 0)).toFixed(2)
            : '';
          const currency = isPartial ? (p.moeda || 'BRL') : '';

          return [
            csvSafeCell(p.codigo),
            csvSafeCell(conversionName),
            csvSafeCell(adjTime),
            csvSafeCell(adjType),
            csvSafeCell(remainingValue),
            csvSafeCell(currency)
          ].join(',');
        });

        const csv = [...headerLines, ...dataLines].join('\r\n');
        const agoraIso = new Date().toISOString();
        const loteId = `LOTE-GADS-ADJ-${agoraIso.slice(0, 19).replace(/[-:T]/g, '')}`;

        if (modo === 'exportar' && pendentes.length > 0) {
          for (const p of pendentes) {
            const isPartial = p.tipo_cancelamento === 'reembolso_parcial' || p.status_financeiro === 'reembolsado_parcial';
            const novoHistorico = [
              ...(p.historico_alteracoes || []),
              {
                data: agoraIso,
                acao: 'exportacao_ajuste_google_ads',
                lote_id: loteId,
                adjustment_type: isPartial ? 'RESTATE' : 'RETRACT',
                order_id: p.codigo
              }
            ];

            await sql`
              UPDATE pedidos SET
                google_conversion_status = 'ajustada',
                google_conversion_lote_id = ${loteId},
                updated_at = NOW(),
                historico_alteracoes = ${JSON.stringify(novoHistorico)}::jsonb
              WHERE id = ${p.id};
            `;
          }
        }

        return res.status(200).json({
          success: true,
          modo,
          lote_id: pendentes.length > 0 ? loteId : null,
          total_ajustes: pendentes.length,
          csv
        });
      } catch (err) {
        console.error('Erro ao exportar ajustes Google Ads:', err);
        return res.status(500).json({ success: false, error: err.message });
      }
    }

    // 1D. CRIAÇÃO DE PEDIDO (Site ou Manual Admin)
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
        origem = 'site',
        origem_declarada = null,
        atribuicao_consentida = false,
        consentimento_status = null,
        atribuicao = null,
        meta_fbp = null,
        meta_fbc = null,
        meta_source_url = null,
        is_teste = false
      } = req.body || {};

      if (!itens || !Array.isArray(itens) || itens.length === 0) {
        return res.status(400).json({ success: false, error: 'A lista de produtos é obrigatória.' });
      }

      // Carrega configuração dinâmica da loja (fonte única de verdade: loja_config no Neon)
      let liveLojaConfig = DEFAULT_LOJA_CONFIG;
      let estoqueSincronizado = false;
      try {
        const loaded = await loadLojaConfigFromDb(sql);
        if (loaded && loaded.config) {
          liveLojaConfig = loaded.config;
          estoqueSincronizado = loaded.estoque_sincronizado === true;
        }
      } catch (lojaErr) {
        console.warn('Aviso: falha ao carregar loja_config do Neon no pedido:', lojaErr.message);
      }
      const dynamicPricing = buildDynamicPricingTable(liveLojaConfig);

      // Bloqueio fail-closed em pedidos públicos do site: nunca libera venda sem estoque confirmado no banco
      if (origem !== 'manual_whatsapp') {
        if (!estoqueSincronizado) {
          return res.status(503).json({
            success: false,
            error: 'Estoque indisponível para confirmação no momento. Tente novamente ou consulte pelo WhatsApp.'
          });
        }
        for (const item of itens) {
          const erroDisp = checkItemAvailabilityServer(item, liveLojaConfig);
          if (erroDisp) {
            return res.status(409).json({
              success: false,
              error: erroDisp
            });
          }
        }
      }

      // Somente administrador autenticado pode marcar um pedido como teste na criação
      const isAdmin = checkAdminAuth();
      const pedidoTeste = isAdmin && is_teste === true;

      // Validação estrita dos itens e recálculo no servidor contra fraudes
      const hasKit = itens.some(i => (i.title || i.nome || '').includes('Kit'));
      let valorProdutosCalculado = 0;

      const itensProcessados = itens.map(item => {
        const title = item.title || item.nome || 'Produto Dom Duarte';
        const scent = item.scent || item.fragrancia || 'Chá Branco Real';
        const quantity = Math.max(1, parseInt(item.quantity || item.quantidade, 10) || 1);
        const precoUnitarioOficial = getOfficialPrice(title, forma_pagamento, hasKit, dynamicPricing);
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

      // Classificação segura da origem comercial com validação de consentimento no servidor
      const origemData = classifyOrigin({
        origem,
        origem_declarada,
        atribuicao_consentida: atribuicao_consentida === true,
        consentimento_status,
        atribuicao
      });

      // Garante colunas de sinais Meta CAPI no banco sem alterar pedidos antigos
      await ensureMetaSignalsSchema(sql);

      // Captura sinais do visitante SOMENTE em pedidos originados no site e sem recusa LGPD
      // (em pedidos manuais criados pelo Admin, mantém null para nunca enviar IP/UA/cookies do operador)
      const podeCapturarSinaisSite = origem === 'site' && consentimento_status !== 'rejected';
      const metaFbpSafe = podeCapturarSinaisSite ? sanitizeMetaCookie(meta_fbp, 'fb.') : null;
      const metaFbcSafe = podeCapturarSinaisSite
        ? (sanitizeMetaCookie(meta_fbc, 'fb.') || (origemData.fbclid ? `fb.1.${Date.now()}.${origemData.fbclid}` : null))
        : null;
      const metaClientIpSafe = podeCapturarSinaisSite ? getVisitorClientIp(req) : null;
      const metaUserAgentSafe = podeCapturarSinaisSite ? sanitizeTextParam(req.headers['user-agent'], 400) : null;
      const metaSourceUrlSafe = podeCapturarSinaisSite ? sanitizeMetaSourceUrl(meta_source_url || req.headers.referer) : null;

      // Gera código sequencial atômico: DD-000001
      const proximo = await sql`SELECT nextval('seq_pedidos_codigo') AS num;`;
      const codigoComercial = 'DD-' + String(proximo[0].num).padStart(6, '0');

      // Gera ID de evento de conversão único para Meta CAPI (preservado)
      const conversaoEventId = `conv_${codigoComercial}_${Date.now()}`;

      const novoPedido = await sql`
        INSERT INTO pedidos (
          codigo,
          origem,
          origem_tipo,
          origem_declarada,
          origem_identificada,
          atribuicao_consentida,
          gclid,
          gbraid,
          wbraid,
          fbclid,
          meta_fbp,
          meta_fbc,
          meta_client_ip,
          meta_user_agent,
          meta_source_url,
          utm_source,
          utm_medium,
          utm_campaign,
          utm_term,
          utm_content,
          referrer_host,
          landing_path,
          is_teste,
          moeda,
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
          google_conversion_status,
          historico_alteracoes
        ) VALUES (
          ${codigoComercial},
          ${origem},
          ${origemData.origem_tipo},
          ${origemData.origem_declarada},
          ${origemData.origem_identificada},
          ${origemData.atribuicao_consentida},
          ${origemData.gclid},
          ${origemData.gbraid},
          ${origemData.wbraid},
          ${origemData.fbclid},
          ${metaFbpSafe},
          ${metaFbcSafe},
          ${metaClientIpSafe},
          ${metaUserAgentSafe},
          ${metaSourceUrlSafe},
          ${origemData.utm_source},
          ${origemData.utm_medium},
          ${origemData.utm_campaign},
          ${origemData.utm_term},
          ${origemData.utm_content},
          ${origemData.referrer_host},
          ${origemData.landing_path},
          ${pedidoTeste},
          'BRL',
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
          'nao_elegivel',
          ${JSON.stringify([{
            data: new Date().toISOString(),
            acao: 'criacao_pedido',
            origem: origem,
            origem_tipo: origemData.origem_tipo,
            atribuicao_consentida: origemData.atribuicao_consentida,
            is_teste: pedidoTeste,
            detalhes: 'Pedido criado aguardando confirmação comercial'
          }])}::jsonb
        )
        RETURNING id, codigo, valor_total, created_at, origem_tipo, origem_identificada, atribuicao_consentida, is_teste, google_conversion_status;
      `;

      // Sincronização automática com a tabela de Clientes (somente pedidos reais com nome + WhatsApp)
      if (!pedidoTeste && cliente_nome && cliente_whatsapp) {
        try {
          const wppLimpo = String(cliente_whatsapp).replace(/\D/g, '');
          if (wppLimpo.length >= 10) {
            const aromasUnicos = [...new Set(
              itensProcessados
                .map(i => i.scent)
                .filter(s => s && s !== 'N/A')
            )].join(', ');
            const emailCliente = extractEmail(observacoes) || null;
            const obsStr = String(observacoes || '');
            const bairroMatch = obsStr.match(/(Boa Viagem|Piedade|Candeias|Barra de Jangada|Reserva do Paiva|Paiva|Casa Forte|Graças|Espinheiro|Parnamirim|Aflitos|Jaqueira|Setúbal|Setubal|Pina|Madalena|Torre|Olinda)/i);
            const bairroDetectado = bairroMatch ? bairroMatch[1] : null;
            const cidadeDetectada = detectCityFromOrderContext({ observacoes: obsStr }) || 'Recife';
            const obsCliente = obsStr
              ? `${obsStr} | Último pedido: ${codigoComercial}`
              : `Último pedido: ${codigoComercial}`;

            await sql`
              INSERT INTO clientes (
                nome, whatsapp, email, bairro, cidade, aromas_favoritos, observacoes
              ) VALUES (
                ${cliente_nome.trim()}, ${wppLimpo}, ${emailCliente}, ${bairroDetectado}, ${cidadeDetectada}, ${aromasUnicos || null}, ${obsCliente}
              )
              ON CONFLICT (whatsapp) DO UPDATE SET
                nome = EXCLUDED.nome,
                email = COALESCE(EXCLUDED.email, clientes.email),
                bairro = COALESCE(EXCLUDED.bairro, clientes.bairro),
                cidade = COALESCE(EXCLUDED.cidade, clientes.cidade),
                aromas_favoritos = COALESCE(EXCLUDED.aromas_favoritos, clientes.aromas_favoritos),
                observacoes = EXCLUDED.observacoes;
            `;
          }
        } catch (cliErr) {
          console.warn('Aviso: pedido criado, mas falha ao sincronizar tabela clientes:', cliErr.message);
        }
      }

      return res.status(201).json({
        success: true,
        message: 'Pedido criado com sucesso.',
        pedido: novoPedido[0]
      });

    } catch (err) {
      console.error('Erro ao criar pedido:', err);
      return res.status(500).json({ success: false, error: 'Falha interna ao registrar pedido.' });
    }
  }

  // =========================================================================
  // 2. GET: LISTAGEM DE PEDIDOS & MÉTRICAS FINANCEIRAS / ATRIBUIÇÃO (Admin)
  // =========================================================================
  if (req.method === 'GET') {
    if (!checkAdminAuth()) {
      return res.status(401).json({ success: false, error: 'Acesso não autorizado. Faça login novamente.' });
    }

    try {
      const { status_financeiro, origem_tipo, google_status, incluir_testes = 'true', busca, limite = 100, offset = 0 } = req.query;

      // Consulta de Métricas Resumo (Verdade Financeira: exclui is_teste = TRUE e nunca duplica receita entre plataformas)
      const metricasResumo = await sql`
        SELECT
          COUNT(*) FILTER (WHERE is_teste = FALSE)::int AS total_pedidos,
          COUNT(*) FILTER (WHERE is_teste = TRUE)::int AS pedidos_teste,
          COUNT(*) FILTER (WHERE status_financeiro = 'aguardando_pagamento' AND is_teste = FALSE)::int AS aguardando_pagamento,
          COUNT(*) FILTER (WHERE status_financeiro = 'aguardando_conferencia' AND is_teste = FALSE)::int AS aguardando_conferencia,
          COUNT(*) FILTER (WHERE status_financeiro IN ('pago', 'reembolsado_parcial') AND is_teste = FALSE)::int AS pagos,
          COUNT(*) FILTER (WHERE status_financeiro IN ('cancelado', 'reembolsado', 'estornado') AND is_teste = FALSE)::int AS cancelados,
          COALESCE(SUM(GREATEST(0, COALESCE(valor_pago, 0) - COALESCE(valor_reembolsado, 0))) FILTER (WHERE status_financeiro IN ('pago', 'reembolsado_parcial') AND is_teste = FALSE), 0)::numeric AS faturamento_confirmado,
          COALESCE(AVG(GREATEST(0, COALESCE(valor_pago, 0) - COALESCE(valor_reembolsado, 0))) FILTER (WHERE status_financeiro IN ('pago', 'reembolsado_parcial') AND is_teste = FALSE), 0)::numeric AS ticket_medio,

          -- Atribuição por plataforma (informativo — nunca somar para substituir faturamento_confirmado)
          COALESCE(SUM(GREATEST(0, COALESCE(valor_pago, 0) - COALESCE(valor_reembolsado, 0))) FILTER (
            WHERE status_financeiro IN ('pago', 'reembolsado_parcial') AND is_teste = FALSE
              AND atribuicao_consentida = TRUE
              AND (gclid IS NOT NULL OR gbraid IS NOT NULL OR wbraid IS NOT NULL OR origem_tipo = 'publicitario_google')
          ), 0)::numeric AS receita_atribuida_google,
          COALESCE(SUM(GREATEST(0, COALESCE(valor_pago, 0) - COALESCE(valor_reembolsado, 0))) FILTER (
            WHERE status_financeiro IN ('pago', 'reembolsado_parcial') AND is_teste = FALSE
              AND (fbclid IS NOT NULL OR origem_tipo = 'publicitario_meta' OR conversao_status = 'aceito')
          ), 0)::numeric AS receita_atribuida_meta,
          COALESCE(SUM(GREATEST(0, COALESCE(valor_pago, 0) - COALESCE(valor_reembolsado, 0))) FILTER (
            WHERE status_financeiro IN ('pago', 'reembolsado_parcial') AND is_teste = FALSE
              AND gclid IS NULL AND gbraid IS NULL AND wbraid IS NULL AND fbclid IS NULL
              AND origem_tipo NOT IN ('publicitario_google', 'publicitario_meta')
          ), 0)::numeric AS receita_sem_atribuicao,

          -- Status de Conversão Google Ads
          COUNT(*) FILTER (WHERE google_conversion_status = 'elegivel' AND is_teste = FALSE)::int AS google_elegiveis,
          COUNT(*) FILTER (WHERE google_conversion_status = 'elegivel_sem_gclid' AND is_teste = FALSE)::int AS google_elegiveis_sem_gclid,
          COUNT(*) FILTER (WHERE google_conversion_status IN ('exportada', 'importacao_pendente') AND is_teste = FALSE)::int AS google_exportadas,
          COUNT(*) FILTER (WHERE google_conversion_status = 'aceita' AND is_teste = FALSE)::int AS google_aceitas,
          COUNT(*) FILTER (WHERE google_conversion_status = 'rejeitada' AND is_teste = FALSE)::int AS google_rejeitadas,
          COUNT(*) FILTER (WHERE google_conversion_status = 'ajuste_pendente' AND is_teste = FALSE)::int AS google_ajustes_pendentes,

          -- Status Meta CAPI (preservados)
          COUNT(*) FILTER (WHERE conversao_status = 'pendente' AND status_financeiro = 'pago' AND is_teste = FALSE)::int AS conversoes_pendentes,
          COUNT(*) FILTER (WHERE conversao_status = 'falha' AND is_teste = FALSE)::int AS conversoes_falha
        FROM pedidos;
      `;

      // Filtros parametrizados seguros
      const termoBusca = busca ? `%${busca.trim()}%` : null;
      const filtroStatus = (status_financeiro && status_financeiro !== 'todos') ? status_financeiro : null;
      const filtroOrigem = (origem_tipo && origem_tipo !== 'todos') ? origem_tipo : null;
      const filtroGoogle = (google_status && google_status !== 'todos') ? google_status : null;
      const apenasReais = incluir_testes === 'false';
      const apenasTestes = incluir_testes === 'only';
      const lim = Math.min(500, Math.max(1, parseInt(limite, 10) || 100));
      const off = Math.max(0, parseInt(offset, 10) || 0);

      const pedidosLista = await sql`
        SELECT * FROM pedidos
        WHERE (${termoBusca}::text IS NULL OR codigo ILIKE ${termoBusca} OR cliente_nome ILIKE ${termoBusca} OR cliente_whatsapp ILIKE ${termoBusca} OR gclid ILIKE ${termoBusca})
          AND (${filtroStatus}::text IS NULL OR status_financeiro = ${filtroStatus})
          AND (${filtroOrigem}::text IS NULL OR origem_tipo = ${filtroOrigem})
          AND (${filtroGoogle}::text IS NULL OR google_conversion_status = ${filtroGoogle})
          AND (${!apenasReais} OR is_teste = FALSE)
          AND (${!apenasTestes} OR is_teste = TRUE)
        ORDER BY created_at DESC
        LIMIT ${lim} OFFSET ${off};
      `;

      return res.status(200).json({
        success: true,
        metricas: metricasResumo[0] || {},
        pedidos: pedidosLista
      });

    } catch (err) {
      console.error('Erro ao listar pedidos:', err);
      return res.status(500).json({ success: false, error: 'Erro interno ao listar pedidos.' });
    }
  }

  // =========================================================================
  // 3. PATCH: CONFIRMAÇÃO DE PAGAMENTO, CANCELAMENTOS, REEMBOLSOS E STATUS GOOGLE
  // =========================================================================
  if (req.method === 'PATCH') {
    if (!checkAdminAuth()) {
      return res.status(401).json({ success: false, error: 'Acesso não autorizado.' });
    }

    const {
      action,
      id,
      valor_pago,
      taxa_financeira = 0,
      transacao_referencia = '',
      observacoes = '',
      confirmado_por = 'Administrador',
      tipo_cancelamento,
      valor_reembolso,
      google_conversion_status,
      pular_meta_capi = false,
      is_teste
    } = req.body || {};

    if (!id) {
      return res.status(400).json({ success: false, error: 'ID do pedido obrigatório.' });
    }

    try {
      const pedidosExistentes = await sql`SELECT * FROM pedidos WHERE id = ${id} LIMIT 1;`;
      if (pedidosExistentes.length === 0) {
        return res.status(404).json({ success: false, error: 'Pedido não encontrado.' });
      }

      const pedidoAtual = pedidosExistentes[0];

      // AÇÃO A: CONFIRMAR PAGAMENTO (IDEMPOTÊNCIA ATÔMICA NO POSTGRESQL)
      if (action === 'confirmar_pagamento') {
        if (pedidoAtual.status_financeiro === 'pago' || pedidoAtual.status_financeiro === 'reembolsado_parcial') {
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

        // Elegibilidade Google Ads: somente pago, não-teste, consentido e com click ID
        let googleConvId = pedidoAtual.google_conversion_id || null;
        let googleConvStatus = 'nao_elegivel';
        if (!pedidoAtual.is_teste && pedidoAtual.atribuicao_consentida === true) {
          if (pedidoAtual.gclid) {
            googleConvId = googleConvId || `gads_${pedidoAtual.codigo}`;
            googleConvStatus = 'elegivel';
          } else if (pedidoAtual.gbraid || pedidoAtual.wbraid) {
            googleConvId = googleConvId || `gads_${pedidoAtual.codigo}`;
            googleConvStatus = 'elegivel_sem_gclid';
          }
        }

        const pularMetaCapi = pular_meta_capi === true;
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
            google_elegibilidade: googleConvStatus,
            pular_meta_capi: pularMetaCapi,
            obs: observacoes
          }
        ];

        // Atualização atômica protegida contra requisições simultâneas (T04 e T05)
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
            google_conversion_id = ${googleConvId},
            google_conversion_status = ${googleConvStatus},
            updated_at = NOW(),
            historico_alteracoes = ${JSON.stringify(novoHistorico)}::jsonb
          WHERE id = ${id} AND status_financeiro NOT IN ('pago', 'reembolsado_parcial')
          RETURNING *;
        `;

        if (pedidoAtualizado.length === 0) {
          return res.status(409).json({ success: false, error: 'Conflito de concorrência: o pedido já estava confirmado.' });
        }

        // =========================================================================
        // DISPARO SEGURO DA META CONVERSIONS API (CAPI) VIA SERVIDOR (WHATSAPP + SITE)
        // Com trava anti-duplicação quando já marcado como Pago no WhatsApp Business
        // =========================================================================
        let metaResult;
        if (pularMetaCapi) {
          await sql`
            UPDATE pedidos SET
              conversao_status = 'ignorado_wpp_business',
              conversao_processado_em = NOW(),
              conversao_resposta = 'Purchase não enviado via CAPI: venda já marcada como Paga no WhatsApp Business (anti-duplicação)'
            WHERE id = ${pedidoAtualizado[0].id};
          `;
          metaResult = {
            status: 'ignorado_wpp_business',
            detail: 'Venda já marcada como Paga no WhatsApp Business — nenhum Purchase duplicado foi enviado à Meta.'
          };
        } else {
          metaResult = await dispararMetaCapiPurchase(sql, pedidoAtualizado[0], valorPagoNum);
        }

        return res.status(200).json({
          success: true,
          message: `Pagamento do pedido ${pedidoAtualizado[0].codigo} confirmado com sucesso!`,
          meta_capi: metaResult,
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

      // AÇÃO C: CANCELAR, REEMBOLSAR (INTEGRAL OU PARCIAL) OU ESTORNAR (PRESERVA HISTÓRICO)
      if (action === 'cancelar' || action === 'reembolsar') {
        const estavaPago = pedidoAtual.status_financeiro === 'pago' || pedidoAtual.status_financeiro === 'reembolsado_parcial';
        const valorPagoOriginal = parseFloat(pedidoAtual.valor_pago || 0);
        const taxaOriginal = parseFloat(pedidoAtual.taxa_financeira || 0);

        let tipoCanc = tipo_cancelamento;
        let novoStatusFinanceiro = 'cancelado';
        let novoStatusOperacional = 'cancelado';
        let valorReembolsadoNovo = parseFloat(pedidoAtual.valor_reembolsado || 0);
        let valorLiquidoNovo = parseFloat(pedidoAtual.valor_liquido || 0);

        if (!estavaPago) {
          tipoCanc = 'cancelamento_pre_pagamento';
          novoStatusFinanceiro = 'cancelado';
          valorReembolsadoNovo = 0;
          valorLiquidoNovo = 0;
        } else {
          if (tipoCanc === 'reembolso_parcial') {
            const valReemb = parseFloat(valor_reembolso);
            if (isNaN(valReemb) || valReemb <= 0 || valReemb >= valorPagoOriginal) {
              return res.status(400).json({
                success: false,
                error: 'Para reembolso parcial, informe um valor maior que zero e menor que o valor pago.'
              });
            }
            novoStatusFinanceiro = 'reembolsado_parcial';
            novoStatusOperacional = pedidoAtual.status_operacional;
            valorReembolsadoNovo = valReemb;
            valorLiquidoNovo = Math.max(0, valorPagoOriginal - valReemb - taxaOriginal);
          } else if (tipoCanc === 'estorno_cartao') {
            novoStatusFinanceiro = 'estornado';
            valorReembolsadoNovo = valorPagoOriginal;
            valorLiquidoNovo = 0;
          } else if (action === 'reembolsar' || tipoCanc === 'reembolso_integral') {
            tipoCanc = 'reembolso_integral';
            novoStatusFinanceiro = 'reembolsado';
            valorReembolsadoNovo = valorPagoOriginal;
            valorLiquidoNovo = 0;
          } else {
            tipoCanc = 'cancelamento_pos_pagamento';
            novoStatusFinanceiro = 'cancelado';
            valorReembolsadoNovo = valorPagoOriginal;
            valorLiquidoNovo = 0;
          }
        }

        // Atualiza status da conversão Google Ads conforme histórico de exportação
        let novoGoogleStatus = pedidoAtual.google_conversion_status || 'nao_elegivel';
        if (['exportada', 'importacao_pendente', 'aceita'].includes(novoGoogleStatus)) {
          novoGoogleStatus = 'ajuste_pendente';
        } else if (['elegivel', 'elegivel_sem_gclid'].includes(novoGoogleStatus)) {
          novoGoogleStatus = 'nao_elegivel';
        }

        const novoHistorico = [
          ...(pedidoAtual.historico_alteracoes || []),
          {
            data: new Date().toISOString(),
            acao: tipoCanc,
            responsavel: confirmado_por,
            valor_pago_original: valorPagoOriginal,
            valor_reembolsado: valorReembolsadoNovo,
            google_status_anterior: pedidoAtual.google_conversion_status,
            google_status_novo: novoGoogleStatus,
            motivo: observacoes
          }
        ];

        const atualizado = await sql`
          UPDATE pedidos SET
            status_financeiro = ${novoStatusFinanceiro},
            status_operacional = ${novoStatusOperacional},
            status = ${novoStatusFinanceiro},
            valor_reembolsado = ${valorReembolsadoNovo},
            valor_liquido = ${valorLiquidoNovo},
            tipo_cancelamento = ${tipoCanc},
            cancelado_em = NOW(),
            motivo_cancelamento = ${sanitizeTextParam(observacoes, 500)},
            google_conversion_status = ${novoGoogleStatus},
            updated_at = NOW(),
            historico_alteracoes = ${JSON.stringify(novoHistorico)}::jsonb
          WHERE id = ${id}
          RETURNING *;
        `;

        return res.status(200).json({
          success: true,
          message: `Registro atualizado (${tipoCanc}). Histórico financeiro preservado.`,
          pedido: atualizado[0]
        });
      }

      // AÇÃO D: ATUALIZAR STATUS REAL DA IMPORTAÇÃO NO GOOGLE ADS (NUNCA CONSIDERA ACEITA AUTOMATICAMENTE)
      if (action === 'atualizar_google_status') {
        const permitidos = ['elegivel', 'exportada', 'importacao_pendente', 'aceita', 'rejeitada', 'ajuste_pendente', 'ajustada', 'nao_elegivel'];
        if (!permitidos.includes(google_conversion_status)) {
          return res.status(400).json({ success: false, error: 'Status de conversão Google Ads inválido.' });
        }

        if (google_conversion_status === 'aceita' && (pedidoAtual.is_teste || pedidoAtual.status_financeiro !== 'pago')) {
          return res.status(400).json({
            success: false,
            error: 'Somente pedidos reais com pagamento confirmado podem ser marcados como conversão aceita.'
          });
        }

        const obsSanitizada = sanitizeTextParam(observacoes, 500);
        if (google_conversion_status === 'rejeitada' && !obsSanitizada) {
          return res.status(400).json({
            success: false,
            error: 'Informe o motivo da rejeição retornada pelo Google Ads nas observações.'
          });
        }

        const novoHistorico = [
          ...(pedidoAtual.historico_alteracoes || []),
          {
            data: new Date().toISOString(),
            acao: 'atualizacao_status_google_ads',
            de: pedidoAtual.google_conversion_status,
            para: google_conversion_status,
            responsavel: confirmado_por,
            observacao: obsSanitizada
          }
        ];

        const atualizado = await sql`
          UPDATE pedidos SET
            google_conversion_status = ${google_conversion_status},
            google_conversion_observacao = COALESCE(${obsSanitizada}, google_conversion_observacao),
            updated_at = NOW(),
            historico_alteracoes = ${JSON.stringify(novoHistorico)}::jsonb
          WHERE id = ${id}
          RETURNING *;
        `;

        return res.status(200).json({ success: true, pedido: atualizado[0] });
      }

      // AÇÃO E: MARCAR/DESMARCAR PEDIDO DE TESTE (ISOLAMENTO DE RESULTADOS)
      if (action === 'marcar_teste') {
        const flagTeste = is_teste === true;
        const novoGoogleStatus = flagTeste ? 'nao_elegivel' : pedidoAtual.google_conversion_status;

        const novoHistorico = [
          ...(pedidoAtual.historico_alteracoes || []),
          {
            data: new Date().toISOString(),
            acao: flagTeste ? 'marcado_como_teste' : 'desmarcado_como_teste',
            responsavel: confirmado_por
          }
        ];

        const atualizado = await sql`
          UPDATE pedidos SET
            is_teste = ${flagTeste},
            google_conversion_status = ${novoGoogleStatus},
            updated_at = NOW(),
            historico_alteracoes = ${JSON.stringify(novoHistorico)}::jsonb
          WHERE id = ${id}
          RETURNING *;
        `;

        return res.status(200).json({ success: true, pedido: atualizado[0] });
      }

      // AÇÃO F: REENVIAR EVENTO PURCHASE PARA A META CAPI (opcionalmente atualizando WhatsApp/Nome do cliente)
      if (action === 'reenviar_meta_capi') {
        if (pedidoAtual.status_financeiro !== 'pago' && pedidoAtual.status_financeiro !== 'reembolsado_parcial') {
          return res.status(400).json({ success: false, error: 'Apenas pedidos pagos podem enviar Purchase para a Meta CAPI.' });
        }
        if (pedidoAtual.is_teste) {
          return res.status(400).json({ success: false, error: 'Pedidos de teste não são enviados para a Meta CAPI.' });
        }

        const novoNome = sanitizeTextParam(req.body?.cliente_nome, 160);
        const novoWhatsapp = sanitizeTextParam(req.body?.cliente_whatsapp, 40);
        let pedidoParaEnvio = pedidoAtual;

        if (novoNome || novoWhatsapp) {
          const upd = await sql`
            UPDATE pedidos SET
              cliente_nome = COALESCE(${novoNome}, cliente_nome),
              cliente_whatsapp = COALESCE(${novoWhatsapp}, cliente_whatsapp),
              updated_at = NOW()
            WHERE id = ${id}
            RETURNING *;
          `;
          pedidoParaEnvio = upd[0];
        }

        const valorConfirmado = parseFloat(pedidoParaEnvio.valor_pago || pedidoParaEnvio.valor_total || 0);
        const metaResult = await dispararMetaCapiPurchase(sql, pedidoParaEnvio, valorConfirmado);

        return res.status(200).json({
          success: metaResult.status === 'aceito',
          meta_capi: metaResult,
          message: metaResult.detail
        });
      }

      return res.status(400).json({ success: false, error: 'Ação não reconhecida.' });

    } catch (err) {
      console.error('Erro no PATCH de pedidos:', err);
      return res.status(500).json({ success: false, error: 'Erro interno ao atualizar pedido.' });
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
      if (atual.status_financeiro === 'pago' || atual.status_financeiro === 'reembolsado_parcial') {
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
      console.error('Erro no PUT de pedidos:', err);
      return res.status(500).json({ success: false, error: 'Erro interno ao editar pedido.' });
    }
  }

  // =========================================================================
  // 5. DELETE: EXCLUIR PEDIDO (BLOQUEADO PARA PEDIDOS REAIS PAGOS — PRESERVA HISTÓRICO)
  // =========================================================================
  if (req.method === 'DELETE') {
    if (!checkAdminAuth()) {
      return res.status(401).json({ success: false, error: 'Acesso não autorizado. Sessão expirada ou inválida.' });
    }

    const { id } = req.body || req.query || {};
    if (!id) {
      return res.status(400).json({ success: false, error: 'ID do pedido obrigatório para exclusão.' });
    }

    try {
      const numericId = parseInt(id, 10);
      const isNum = !isNaN(numericId) && String(numericId) === String(id).trim();
      const existente = isNum
        ? await sql`SELECT id, codigo, is_teste, status_financeiro FROM pedidos WHERE id = ${numericId} LIMIT 1;`
        : await sql`SELECT id, codigo, is_teste, status_financeiro FROM pedidos WHERE codigo = ${String(id).trim()} LIMIT 1;`;

      if (existente.length === 0) {
        return res.status(404).json({ success: false, error: 'Pedido não encontrado para exclusão.' });
      }

      const alvo = existente[0];
      if (!alvo.is_teste && ['pago', 'reembolsado_parcial', 'reembolsado', 'estornado'].includes(alvo.status_financeiro)) {
        return res.status(409).json({
          success: false,
          error: 'Pedidos reais com histórico financeiro não podem ser excluídos. Utilize Cancelamento ou Reembolso para preservar a auditoria.'
        });
      }

      const removido = await sql`
        DELETE FROM pedidos
        WHERE id = ${alvo.id}
        RETURNING id, codigo;
      `;

      return res.status(200).json({
        success: true,
        message: `Pedido ${removido[0].codigo} excluído com sucesso do banco de dados.`,
        pedido: removido[0]
      });
    } catch (err) {
      console.error('Erro ao deletar pedido:', err);
      return res.status(500).json({ success: false, error: 'Erro interno ao excluir pedido.' });
    }
  }

  return res.status(405).json({ success: false, error: 'Método não permitido.' });
}
