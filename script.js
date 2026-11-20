/**
 * DOM DUARTE | ATELIER DE AROMAS
 * Interatividade, Carrinho de Compras & Integração WhatsApp Concierge
 */

// Configuração do WhatsApp Comercial Oficial da Dom Duarte
const WHATSAPP_NUMBER = "5581920047133"; 

// Estado Global do Carrinho
let cart = [];

// Base de Dados das Fragrâncias
const fragrancesData = {
  cha_branco: {
    name: "Chá Branco Real",
    tagline: "Serenidade, Clareza & Sofisticação Nobre",
    description: "Inspirada nos lounges de luxo e resorts cinco estrelas. Uma fragrância luminosa, floral cítrica com fundo amadeirado sutil que transmite paz imediata e sensação de ambiente impecavelmente limpo.",
    top: "Lavanda Suave, Lima da Pérsia & Bambu",
    heart: "Chá Branco, Jasmim Nobre & Violeta",
    base: "Sândalo, Âmbar Dourado & Almíscar Branco"
  },
  bamboo: {
    name: "Bamboo & Alecrim Botânico",
    tagline: "Vitalidade Verde, Frescor & Harmonia",
    description: "Um mergulho na natureza orvalhada. Equilibra o frescor herbáceo do alecrim colhido na horta com a serenidade zen do bambu verde. Perfeito para salas de estar, home offices e ambientes que pedem concentração e leveza.",
    top: "Alecrim Fresco, Bergamota & Folhas Verdes",
    heart: "Bambu Asiático, Lírio do Vale & Jacinto",
    base: "Cedro Branco, Musgo de Carvalho & Vetiver"
  },
  lavanda: {
    name: "Lavanda Francesa Provençal",
    tagline: "Calmaria, Acolhimento & Noites de Sono Profundo",
    description: "Longe da lavanda sintética comum, nossa formulação utiliza notas nobres dos campos do sul da França. Uma fragrância floral aveludada que abraça o ambiente, desacelera o ritmo e induz ao relaxamento pleno.",
    top: "Flores de Lavanda Silvestre & Eucalipto Glóbulo",
    heart: "Lavandim Francês, Gerânio Bourbon & Rosa Branca",
    base: "Fava Tonka, Baunilha Macia & Patchouli Suave"
  },
  vanilla: {
    name: "Vanilla Bourbon & Especiarias",
    tagline: "Sensualidade Doce, Aconchego & Requinte",
    description: "Uma baunilha quente e amadeirada, que foge completamente do doce infantil. Remete a bibliotecas elegantes, noites de vinho e sofisticação pura com notas de âmbar e madeiras quentes.",
    top: "Fava de Baunilha, Flor de Laranjeira & Toque de Canela",
    heart: "Caramelo Dourado, Orquídea Negra & Mel",
    base: "Bourbon Amadeirado, Âmbar e Almíscar"
  },
  capim_limao: {
    name: "Capim-Limão da Fazenda",
    tagline: "Frescor Solar, Revigorante & Alegria Olfativa",
    description: "A essência do calor acolhedor e da energia renovada. Traz notas cítricas efervescentes que limpam o ar, afastam o cansaço mental e deixam o lar com perfume vibrante e receptivo.",
    top: "Capim-Limão Fresco, Cidreira & Casca de Limão Siciliano",
    heart: "Capim-Santo, Verbena & Flor de Laranjeira",
    base: "Madeiras Claras & Almíscar Verde"
  }
};

// Inicialização após o DOM carregar
document.addEventListener("DOMContentLoaded", () => {
  initDrawerCart();
  initScentSelectors();
  initFragranceTabs();
  initFAQ();
  initScrollReveal();
});

function initScrollReveal() {
  const targets = document.querySelectorAll(".pillar-card, .featured-box, .product-card, .testimonial-card, .local-banner");
  targets.forEach(el => el.classList.add("reveal-on-scroll"));

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries, obs) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("revealed");
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });

    targets.forEach(el => observer.observe(el));
  } else {
    targets.forEach(el => el.classList.add("revealed"));
  }
}

/* ==========================================================================
   1. Carrinho Drawer & Eventos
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

  // Evento do botão de checkout via WhatsApp
  const checkoutBtn = document.getElementById("checkoutWhatsappBtn");
  if (checkoutBtn) {
    checkoutBtn.addEventListener("click", proceedToWhatsApp);
  }
}

function openCart() {
  const overlay = document.getElementById("cartOverlay");
  if (overlay) overlay.classList.add("open");
}

function closeCart() {
  const overlay = document.getElementById("cartOverlay");
  if (overlay) overlay.classList.remove("open");
}

function addToCart(title, scent, price, image) {
  const existingIndex = cart.findIndex(item => item.title === title && item.scent === scent);
  if (existingIndex > -1) {
    cart[existingIndex].quantity += 1;
  } else {
    cart.push({
      title,
      scent,
      price: parseFloat(price),
      quantity: 1,
      image
    });
  }
  updateCartUI();
  openCart();
}

function removeFromCart(index) {
  cart.splice(index, 1);
  updateCartUI();
}

function updateCartUI() {
  const cartBody = document.getElementById("cartItemsContainer");
  const cartCountEl = document.getElementById("cartCount");
  const subtotalEl = document.getElementById("cartSubtotal");
  const totalEl = document.getElementById("cartTotal");

  if (!cartBody) return;

  const totalItems = cart.reduce((acc, item) => acc + item.quantity, 0);
  if (cartCountEl) cartCountEl.textContent = totalItems;

  if (cart.length === 0) {
    cartBody.innerHTML = `
      <div class="cart-empty-message">
        <i class="fas fa-shopping-bag" style="font-size: 2.2rem; color: var(--color-gold); margin-bottom: 12px; display: block;"></i>
        Sua sacola de presentes está vazia.<br>
        Escolha uma vela, difusor ou kit para começar.
      </div>
    `;
    if (subtotalEl) subtotalEl.textContent = "R$ 0,00";
    if (totalEl) totalEl.textContent = "R$ 0,00";
    return;
  }

  let subtotal = 0;
  cartBody.innerHTML = "";

  cart.forEach((item, index) => {
    subtotal += item.price * item.quantity;
    const itemEl = document.createElement("div");
    itemEl.className = "cart-item";
    itemEl.innerHTML = `
      <img src="${item.image}" alt="${item.title}" class="cart-item-img">
      <div class="cart-item-details">
        <h4 class="cart-item-title">${item.title}</h4>
        <div class="cart-item-scent">Aroma: ${item.scent}</div>
        <div class="cart-item-price">${item.quantity}x R$ ${item.price.toFixed(2).replace('.', ',')}</div>
        <button class="cart-item-remove" onclick="removeFromCart(${index})">Remover</button>
      </div>
    `;
    cartBody.appendChild(itemEl);
  });

  const formattedTotal = `R$ ${subtotal.toFixed(2).replace('.', ',')}`;
  if (subtotalEl) subtotalEl.textContent = formattedTotal;
  if (totalEl) totalEl.textContent = formattedTotal;
}

/* ==========================================================================
   2. Checkout WhatsApp Inteligente
   ========================================================================== */
function proceedToWhatsApp() {
  if (cart.length === 0) {
    alert("Adicione um produto à sua sacola antes de finalizar o pedido.");
    return;
  }

  let subtotal = cart.reduce((acc, item) => acc + (item.price * item.quantity), 0);
  
  // Captura mensagem opcional de dedicatória para o cartão de presente
  const noteEl = document.getElementById("giftCardNote");
  const giftNote = noteEl ? noteEl.value.trim() : "";

  let msg = `🌿 *NOVO PEDIDO - DOM DUARTE ATELIER DE AROMAS*\n`;
  msg += `Olá! Gostaria de encomendar os seguintes itens de presente:\n\n`;

  cart.forEach(item => {
    msg += `• *${item.quantity}x ${item.title}*\n`;
    msg += `  ▫ Fragrância: ${item.scent}\n`;
    msg += `  ▫ Valor: R$ ${(item.price * item.quantity).toFixed(2).replace('.', ',')}\n\n`;
  });

  msg += `━━━━━━━━━━━━━━━━━━━━\n`;
  msg += `*TOTAL DO PEDIDO:* R$ ${subtotal.toFixed(2).replace('.', ',')}\n`;
  msg += `📍 *Entrega:* Recife / Jaboatão / Região Metropolitana\n`;
  
  if (giftNote) {
    msg += `✍ *Dedicatória para o Cartão:* "${giftNote}"\n`;
  } else {
    msg += `▫ (Opcional) Nome para dedicatória no cartão: _____________\n`;
  }
  
  msg += `▫ Gostaria de verificar a entrega expressa via motoboy e os dados para pagamento.\n`;

  const encodedMsg = encodeURIComponent(msg);
  const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodedMsg}`;
  window.open(whatsappUrl, "_blank");
}

// Mapeamento dinâmico de fotos por aroma e tipo de produto
const scentImagesMap = {
  caixa: {
    "Chá Branco Real": "assets/produtos/kit-caixa-capim-limao.jpg",
    "Bamboo & Alecrim": "assets/produtos/kit-caixa-capim-limao2.jpg",
    "Lavanda Francesa": "assets/produtos/kit-caixa-lavanda.jpg",
    "Vanilla Bourbon": "assets/produtos/kit-caixa-vanila.jpg",
    "Capim-Limão": "assets/produtos/kit-caixa-capim-limao.jpg"
  },
  sacola: {
    "Chá Branco Real": "assets/produtos/kit-sacola-vanilla.jpg",
    "Bamboo & Alecrim": "assets/produtos/kit-sacola-capim-limao.jpg",
    "Lavanda Francesa": "assets/produtos/kit-sacola-lavanda.jpg",
    "Vanilla Bourbon": "assets/produtos/kit-sacola-vanilla.jpg",
    "Capim-Limão": "assets/produtos/kit-sacola-capim-limao.jpg"
  },
  vela: {
    "Chá Branco": "assets/produtos/vela-venilla-livro.jpg",
    "Lavanda": "assets/produtos/vela-lavanda.jpg",
    "Lavanda Francesa": "assets/produtos/vela-lavanda.jpg",
    "Vanilla": "assets/produtos/vela-venilla.jpg",
    "Vanilla Bourbon": "assets/produtos/vela-venilla.jpg",
    "Capim-Limão": "assets/produtos/vela-capim-limao-quarto.jpg",
    "Bamboo": "assets/produtos/vela-capim-limao-banheiro-spa.jpg"
  },
  difusor: {
    "Chá Branco": "assets/produtos/difusor-cha-branco.jpg",
    "Chá Branco Real": "assets/produtos/difusor-cha-branco.jpg",
    "Capim-Limão": "assets/produtos/difusor-capim-limao.jpg",
    "Vanilla": "assets/produtos/difusor-vanilla-quarto.jpg",
    "Vanilla Bourbon": "assets/produtos/difusor-vanilla-quarto.jpg",
    "Lavanda": "assets/produtos/colocar-o-difusor-de-ch-branco-do-banheiro-spa-em.jpg",
    "Lavanda Francesa": "assets/produtos/colocar-o-difusor-de-ch-branco-do-banheiro-spa-em.jpg",
    "Bamboo": "assets/produtos/difusor-capim-limao-banheirospa.jpg"
  },
  relax: {
    "Lavanda Francesa": "assets/produtos/vela-lavanda-banheiro.jpg",
    "Vanilla Bourbon": "assets/produtos/vela-venilla-banheiro.jpg"
  }
};

function updateContainerImageWithFade(container, newSrc) {
  if (!container || !newSrc) return;
  const img = container.querySelector("img");
  if (!img || img.getAttribute("src") === newSrc) return;

  img.classList.add("img-fade-out");
  setTimeout(() => {
    img.src = newSrc;
    img.onload = () => {
      img.classList.remove("img-fade-out");
    };
    // Fallback de segurança se carregar do cache
    setTimeout(() => img.classList.remove("img-fade-out"), 250);
  }, 180);
}

function handleAddSingleProduct(title, scent, price, image) {
  addToCart(title, scent, price, image);
}

// Filtro rápido de categorias no catálogo
function filterCatalog(category, btnElement) {
  const filterBtns = document.querySelectorAll(".catalog-filter-btn");
  filterBtns.forEach(btn => btn.classList.remove("active"));
  if (btnElement) btnElement.classList.add("active");

  const cards = document.querySelectorAll("#mainCatalogGrid .product-card");
  cards.forEach(card => {
    const cardCategory = card.getAttribute("data-category");
    if (category === "all" || cardCategory === category) {
      card.style.display = "flex";
      card.classList.add("revealed");
    } else {
      card.style.display = "none";
    }
  });
}

// Manipulador de clique nas miniaturas (thumbnails)
function handleThumbClick(btnElement, targetSrc) {
  const mediaContainer = btnElement.closest(".featured-media, .product-media-box");
  if (!mediaContainer) return;

  // Atualiza borda ativa dos botões de miniaturas dentro deste container
  const allThumbs = mediaContainer.querySelectorAll(".thumb-btn");
  allThumbs.forEach(b => b.classList.remove("active"));
  btnElement.classList.add("active");

  // Transiciona a imagem principal
  updateContainerImageWithFade(mediaContainer, targetSrc);
}

/* ==========================================================================
   Áudio Síntese do Pavio de Madeira (Web Audio API - Sem Arquivos Pesados)
   ========================================================================== */
let audioCtx = null;
let isWoodWickPlaying = false;
let woodWickInterval = null;

function toggleWoodWickSound() {
  const btn = document.getElementById("woodWickAudioBtn");
  const icon = document.getElementById("woodSoundIcon");
  const label = document.getElementById("woodSoundLabel");

  if (!isWoodWickPlaying) {
    startWoodWickSound();
    isWoodWickPlaying = true;
    if (btn) btn.classList.add("playing");
    if (icon) icon.className = "fas fa-pause";
    if (label) label.textContent = "Pausar crepitar";

    // Para automaticamente após 15 segundos para não incomodar
    setTimeout(() => {
      if (isWoodWickPlaying) toggleWoodWickSound();
    }, 15000);
  } else {
    stopWoodWickSound();
    isWoodWickPlaying = false;
    if (btn) btn.classList.remove("playing");
    if (icon) icon.className = "fas fa-volume-up";
    if (label) label.textContent = "Ouvir o crepitar do pavio";
  }
}

function startWoodWickSound() {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!audioCtx) audioCtx = new AudioContext();
    if (audioCtx.state === "suspended") audioCtx.resume();

    // Gera estalos orgânicos aleatórios simulando a madeira queimando
    woodWickInterval = setInterval(() => {
      if (!isWoodWickPlaying || !audioCtx) return;
      playCrack();
      if (Math.random() > 0.4) {
        setTimeout(playCrack, 40 + Math.random() * 80);
      }
    }, 140 + Math.random() * 260);
  } catch (e) {
    console.log("Áudio não suportado ou bloqueado pelo navegador", e);
  }
}

function playCrack() {
  if (!audioCtx) return;
  const bufferSize = audioCtx.sampleRate * 0.04;
  const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);

  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.2));
  }

  const noise = audioCtx.createBufferSource();
  noise.buffer = buffer;

  const filter = audioCtx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 1200 + Math.random() * 1800;
  filter.Q.value = 3.0;

  const gain = audioCtx.createGain();
  gain.gain.value = 0.08 + Math.random() * 0.12;

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(audioCtx.destination);

  noise.start();
}

function stopWoodWickSound() {
  if (woodWickInterval) {
    clearInterval(woodWickInterval);
    woodWickInterval = null;
  }
}

/* ==========================================================================
   3. Seletores de Aroma nos Cards
   ========================================================================== */
function initScentSelectors() {
  const pillGroups = document.querySelectorAll(".scent-options");
  pillGroups.forEach(group => {
    const pills = group.querySelectorAll(".scent-pill");
    pills.forEach(pill => {
      pill.addEventListener("click", () => {
        pills.forEach(p => p.classList.remove("active"));
        pill.classList.add("active");
        
        const scentText = pill.textContent.trim();
        const targetContainer = pill.closest("[data-product-box]");
        if (targetContainer) {
          targetContainer.setAttribute("data-current-scent", scentText);

          // Identifica o tipo de produto e troca a imagem dinamicamente
          let productType = targetContainer.getAttribute("data-product-type");
          if (!productType) {
            if (targetContainer.id === "featuredKitCaixaBox") productType = "caixa";
            else if (targetContainer.id === "featuredKitSacolaBox") productType = "sacola";
            else {
              const titleEl = targetContainer.querySelector(".product-title");
              const title = titleEl ? titleEl.textContent : "";
              if (title.includes("Ritual Relax")) productType = "relax";
              else if (title.includes("Vela")) productType = "vela";
              else if (title.includes("Difusor")) productType = "difusor";
            }
          }

          if (productType && scentImagesMap[productType]) {
            const mappedImg = scentImagesMap[productType][scentText];
            if (mappedImg) {
              updateContainerImageWithFade(targetContainer, mappedImg);
            }
          }
        }
      });
    });
  });
}

function handleAddFeaturedKit(kitType = "caixa") {
  if (kitType === "caixa") {
    const box = document.getElementById("featuredKitCaixaBox");
    const activePill = box ? box.querySelector(".scent-pill.active") : null;
    const scent = activePill ? activePill.textContent.trim() : "Chá Branco Real";
    const imgEl = box ? box.querySelector("img") : null;
    const currentImg = imgEl ? imgEl.getAttribute("src") : "assets/produtos/kit-caixa-lavanda.jpg";
    addToCart(
      "Kit Grand Luxo (Caixa Magnética Yushima + Vela + Difusor)",
      scent,
      249.00,
      currentImg
    );
  } else {
    const box = document.getElementById("featuredKitSacolaBox");
    const activePill = box ? box.querySelector(".scent-pill.active") : null;
    const scent = activePill ? activePill.textContent.trim() : "Chá Branco Real";
    const imgEl = box ? box.querySelector("img") : null;
    const currentImg = imgEl ? imgEl.getAttribute("src") : "assets/produtos/kit-sacola-lavanda.jpg";
    addToCart(
      "Kit Riviera (Sacola Transparente com Alça de Couro + Vela + Difusor)",
      scent,
      199.00,
      currentImg
    );
  }
}

function handleAddProduct(cardElement, defaultTitle, defaultPrice, defaultImage) {
  const activePill = cardElement.querySelector(".scent-pill.active");
  const scent = activePill ? activePill.textContent.trim() : "Chá Branco Real";
  const imgEl = cardElement.querySelector("img");
  const imageToUse = imgEl ? imgEl.getAttribute("src") : defaultImage;
  addToCart(defaultTitle, scent, defaultPrice, imageToUse);
}

/* ==========================================================================
   4. Menu Olfativo (Abas de Fragrâncias)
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
      }
    });
  });
}

/* ==========================================================================
   5. Acordeão do FAQ
   ========================================================================== */
function initFAQ() {
  const faqItems = document.querySelectorAll(".faq-item");
  faqItems.forEach(item => {
    const questionBtn = item.querySelector(".faq-question");
    const answer = item.querySelector(".faq-answer");

    questionBtn.addEventListener("click", () => {
      const isActive = item.classList.contains("active");

      // Fecha todos
      faqItems.forEach(otherItem => {
        otherItem.classList.remove("active");
        otherItem.querySelector(".faq-answer").style.maxHeight = null;
      });

      // Abre o clicado se não estava ativo
      if (!isActive) {
        item.classList.add("active");
        answer.style.maxHeight = answer.scrollHeight + 30 + "px";
      }
    });
  });
}
