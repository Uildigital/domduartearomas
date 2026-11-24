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
    name: "Bamboo Zen",
    tagline: "Vitalidade Verde, Frescor & Serenidade",
    description: "Um mergulho na natureza orvalhada. O frescor do bambu verde que traz sensação de ar puro, concentração e renovação para o ambiente.",
    top: "Bambu Verde, Bergamota & Folhas Frescas",
    heart: "Folhas de Bambu, Lírio do Vale & Jacinto",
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
  const totalPixEl = document.getElementById("cartTotalPix");
  const cardInstallmentEl = document.getElementById("cartCardInstallment");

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
    if (totalPixEl) totalPixEl.textContent = "R$ 0,00";
    if (cardInstallmentEl) cardInstallmentEl.textContent = "R$ 0,00";
    return;
  }

  let totalPix = 0;
  let totalCartao = 0;
  cartBody.innerHTML = "";

  cart.forEach((item, index) => {
    // Cálculo do valor no PIX (preço promocional) e Cartão (+5%)
    const pricePix = item.price;
    const priceCard = item.cardPrice || (item.price === 69.90 ? 74.90 : item.price === 79.90 ? 84.90 : item.price === 169.00 ? 179.00 : item.price === 219.00 ? 229.00 : item.price * 1.05);

    totalPix += pricePix * item.quantity;
    totalCartao += priceCard * item.quantity;

    const itemEl = document.createElement("div");
    itemEl.className = "cart-item";
    itemEl.innerHTML = `
      <img src="${item.image}" alt="${item.title}" class="cart-item-img">
      <div class="cart-item-details">
        <h4 class="cart-item-title">${item.title}</h4>
        <div class="cart-item-scent">Aroma: ${item.scent}</div>
        <div class="cart-item-price" style="font-size: 0.85rem; color: var(--color-primary-dark); font-weight: 700;">
          ${item.quantity}x R$ ${pricePix.toFixed(2).replace('.', ',')} <span style="color: #1EBE5D; font-size: 0.72rem; font-weight: 700;">(PIX)</span>
          <div style="font-size: 0.72rem; color: var(--color-text-muted); font-weight: 400;">ou R$ ${priceCard.toFixed(2).replace('.', ',')} no cartão</div>
        </div>
        <button class="cart-item-remove" onclick="removeFromCart(${index})">Remover</button>
      </div>
    `;
    cartBody.appendChild(itemEl);
  });

  const formattedTotalPix = `R$ ${totalPix.toFixed(2).replace('.', ',')}`;
  const formattedTotalCartao = `R$ ${totalCartao.toFixed(2).replace('.', ',')}`;
  const installmentVal = `R$ ${(totalCartao / 3).toFixed(2).replace('.', ',')}`;

  if (subtotalEl) subtotalEl.textContent = formattedTotalCartao;
  if (totalPixEl) totalPixEl.textContent = formattedTotalPix;
  if (cardInstallmentEl) cardInstallmentEl.textContent = installmentVal;
}

/* ==========================================================================
   2. Checkout WhatsApp Inteligente & Profissional com Registro no Neon
   ========================================================================== */
function proceedToWhatsApp() {
  if (cart.length === 0) {
    alert("Adicione um produto à sua sacola antes de finalizar o pedido.");
    return;
  }

  let totalPix = 0;
  let totalCartao = 0;

  cart.forEach(item => {
    const pricePix = item.price;
    const priceCard = item.cardPrice || (item.price === 69.90 ? 74.90 : item.price === 79.90 ? 84.90 : item.price === 169.00 ? 179.00 : item.price === 219.00 ? 229.00 : item.price * 1.05);

    totalPix += pricePix * item.quantity;
    totalCartao += priceCard * item.quantity;
  });

  const formattedTotalPix = totalPix.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const formattedTotalCartao = totalCartao.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  
  // Captura mensagem opcional de dedicatória para o cartão de presente
  const noteEl = document.getElementById("giftCardNote");
  const giftNote = noteEl ? noteEl.value.trim() : "";

  // 1. Registro assíncrono e instantâneo no Neon Database (sem travar o WhatsApp)
  try {
    // Dispara Evento no Meta Pixel (InitiateCheckout / Lead Qualificado)
    if (window.fbq) {
      window.fbq('track', 'InitiateCheckout', {
        value: totalPix,
        currency: 'BRL',
        num_items: cart.reduce((acc, item) => acc + item.quantity, 0),
        content_name: 'Checkout WhatsApp'
      });
      window.fbq('track', 'Contact');
    }

    const payload = {
      itens: cart.map(item => ({
        titulo: item.title,
        aroma: item.scent,
        quantidade: item.quantity,
        precoPix: item.price
      })),
      subtotal: totalPix,
      subtotalCartao: totalCartao,
      dedicatoria_cartao: giftNote || null
    };

    fetch('/api/pedidos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).catch(err => console.log('Registro local de pedido:', err));
  } catch (e) {
    console.error('Neon track err:', e);
  }

  // 2. Montagem da mensagem limpa, elegante e profissional
  let msg = `Olá, Dom Duarte Atelier! 🌿\n`;
  msg += `Gostaria de formalizar o meu pedido pelo site:\n\n`;
  msg += `*RESUMO DO PEDIDO:*\n`;

  cart.forEach(item => {
    const itemSubtotal = (item.price * item.quantity).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    msg += `• ${item.quantity}x ${item.title}\n`;
    msg += `  Fragrância: ${item.scent}\n`;
    msg += `  Valor: ${itemSubtotal}\n\n`;
  });

  msg += `*Total no PIX (com 5% OFF):* ${formattedTotalPix}\n`;
  msg += `*Ou no Cartão:* ${formattedTotalCartao} (em até 3x de R$ ${(totalCartao / 3).toFixed(2).replace('.', ',')})\n`;
  msg += `*Destino:* Recife / Jaboatão dos Guararapes (Região Metropolitana)\n`;

  if (giftNote) {
    msg += `\n*Cartão Caligrafado de Presente:*\n"${giftNote}"\n`;
  }

  msg += `\nPor gentileza, poderiam me informar o valor do frete e a chave PIX para eu aproveitar o desconto?`;

  const encodedMsg = encodeURIComponent(msg);
  const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodedMsg}`;
  window.open(whatsappUrl, "_blank");
}

// Mapeamento dinâmico de fotos por aroma e tipo de produto
const scentImagesMap = {
  caixa: {
    "Chá Branco Real": "assets/produtos/kit-caixa-capim-limao.jpg",
    "Bamboo": "assets/produtos/kit-caixa-capim-limao2.jpg",
    "Lavanda Francesa": "assets/produtos/kit-caixa-lavanda.jpg",
    "Vanilla Bourbon": "assets/produtos/kit-caixa-vanila.jpg",
    "Capim-Limão": "assets/produtos/kit-caixa-capim-limao.jpg"
  },
  sacola: {
    "Chá Branco Real": "assets/produtos/kit-sacola-vanilla.jpg",
    "Bamboo": "assets/produtos/kit-sacola-capim-limao.jpg",
    "Lavanda Francesa": "assets/produtos/kit-sacola-lavanda.jpg",
    "Vanilla Bourbon": "assets/produtos/kit-sacola-vanilla.jpg",
    "Capim-Limão": "assets/produtos/kit-sacola-capim-limao.jpg"
  },
  vela: {
    "Chá Branco": "assets/produtos/vela-cha-branco-1.jpg",
    "Chá Branco Real": "assets/produtos/vela-cha-branco-1.jpg",
    "Lavanda": "assets/produtos/vela-lavanda-2.jpg",
    "Lavanda Francesa": "assets/produtos/vela-lavanda-2.jpg",
    "Vanilla": "assets/produtos/vela-vanilla-2b.jpg",
    "Vanilla Bourbon": "assets/produtos/vela-vanilla-2b.jpg",
    "Capim-Limão": "assets/produtos/vela-capim-limao-2.jpg",
    "Bamboo": "assets/produtos/vela-bamboo-1.jpg"
  },
  difusor: {
    "Chá Branco": "assets/produtos/difusor-cha-branco-1.jpg",
    "Chá Branco Real": "assets/produtos/difusor-cha-branco-1.jpg",
    "Bamboo": "assets/produtos/difusor-bamboo-main.jpg",
    "Capim-Limão": "assets/produtos/difusor-capim-limao-1.jpg",
    "Vanilla": "assets/produtos/difusor-vanilla-1.jpg",
    "Vanilla Bourbon": "assets/produtos/difusor-vanilla-1.jpg",
    "Lavanda": "assets/produtos/difusor-lavanda-1.jpg",
    "Lavanda Francesa": "assets/produtos/difusor-lavanda-1.jpg"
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
      219.00,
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
      169.00,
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
