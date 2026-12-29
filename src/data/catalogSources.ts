import type { LocalizedTextMap } from '../shared/types.js';

export function buildTitles(
  overrides: Partial<LocalizedTextMap> & { 'en-US': string; 'pt-BR': string },
): LocalizedTextMap {
  const en = overrides['en-US'];
  const ptBr = overrides['pt-BR'];
  return {
    'pt-BR': ptBr,
    'pt-PT': overrides['pt-PT'] ?? ptBr,
    'en-US': en,
    'es-ES': overrides['es-ES'] ?? en,
    'ru-RU': overrides['ru-RU'] ?? en,
    'de-DE': overrides['de-DE'] ?? en,
    'fr-FR': overrides['fr-FR'] ?? en,
    'hi-IN': overrides['hi-IN'] ?? en,
    'ja-JP': overrides['ja-JP'] ?? en,
    'zh-CN': overrides['zh-CN'] ?? en,
  };
}
