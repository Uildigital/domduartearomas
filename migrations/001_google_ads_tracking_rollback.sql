-- =============================================================================
-- DOM DUARTE ATELIER — ROLLBACK MIGRAÇÃO 001: RASTREAMENTO GOOGLE ADS
-- Remove apenas as colunas e índices adicionados pela migração 001.
-- Não remove pedidos nem colunas financeiras/Meta existentes.
-- =============================================================================

DROP INDEX IF EXISTS idx_pedidos_google_conversion_id_uniq;
DROP INDEX IF EXISTS idx_pedidos_is_teste;
DROP INDEX IF EXISTS idx_pedidos_origem_tipo;
DROP INDEX IF EXISTS idx_pedidos_google_conv_status;
DROP INDEX IF EXISTS idx_pedidos_gclid;

ALTER TABLE pedidos
  DROP COLUMN IF EXISTS is_teste,
  DROP COLUMN IF EXISTS moeda,
  DROP COLUMN IF EXISTS origem_tipo,
  DROP COLUMN IF EXISTS origem_declarada,
  DROP COLUMN IF EXISTS origem_identificada,
  DROP COLUMN IF EXISTS atribuicao_consentida,
  DROP COLUMN IF EXISTS gclid,
  DROP COLUMN IF EXISTS gbraid,
  DROP COLUMN IF EXISTS wbraid,
  DROP COLUMN IF EXISTS fbclid,
  DROP COLUMN IF EXISTS utm_source,
  DROP COLUMN IF EXISTS utm_medium,
  DROP COLUMN IF EXISTS utm_campaign,
  DROP COLUMN IF EXISTS utm_term,
  DROP COLUMN IF EXISTS utm_content,
  DROP COLUMN IF EXISTS referrer_host,
  DROP COLUMN IF EXISTS landing_path,
  DROP COLUMN IF EXISTS google_conversion_id,
  DROP COLUMN IF EXISTS google_conversion_status,
  DROP COLUMN IF EXISTS google_conversion_exportado_em,
  DROP COLUMN IF EXISTS google_conversion_exportacoes,
  DROP COLUMN IF EXISTS google_conversion_lote_id,
  DROP COLUMN IF EXISTS google_conversion_observacao,
  DROP COLUMN IF EXISTS valor_reembolsado,
  DROP COLUMN IF EXISTS tipo_cancelamento,
  DROP COLUMN IF EXISTS cancelado_em,
  DROP COLUMN IF EXISTS motivo_cancelamento;
