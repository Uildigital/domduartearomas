-- =============================================================================
-- DOM DUARTE ATELIER — MIGRAÇÃO 001: RASTREAMENTO GOOGLE ADS (80/20)
-- Preservando 100% dos registros e colunas existentes na tabela pedidos.
-- Idempotente: pode ser executada múltiplas vezes com segurança.
-- =============================================================================

-- 1. Indicador de teste e moeda
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS is_teste BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS moeda VARCHAR(3) NOT NULL DEFAULT 'BRL';

-- 2. Origem comercial e atribuição autorizada (LGPD)
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS origem_tipo VARCHAR(30) NOT NULL DEFAULT 'desconhecida';
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS origem_declarada VARCHAR(80);
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS origem_identificada VARCHAR(80) NOT NULL DEFAULT 'desconhecida';
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS atribuicao_consentida BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS gclid VARCHAR(255);
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS gbraid VARCHAR(255);
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS wbraid VARCHAR(255);
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS fbclid VARCHAR(255);
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS utm_source VARCHAR(120);
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS utm_medium VARCHAR(120);
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS utm_campaign VARCHAR(180);
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS utm_term VARCHAR(180);
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS utm_content VARCHAR(180);
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS referrer_host VARCHAR(180);
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS landing_path VARCHAR(180);

-- 3. Controle de Conversões Offline Google Ads (independente da Meta CAPI)
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS google_conversion_id VARCHAR(120);
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS google_conversion_status VARCHAR(40) NOT NULL DEFAULT 'nao_elegivel';
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS google_conversion_exportado_em TIMESTAMPTZ;
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS google_conversion_exportacoes INTEGER NOT NULL DEFAULT 0;
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS google_conversion_lote_id VARCHAR(80);
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS google_conversion_observacao TEXT;

-- 4. Cancelamentos, reembolsos parciais/integrais e estornos
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS valor_reembolsado NUMERIC(10,2) NOT NULL DEFAULT 0.00;
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS tipo_cancelamento VARCHAR(40);
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS cancelado_em TIMESTAMPTZ;
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS motivo_cancelamento TEXT;

-- 5. Índices para integridade, deduplicação e consultas rápidas
CREATE UNIQUE INDEX IF NOT EXISTS idx_pedidos_google_conversion_id_uniq
  ON pedidos (google_conversion_id) WHERE google_conversion_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_pedidos_is_teste ON pedidos (is_teste);
CREATE INDEX IF NOT EXISTS idx_pedidos_origem_tipo ON pedidos (origem_tipo);
CREATE INDEX IF NOT EXISTS idx_pedidos_google_conv_status ON pedidos (google_conversion_status);
CREATE INDEX IF NOT EXISTS idx_pedidos_gclid ON pedidos (gclid) WHERE gclid IS NOT NULL;
