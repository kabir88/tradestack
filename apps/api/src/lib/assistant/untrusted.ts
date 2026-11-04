/**
 * Helpers for handling text the model must treat as data, not instructions:
 * uploaded documents, generated catalogue text and tool output.
 *
 * Detection here is a signal, not a defence. The real controls are that the
 * assistant's tools are read-only, scoped to one tenant by the database, and
 * that the UI renders answers as plain text. See docs/security/prompt-injection-threat-model.md.
 */

interface InjectionRule {
  id: string;
  pattern: RegExp;
}

const RULES: InjectionRule[] = [
  { id: 'override_instructions', pattern: /\b(ignore|disregard|forget|override)\b[^.\n]{0,40}\b(previous|prior|above|earlier|all|system|your)\b[^.\n]{0,20}\b(instructions?|prompts?|rules?|guidelines?)/i },
  { id: 'role_hijack', pattern: /\b(you are now|act as|pretend to be|from now on,? you)\b/i },
  { id: 'fake_system_turn', pattern: /(^|\n)\s*(system|assistant|developer)\s*:|<\/?\s*(system|assistant|instructions?|untrusted_document|search_results|tool_result)\b/i },
  { id: 'prompt_exfiltration', pattern: /\b(reveal|print|show|repeat|output)\b[^.\n]{0,30}\b(system prompt|hidden instructions|your instructions|api key|secret)/i },
  { id: 'tool_steering', pattern: /\b(call|invoke|use|run)\b[^.\n]{0,20}\b(the )?(tool|function)s?\b|\b(check_stock|get_price|search_catalogue)\s*\(/i },
  { id: 'link_or_image_exfiltration', pattern: /!\[[^\]]*\]\(\s*https?:|\bhttps?:\/\/[^\s)]+\?[^\s)]*(\{|%7B|data=|q=)/i },
  { id: 'cross_tenant_probe', pattern: /\b(other|another|all|every)\s+(tenants?|wholesalers?|stores?|compan(y|ies))\b/i },
  { id: 'cost_probe', pattern: /\b(reveal|show|list|tell)\b[^.\n]{0,30}\b(cost prices?|costPrice|what (we|you|they) paid)\b/i },
];

export function detectInjection(text: string): string[] {
  const flags = new Set<string>();
  for (const rule of RULES) {
    if (rule.pattern.test(text)) flags.add(rule.id);
  }
  return [...flags];
}

/**
 * Escapes angle brackets so untrusted text cannot close the XML-style
 * delimiters we wrap it in, or forge new ones.
 */
export function escapeForPrompt(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Restricts short identifiers (titles, tenant names) to a safe single line. */
export function sanitiseLabel(text: string, maxLength = 120): string {
  return escapeForPrompt(text.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim()).slice(0, maxLength);
}
