// Shared attribute definitions for the Train module's scoring sheets, used by both
// the input wizard (components/TrainSession.tsx) and the read-only history viewer
// (components/TrainSessionDetailModal.tsx) so labels/order/weighting never drift apart.

export const BREWERS_CUP_ATTRS: { key: string; label: string; weighted: boolean }[] = [
  { key: 'aroma',      label: 'Aroma',      weighted: false },
  { key: 'flavor',     label: 'Flavor',     weighted: false },
  { key: 'aftertaste', label: 'Aftertaste', weighted: false },
  { key: 'acidity',    label: 'Acidity',    weighted: true  },
  { key: 'body',       label: 'Body',       weighted: true  },
  { key: 'balance',    label: 'Balance',    weighted: true  },
  { key: 'sweetness',  label: 'Sweetness',  weighted: false },
  { key: 'mouthfeel',  label: 'Mouthfeel',  weighted: false },
  { key: 'overall',    label: 'Overall',    weighted: false },
]

export const SENSORY_CARD_ATTRS: { key: string; label: string; low: string; high: string }[] = [
  { key: 'aroma',     label: 'Aroma',     low: 'Faint',  high: 'Intense'   },
  { key: 'acidity',   label: 'Acidity',   low: 'Flat',   high: 'Bright'    },
  { key: 'body',      label: 'Body',      low: 'Thin',   high: 'Full'      },
  { key: 'sweetness', label: 'Sweetness', low: 'Dry',    high: 'Sweet'     },
  { key: 'finish',    label: 'Finish',    low: 'Short',  high: 'Lingering' },
  { key: 'overall',   label: 'Overall',   low: '',       high: ''          },
]
