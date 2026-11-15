/**
 * Exact SMS-consent wording shown on /start, stored verbatim on the
 * enrollment when the worker ticks the box. Carriers can ask months later
 * what a specific number agreed to; a boolean does not answer that.
 *
 * The checkbox is unchecked by default and never required. Safety training
 * is required on site; text delivery is not. Making the box a condition of
 * enrollment would be the coerced opt-in A2P reviewers reject.
 */
export const SMS_CONSENT_TEXT = {
  en: 'Text me my weekly safety training from Pilot Flying J Safety Training, operated by Jobsite Technologies (a brand of MonuCore Technologies, LLC), at the number above. About 1 message per week during the program, plus a confirmation when I finish one. Message and data rates may apply. Reply STOP to quit, HELP for help. See https://pilotsafety.training/tos and https://pilotsafety.training/privacy. Texting is optional — if I leave this unchecked my superintendent will give me the same training on site, and it will not affect my work here.',
  es: 'Envíenme por mensaje de texto mi capacitación semanal de seguridad de Pilot Flying J Safety Training, operada por Jobsite Technologies (una marca de MonuCore Technologies, LLC), al número de arriba. Aproximadamente 1 mensaje por semana durante el programa, más una confirmación cuando complete cada uno. Pueden aplicarse tarifas de mensajes y datos. Responda STOP para cancelar, HELP para ayuda. Consulte https://pilotsafety.training/tos y https://pilotsafety.training/privacy. Los mensajes son opcionales — si no marco esta casilla, mi supervisor me dará la misma capacitación en el sitio, y no afectará mi trabajo aquí.',
} as const

export type SmsConsentLanguage = keyof typeof SMS_CONSENT_TEXT

export function consentRecord(language: string, consented: boolean) {
  const lang: SmsConsentLanguage = language === 'es' ? 'es' : 'en'
  if (!consented) {
    return {
      sms_consent: false,
      sms_consent_at: null as string | null,
      sms_consent_text: null as string | null,
    }
  }
  return {
    sms_consent: true,
    sms_consent_at: new Date().toISOString(),
    sms_consent_text: SMS_CONSENT_TEXT[lang],
  }
}
