/**
 * DOM DUARTE | ATELIER DE AROMAS
 * Versão 2.0 — Refinamento Comercial & Experiência de Compra
 * Preços centralizados, Carrinho Responsivo, Gestão de Consentimento e Checkout WhatsApp
 */

// 1. Configuração Comercial Oficial da Dom Duarte
const WHATSAPP_NUMBER = "5581920047133";

// Tabela de Preços e Economia Oficial Centralizada (sincronizada com data/catalogo.json)
const PRICING_TABLE = {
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

// Controle central de fragrâncias temporariamente esgotadas em produtos com Vela 160g
const OUT_OF_STOCK_CANDLE_SCENTS = new Set(["cha_branco"]);

function isKitTypeWithCandle(kitType) {
  return kitType === "sacola" || kitType === "caixa" || kitType === "essencial_vela";
}

function isProductOutOfStock(title, scent) {
  const t = String(title || "");
  const sKey = getScentKeyFromName(String(scent || t));
  if (!OUT_OF_STOCK_CANDLE_SCENTS.has(sKey)) return false;
  if (t.includes("Acendedor")) return false;
  // Difusor avulso e Kit Essencial Difusor NÃO levam vela e seguem disponíveis em Chá Branco Real
  if (t.includes("Essencial") && t.includes("Difusor")) return false;
  if (t.includes("Difusor") && !t.includes("Vela") && !t.includes("Riviera") && !t.includes("Grand Luxo")) return false;
  if (t.includes("Riviera") && t.includes("Home Spray")) return false;
  return t.includes("Vela") || t.includes("Riviera") || t.includes("Grand Luxo");
}

function isSingleAvulsoItem(title) {
  const t = String(title || "");
  if (t.includes("Kit") || t.includes("Acendedor")) return false;
  return t.includes("Vela") || t.includes("Difusor");
}

function upgradeAvulsoToEssentialKit(index) {
  const item = cart[index];
  if (!item || !isSingleAvulsoItem(item.title)) return;
  const isVela = item.title.includes("Vela");
  const newTitle = isVela
    ? "Kit Essencial Vela (Vela 160g + Sacola Cristal + Cartão)"
    : "Kit Essencial Difusor (Difusor 200ml + Sacola Cristal + Cartão)";
  const newImg = isVela
    ? "assets/produtos/kit-essencial-vela.webp"
    : "assets/produtos/kit-essencial-difusor.webp";

  if (isProductOutOfStock(newTitle, item.scent)) {
    alert("Este aroma está temporariamente esgotado no Kit Essencial Vela.");
    return;
  }

  const pricing = getItemPricing(newTitle);
  const existingIdx = cart.findIndex((c, i) => i !== index && c.title === newTitle && c.scent === item.scent);
  if (existingIdx > -1) {
    cart[existingIdx].quantity += item.quantity;
    cart.splice(index, 1);
  } else {
    cart[index] = {
      ...item,
      title: newTitle,
      pricePix: pricing.pix,
      priceCard: pricing.card,
      diffPix: pricing.diff,
      image: newImg
    };
  }
  saveCartState();
  updateCartUI();
}

function upgradeAllAvulsosToEssential() {
  for (let i = cart.length - 1; i >= 0; i--) {
    if (isSingleAvulsoItem(cart[i].title)) {
      upgradeAvulsoToEssentialKit(i);
    }
  }
}

// Controle de disparo único por sessão para evento ViewContent (Pixel + CAPI)
const viewedContentKeys = new Set();
function trackViewContentOnce(key, payload) {
  if (!key || viewedContentKeys.has(key)) return;
  viewedContentKeys.add(key);
  if (typeof window.ddTrackMetaEvent === "function") {
    window.ddTrackMetaEvent("ViewContent", payload);
  } else if (window.fbq && localStorage.getItem("domduarte_cookie_consent") !== "rejected") {
    try { window.fbq("track", "ViewContent", payload); } catch (e) {}
  }
}

// Estado Global do Carrinho (Persistência no localStorage)
let cart = [];
try {
  const savedCart = localStorage.getItem("domduarte_cart");
  if (savedCart) {
    cart = JSON.parse(savedCart);
  }
} catch (e) {
  cart = [];
}

function saveCartState() {
  try {
    localStorage.setItem("domduarte_cart", JSON.stringify(cart));
  } catch (e) {
    console.error("Erro ao salvar carrinho:", e);
  }
}

// 2. Base de Dados das Fragrâncias com Descrições Sensoriais Objetivas (Sem alegações sanitárias)
const fragrancesData = {
  cha_branco: {
    name: "Chá Branco Real",
    short: "Floral, fresco e elegante.",
    tagline: "Elegância e Delicadeza • Floral Cítrico",
    description: "Fragrância refinada inspirada na atmosfera acolhedora de hotéis boutique. Combina notas florais e cítricas leves com base sutil amadeirada. Transmite frescor e requinte imediato ao ambiente.",
    top: "Lavanda Suave, Lima da Pérsia & Bambu",
    heart: "Chá Branco, Jasmim Nobre & Violeta",
    base: "Sândalo, Âmbar Dourado & Almíscar Branco"
  },
  bamboo: {
    name: "Bamboo",
    short: "Verde, leve e amadeirado.",
    tagline: "Frescor Verde e Natural",
    description: "Inspirada na exuberância botânica. O frescor de folhas de bambu e notas verdes traz leveza e agradável sensação de natureza ao ambiente.",
    top: "Bambu Verde, Bergamota & Folhas Frescas",
    heart: "Folhas de Bambu, Lírio do Vale & Jacinto",
    base: "Cedro Branco, Musgo de Carvalho & Vetiver"
  },
  lavanda: {
    name: "Lavanda Francesa",
    short: "Floral, suave e acolhedor.",
    tagline: "Atmosfera Suave e Acolhedora",
    description: "Formulação floral aveludada inspirada nos campos da Provença. Um perfume delicado que abraça os ambientes de descanso com elegância discreta.",
    top: "Flores de Lavanda Silvestre & Toque Cítrico Leve",
    heart: "Lavandim Francês, Gerânio & Rosa Suave",
    base: "Fava Tonka, Baunilha Suave & Toque Amadeirado"
  },
  vanilla: {
    name: "Vanilla Bourbon",
    short: "Adocicado, quente e envolvente.",
    tagline: "Aconchego e Sofisticação Oriental",
    description: "Baunilha madura e amadeirada com nuances de especiarias nobres e âmbar. Cria um ambiente acolhedor, sofisticado e marcante.",
    top: "Fava de Baunilha, Flor de Laranjeira & Especiarias",
    heart: "Caramelo Dourado, Orquídea & Toque de Mel",
    base: "Bourbon Amadeirado, Âmbar e Almíscar"
  },
  capim_limao: {
    name: "Capim-Limão",
    short: "Cítrico, herbal e refrescante.",
    tagline: "Sensação Olfativa de Frescor e Energia",
    description: "Notas cítricas efervescentes de capim-santo e cidreira com raspas de limão. Perfuma o ambiente com notas vibrantes, solares e refrescantes.",
    top: "Capim-Limão Fresco, Cidreira & Casca de Limão Siciliano",
    heart: "Capim-Santo, Verbena & Flor de Laranjeira",
    base: "Madeiras Claras & Toque Herbal"
  }
};

// Mapeamento dinâmico de fotos por aroma e apresentação
const scentImagesMap = {
  caixa: {
    "Chá Branco Real": "assets/produtos/colecao-cha-branco.webp",
    "Bamboo": "assets/produtos/colecao-bamboo.webp",
    "Lavanda Francesa": "assets/produtos/kit-caixa-lavanda.webp",
    "Vanilla Bourbon": "assets/produtos/kit-grand-luxo-vanilla-caixa-aberta.webp",
    "Capim-Limão": "assets/produtos/kit-caixa-capim-limao.webp"
  },
  sacola: {
    "Chá Branco Real": "assets/produtos/colecao-cha-branco.webp",
    "Bamboo": "assets/produtos/colecao-bamboo.webp",
    "Lavanda Francesa": "assets/produtos/kit-sacola-lavanda.webp",
    "Vanilla Bourbon": "assets/produtos/kit-sacola-vanilla.webp",
    "Capim-Limão": "assets/produtos/kit-sacola-capim-limao.webp"
  }
};

// 3. Inicialização DOM
document.addEventListener("DOMContentLoaded", () => {
  initConsentBanner();
  initAttributionCapture();
  initDrawerCart();
  initCardLivePreview();
  initMobileMenu();
  initScentSelectors();
  initFragranceTabs();
  initFAQ();
  initScrollReveal();
  updateCartUI();
  handleHashNavigation();
  window.addEventListener("hashchange", handleHashNavigation);

  // Rastreamento automático no Meta Pixel + CAPI desduplicado de cliques em links do WhatsApp
  document.querySelectorAll('a[href*="wa.me"]').forEach(link => {
    link.addEventListener("click", () => {
      const payload = { content_name: link.getAttribute("title") || 'WhatsApp Atendimento' };
      if (typeof window.ddTrackMetaEvent === "function") {
        window.ddTrackMetaEvent('Contact', payload);
      } else if (window.fbq && localStorage.getItem("domduarte_cookie_consent") !== "rejected") {
        try { window.fbq('track', 'Contact', payload); } catch (e) {}
      }
    });
  });
});

function handleHashNavigation() {
  const hash = window.location.hash;
  if (hash === "#velas" || hash === "#grupo-velas") {
    jumpToCatalogGroup("grupo-velas");
  } else if (hash === "#difusores" || hash === "#grupo-difusores") {
    jumpToCatalogGroup("grupo-difusores");
  } else if (hash === "#kits") {
    document.getElementById("kit-luxo")?.scrollIntoView({ behavior: "smooth" });
  }
}

function jumpToCatalogGroup(groupId, e) {
  if (e && e.preventDefault) e.preventDefault();
  resetCatalogFilter();
  const targetGroup = document.getElementById(groupId) || document.getElementById("catalogo");
  targetGroup?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function jumpToCatalogCategory(category, e) {
  if (e && e.preventDefault) e.preventDefault();
  const targetBtn = document.querySelector(`.catalog-filter-btn[data-filter="${category}"]`);
  filterCatalog(category, targetBtn);
  document.getElementById("catalogo")?.scrollIntoView({ behavior: "smooth" });
}

function resetCatalogFilter() {
  const allBtn = document.querySelector('.catalog-filter-btn[data-filter="all"]');
  filterCatalog("all", allBtn);
}

/* ==========================================================================
   GESTAO DE CONSENTIMENTO LGPD, ATRIBUICAO DE ORIGEM & META PIXEL
   ========================================================================== */
const ATTRIBUTION_STORAGE_KEY = "domduarte_attribution";
const ATTRIBUTION_TTL_MS = 90 * 24 * 60 * 60 * 1000; // Retenção máxima de 90 dias (janela Google Ads)
let pendingAttributionBuffer = null;

function sanitizeAttributionToken(val, maxLen = 180) {
  if (!val || typeof val !== "string") return null;
  const cleaned = val.trim().slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : null;
}

function readCurrentLandingAttribution() {
  try {
    const params = new URLSearchParams(window.location.search);
    let referrerHost = null;
    if (document.referrer) {
      try {
        const refUrl = new URL(document.referrer);
        if (refUrl.hostname && refUrl.hostname !== window.location.hostname) {
          referrerHost = refUrl.hostname.toLowerCase().slice(0, 180);
        }
      } catch (e) {}
    }

    return {
      gclid: sanitizeAttributionToken(params.get("gclid"), 255),
      gbraid: sanitizeAttributionToken(params.get("gbraid"), 255),
      wbraid: sanitizeAttributionToken(params.get("wbraid"), 255),
      fbclid: sanitizeAttributionToken(params.get("fbclid"), 255),
      utm_source: sanitizeAttributionToken(params.get("utm_source"), 120),
      utm_medium: sanitizeAttributionToken(params.get("utm_medium"), 120),
      utm_campaign: sanitizeAttributionToken(params.get("utm_campaign"), 180),
      utm_term: sanitizeAttributionToken(params.get("utm_term"), 180),
      utm_content: sanitizeAttributionToken(params.get("utm_content"), 180),
      referrer_host: referrerHost,
      landing_path: (window.location.pathname || "/").slice(0, 180),
      captured_at: Date.now(),
      expires_at: Date.now() + ATTRIBUTION_TTL_MS
    };
  } catch (e) {
    return null;
  }
}

function clearAttributionStorage() {
  pendingAttributionBuffer = null;
  try {
    localStorage.removeItem(ATTRIBUTION_STORAGE_KEY);
    sessionStorage.removeItem(ATTRIBUTION_STORAGE_KEY);
  } catch (e) {}
}

function persistAttributionIfConsented(candidate) {
  if (localStorage.getItem("domduarte_cookie_consent") !== "accepted") {
    return;
  }
  if (!candidate) return;

  try {
    const existingRaw = localStorage.getItem(ATTRIBUTION_STORAGE_KEY);
    let existing = null;
    if (existingRaw) {
      const parsed = JSON.parse(existingRaw);
      if (parsed && parsed.expires_at && parsed.expires_at > Date.now()) {
        existing = parsed;
      } else {
        localStorage.removeItem(ATTRIBUTION_STORAGE_KEY);
      }
    }

    const hasNewPaidOrCampaign = Boolean(
      candidate.gclid || candidate.gbraid || candidate.wbraid ||
      candidate.fbclid || candidate.utm_source || candidate.utm_medium || candidate.utm_campaign
    );

    if (hasNewPaidOrCampaign) {
      // Preserva click IDs de outra plataforma se o visitante interagiu com ambos dentro da janela (atribuição transparente)
      const merged = {
        ...candidate,
        gclid: candidate.gclid || (existing ? existing.gclid : null),
        gbraid: candidate.gbraid || (existing ? existing.gbraid : null),
        wbraid: candidate.wbraid || (existing ? existing.wbraid : null),
        fbclid: candidate.fbclid || (existing ? existing.fbclid : null)
      };
      localStorage.setItem(ATTRIBUTION_STORAGE_KEY, JSON.stringify(merged));
    } else if (!existing) {
      localStorage.setItem(ATTRIBUTION_STORAGE_KEY, JSON.stringify(candidate));
    }
  } catch (e) {}
}

function initAttributionCapture() {
  const consent = localStorage.getItem("domduarte_cookie_consent");
  if (consent === "rejected") {
    clearAttributionStorage();
    return;
  }

  const current = readCurrentLandingAttribution();
  if (consent === "accepted") {
    persistAttributionIfConsented(current);
  } else {
    // Sem consentimento explícito: mantém apenas em memória volátil da aba, sem gravar storage nem enviar dados
    pendingAttributionBuffer = current;
  }
}

function getOrderAttributionPayload() {
  const consent = localStorage.getItem("domduarte_cookie_consent");
  if (consent === "rejected") {
    clearAttributionStorage();
    return {
      atribuicao_consentida: false,
      consentimento_status: "rejected",
      atribuicao: null
    };
  }

  if (consent !== "accepted") {
    return {
      atribuicao_consentida: false,
      consentimento_status: "pendente",
      atribuicao: null
    };
  }

  try {
    const raw = localStorage.getItem(ATTRIBUTION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.expires_at && parsed.expires_at > Date.now()) {
        return {
          atribuicao_consentida: true,
          consentimento_status: "accepted",
          atribuicao: {
            gclid: parsed.gclid || null,
            gbraid: parsed.gbraid || null,
            wbraid: parsed.wbraid || null,
            fbclid: parsed.fbclid || null,
            utm_source: parsed.utm_source || null,
            utm_medium: parsed.utm_medium || null,
            utm_campaign: parsed.utm_campaign || null,
            utm_term: parsed.utm_term || null,
            utm_content: parsed.utm_content || null,
            referrer_host: parsed.referrer_host || null,
            landing_path: parsed.landing_path || "/"
          }
        };
      }
      localStorage.removeItem(ATTRIBUTION_STORAGE_KEY);
    }
  } catch (e) {}

  return {
    atribuicao_consentida: true,
    consentimento_status: "accepted",
    atribuicao: readCurrentLandingAttribution()
  };
}

function initConsentBanner() {
  const consent = localStorage.getItem("domduarte_cookie_consent");
  const banner = document.getElementById("cookieConsentBanner");

  if (!consent && banner) {
    banner.style.display = "block";
    document.body.classList.add("has-cookie-banner");
  }

  // Se já recusou, revoga rastreamento Meta Pixel e limpa atribuição local
  if (consent === "rejected") {
    clearAttributionStorage();
    if (window.fbq) {
      try { window.fbq('consent', 'revoke'); } catch (e) {}
    }
  }
}

function acceptCookies() {
  localStorage.setItem("domduarte_cookie_consent", "accepted");
  const banner = document.getElementById("cookieConsentBanner");
  if (banner) banner.style.display = "none";
  document.body.classList.remove("has-cookie-banner");
  persistAttributionIfConsented(pendingAttributionBuffer || readCurrentLandingAttribution());
  pendingAttributionBuffer = null;
  if (window.fbq) {
    try {
      window.fbq('consent', 'grant');
    } catch (e) {}
  }
  if (typeof window.ddTrackMetaEvent === "function") {
    window.ddTrackMetaEvent('PageView');
  } else if (window.fbq) {
    try { window.fbq('track', 'PageView'); } catch (e) {}
  }
}

function rejectCookies() {
  localStorage.setItem("domduarte_cookie_consent", "rejected");
  clearAttributionStorage();
  const banner = document.getElementById("cookieConsentBanner");
  if (banner) banner.style.display = "none";
  document.body.classList.remove("has-cookie-banner");
  if (window.fbq) {
    try { window.fbq('consent', 'revoke'); } catch (e) {}
  }
}

/* ==========================================================================
   VISIBILIDADE IMEDIATA DOS PRODUTOS (Sem ocultar cards no carregamento)
   ========================================================================== */
function initScrollReveal() {
  const targets = document.querySelectorAll(".reveal-on-scroll");
  targets.forEach(el => el.classList.add("revealed"));
}

/* ==========================================================================
   CARRINHO DE COMPRAS & PREÇOS EXATOS
   ========================================================================== */
function initDrawerCart() {
  const cartBtn = document.getElementById("cartToggleBtn");
  const cartClose = document.getElementById("cartCloseBtn");
  const overlay = document.getElementById("cartOverlay");

  if (cartBtn) cartBtn.addEventListener("click", openCart);
  if (cartClose) cartClose.addEventListener("click", closeCart);
  if (overlay) {
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) closeCart();
    });
  }

  const checkoutBtn = document.getElementById("checkoutWhatsappBtn");
  if (checkoutBtn) {
    checkoutBtn.addEventListener("click", proceedToWhatsApp);
  }
}

function openCart() {
  const overlay = document.getElementById("cartOverlay");
  if (overlay) {
    overlay.classList.add("open");
    // Trava a rolagem do site de fundo
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
  }
}

function closeCart() {
  const overlay = document.getElementById("cartOverlay");
  if (overlay) {
    overlay.classList.remove("open");
    // Destrava a rolagem do site
    document.body.style.overflow = "";
    document.documentElement.style.overflow = "";
  }
}

function getItemPricing(title) {
  if (title.includes("Essencial") && title.includes("Vela")) return PRICING_TABLE["Kit Essencial Vela"];
  if (title.includes("Essencial") && title.includes("Difusor")) return PRICING_TABLE["Kit Essencial Difusor"];
  if (title.includes("Riviera") && title.includes("Home Spray")) return PRICING_TABLE["Kit Riviera (Difusor + Home Spray)"];
  if (title.includes("Riviera")) return PRICING_TABLE["Kit Riviera"];
  if (title.includes("Grand Luxo")) return PRICING_TABLE["Kit Grand Luxo"];
  if (title.includes("Home Spray")) return PRICING_TABLE["Home Spray 115ml"];
  if (title.includes("Vela")) return PRICING_TABLE["Vela Aromática 160g"];
  if (title.includes("Difusor")) return PRICING_TABLE["Difusor 200ml"];
  if (title.includes("Acendedor")) {
    const hasKitInCart = cart.some(item => item.title.includes("Kit"));
    if (hasKitInCart) {
      return PRICING_TABLE["Acendedor Elétrico (Combo Kit Presente)"];
    }
    return PRICING_TABLE["Acendedor Elétrico de Plasma"];
  }
  return { pix: 69.90, card: 74.90, diff: 5.00 };
}

function addToCart(title, scent, price, image) {
  if (isProductOutOfStock(title, scent)) {
    alert("A Vela Chá Branco Real está temporariamente esgotada neste item. Escolha outra fragrância disponível (como Bamboo, Lavanda Francesa, Vanilla Bourbon ou Capim-Limão) ou leve Chá Branco Real no Difusor 200ml / Kit Essencial Difusor.");
    return;
  }

  const pricing = getItemPricing(title);
  const existingIndex = cart.findIndex(item => item.title === title && item.scent === scent);

  if (existingIndex > -1) {
    cart[existingIndex].quantity += 1;
  } else {
    cart.push({
      title,
      scent,
      pricePix: pricing.pix,
      priceCard: pricing.card,
      diffPix: pricing.diff,
      quantity: 1,
      image
    });
  }

  saveCartState();
  updateCartUI();
  openCart();

  // Disparo do evento AddToCart no Meta Pixel + CAPI desduplicado (com valor PIX exato)
  const addPayload = {
    content_name: title,
    content_category: scent,
    value: pricing.pix,
    currency: 'BRL'
  };
  if (typeof window.ddTrackMetaEvent === "function") {
    window.ddTrackMetaEvent('AddToCart', addPayload);
  } else if (window.fbq && localStorage.getItem("domduarte_cookie_consent") !== "rejected") {
    try { window.fbq('track', 'AddToCart', addPayload); } catch (e) {}
  }
}

// Interatividade em tempo real da Pré-Visualização do Cartão
function initCardLivePreview() {
  const noteEl = document.getElementById("giftCardNote");
  const previewBox = document.getElementById("cardPreviewBox");
  const previewText = document.getElementById("cardPreviewText");

  if (noteEl && previewBox && previewText) {
    noteEl.addEventListener("input", () => {
      const val = noteEl.value.trim();
      if (val.length > 0) {
        previewBox.style.display = "block";
        previewText.textContent = `"${val}"`;
      } else {
        previewBox.style.display = "none";
      }
    });
  }
}

function changeItemQuantity(index, delta) {
  if (!cart[index]) return;
  cart[index].quantity += delta;
  if (cart[index].quantity <= 0) {
    cart.splice(index, 1);
  }
  saveCartState();
  updateCartUI();
}

function removeFromCart(index) {
  cart.splice(index, 1);
  saveCartState();
  updateCartUI();
}

function updateCartUI() {
  const cartBody = document.getElementById("cartItemsContainer");
  const cartCountEl = document.getElementById("cartCount");
  const subtotalEl = document.getElementById("cartSubtotal");
  const totalPixEl = document.getElementById("cartTotalPix");
  const totalCardEl = document.getElementById("cartTotalCard");
  const economyPixEl = document.getElementById("cartEconomyPix");
  const cardInstallmentEl = document.getElementById("cartCardInstallment");

  if (!cartBody) return;

  const totalItems = cart.reduce((acc, item) => acc + item.quantity, 0);
  if (cartCountEl) cartCountEl.textContent = totalItems;

  const stickyBar = document.getElementById("mobileStickyCartBar");
  const stickyCountEl = document.getElementById("stickyCartCount");
  const stickyTotalEl = document.getElementById("stickyCartTotal");

  if (cart.length === 0) {
    cartBody.innerHTML = `
      <div class="cart-empty-message">
        <i class="fas fa-shopping-bag" style="font-size: 2.2rem; color: var(--color-gold); margin-bottom: 12px; display: block;"></i>
        Sua sacola de presentes está vazia.<br>
        Escolha uma vela, difusor ou kit para começar.
      </div>
    `;
    if (subtotalEl) subtotalEl.textContent = "R$ 0,00";
    if (totalPixEl) totalPixEl.textContent = "R$ 0,00";
    if (totalCardEl) totalCardEl.textContent = "R$ 0,00";
    if (economyPixEl) economyPixEl.textContent = "R$ 0,00";
    if (cardInstallmentEl) cardInstallmentEl.textContent = "R$ 0,00";
    if (stickyBar) stickyBar.style.display = "none";
    document.body.classList.remove("has-sticky-cart");
    const giftBoxEmpty = document.getElementById("giftCardOptionBox");
    const avulsoNoticeEmpty = document.getElementById("avulsoUpgradeNotice");
    if (giftBoxEmpty) giftBoxEmpty.style.display = "none";
    if (avulsoNoticeEmpty) avulsoNoticeEmpty.style.display = "none";
    const checkoutBtnEmpty = document.getElementById("checkoutWhatsappBtn");
    if (checkoutBtnEmpty) {
      checkoutBtnEmpty.disabled = false;
      checkoutBtnEmpty.classList.remove("btn-disabled-oos");
      const labelEmpty = checkoutBtnEmpty.querySelector("span");
      if (labelEmpty) labelEmpty.textContent = "Finalizar Pedido no WhatsApp";
    }
    return;
  }

  // Normaliza título do acendedor caso o último kit tenha sido removido ou adicionado à sacola
  const hasKitNow = cart.some(item => item.title.includes("Kit"));
  let cartTitlesAdjusted = false;
  cart.forEach(item => {
    if (item.title.includes("Acendedor")) {
      const targetTitle = hasKitNow ? "Acendedor Elétrico (Combo com Kit)" : "Acendedor Elétrico de Plasma USB";
      if (item.title !== targetTitle) {
        item.title = targetTitle;
        cartTitlesAdjusted = true;
      }
    }
  });
  if (cartTitlesAdjusted) saveCartState();

  let totalPix = 0;
  let totalCard = 0;
  let totalEconomy = 0;
  cartBody.innerHTML = "";

  cart.forEach((item, index) => {
    const itemPricing = getItemPricing(item.title);
    const itemPix = itemPricing.pix;
    const itemCard = itemPricing.card;
    const itemDiff = itemPricing.diff;
    const itemOos = isProductOutOfStock(item.title, item.scent);
    const isAvulso = isSingleAvulsoItem(item.title);
    const isKitItem = item.title.includes("Kit");

    totalPix += itemPix * item.quantity;
    totalCard += itemCard * item.quantity;
    totalEconomy += itemDiff * item.quantity;

    const packBadgeHtml = isKitItem
      ? `<div class="cart-item-pack-badge cart-item-pack-badge--kit"><i class="fas fa-gift"></i> Presente pronto: embalagem presenteável + cartão cortesia</div>`
      : isAvulso
        ? `<div class="cart-item-pack-badge cart-item-pack-badge--avulso">
             <span><i class="fas fa-box-open"></i> Produto avulso (sem sacola cristal e sem cartão)</span>
             ${!itemOos ? `<button type="button" class="btn-inline-upgrade" onclick="upgradeAvulsoToEssentialKit(${index})">Transformar em Kit Essencial (+R$ 12)</button>` : ""}
           </div>`
        : "";

    const itemEl = document.createElement("div");
    itemEl.className = "cart-item";
    itemEl.innerHTML = `
      <img src="${item.image}" alt="${item.title}" class="cart-item-img">
      <div class="cart-item-details">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 8px;">
          <h4 class="cart-item-title">${item.title}</h4>
          <button class="cart-item-remove-btn" onclick="removeFromCart(${index})" title="Remover item">
            <i class="fas fa-trash-alt"></i>
          </button>
        </div>
        <div class="cart-item-scent">Fragrância: <strong>${item.scent}</strong></div>
        ${packBadgeHtml}
        ${itemOos ? `<div class="cart-item-oos-badge"><i class="fas fa-exclamation-triangle"></i> Esgotado — remova este item para concluir</div>` : ""}
        
        <div class="cart-item-price-row">
          <div class="cart-item-price">
            R$ ${itemPix.toFixed(2).replace('.', ',')} <span class="pix-tag">no PIX</span>
          </div>
          <div class="cart-item-card-sub">
            ou R$ ${itemCard.toFixed(2).replace('.', ',')} no cartão
          </div>
        </div>

        <!-- Linha de Quantidade Visível e Fácil de Clicar no Mobile -->
        <div class="cart-item-qty-row">
          <div class="qty-control-wrapper">
            <span class="qty-label">Qtd:</span>
            <div class="qty-control">
              <button class="qty-btn" onclick="changeItemQuantity(${index}, -1)" aria-label="Diminuir quantidade">−</button>
              <span class="qty-val">${item.quantity}</span>
              <button class="qty-btn" onclick="changeItemQuantity(${index}, 1)" aria-label="Aumentar quantidade">+</button>
            </div>
          </div>
          <div class="item-subtotal-val">
            Total: <strong>R$ ${(itemPix * item.quantity).toFixed(2).replace('.', ',')}</strong>
          </div>
        </div>
      </div>
    `;
    cartBody.appendChild(itemEl);
  });

  // BLOCO DE UPSELL INTELIGENTE: Oferece o Acendedor Elétrico apenas quando há vela/kit com vela na sacola
  const hasAcendedor = cart.some(item => item.title.includes("Acendedor"));
  const hasKit = cart.some(item => item.title.includes("Kit"));
  const hasCandleItem = cart.some(item =>
    item.title.includes("Vela") ||
    item.title.includes("Riviera") ||
    item.title.includes("Grand Luxo")
  );

  if (!hasAcendedor && hasCandleItem) {
    const upsellPrice = hasKit ? 29.90 : 39.90;
    const upsellBadge = hasKit ? "✦ Condição Especial com seu Kit (Economize R$ 10)" : "✦ Complete seu Ritual de Presente";
    const upsellPriceHtml = hasKit 
      ? `<span class="cart-upsell-price"><del style="font-size: 0.75rem; color: #999; margin-right: 4px;">R$ 39,90</del> R$ 29,90 <small>no PIX</small></span>`
      : `<span class="cart-upsell-price">R$ 39,90 <small>no PIX</small></span>`;
    const upsellTitle = hasKit ? "Acendedor Elétrico (Combo com Kit)" : "Acendedor Elétrico de Plasma USB";

    const upsellEl = document.createElement("div");
    upsellEl.className = "cart-upsell-box";
    upsellEl.innerHTML = `
      <div class="cart-upsell-header">
        <span class="cart-upsell-tag">${upsellBadge}</span>
      </div>
      <div class="cart-upsell-content">
        <img src="assets/produtos/acendedor-eletrico-dourado.webp" alt="Acendedor Elétrico de Plasma" class="cart-upsell-img" width="56" height="56" loading="lazy">
        <div class="cart-upsell-info">
          <div class="cart-upsell-title">${upsellTitle}</div>
          <div class="cart-upsell-desc">${hasKit ? "Presente completo pronto para acender. Recarregável via USB." : "Haste 360°, recarregável e à prova de vento."}</div>
          <div class="cart-upsell-price-row">
            ${upsellPriceHtml}
            <button class="btn-upsell-add" onclick="handleAddSingleProduct('${upsellTitle}', 'Dourado / Preto', ${upsellPrice}, 'assets/produtos/acendedor-eletrico-dourado.webp')">
              ${hasKit ? "+ Adicionar com Desconto" : "+ Adicionar"}
            </button>
          </div>
        </div>
      </div>
    `;
    cartBody.appendChild(upsellEl);
  }

  const formattedTotalPix = `R$ ${totalPix.toFixed(2).replace('.', ',')}`;
  const formattedTotalCard = `R$ ${totalCard.toFixed(2).replace('.', ',')}`;
  const formattedEconomy = `R$ ${totalEconomy.toFixed(2).replace('.', ',')}`;
  const installmentVal = `R$ ${(totalCard / 3).toFixed(2).replace('.', ',')}`;

  if (subtotalEl) subtotalEl.textContent = formattedTotalCard;
  if (totalPixEl) totalPixEl.textContent = formattedTotalPix;
  if (totalCardEl) totalCardEl.textContent = formattedTotalCard;
  if (economyPixEl) economyPixEl.textContent = formattedEconomy;
  if (cardInstallmentEl) cardInstallmentEl.textContent = installmentVal;

  if (stickyBar) {
    stickyBar.style.display = "";
    document.body.classList.add("has-sticky-cart");
  }
  if (stickyCountEl) {
    stickyCountEl.textContent = totalItems === 1 ? "1 item na sacola" : `${totalItems} itens na sacola`;
  }
  if (stickyTotalEl) {
    stickyTotalEl.textContent = `${formattedTotalPix} no PIX`;
  }

  // Exibe campo de dedicatória SOMENTE quando há pelo menos 1 Kit na sacola;
  // Quando há apenas itens avulsos, mostra o aviso claro + botão de upgrade para Kit Essencial (+R$ 12)
  const giftBoxEl = document.getElementById("giftCardOptionBox");
  const avulsoNoticeEl = document.getElementById("avulsoUpgradeNotice");
  const btnUpgradeAllEl = document.getElementById("btnUpgradeAllAvulsos");
  const hasUpgradeableAvulso = cart.some(item => isSingleAvulsoItem(item.title) && !isProductOutOfStock(item.title, item.scent));

  if (giftBoxEl) {
    giftBoxEl.style.display = hasKitNow ? "block" : "none";
  }
  if (avulsoNoticeEl) {
    avulsoNoticeEl.style.display = !hasKitNow && hasUpgradeableAvulso ? "block" : "none";
  }
  if (btnUpgradeAllEl) {
    const qtdAvulsos = cart.reduce((acc, i) => acc + (isSingleAvulsoItem(i.title) ? i.quantity : 0), 0);
    btnUpgradeAllEl.innerHTML = qtdAvulsos > 1
      ? `<i class="fas fa-gift"></i> Transformar ${qtdAvulsos} itens em Kit Essencial (+R$ 12/un)`
      : `<i class="fas fa-gift"></i> Transformar em Kit Essencial (+R$ 12,00)`;
  }

  // Bloqueia o botão de finalizar caso exista algum item esgotado salvo anteriormente na sacola
  const checkoutBtn = document.getElementById("checkoutWhatsappBtn");
  const hasOosInCart = cart.some(item => isProductOutOfStock(item.title, item.scent));
  if (checkoutBtn) {
    checkoutBtn.disabled = hasOosInCart;
    checkoutBtn.classList.toggle("btn-disabled-oos", hasOosInCart);
    const labelSpan = checkoutBtn.querySelector("span");
    if (labelSpan) {
      labelSpan.textContent = hasOosInCart
        ? "Remova o item esgotado para finalizar"
        : "Finalizar Pedido no WhatsApp";
    }
  }
}

/* ==========================================================================
   FINALIZAÇÃO PELO WHATSAPP (SISTEMA DE GESTÃO V2.0 COM REGISTRO EM BANCO)
   ========================================================================== */
let isSubmittingOrder = false;

async function proceedToWhatsApp() {
  if (cart.length === 0) {
    alert("Adicione um produto à sua sacola antes de finalizar o pedido.");
    return;
  }

  const oosItem = cart.find(item => isProductOutOfStock(item.title, item.scent));
  if (oosItem) {
    alert(`O item "${oosItem.title}" na fragrância ${oosItem.scent} está temporariamente esgotado. Remova-o da sacola e escolha outra fragrância disponível para concluir seu pedido.`);
    return;
  }

  if (isSubmittingOrder) return;

  const checkoutBtn = document.getElementById("checkoutWhatsappBtn");
  const originalBtnHtml = checkoutBtn ? checkoutBtn.innerHTML : "";
  const isMobileBrowser = /Android|iPhone|iPad|iPod|Instagram|FBAN|FBAV/i.test(navigator.userAgent || "");
  let pendingWhatsappWindow = null;

  // No desktop, abre a aba ainda dentro do gesto do usuário para evitar bloqueio de pop-up pós-await
  if (!isMobileBrowser) {
    try {
      pendingWhatsappWindow = window.open("about:blank", "_blank");
    } catch (e) {}
  }

  let redirectedToWhatsapp = false;
  try {
    isSubmittingOrder = true;
    if (checkoutBtn) {
      checkoutBtn.disabled = true;
      checkoutBtn.innerHTML = `<i class="fas fa-spinner fa-spin" style="font-size: 1.25rem;"></i> <span>Gerando pedido no sistema...</span>`;
    }

    // Normaliza título do acendedor caso o último kit tenha sido removido ou adicionado à sacola
  const hasKitNow = cart.some(item => item.title.includes("Kit"));
  let cartTitlesAdjusted = false;
  cart.forEach(item => {
    if (item.title.includes("Acendedor")) {
      const targetTitle = hasKitNow ? "Acendedor Elétrico (Combo com Kit)" : "Acendedor Elétrico de Plasma USB";
      if (item.title !== targetTitle) {
        item.title = targetTitle;
        cartTitlesAdjusted = true;
      }
    }
  });
  if (cartTitlesAdjusted) saveCartState();

  let totalPix = 0;
    let totalCard = 0;
    let totalEconomy = 0;

    cart.forEach(item => {
      const itemPricing = getItemPricing(item.title);
      totalPix += itemPricing.pix * item.quantity;
      totalCard += itemPricing.card * item.quantity;
      totalEconomy += itemPricing.diff * item.quantity;
    });

    const noteEl = document.getElementById("giftCardNote");
    const giftNote = hasKitNow && noteEl ? noteEl.value.trim() : "";

    // 1. Criação e Validação do Pedido no Banco Neon Postgres (com atribuição consentida LGPD)
    let codigoPedido = "";
    const attributionPayload = getOrderAttributionPayload();
    try {
      const response = await fetch("/api/pedidos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itens: cart,
          forma_pagamento: "pix",
          dedicatoria_cartao: giftNote,
          origem: "site",
          atribuicao_consentida: attributionPayload.atribuicao_consentida,
          consentimento_status: attributionPayload.consentimento_status,
          atribuicao: attributionPayload.atribuicao
        })
      });

      if (response.ok) {
        const data = await response.json();
        if (data && data.pedido && data.pedido.codigo) {
          codigoPedido = data.pedido.codigo;
        }
      } else {
        console.warn("Aviso: Falha temporária na API de pedidos, prosseguindo com contingência.");
      }
    } catch (apiErr) {
      console.warn("Aviso: Conexão offline ou indisponível para registro de pedidos:", apiErr);
    }

    // 2. Dispara eventos Meta Pixel + CAPI desduplicados (InitiateCheckout e Contact)
    const icPayload = {
      value: totalPix,
      currency: 'BRL',
      num_items: cart.reduce((acc, item) => acc + item.quantity, 0),
      content_name: 'Sacola WhatsApp',
      order_id: codigoPedido || undefined
    };
    const ctPayload = { content_name: 'Finalizacao Sacola WhatsApp' };
    if (typeof window.ddTrackMetaEvent === "function") {
      window.ddTrackMetaEvent('InitiateCheckout', icPayload);
      window.ddTrackMetaEvent('Contact', ctPayload);
    } else if (window.fbq && localStorage.getItem("domduarte_cookie_consent") !== "rejected") {
      try {
        window.fbq('track', 'InitiateCheckout', icPayload);
        window.fbq('track', 'Contact', ctPayload);
      } catch (e) {}
    }

    // 3. Montagem da Mensagem do WhatsApp com o Código Comercial Único
    const formattedTotalPix = `R$ ${totalPix.toFixed(2).replace('.', ',')}`;
    const formattedTotalCard = `R$ ${totalCard.toFixed(2).replace('.', ',')}`;
    const formattedEconomy = `R$ ${totalEconomy.toFixed(2).replace('.', ',')}`;
    const installmentVal = `R$ ${(totalCard / 3).toFixed(2).replace('.', ',')}`;

    let msg = `Olá, Dom Duarte! Gostaria de finalizar meu pedido.\n\n`;
    if (codigoPedido) {
      msg += `*Pedido:* ${codigoPedido}\n\n`;
    }
    msg += `*Meu pedido:*\n`;

    cart.forEach(item => {
      const itemPricing = getItemPricing(item.title);
      const itemSubtotal = (itemPricing.pix * item.quantity).toFixed(2).replace('.', ',');
      const isAvulso = isSingleAvulsoItem(item.title);
      const isKitItem = item.title.includes("Kit");
      msg += `• Produto: ${item.title}\n`;
      msg += `  Fragrância: ${item.scent}\n`;
      if (isAvulso) {
        msg += `  Apresentação: Produto avulso (embalagem simples — sem sacola cristal e sem cartão)\n`;
      } else if (isKitItem) {
        msg += `  Apresentação: Kit pronto para presentear (embalagem presenteável + cartão cortesia)\n`;
      }
      msg += `  Quantidade: ${item.quantity}\n`;
      msg += `  Subtotal no PIX: R$ ${itemSubtotal}\n\n`;
    });

    msg += `*Totais do pedido:*\n`;
    msg += `• Total no PIX: ${formattedTotalPix} (Economia de ${formattedEconomy})\n`;
    msg += `• Total no cartão: ${formattedTotalCard} (em até 3x sem juros de ${installmentVal})\n\n`;

    msg += `*Informações para entrega:*\n`;
    msg += `• Bairro:\n`;
    msg += `• Data desejada:\n`;
    msg += `• Forma de pagamento (Pix / Cartão):\n`;
    if (hasKitNow) {
      msg += `• Cartão personalizado de presente (cortesia do kit): ${giftNote ? "Sim" : "Sim/Não"}\n`;
      if (giftNote) {
        msg += `• Mensagem do cartão: "${giftNote}"\n`;
      }
    } else {
      msg += `• Embalagem: Produto avulso (uso próprio — sem sacola cristal de presente e sem cartão)\n`;
    }

    msg += `\nAguardo a confirmação da disponibilidade e do valor da entrega.`;

    const encodedMsg = encodeURIComponent(msg);
    const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodedMsg}`;

    if (isMobileBrowser) {
      // No mobile (Safari iOS, Android e navegador interno do Instagram/Facebook), evita bloqueio de pop-up
      redirectedToWhatsapp = true;
      window.location.href = whatsappUrl;
    } else if (pendingWhatsappWindow && !pendingWhatsappWindow.closed) {
      redirectedToWhatsapp = true;
      pendingWhatsappWindow.opener = null;
      pendingWhatsappWindow.location.href = whatsappUrl;
    } else {
      const opened = window.open(whatsappUrl, "_blank", "noopener,noreferrer");
      redirectedToWhatsapp = true;
      if (!opened) {
        window.location.href = whatsappUrl;
      }
    }

  } finally {
    if (!redirectedToWhatsapp && pendingWhatsappWindow && !pendingWhatsappWindow.closed) {
      try { pendingWhatsappWindow.close(); } catch (e) {}
    }
    isSubmittingOrder = false;
    if (checkoutBtn) {
      checkoutBtn.disabled = false;
      checkoutBtn.innerHTML = originalBtnHtml;
    }
  }
}

/* ==========================================================================
   SELETORES DE FRAGRÂNCIA COM FEEDBACK SENSORIAL E IMAGEM
   ========================================================================== */
function applyKitAvailabilityState(container, kitType, scentKey) {
  if (!container || !isKitTypeWithCandle(kitType)) return;
  const isOos = OUT_OF_STOCK_CANDLE_SCENTS.has(scentKey);
  const selectorGroup = container.querySelector(".scent-selector-group");
  let alertBox = container.querySelector(".scent-oos-alert");

  if (isOos) {
    if (!alertBox && selectorGroup) {
      alertBox = document.createElement("div");
      alertBox.className = "scent-oos-alert";
      alertBox.setAttribute("role", "alert");
      selectorGroup.appendChild(alertBox);
    }
    if (alertBox) {
      alertBox.innerHTML = `<i class="fas fa-exclamation-triangle"></i> <strong>Chá Branco Real temporariamente esgotado</strong> neste kit (lote da vela em reposição). Escolha outra fragrância disponível — indicamos <strong>Bamboo</strong> ou <strong>Lavanda Francesa</strong> — ou leve Chá Branco Real no <strong>Kit Essencial Difusor</strong>.`;
      alertBox.style.display = "block";
    }
  } else if (alertBox) {
    alertBox.style.display = "none";
  }

  const addBtn = container.querySelector("button.btn-primary");
  if (addBtn) {
    if (!addBtn.dataset.originalHtml) {
      addBtn.dataset.originalHtml = addBtn.innerHTML;
    }
    addBtn.disabled = isOos;
    addBtn.classList.toggle("btn-disabled-oos", isOos);
    addBtn.setAttribute("aria-disabled", isOos ? "true" : "false");
    if (isOos) {
      addBtn.innerHTML = `<i class="fas fa-ban"></i> <span>Chá Branco Real Esgotado — Escolha outro aroma</span>`;
    } else {
      addBtn.innerHTML = addBtn.dataset.originalHtml;
    }
  }
}

function initScentSelectors() {
  const pillGroups = document.querySelectorAll(".scent-options");
  pillGroups.forEach(group => {
    const pills = group.querySelectorAll(".scent-pill");
    const container = group.closest("[data-product-box]");
    const descHintEl = container ? container.querySelector(".scent-desc-hint") : null;
    let initialKitType = container ? container.getAttribute("data-kit-type") : null;
    if (!initialKitType && container) {
      if (container.id === "featuredKitSacolaBox") initialKitType = "sacola";
      else if (container.id === "featuredKitCaixaBox") initialKitType = "caixa";
    }

    // Marca visualmente a pílula esgotada nos kits que levam vela (mantendo clicável para exibir o aviso)
    pills.forEach(pill => {
      const pKey = pill.getAttribute("data-scent") || getScentKeyFromName(pill.textContent.trim());
      if (isKitTypeWithCandle(initialKitType) && OUT_OF_STOCK_CANDLE_SCENTS.has(pKey)) {
        pill.classList.add("scent-pill--oos");
        pill.title = "Temporariamente esgotado neste kit — clique para ver opções";
      }
    });

    const activeInitially = group.querySelector(".scent-pill.active");
    if (activeInitially && container) {
      const initKey = activeInitially.getAttribute("data-scent") || getScentKeyFromName(activeInitially.textContent.trim());
      applyKitAvailabilityState(container, initialKitType, initKey);
    }

    pills.forEach(pill => {
      pill.addEventListener("click", () => {
        pills.forEach(p => p.classList.remove("active"));
        pill.classList.add("active");

        const scentText = pill.textContent.trim();
        const scentKey = pill.getAttribute("data-scent") || getScentKeyFromName(scentText);

        // Atualiza a microcopy sensorial abaixo dos botões
        if (descHintEl && fragrancesData[scentKey]) {
          descHintEl.textContent = fragrancesData[scentKey].short;
        }

        // Atualiza imagem dinâmica do kit se disponível
        if (container) {
          container.setAttribute("data-current-scent", scentText);
          let kitType = container.getAttribute("data-kit-type");
          if (!kitType) {
            if (container.id === "featuredKitSacolaBox") kitType = "sacola";
            else if (container.id === "featuredKitCaixaBox") kitType = "caixa";
          }
          applyKitAvailabilityState(container, kitType, scentKey);
          if (kitType && scentImagesMap[kitType] && scentImagesMap[kitType][scentText]) {
            updateContainerImageWithFade(container, scentImagesMap[kitType][scentText]);
          }
          let kitLabel = "Kit Riviera";
          let kitVal = 169.00;
          if (kitType === "caixa") { kitLabel = "Kit Grand Luxo"; kitVal = 219.00; }
          else if (kitType === "essencial_vela") { kitLabel = "Kit Essencial Vela"; kitVal = 81.90; }
          else if (kitType === "essencial_difusor") { kitLabel = "Kit Essencial Difusor"; kitVal = 91.90; }
          trackViewContentOnce(`kit_${kitType || "destaque"}_${scentKey}`, {
            content_name: kitLabel,
            content_category: scentText,
            content_type: "product",
            value: kitVal,
            currency: "BRL"
          });
        }
      });
    });
  });
}

function getScentKeyFromName(name) {
  if (name.includes("Chá Branco")) return "cha_branco";
  if (name.includes("Bamboo")) return "bamboo";
  if (name.includes("Lavanda")) return "lavanda";
  if (name.includes("Vanilla")) return "vanilla";
  if (name.includes("Capim-Limão")) return "capim_limao";
  return "cha_branco";
}

function updateContainerImageWithFade(container, newSrc) {
  if (!container || !newSrc) return;
  const img = container.querySelector("img");
  if (!img || img.getAttribute("src") === newSrc) return;

  img.classList.add("img-fade-out");
  setTimeout(() => {
    img.src = newSrc;
    img.onload = () => img.classList.remove("img-fade-out");
    setTimeout(() => img.classList.remove("img-fade-out"), 250);
  }, 180);
}

function handleAddFeaturedKit(kitType = "sacola") {
  if (kitType === "sacola") {
    const box = document.getElementById("featuredKitSacolaBox");
    const activePill = box ? box.querySelector(".scent-pill.active") : null;
    const scent = activePill ? activePill.textContent.trim() : "Lavanda Francesa";
    const mappedImg = scentImagesMap.sacola[scent] || "assets/produtos/kit-sacola-lavanda.webp";
    addToCart(
      "Kit Riviera (Sacola Cristal com Alça de Couro Sintético + Vela + Difusor)",
      scent,
      169.00,
      mappedImg
    );
  } else {
    const box = document.getElementById("featuredKitCaixaBox");
    const activePill = box ? box.querySelector(".scent-pill.active") : null;
    const scent = activePill ? activePill.textContent.trim() : "Vanilla Bourbon";
    const mappedImg = scentImagesMap.caixa[scent] || "assets/produtos/kit-grand-luxo-vanilla-caixa-aberta.webp";
    addToCart(
      "Kit Grand Luxo (Caixa Rígida Magnética + Vela + Difusor)",
      scent,
      219.00,
      mappedImg
    );
  }
}

function handleAddEssentialKit(type = "vela") {
  if (type === "difusor") {
    const box = document.getElementById("essentialKitDifusorBox");
    const activePill = box ? box.querySelector(".scent-pill.active") : null;
    const scent = activePill ? activePill.textContent.trim() : "Lavanda Francesa";
    addToCart(
      "Kit Essencial Difusor (Difusor 200ml + Sacola Cristal + Cartão)",
      scent,
      91.90,
      "assets/produtos/kit-essencial-difusor.webp"
    );
  } else {
    const box = document.getElementById("essentialKitVelaBox");
    const activePill = box ? box.querySelector(".scent-pill.active") : null;
    const scent = activePill ? activePill.textContent.trim() : "Vanilla Bourbon";
    addToCart(
      "Kit Essencial Vela (Vela 160g + Sacola Cristal + Cartão)",
      scent,
      81.90,
      "assets/produtos/kit-essencial-vela.webp"
    );
  }
}

function handleAddSingleProduct(title, scent, price, image) {
  addToCart(title, scent, price, image);
}

function filterCatalog(category, btnElement) {
  const filterBtns = document.querySelectorAll(".catalog-filter-btn");
  filterBtns.forEach(btn => btn.classList.remove("active"));
  if (btnElement) btnElement.classList.add("active");

  const cards = document.querySelectorAll("#mainCatalogGrid .product-card");
  cards.forEach(card => {
    const cardCategory = card.getAttribute("data-category");
    const isBestseller = card.getAttribute("data-bestseller") === "true";

    let shouldShow = false;
    if (category === "all") {
      shouldShow = true;
    } else if (category === "bestsellers") {
      shouldShow = isBestseller;
    } else if (cardCategory === category) {
      shouldShow = true;
    }

    card.style.display = shouldShow ? "flex" : "none";
    if (shouldShow) card.classList.add("revealed");
  });

  // Exibe ou oculta os cabeçalhos de cada subseção conforme haja produtos visíveis dentro dela
  const groups = document.querySelectorAll("#mainCatalogGrid .catalog-group");
  groups.forEach(group => {
    const visibleCards = Array.from(group.querySelectorAll(".product-card")).filter(
      c => c.style.display !== "none"
    );
    group.style.display = visibleCards.length > 0 ? "block" : "none";
  });

  // Aviso claro quando um filtro estiver escondendo outras categorias
  const noticeEl = document.getElementById("catalogFilterNotice");
  const noticeTextEl = document.getElementById("catalogFilterNoticeText");
  if (noticeEl && noticeTextEl) {
    const labels = {
      velas: "Exibindo apenas Velas Aromáticas 160g.",
      difusores: "Exibindo apenas Difusores de Ambientes 200ml.",
      acessorios: "Exibindo apenas Acessórios & Rituais.",
      bestsellers: "Exibindo apenas os Mais Vendidos da coleção."
    };
    if (category === "all" || !labels[category]) {
      noticeEl.style.display = "none";
    } else {
      noticeTextEl.textContent = labels[category];
      noticeEl.style.display = "flex";
      trackViewContentOnce(`catalog_${category}`, {
        content_name: `Catálogo — ${category}`,
        content_category: category,
        content_type: "product_group"
      });
    }
  }
}

function handleThumbClick(btnElement, targetSrc) {
  const mediaContainer = btnElement.closest(".featured-media, .product-media-box");
  if (!mediaContainer) return;

  const allThumbs = mediaContainer.querySelectorAll(".thumb-btn");
  allThumbs.forEach(b => b.classList.remove("active"));
  btnElement.classList.add("active");

  updateContainerImageWithFade(mediaContainer, targetSrc);
}

/* ==========================================================================
   MENU OLFATIVO (GUIA DE FRAGRÂNCIAS)
   ========================================================================== */
function initFragranceTabs() {
  const tabs = document.querySelectorAll(".fragrance-tab-btn");
  tabs.forEach(tab => {
    tab.addEventListener("click", () => {
      tabs.forEach(t => t.classList.remove("active"));
      tab.classList.add("active");

      const scentKey = tab.getAttribute("data-scent-key");
      const data = fragrancesData[scentKey];
      if (data) {
        document.getElementById("olfativeName").textContent = data.name;
        document.getElementById("olfativeTagline").textContent = data.tagline;
        document.getElementById("olfativeDesc").textContent = data.description;
        document.getElementById("olfativeTop").textContent = data.top;
        document.getElementById("olfativeHeart").textContent = data.heart;
        document.getElementById("olfativeBase").textContent = data.base;
        trackViewContentOnce(`olfativo_${scentKey}`, {
          content_name: `Guia Olfativo — ${data.name}`,
          content_category: "Guia de Fragrâncias",
          content_type: "product_group"
        });
      }
    });
  });
}

/* ==========================================================================
   ACORDEÃO DO FAQ
   ========================================================================== */
function initFAQ() {
  const faqItems = document.querySelectorAll(".faq-item");
  faqItems.forEach(item => {
    const questionBtn = item.querySelector(".faq-question");
    if (!questionBtn) return;
    questionBtn.addEventListener("click", () => {
      const isActive = item.classList.contains("active");
      faqItems.forEach(i => i.classList.remove("active"));
      if (!isActive) item.classList.add("active");
    });
  });
}

/* ==========================================================================
   MENU DE NAVEGAÇÃO MOBILE (DRAWER)
   ========================================================================== */
function initMobileMenu() {
  const menuBtn = document.getElementById("mobileMenuBtn");
  const closeBtn = document.getElementById("closeMobileMenuBtn");
  const drawer = document.getElementById("mobileMenuDrawer");
  const overlay = document.getElementById("mobileMenuOverlay");
  const navLinks = document.querySelectorAll(".mobile-nav-link");

  function openMenu() {
    if (drawer && overlay) {
      drawer.classList.add("active");
      overlay.classList.add("active");
      document.body.style.overflow = "hidden";
    }
  }

  function closeMenu() {
    if (drawer && overlay) {
      drawer.classList.remove("active");
      overlay.classList.remove("active");
      // Se o carrinho não estiver aberto, restaura rolagem
      const cartOverlay = document.getElementById("cartOverlay");
      if (!cartOverlay || !cartOverlay.classList.contains("open")) {
        document.body.style.overflow = "";
        document.documentElement.style.overflow = "";
      }
    }
  }

  if (menuBtn) menuBtn.addEventListener("click", openMenu);
  if (closeBtn) closeBtn.addEventListener("click", closeMenu);
  if (overlay) overlay.addEventListener("click", closeMenu);

  navLinks.forEach(link => {
    link.addEventListener("click", () => {
      closeMenu();
    });
  });
}
