/**
 * DOM DUARTE | ATELIER DE AROMAS
 * Versão 2.0 — Refinamento Comercial & Experiência de Compra
 * Preços centralizados, Carrinho Responsivo, Gestão de Consentimento e Checkout WhatsApp
 */

// 1. Configuração Comercial Oficial da Dom Duarte (atualizada em tempo real via /api/loja)
let WHATSAPP_NUMBER = "5581920047133";

// Tabela de Preços e Economia Oficial Centralizada (sincronizada com /api/loja)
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

let LOJA_CONFIG = {
  produtos: [
    { id: "vela_160g", chave: "Vela Aromática 160g", nome: "Vela Aromática 160g (Avulsa)", preco_pix: 69.90, preco_cartao: 74.90, parcelas: 3, ativo: true },
    { id: "difusor_200ml", chave: "Difusor 200ml", nome: "Difusor de Ambientes 200ml (Avulso)", preco_pix: 79.90, preco_cartao: 84.90, parcelas: 3, ativo: true },
    { id: "home_spray_115ml", chave: "Home Spray 115ml", nome: "Home Spray 115ml", preco_pix: 59.90, preco_cartao: 64.90, parcelas: 3, ativo: false },
    { id: "kit_essencial_vela", chave: "Kit Essencial Vela", nome: "Kit Essencial Vela", preco_pix: 81.90, preco_cartao: 86.90, parcelas: 3, ativo: true },
    { id: "kit_essencial_difusor", chave: "Kit Essencial Difusor", nome: "Kit Essencial Difusor", preco_pix: 91.90, preco_cartao: 96.90, parcelas: 3, ativo: true },
    { id: "kit_riviera", chave: "Kit Riviera", nome: "Kit Riviera", preco_pix: 169.00, preco_cartao: 179.00, parcelas: 3, ativo: true },
    { id: "kit_grand_luxo", chave: "Kit Grand Luxo", nome: "Kit Grand Luxo", preco_pix: 219.00, preco_cartao: 229.00, parcelas: 3, ativo: true },
    { id: "acendedor_usb", chave: "Acendedor Elétrico de Plasma", nome: "Acendedor Elétrico de Plasma USB", preco_pix: 39.90, preco_cartao: 44.90, parcelas: 3, ativo: true }
  ],
  // Padrão de emergência neutro e seguro: estoque 0 até confirmação do banco Neon (/api/loja)
  estoque_produtos_prontos: {
    velas: { cha_branco: 0, bamboo: 0, lavanda: 0, vanilla: 0, capim_limao: 0 },
    difusores: { cha_branco: 0, bamboo: 0, lavanda: 0, vanilla: 0, capim_limao: 0 },
    home_spray: { cha_branco: 0, bamboo: 0, lavanda: 0, vanilla: 0, capim_limao: 0 },
    acendedor: 0
  },
  ofertas: {
    upsell_acendedor: {
      ativo: true,
      apenas_com_vela: true,
      preco_combo_pix: 29.90,
      preco_combo_cartao: 34.90,
      badge_kit: "✦ Condição Especial com seu Kit (Economize R$ 10)",
      badge_avulso: "✦ Complete seu Ritual de Presente",
      descricao_kit: "Presente completo pronto para acender. Recarregável via USB.",
      descricao_avulso: "Haste 360°, recarregável e à prova de vento."
    },
    upsell_kit_essencial: {
      ativo: true,
      titulo: "Vai presentear? Transforme em Kit Essencial (+R$ 12)",
      texto: "Itens avulsos vão em embalagem simples de proteção (sem sacola de presente e sem cartão). Para receber pronto para presentear na sacola fosca translúcida com logo D, alça de couro, laço verde liso e cartão:",
      texto_botao: "Transformar em Kit Essencial"
    },
    downsell: {
      ativo: true,
      exibir_sacola_vazia: true,
      exibir_ao_remover_kit: true,
      badge: "✦ Opção Presente Pronto abaixo de R$ 100",
      titulo: "Prefere começar com um presente pronto mais acessível?",
      descricao: "Leve o Kit Essencial Vela (160g + Sacola Fosca Translúcida + Laço Verde Liso + Cartão) por R$ 81,90 no Pix ou o Kit Essencial Difusor por R$ 91,90 no Pix.",
      produto_id: "kit_essencial_difusor",
      aroma_padrao: "Chá Branco Real",
      texto_botao: "+ Adicionar Kit Essencial na Sacola"
    }
  },
  whatsapp: {
    numero: "5581920047133",
    saudacao_inicial: "Olá, Dom Duarte! Gostaria de finalizar meu pedido.",
    apresentacao_avulso: "Produto avulso (embalagem simples — sem sacola de presente e sem cartão)",
    apresentacao_kit: "Kit pronto para presentear (embalagem presenteável + cartão cortesia)",
    rodape_embalagem_avulso: "Produto avulso (uso próprio — sem sacola de presente e sem cartão)",
    rodape_final: "Aguardo a confirmação da disponibilidade e do valor da entrega.",
    msg_botao_flutuante: "Olá! Gostaria de tirar uma dúvida sobre os presentes prontos da Dom Duarte.",
    msg_entrega: "Olá! Gostaria de consultar a disponibilidade de entrega expressa para o meu bairro."
  }
};

// Controles dinâmicos de estoque e pausa sincronizados exclusivamente pelo /api/loja (Neon)
// Fail-closed: inicia em "loading" (sem liberar venda com número inventado até confirmar no banco)
let ESTOQUE_SYNC_STATUS = "loading"; // "loading" | "synced" | "error"
const OUT_OF_STOCK_CANDLE_SCENTS = new Set(["cha_branco", "bamboo", "lavanda", "vanilla", "capim_limao"]);
const OUT_OF_STOCK_DIFUSOR_SCENTS = new Set(["cha_branco", "bamboo", "lavanda", "vanilla", "capim_limao"]);
let OUT_OF_STOCK_ACENDEDOR = true;
const PAUSED_PRODUCT_IDS = new Set(["home_spray_115ml"]);
let recentlyRemovedKit = false;

function formatPriceBRL(val) {
  return `R$ ${(parseFloat(val) || 0).toFixed(2).replace(".", ",")}`;
}

function formatDiffBRL(val) {
  const n = Math.max(0, parseFloat(val) || 0);
  return Number.isInteger(n) ? `R$ ${n}` : formatPriceBRL(n);
}

function escapeHtmlSafe(val) {
  if (val === null || val === undefined) return "";
  return String(val)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getProductIdFromTitle(title) {
  const t = String(title || "");
  if (t.includes("Essencial") && t.includes("Vela")) return "kit_essencial_vela";
  if (t.includes("Essencial") && t.includes("Difusor")) return "kit_essencial_difusor";
  if (t.includes("Riviera")) return "kit_riviera";
  if (t.includes("Grand Luxo")) return "kit_grand_luxo";
  if (t.includes("Home Spray")) return "home_spray_115ml";
  if (t.includes("Acendedor")) return "acendedor_usb";
  if (t.includes("Vela")) return "vela_160g";
  if (t.includes("Difusor")) return "difusor_200ml";
  return null;
}

function getCartMaxParcelas() {
  if (Array.isArray(cart) && cart.length > 0) {
    const parcelValues = cart.map(item => {
      const pid = getProductIdFromTitle(item.title);
      const prod = pid ? getLojaProductById(pid) : null;
      return Math.min(12, Math.max(1, parseInt(prod?.parcelas, 10) || 3));
    });
    return Math.max(1, ...parcelValues);
  }
  const activeProds = (LOJA_CONFIG.produtos || []).filter(p => p && p.ativo !== false);
  if (activeProds.length === 0) return 3;
  return Math.max(1, ...activeProds.map(p => Math.min(12, Math.max(1, parseInt(p.parcelas, 10) || 3))));
}

function getLojaProductById(id) {
  return (LOJA_CONFIG.produtos || []).find(p => p.id === id) || null;
}

function isKitTypeWithCandle(kitType) {
  return kitType === "sacola" || kitType === "caixa" || kitType === "essencial_vela";
}

function isKitTypeWithDifusor(kitType) {
  return kitType === "sacola" || kitType === "caixa" || kitType === "essencial_difusor";
}

function getKitProductIdFromType(kitType) {
  if (kitType === "sacola") return "kit_riviera";
  if (kitType === "caixa") return "kit_grand_luxo";
  if (kitType === "essencial_vela") return "kit_essencial_vela";
  if (kitType === "essencial_difusor") return "kit_essencial_difusor";
  return null;
}

function isProductOutOfStock(title, scent) {
  if (ESTOQUE_SYNC_STATUS !== "synced") {
    return true;
  }
  const t = String(title || "");
  const sKey = getScentKeyFromName(String(scent || t));

  if (t.includes("Acendedor")) {
    return OUT_OF_STOCK_ACENDEDOR || PAUSED_PRODUCT_IDS.has("acendedor_usb");
  }
  if (t.includes("Essencial") && t.includes("Vela")) {
    return PAUSED_PRODUCT_IDS.has("kit_essencial_vela") || OUT_OF_STOCK_CANDLE_SCENTS.has(sKey);
  }
  if (t.includes("Essencial") && t.includes("Difusor")) {
    return PAUSED_PRODUCT_IDS.has("kit_essencial_difusor") || OUT_OF_STOCK_DIFUSOR_SCENTS.has(sKey);
  }
  if (t.includes("Riviera") && t.includes("Home Spray")) {
    return OUT_OF_STOCK_DIFUSOR_SCENTS.has(sKey);
  }
  if (t.includes("Riviera")) {
    return PAUSED_PRODUCT_IDS.has("kit_riviera") || OUT_OF_STOCK_CANDLE_SCENTS.has(sKey) || OUT_OF_STOCK_DIFUSOR_SCENTS.has(sKey);
  }
  if (t.includes("Grand Luxo")) {
    return PAUSED_PRODUCT_IDS.has("kit_grand_luxo") || OUT_OF_STOCK_CANDLE_SCENTS.has(sKey) || OUT_OF_STOCK_DIFUSOR_SCENTS.has(sKey);
  }
  if (t.includes("Vela")) {
    return PAUSED_PRODUCT_IDS.has("vela_160g") || OUT_OF_STOCK_CANDLE_SCENTS.has(sKey);
  }
  if (t.includes("Difusor")) {
    return PAUSED_PRODUCT_IDS.has("difusor_200ml") || OUT_OF_STOCK_DIFUSOR_SCENTS.has(sKey);
  }
  return false;
}

function applyStockSyncFallbackState(mode) {
  ESTOQUE_SYNC_STATUS = mode === "error" ? "error" : "loading";
  const isError = ESTOQUE_SYNC_STATUS === "error";
  const btnText = isError ? "Estoque indisponível no momento" : "Verificando estoque...";
  const alertText = isError
    ? `<i class="fas fa-exclamation-triangle"></i> <strong>Estoque indisponível para sincronização no momento.</strong> Fale conosco pelo WhatsApp para confirmar disponibilidade.`
    : "";

  document.querySelectorAll("[data-product-box][data-kit-type]").forEach(box => {
    const addBtn = box.querySelector("button.btn-primary");
    if (addBtn) {
      if (!addBtn.dataset.originalHtml) addBtn.dataset.originalHtml = addBtn.innerHTML;
      addBtn.disabled = true;
      addBtn.classList.add("btn-disabled-oos");
      addBtn.setAttribute("aria-disabled", "true");
      addBtn.innerHTML = `<i class="fas ${isError ? "fa-exclamation-circle" : "fa-spinner fa-spin"}"></i> <span>${btnText}</span>`;
    }
    const selectorGroup = box.querySelector(".scent-selector-group");
    let alertBox = box.querySelector(".scent-oos-alert");
    if (isError) {
      if (!alertBox && selectorGroup) {
        alertBox = document.createElement("div");
        alertBox.className = "scent-oos-alert";
        alertBox.setAttribute("role", "alert");
        selectorGroup.appendChild(alertBox);
      }
      if (alertBox) {
        alertBox.innerHTML = alertText;
        alertBox.style.display = "block";
      }
    } else if (alertBox) {
      alertBox.style.display = "none";
    }
  });

  document.querySelectorAll("#mainCatalogGrid .product-card[data-product-id]").forEach(card => {
    const btn = card.querySelector(".btn-card-add");
    if (btn) {
      btn.disabled = true;
      btn.classList.add("btn-disabled-oos");
      btn.setAttribute("aria-disabled", "true");
      btn.innerHTML = `<i class="fas ${isError ? "fa-exclamation-circle" : "fa-spinner fa-spin"}"></i> <span>${isError ? "Indisponível" : "Verificando..."}</span>`;
    }
    const badge = card.querySelector(".product-badge");
    if (badge) {
      if (!badge.dataset.defaultText) {
        badge.dataset.defaultText = card.getAttribute("data-default-badge") || badge.textContent.trim();
      }
      badge.classList.toggle("product-badge--oos", isError);
      badge.textContent = isError ? "Aguardando sincronização" : badge.dataset.defaultText;
    }
  });

  const checkoutBtn = document.getElementById("checkoutWhatsappBtn");
  if (checkoutBtn) {
    checkoutBtn.disabled = true;
    checkoutBtn.classList.add("btn-disabled-oos");
    const labelSpan = checkoutBtn.querySelector("span");
    if (labelSpan) {
      labelSpan.textContent = isError ? "Estoque indisponível — fale no WhatsApp" : "Verificando estoque...";
    }
  }

  updateCartUI();
}

async function loadLiveLojaConfig() {
  applyStockSyncFallbackState("loading");
  try {
    const res = await fetch("/api/loja", { cache: "no-store" });
    if (!res.ok) {
      applyStockSyncFallbackState("error");
      return;
    }
    const data = await res.json();
    const isSynced = Boolean(
      data &&
      data.success &&
      data.config &&
      data.source === "database" &&
      data.estoque_sincronizado !== false
    );
    if (isSynced) {
      ESTOQUE_SYNC_STATUS = "synced";
      applyLojaConfigToStorefront(data.config);
    } else {
      applyStockSyncFallbackState("error");
    }
  } catch (err) {
    // Fail-closed: falha de /api/loja nunca libera venda com estoque inventado
    applyStockSyncFallbackState("error");
  }
}

function applyLojaConfigToStorefront(cfg) {
  if (!cfg || typeof cfg !== "object") return;
  LOJA_CONFIG = {
    ...LOJA_CONFIG,
    ...cfg,
    produtos: Array.isArray(cfg.produtos) ? cfg.produtos : LOJA_CONFIG.produtos,
    estoque_produtos_prontos: cfg.estoque_produtos_prontos || LOJA_CONFIG.estoque_produtos_prontos,
    ofertas: {
      upsell_acendedor: { ...LOJA_CONFIG.ofertas.upsell_acendedor, ...(cfg.ofertas?.upsell_acendedor || {}) },
      upsell_kit_essencial: { ...LOJA_CONFIG.ofertas.upsell_kit_essencial, ...(cfg.ofertas?.upsell_kit_essencial || {}) },
      downsell: { ...LOJA_CONFIG.ofertas.downsell, ...(cfg.ofertas?.downsell || {}) }
    },
    whatsapp: { ...LOJA_CONFIG.whatsapp, ...(cfg.whatsapp || {}) }
  };

  // 1. WhatsApp (normaliza DDI 55 e atualiza TODOS os links wa.me da página)
  if (LOJA_CONFIG.whatsapp?.numero) {
    let digits = String(LOJA_CONFIG.whatsapp.numero).replace(/\D/g, "");
    if (digits.startsWith("0")) digits = digits.slice(1);
    if (digits.length === 10 || digits.length === 11) digits = "55" + digits;
    if (digits.length >= 12 && digits.length <= 15) {
      WHATSAPP_NUMBER = digits;
    }
  }
  document.querySelectorAll('a[href*="wa.me/"]').forEach(link => {
    const href = link.getAttribute("href") || "";
    if (/wa\.me\/\d+/.test(href)) {
      link.setAttribute("href", href.replace(/wa\.me\/\d+/, `wa.me/${WHATSAPP_NUMBER}`));
    }
  });
  const floatBtn = document.getElementById("whatsappFloatBtn");
  if (floatBtn && LOJA_CONFIG.whatsapp?.msg_botao_flutuante) {
    floatBtn.href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(LOJA_CONFIG.whatsapp.msg_botao_flutuante)}`;
  }
  const deliveryBtn = document.getElementById("whatsappDeliveryBtn");
  if (deliveryBtn && LOJA_CONFIG.whatsapp?.msg_entrega) {
    deliveryBtn.href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(LOJA_CONFIG.whatsapp.msg_entrega)}`;
  }

  // 2. Preços e Produtos Pausados
  PAUSED_PRODUCT_IDS.clear();
  for (const p of LOJA_CONFIG.produtos) {
    if (!p) continue;
    const pix = parseFloat(p.preco_pix);
    const card = parseFloat(p.preco_cartao);
    if (Number.isFinite(pix) && Number.isFinite(card)) {
      const entry = {
        pix: Number(pix.toFixed(2)),
        card: Number(card.toFixed(2)),
        diff: Number(Math.max(0, card - pix).toFixed(2))
      };
      if (p.chave) PRICING_TABLE[p.chave] = entry;
      if (p.nome) PRICING_TABLE[p.nome] = entry;
      if (p.id === "kit_riviera") PRICING_TABLE["Kit Riviera (Difusor + Home Spray)"] = entry;
    }
    if (p.ativo === false) PAUSED_PRODUCT_IDS.add(p.id);
  }

  const ua = LOJA_CONFIG.ofertas.upsell_acendedor;
  if (ua && Number.isFinite(parseFloat(ua.preco_combo_pix)) && Number.isFinite(parseFloat(ua.preco_combo_cartao))) {
    const cPix = Number(parseFloat(ua.preco_combo_pix).toFixed(2));
    const cCard = Number(parseFloat(ua.preco_combo_cartao).toFixed(2));
    PRICING_TABLE["Acendedor Elétrico (Combo Kit Presente)"] = {
      pix: cPix,
      card: cCard,
      diff: Number(Math.max(0, cCard - cPix).toFixed(2))
    };
  }

  // 3. Estoque de Produtos Prontos por Aroma
  OUT_OF_STOCK_CANDLE_SCENTS.clear();
  OUT_OF_STOCK_DIFUSOR_SCENTS.clear();
  const est = LOJA_CONFIG.estoque_produtos_prontos || {};
  const aromas = ["cha_branco", "bamboo", "lavanda", "vanilla", "capim_limao"];
  aromas.forEach(a => {
    if (Number(est.velas?.[a] ?? 0) <= 0) OUT_OF_STOCK_CANDLE_SCENTS.add(a);
    if (Number(est.difusores?.[a] ?? 0) <= 0) OUT_OF_STOCK_DIFUSOR_SCENTS.add(a);
  });
  OUT_OF_STOCK_ACENDEDOR = Number(est.acendedor ?? 0) <= 0;

  // 4. Atualiza Preços na Vitrine (Kits, Hero, Quick-Nav, Grupos e Cards Individuais)
  const kitVela = getLojaProductById("kit_essencial_vela");
  const kitDif = getLojaProductById("kit_essencial_difusor");
  const kitRiv = getLojaProductById("kit_riviera");
  const kitLux = getLojaProductById("kit_grand_luxo");
  const prodVela = getLojaProductById("vela_160g");
  const prodDif = getLojaProductById("difusor_200ml");
  const prodAcend = getLojaProductById("acendedor_usb");

  const minKitPix = Math.min(
    ...[kitVela, kitDif, kitRiv, kitLux].filter(k => k && k.ativo !== false).map(k => parseFloat(k.preco_pix) || 81.90)
  );
  const maxKitPix = Math.max(
    ...[kitVela, kitDif, kitRiv, kitLux].filter(k => k && k.ativo !== false).map(k => parseFloat(k.preco_pix) || 219.00)
  );

  const heroMinEl = document.getElementById("heroMinKitPrice");
  if (heroMinEl && Number.isFinite(minKitPix)) heroMinEl.textContent = formatPriceBRL(minKitPix);

  const qKits = document.getElementById("quickNavKitsPrice");
  if (qKits && Number.isFinite(minKitPix) && Number.isFinite(maxKitPix)) {
    qKits.textContent = `${formatPriceBRL(minKitPix)}–${Number.isInteger(maxKitPix) ? maxKitPix : maxKitPix.toFixed(2).replace(".", ",")}`;
  }
  const qVelas = document.getElementById("quickNavVelasPrice");
  if (qVelas && prodVela) qVelas.textContent = formatPriceBRL(prodVela.preco_pix);
  const qDif = document.getElementById("quickNavDifusoresPrice");
  if (qDif && prodDif) qDif.textContent = formatPriceBRL(prodDif.preco_pix);

  // Atualiza Pills de preço dos grupos
  const updateGroupPill = (groupId, prod) => {
    const pill = document.querySelector(`#${groupId} .catalog-group-price-pill`);
    if (pill && prod) pill.textContent = `${formatPriceBRL(prod.preco_pix)} no PIX`;
  };
  updateGroupPill("grupo-velas", prodVela);
  updateGroupPill("grupo-difusores", prodDif);
  updateGroupPill("grupo-acessorios", prodAcend);

  // Atualiza boxes de Kits
  document.querySelectorAll("[data-product-box][data-kit-type]").forEach(box => {
    const kitType = box.getAttribute("data-kit-type");
    const prodId = box.getAttribute("data-product-id") || getKitProductIdFromType(kitType);
    const prod = getLojaProductById(prodId);
    if (prod) {
      const diff = Math.max(0, prod.preco_cartao - prod.preco_pix);
      const parcelas = prod.parcelas || 3;
      const oldSpan = box.querySelector(".old-price");
      if (oldSpan) {
        oldSpan.innerHTML = `Cartão: <span>${formatPriceBRL(prod.preco_cartao)}</span> em até ${parcelas}x sem juros`;
      }
      const curEl = box.querySelector(".current-price");
      if (curEl) curEl.textContent = formatPriceBRL(prod.preco_pix);
      const pixTag = box.querySelector(".pix-highlight-tag");
      if (pixTag) {
        pixTag.textContent = diff > 0 ? `no PIX (Economize ${formatDiffBRL(diff)})` : "no PIX";
      }
    }

    // Atualiza pílulas de aroma e estado de disponibilidade do kit
    const pills = box.querySelectorAll(".scent-pill");
    pills.forEach(pill => {
      const pKey = pill.getAttribute("data-scent") || getScentKeyFromName(pill.textContent.trim());
      const scentOos =
        (isKitTypeWithCandle(kitType) && OUT_OF_STOCK_CANDLE_SCENTS.has(pKey)) ||
        (isKitTypeWithDifusor(kitType) && OUT_OF_STOCK_DIFUSOR_SCENTS.has(pKey));
      pill.classList.toggle("scent-pill--oos", scentOos);
      pill.title = scentOos ? "Temporariamente esgotado neste kit — clique para ver opções" : "";
    });

    const activePill = box.querySelector(".scent-pill.active");
    if (activePill) {
      const aKey = activePill.getAttribute("data-scent") || getScentKeyFromName(activePill.textContent.trim());
      applyKitAvailabilityState(box, kitType, aKey);
    }
  });

  // Atualiza cards individuais (Velas, Difusores e Acendedor)
  document.querySelectorAll("#mainCatalogGrid .product-card[data-product-id]").forEach(card => {
    const prodId = card.getAttribute("data-product-id");
    const scentKey = card.getAttribute("data-scent-key");
    const prod = getLojaProductById(prodId);
    const addTitle = card.getAttribute("data-add-title") || card.querySelector(".product-title")?.textContent?.trim() || "";
    const addScent = card.getAttribute("data-add-scent") || "";
    const addImg = card.getAttribute("data-add-image") || card.querySelector(".product-media-box img")?.getAttribute("src") || "";

    if (prod) {
      const diff = Math.max(0, prod.preco_cartao - prod.preco_pix);
      const oldSpan = card.querySelector(".product-card-old span");
      if (oldSpan) oldSpan.textContent = formatPriceBRL(prod.preco_cartao);
      const priceEl = card.querySelector(".product-card-price");
      if (priceEl) priceEl.textContent = formatPriceBRL(prod.preco_pix);
      const pixEl = card.querySelector(".product-card-pix");
      if (pixEl) pixEl.textContent = diff > 0 ? `no PIX (Economize ${formatDiffBRL(diff)})` : "no PIX";
    }

    const isPaused = PAUSED_PRODUCT_IDS.has(prodId);
    let isOos = isPaused;
    if (!isOos && prodId === "vela_160g" && scentKey) isOos = OUT_OF_STOCK_CANDLE_SCENTS.has(scentKey);
    if (!isOos && prodId === "difusor_200ml" && scentKey) isOos = OUT_OF_STOCK_DIFUSOR_SCENTS.has(scentKey);
    if (!isOos && prodId === "acendedor_usb") isOos = OUT_OF_STOCK_ACENDEDOR;

    card.classList.toggle("product-card--oos", isOos);

    const badge = card.querySelector(".product-badge");
    if (badge) {
      if (!badge.dataset.defaultText) {
        badge.dataset.defaultText = card.getAttribute("data-default-badge") || badge.textContent.trim();
      }
      badge.classList.toggle("product-badge--oos", isOos);
      badge.textContent = isOos ? (isPaused ? "Indisponível" : "Esgotado Temporariamente") : badge.dataset.defaultText;
    }

    const infoBox = card.querySelector(".product-info");
    let alertEl = card.querySelector(".scent-oos-alert");
    if (isOos) {
      if (!alertEl && infoBox) {
        alertEl = document.createElement("div");
        alertEl.className = "scent-oos-alert";
        alertEl.style.cssText = "margin-top: 0; margin-bottom: 12px;";
        const specsEl = infoBox.querySelector(".product-specs");
        if (specsEl) infoBox.insertBefore(alertEl, specsEl);
        else infoBox.appendChild(alertEl);
      }
      if (alertEl) {
        alertEl.innerHTML = `<i class="fas fa-exclamation-triangle"></i> ${addTitle} temporariamente indisponível. Escolha outra opção disponível na coleção.`;
        alertEl.style.display = "block";
      }
    } else if (alertEl) {
      alertEl.style.display = "none";
    }

    const btn = card.querySelector(".btn-card-add");
    if (btn) {
      btn.disabled = isOos;
      btn.classList.toggle("btn-disabled-oos", isOos);
      btn.setAttribute("aria-disabled", isOos ? "true" : "false");
      if (isOos) {
        btn.innerHTML = `<i class="fas fa-ban"></i> <span>Esgotado</span>`;
        btn.onclick = null;
      } else {
        btn.innerHTML = `<i class="fas fa-shopping-bag"></i> <span>Adicionar</span>`;
        const pixPrice = prod ? prod.preco_pix : 69.90;
        btn.onclick = () => handleAddSingleProduct(addTitle, addScent, pixPrice, addImg);
      }
    }
  });

  // 5. Atualiza UI do carrinho com os novos preços, estoque, upsell e downsell
  updateCartUI();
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
    ? "Kit Essencial Vela (Vela 160g + Sacola Fosca Translúcida + Cartão)"
    : "Kit Essencial Difusor (Difusor 200ml + Sacola Fosca Translúcida + Cartão)";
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
    tagline: "Aconchego e Presença Oriental",
    description: "Baunilha madura e amadeirada com nuances de especiarias nobres e âmbar. Cria um ambiente acolhedor, de bom gosto e marcante.",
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
  loadLiveLojaConfig();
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
  if (ESTOQUE_SYNC_STATUS !== "synced") {
    alert(
      ESTOQUE_SYNC_STATUS === "error"
        ? "Estoque indisponível para sincronização no momento. Fale conosco pelo WhatsApp para confirmar disponibilidade."
        : "Aguarde um instante enquanto confirmamos o estoque em tempo real."
    );
    return;
  }
  if (isProductOutOfStock(title, scent)) {
    alert(`O item "${title}" na fragrância ${scent} está temporariamente indisponível/esgotado. Escolha outra fragrância disponível na coleção.`);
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
  const targetTitle = cart[index].title || "";
  cart[index].quantity += delta;
  if (cart[index].quantity <= 0) {
    if (targetTitle.includes("Riviera") || targetTitle.includes("Grand Luxo")) {
      recentlyRemovedKit = true;
    }
    cart.splice(index, 1);
  }
  saveCartState();
  updateCartUI();
}

function removeFromCart(index) {
  const targetTitle = cart[index]?.title || "";
  if (targetTitle.includes("Riviera") || targetTitle.includes("Grand Luxo")) {
    recentlyRemovedKit = true;
  }
  cart.splice(index, 1);
  saveCartState();
  updateCartUI();
}

function resolveDownsellOffer() {
  if (ESTOQUE_SYNC_STATUS !== "synced") return null;
  const ds = LOJA_CONFIG.ofertas?.downsell;
  if (!ds || !ds.ativo) return null;

  const catalogMap = {
    kit_essencial_difusor: {
      title: "Kit Essencial Difusor (Difusor 200ml + Sacola Fosca Translúcida + Cartão)",
      image: "assets/produtos/kit-essencial-difusor.webp",
      pricingKey: "Kit Essencial Difusor"
    },
    kit_essencial_vela: {
      title: "Kit Essencial Vela (Vela 160g + Sacola Fosca Translúcida + Cartão)",
      image: "assets/produtos/kit-essencial-vela.webp",
      pricingKey: "Kit Essencial Vela"
    },
    vela_160g: {
      title: "Vela Aromática 160g",
      image: "assets/produtos/vela-lavanda-2.webp",
      pricingKey: "Vela Aromática 160g"
    },
    difusor_200ml: {
      title: "Difusor de Ambientes 200ml",
      image: "assets/produtos/difusor-cha-branco-1.webp",
      pricingKey: "Difusor 200ml"
    }
  };

  const chosen = catalogMap[ds.produto_id] || catalogMap.kit_essencial_difusor;
  const fallbackScents = [ds.aroma_padrao || "Chá Branco Real", "Bamboo", "Lavanda Francesa", "Vanilla Bourbon", "Capim-Limão"];
  const validScent = fallbackScents.find(s => !isProductOutOfStock(chosen.title, s));
  if (!validScent) return null;

  const pricing = PRICING_TABLE[chosen.pricingKey] || getItemPricing(chosen.title);
  return {
    badge: ds.badge || "✦ Opção Presente Pronto abaixo de R$ 100",
    titulo: ds.titulo || "Prefere começar com um presente pronto mais acessível?",
    descricao: ds.descricao || "",
    texto_botao: ds.texto_botao || "+ Adicionar Kit Essencial na Sacola",
    title: chosen.title,
    scent: validScent,
    pricePix: pricing.pix,
    image: chosen.image
  };
}

function addDownsellProductToCart() {
  const offer = resolveDownsellOffer();
  if (!offer) return;
  recentlyRemovedKit = false;
  addToCart(offer.title, offer.scent, offer.pricePix, offer.image);
}

function createDownsellElement() {
  const offer = resolveDownsellOffer();
  if (!offer) return null;
  const el = document.createElement("div");
  el.className = "cart-downsell-box";
  el.innerHTML = `
    <span class="cart-downsell-badge">${escapeHtmlSafe(offer.badge)}</span>
    <div class="cart-downsell-title">${escapeHtmlSafe(offer.titulo)}</div>
    <p class="cart-downsell-desc">${escapeHtmlSafe(offer.descricao)}</p>
    <div class="cart-downsell-footer">
      <div class="cart-downsell-price">${formatPriceBRL(offer.pricePix)} <small>no PIX • ${escapeHtmlSafe(offer.scent)}</small></div>
      <button type="button" class="btn-downsell-add" onclick="addDownsellProductToCart()">${escapeHtmlSafe(offer.texto_botao)}</button>
    </div>
  `;
  return el;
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
    const dsCfg = LOJA_CONFIG.ofertas?.downsell;
    if (dsCfg && dsCfg.ativo && (dsCfg.exibir_sacola_vazia || (recentlyRemovedKit && dsCfg.exibir_ao_remover_kit))) {
      const dsEl = createDownsellElement();
      if (dsEl) cartBody.appendChild(dsEl);
    }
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

    const upgradeDelta = item.title.includes("Vela")
      ? Math.max(0, (PRICING_TABLE["Kit Essencial Vela"]?.pix || 81.90) - (PRICING_TABLE["Vela Aromática 160g"]?.pix || 69.90))
      : Math.max(0, (PRICING_TABLE["Kit Essencial Difusor"]?.pix || 91.90) - (PRICING_TABLE["Difusor 200ml"]?.pix || 79.90));
    const upsellEssencialAtivo = LOJA_CONFIG.ofertas?.upsell_kit_essencial?.ativo !== false;
    const upsellEssencialBtnTxt = LOJA_CONFIG.ofertas?.upsell_kit_essencial?.texto_botao || "Transformar em Kit Essencial";

    const packBadgeHtml = isKitItem
      ? `<div class="cart-item-pack-badge cart-item-pack-badge--kit"><i class="fas fa-gift"></i> Presente pronto: embalagem presenteável + cartão cortesia</div>`
      : isAvulso
        ? `<div class="cart-item-pack-badge cart-item-pack-badge--avulso">
             <span><i class="fas fa-box-open"></i> Produto avulso (sem sacola de presente e sem cartão)</span>
             ${!itemOos && upsellEssencialAtivo ? `<button type="button" class="btn-inline-upgrade" onclick="upgradeAvulsoToEssentialKit(${index})">${escapeHtmlSafe(upsellEssencialBtnTxt)} (+${formatDiffBRL(upgradeDelta)})</button>` : ""}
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

  // BLOCO DE UPSELL INTELIGENTE: Acendedor Elétrico controlado pelo Gerenciador da Loja
  const upsellAcendCfg = LOJA_CONFIG.ofertas?.upsell_acendedor || {};
  const hasAcendedor = cart.some(item => item.title.includes("Acendedor"));
  const hasKit = cart.some(item => item.title.includes("Kit"));
  const hasCandleItem = cart.some(item =>
    item.title.includes("Vela") ||
    item.title.includes("Riviera") ||
    item.title.includes("Grand Luxo")
  );
  const canShowAcendedorUpsell =
    upsellAcendCfg.ativo !== false &&
    !hasAcendedor &&
    !OUT_OF_STOCK_ACENDEDOR &&
    !PAUSED_PRODUCT_IDS.has("acendedor_usb") &&
    (upsellAcendCfg.apenas_com_vela === false || hasCandleItem);

  if (canShowAcendedorUpsell) {
    const regularAcendPix = PRICING_TABLE["Acendedor Elétrico de Plasma"]?.pix || 39.90;
    const comboAcendPix = parseFloat(upsellAcendCfg.preco_combo_pix) || 29.90;
    const upsellPrice = hasKit ? comboAcendPix : regularAcendPix;
    const upsellBadge = hasKit
      ? (upsellAcendCfg.badge_kit || "✦ Condição Especial com seu Kit")
      : (upsellAcendCfg.badge_avulso || "✦ Complete seu Ritual de Presente");
    const upsellPriceHtml = hasKit && comboAcendPix < regularAcendPix
      ? `<span class="cart-upsell-price"><del style="font-size: 0.75rem; color: #999; margin-right: 4px;">${formatPriceBRL(regularAcendPix)}</del> ${formatPriceBRL(comboAcendPix)} <small>no PIX</small></span>`
      : `<span class="cart-upsell-price">${formatPriceBRL(upsellPrice)} <small>no PIX</small></span>`;
    const upsellTitle = hasKit ? "Acendedor Elétrico (Combo com Kit)" : "Acendedor Elétrico de Plasma USB";
    const upsellDesc = hasKit
      ? (upsellAcendCfg.descricao_kit || "Presente completo pronto para acender. Recarregável via USB.")
      : (upsellAcendCfg.descricao_avulso || "Haste 360°, recarregável e à prova de vento.");

    const upsellEl = document.createElement("div");
    upsellEl.className = "cart-upsell-box";
    upsellEl.innerHTML = `
      <div class="cart-upsell-header">
        <span class="cart-upsell-tag">${escapeHtmlSafe(upsellBadge)}</span>
      </div>
      <div class="cart-upsell-content">
        <img src="assets/produtos/acendedor-eletrico-dourado.webp" alt="Acendedor Elétrico de Plasma" class="cart-upsell-img" width="56" height="56" loading="lazy">
        <div class="cart-upsell-info">
          <div class="cart-upsell-title">${escapeHtmlSafe(upsellTitle)}</div>
          <div class="cart-upsell-desc">${escapeHtmlSafe(upsellDesc)}</div>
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

  // BLOCO DE DOWNSELL APÓS REMOÇÃO DE KIT DE MAIOR VALOR
  const downsellCfg = LOJA_CONFIG.ofertas?.downsell;
  if (downsellCfg && downsellCfg.ativo && downsellCfg.exibir_ao_remover_kit && recentlyRemovedKit && !hasKit) {
    const dsEl = createDownsellElement();
    if (dsEl) cartBody.appendChild(dsEl);
  }

  const maxParcelas = getCartMaxParcelas();
  const formattedTotalPix = `R$ ${totalPix.toFixed(2).replace('.', ',')}`;
  const formattedTotalCard = `R$ ${totalCard.toFixed(2).replace('.', ',')}`;
  const formattedEconomy = `R$ ${totalEconomy.toFixed(2).replace('.', ',')}`;
  const installmentVal = `R$ ${(totalCard / maxParcelas).toFixed(2).replace('.', ',')}`;

  if (subtotalEl) subtotalEl.textContent = formattedTotalCard;
  if (totalPixEl) totalPixEl.textContent = formattedTotalPix;
  if (totalCardEl) totalCardEl.textContent = formattedTotalCard;
  if (economyPixEl) economyPixEl.textContent = formattedEconomy;
  if (cardInstallmentEl) cardInstallmentEl.textContent = installmentVal;
  const cardInstallmentCountEl = document.getElementById("cartCardInstallmentCount");
  if (cardInstallmentCountEl) cardInstallmentCountEl.textContent = `${maxParcelas}x`;
  const trustInstallmentEl = document.getElementById("cartTrustInstallment");
  if (trustInstallmentEl) {
    trustInstallmentEl.textContent = maxParcelas > 1
      ? `Condições especiais no PIX ou Cartão em até ${maxParcelas}x sem juros`
      : `Condições especiais no PIX ou Cartão à vista`;
  }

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
  // Quando há apenas itens avulsos, mostra o aviso claro + botão de upgrade para Kit Essencial
  const giftBoxEl = document.getElementById("giftCardOptionBox");
  const avulsoNoticeEl = document.getElementById("avulsoUpgradeNotice");
  const btnUpgradeAllEl = document.getElementById("btnUpgradeAllAvulsos");
  const upsellEssencialCfg = LOJA_CONFIG.ofertas?.upsell_kit_essencial || {};
  const hasUpgradeableAvulso = cart.some(item => isSingleAvulsoItem(item.title) && !isProductOutOfStock(item.title, item.scent));

  if (giftBoxEl) {
    giftBoxEl.style.display = hasKitNow ? "block" : "none";
  }
  if (avulsoNoticeEl) {
    const showUpgrade = !hasKitNow && hasUpgradeableAvulso && upsellEssencialCfg.ativo !== false;
    avulsoNoticeEl.style.display = showUpgrade ? "block" : "none";
    const upTitleEl = avulsoNoticeEl.querySelector(".avulso-upgrade-title");
    const upTextEl = avulsoNoticeEl.querySelector(".avulso-upgrade-text");
    if (upTitleEl && upsellEssencialCfg.titulo) {
      upTitleEl.innerHTML = `<i class="fas fa-gift"></i> ${escapeHtmlSafe(upsellEssencialCfg.titulo)}`;
    }
    if (upTextEl && upsellEssencialCfg.texto) {
      upTextEl.textContent = upsellEssencialCfg.texto;
    }
  }
  if (btnUpgradeAllEl) {
    const deltaVela = Math.max(0, (PRICING_TABLE["Kit Essencial Vela"]?.pix || 81.90) - (PRICING_TABLE["Vela Aromática 160g"]?.pix || 69.90));
    const deltaDif = Math.max(0, (PRICING_TABLE["Kit Essencial Difusor"]?.pix || 91.90) - (PRICING_TABLE["Difusor 200ml"]?.pix || 79.90));
    let qtdAvulsos = 0;
    let totalUpgradeDelta = 0;
    cart.forEach(i => {
      if (isSingleAvulsoItem(i.title) && !isProductOutOfStock(i.title, i.scent)) {
        qtdAvulsos += i.quantity;
        totalUpgradeDelta += (i.title.includes("Vela") ? deltaVela : deltaDif) * i.quantity;
      }
    });
    const btnTxt = escapeHtmlSafe(upsellEssencialCfg.texto_botao || "Transformar em Kit Essencial");
    btnUpgradeAllEl.innerHTML = qtdAvulsos > 1
      ? `<i class="fas fa-gift"></i> ${btnTxt} (${qtdAvulsos} itens • +${formatPriceBRL(totalUpgradeDelta)})`
      : `<i class="fas fa-gift"></i> ${btnTxt} (+${formatPriceBRL(totalUpgradeDelta)})`;
  }

  // Bloqueia o botão de finalizar caso o estoque não esteja sincronizado ou exista item esgotado na sacola
  const checkoutBtn = document.getElementById("checkoutWhatsappBtn");
  const stockNotSynced = ESTOQUE_SYNC_STATUS !== "synced";
  const hasOosInCart = stockNotSynced || cart.some(item => isProductOutOfStock(item.title, item.scent));
  if (checkoutBtn) {
    checkoutBtn.disabled = hasOosInCart;
    checkoutBtn.classList.toggle("btn-disabled-oos", hasOosInCart);
    const labelSpan = checkoutBtn.querySelector("span");
    if (labelSpan) {
      if (ESTOQUE_SYNC_STATUS === "loading") {
        labelSpan.textContent = "Verificando estoque...";
      } else if (ESTOQUE_SYNC_STATUS === "error") {
        labelSpan.textContent = "Estoque indisponível — fale no WhatsApp";
      } else {
        labelSpan.textContent = hasOosInCart
          ? "Remova o item esgotado para finalizar"
          : "Finalizar Pedido no WhatsApp";
      }
    }
  }
}

function getMetaBrowserSignals(attributionPayload) {
  try {
    if (localStorage.getItem("domduarte_cookie_consent") === "rejected") {
      return { meta_fbp: null, meta_fbc: null, meta_source_url: null };
    }
  } catch (e) {}

  const readCookie = (name) => {
    try {
      if (typeof window.ddGetCookie === "function") return window.ddGetCookie(name);
      const m = document.cookie.match(new RegExp("(?:^|; )" + name.replace(/([.$?*|{}()[\]\\/+^])/g, "\\$1") + "=([^;]*)"));
      return m ? decodeURIComponent(m[1]) : null;
    } catch (e) {
      return null;
    }
  };

  const fbp = readCookie("_fbp");
  let fbc = readCookie("_fbc");
  if (!fbc) {
    let fbclid = null;
    try {
      fbclid = new URLSearchParams(window.location.search).get("fbclid") || attributionPayload?.atribuicao?.fbclid || null;
    } catch (e) {}
    if (fbclid) {
      fbc = `fb.1.${Date.now()}.${fbclid}`;
    }
  }

  return {
    meta_fbp: fbp && fbp.startsWith("fb.") ? fbp : null,
    meta_fbc: fbc && fbc.startsWith("fb.") ? fbc : null,
    meta_source_url: (window.location && window.location.href) ? String(window.location.href).slice(0, 500) : null
  };
}

/* ==========================================================================
   FINALIZAÇÃO PELO WHATSAPP (SISTEMA DE GESTÃO V2.0 COM REGISTRO EM BANCO)
   ========================================================================== */
let isSubmittingOrder = false;

async function proceedToWhatsApp() {
  if (ESTOQUE_SYNC_STATUS !== "synced") {
    alert("Estoque indisponível para confirmação no momento. Tente novamente ou fale conosco pelo WhatsApp.");
    return;
  }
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

    // 1. Criação e Validação do Pedido no Banco Neon Postgres (com atribuição consentida LGPD e sinais Meta _fbp/_fbc)
    let codigoPedido = "";
    const attributionPayload = getOrderAttributionPayload();
    const metaSignals = getMetaBrowserSignals(attributionPayload);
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
          atribuicao: attributionPayload.atribuicao,
          meta_fbp: metaSignals.meta_fbp,
          meta_fbc: metaSignals.meta_fbc,
          meta_source_url: metaSignals.meta_source_url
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

    // 3. Montagem da Mensagem do WhatsApp com Textos Configuráveis do Gerenciador da Loja
    const wppCfg = LOJA_CONFIG.whatsapp || {};
    const maxParcelasMsg = getCartMaxParcelas();
    const formattedTotalPix = `R$ ${totalPix.toFixed(2).replace('.', ',')}`;
    const formattedTotalCard = `R$ ${totalCard.toFixed(2).replace('.', ',')}`;
    const formattedEconomy = `R$ ${totalEconomy.toFixed(2).replace('.', ',')}`;
    const installmentVal = `R$ ${(totalCard / maxParcelasMsg).toFixed(2).replace('.', ',')}`;

    let msg = `${wppCfg.saudacao_inicial || "Olá, Dom Duarte! Gostaria de finalizar meu pedido."}\n\n`;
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
        msg += `  Apresentação: ${wppCfg.apresentacao_avulso || "Produto avulso (embalagem simples — sem sacola de presente e sem cartão)"}\n`;
      } else if (isKitItem) {
        msg += `  Apresentação: ${wppCfg.apresentacao_kit || "Kit pronto para presentear (embalagem presenteável + cartão cortesia)"}\n`;
      }
      msg += `  Quantidade: ${item.quantity}\n`;
      msg += `  Subtotal no PIX: R$ ${itemSubtotal}\n\n`;
    });

    msg += `*Totais do pedido:*\n`;
    msg += `• Total no PIX: ${formattedTotalPix} (Economia de ${formattedEconomy})\n`;
    msg += `• Total no cartão: ${formattedTotalCard} (em até ${maxParcelasMsg}x sem juros de ${installmentVal})\n\n`;

    msg += `*Informações para entrega:*\n`;
    msg += `• Bairro:\n`;
    msg += `• Data desejada:\n`;
    msg += `• Forma de pagamento (Pix / Cartão):\n`;
    if (hasKitNow) {
      msg += `• Cartão de presente (cortesia do kit): Incluso em branco para você escrever sua mensagem\n`;
      if (giftNote) {
        msg += `• Observação do cartão: "${giftNote}"\n`;
      }
    } else {
      msg += `• Embalagem: ${wppCfg.rodape_embalagem_avulso || "Produto avulso (uso próprio — sem sacola de presente e sem cartão)"}\n`;
    }

    msg += `\n${wppCfg.rodape_final || "Aguardo a confirmação da disponibilidade e do valor da entrega."}`;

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
  if (!container) return;
  if (ESTOQUE_SYNC_STATUS !== "synced") {
    const isError = ESTOQUE_SYNC_STATUS === "error";
    const addBtn = container.querySelector("button.btn-primary");
    if (addBtn) {
      if (!addBtn.dataset.originalHtml) addBtn.dataset.originalHtml = addBtn.innerHTML;
      addBtn.disabled = true;
      addBtn.classList.add("btn-disabled-oos");
      addBtn.setAttribute("aria-disabled", "true");
      addBtn.innerHTML = `<i class="fas ${isError ? "fa-exclamation-circle" : "fa-spinner fa-spin"}"></i> <span>${isError ? "Estoque indisponível no momento" : "Verificando estoque..."}</span>`;
    }
    return;
  }
  const prodId = container.getAttribute("data-product-id") || getKitProductIdFromType(kitType);
  const isPaused = prodId && PAUSED_PRODUCT_IDS.has(prodId);
  const candleOos = isKitTypeWithCandle(kitType) && OUT_OF_STOCK_CANDLE_SCENTS.has(scentKey);
  const difusorOos = isKitTypeWithDifusor(kitType) && OUT_OF_STOCK_DIFUSOR_SCENTS.has(scentKey);
  const isOos = isPaused || candleOos || difusorOos;

  const scentLabel = fragrancesData[scentKey]?.name || "Esta fragrância";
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
      if (isPaused) {
        alertBox.innerHTML = `<i class="fas fa-exclamation-triangle"></i> <strong>Este kit está temporariamente pausado na loja.</strong> Confira nossas outras opções disponíveis.`;
      } else {
        const availableAlternatives = Object.keys(fragrancesData)
          .filter(k => k !== scentKey && !(isKitTypeWithCandle(kitType) && OUT_OF_STOCK_CANDLE_SCENTS.has(k)) && !(isKitTypeWithDifusor(kitType) && OUT_OF_STOCK_DIFUSOR_SCENTS.has(k)))
          .slice(0, 2)
          .map(k => `<strong>${fragrancesData[k].name}</strong>`);
        const altHint = availableAlternatives.length > 0 ? ` Sugerimos ${availableAlternatives.join(" ou ")}.` : "";
        const difusorHint = (candleOos && !OUT_OF_STOCK_DIFUSOR_SCENTS.has(scentKey))
          ? ` Também disponível no <strong>Kit Essencial Difusor</strong>.`
          : "";
        alertBox.innerHTML = `<i class="fas fa-exclamation-triangle"></i> <strong>${scentLabel} temporariamente esgotado</strong> neste kit.${altHint}${difusorHint}`;
      }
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
      addBtn.innerHTML = isPaused
        ? `<i class="fas fa-ban"></i> <span>Kit Temporariamente Indisponível</span>`
        : `<i class="fas fa-ban"></i> <span>${scentLabel} Esgotado — Escolha outro aroma</span>`;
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
          if (kitType === "caixa") kitLabel = "Kit Grand Luxo";
          else if (kitType === "essencial_vela") kitLabel = "Kit Essencial Vela";
          else if (kitType === "essencial_difusor") kitLabel = "Kit Essencial Difusor";
          const kitVal = PRICING_TABLE[kitLabel]?.pix || 169.00;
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
      "Kit Riviera (Sacola Fosca Translúcida com Logo D e Alça de Couro + Vela + Difusor)",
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
      "Kit Essencial Difusor (Difusor 200ml + Sacola Fosca Translúcida + Cartão)",
      scent,
      91.90,
      "assets/produtos/kit-essencial-difusor.webp"
    );
  } else {
    const box = document.getElementById("essentialKitVelaBox");
    const activePill = box ? box.querySelector(".scent-pill.active") : null;
    const scent = activePill ? activePill.textContent.trim() : "Vanilla Bourbon";
    addToCart(
      "Kit Essencial Vela (Vela 160g + Sacola Fosca Translúcida + Cartão)",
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
