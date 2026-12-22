export interface ModelPricing {
  id: string;
  name: string;
  provider: string;
  inputPer1M: number; // in USD
  outputPer1M: number; // in USD
  color: string;
}

export const POPULAR_MODELS: ModelPricing[] = [
  {
    id: 'gpt-4o',
    name: 'OpenAI GPT-4o',
    provider: 'OpenAI',
    inputPer1M: 2.50,
    outputPer1M: 10.00,
    color: '#10a37f'
  },
  {
    id: 'claude-3-5-sonnet',
    name: 'Claude 3.5 Sonnet',
    provider: 'Anthropic',
    inputPer1M: 3.00,
    outputPer1M: 15.00,
    color: '#d9775f'
  },
  {
    id: 'gemini-4-hydrogen',
    name: 'Gemini 4 Hydrogen',
    provider: 'Google',
    inputPer1M: 0.30,
    outputPer1M: 2.50,
    color: '#1a73e8'
  },
  {
    id: 'gemini-3.1-flash-lite',
    name: 'Gemini 3.1 Flash-Lite',
    provider: 'Google',
    inputPer1M: 0.075,
    outputPer1M: 0.30,
    color: '#3b82f6'
  },
  {
    id: 'llama-3-3-70b',
    name: 'Llama 3.3 70B',
    provider: 'Meta (Open Weights)',
    inputPer1M: 0.40,
    outputPer1M: 0.80,
    color: '#0668e1'
  }
];

export interface CostCalculation {
  tokens: number;
  words: number;
  characters: number;
  modelEstimates: {
    model: ModelPricing;
    costPerRunUSD: number;
    costPer1kRunsUSD: number;
    costPer10kRunsUSD: number;
  }[];
}

export function estimateTokenCount(text: string): number {
  if (!text) return 0;
  const words = (text.trim().match(/\S+/g) || []).length;
  const hasHebrew = /[\u0590-\u05FF]/.test(text);
  const tokenMultiplier = hasHebrew ? 1.8 : 1.3;
  return Math.max(1, Math.ceil(words * tokenMultiplier));
}

export function calculateExecutionCost(
  inputText: string,
  outputText: string = '',
  modelName: string = 'gemini-4-hydrogen'
): {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  costUSD: number;
  formattedUSD: string;
} {
  const inTokens = estimateTokenCount(inputText);
  const outTokens = outputText ? estimateTokenCount(outputText) : 0;
  const totalTokens = inTokens + outTokens;

  const matched =
    POPULAR_MODELS.find(m => m.id === modelName || modelName.toLowerCase().includes(m.id.toLowerCase())) ||
    POPULAR_MODELS[2]; // gemini-4-hydrogen as default

  const costUSD =
    (inTokens / 1_000_000) * matched.inputPer1M +
    (outTokens / 1_000_000) * matched.outputPer1M;

  const formattedUSD =
    costUSD < 0.0001 ? '<$0.0001' : `$${costUSD.toFixed(4)}`;

  return {
    inputTokens: inTokens,
    outputTokens: outTokens,
    totalTokens,
    costUSD,
    formattedUSD
  };
}

export function estimatePromptCost(content: string): CostCalculation {
  if (!content) {
    return {
      tokens: 0,
      words: 0,
      characters: 0,
      modelEstimates: POPULAR_MODELS.map(m => ({
        model: m,
        costPerRunUSD: 0,
        costPer1kRunsUSD: 0,
        costPer10kRunsUSD: 0
      }))
    };
  }

  const characters = content.length;
  const words = (content.trim().match(/\S+/g) || []).length;
  const tokens = estimateTokenCount(content);

  const modelEstimates = POPULAR_MODELS.map(model => {
    const costPerRunUSD = (tokens / 1_000_000) * model.inputPer1M;
    const costPer1kRunsUSD = costPerRunUSD * 1_000;
    const costPer10kRunsUSD = costPerRunUSD * 10_000;

    return {
      model,
      costPerRunUSD,
      costPer1kRunsUSD,
      costPer10kRunsUSD
    };
  });

  return {
    tokens,
    words,
    characters,
    modelEstimates
  };
}
