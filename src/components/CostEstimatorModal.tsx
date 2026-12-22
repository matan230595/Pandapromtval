import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Coins, Sparkles, TrendingUp, Calculator, Layers, ArrowUpRight } from 'lucide-react';
import { estimatePromptCost } from '../utils/costEstimator';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  content: string;
}

export const CostEstimatorModal: React.FC<Props> = ({
  isOpen,
  onClose,
  title,
  content
}) => {
  const [currency, setCurrency] = useState<'USD' | 'ILS'>('ILS');
  const [runsMultiplier, setRunsMultiplier] = useState<number>(1000);
  const USD_TO_ILS = 3.75;

  const calculation = estimatePromptCost(content || '');

  if (!isOpen) return null;

  const formatPrice = (usd: number) => {
    const val = currency === 'ILS' ? usd * USD_TO_ILS : usd;
    const symbol = currency === 'ILS' ? '₪' : '$';
    if (val === 0) return `${symbol}0.00`;
    if (val < 0.001) return `< ${symbol}0.001`;
    if (val < 0.01) return `${symbol}${val.toFixed(4)}`;
    return `${symbol}${val.toFixed(2)}`;
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 dark:bg-black/60 backdrop-blur-sm" dir="rtl">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="bg-white dark:bg-[#141414] border border-slate-200 dark:border-white/10 rounded-3xl w-full max-w-xl overflow-hidden shadow-2xl flex flex-col"
        >
          {/* Header */}
          <div className="p-6 border-b border-slate-100 dark:border-white/5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <Coins className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  הערכת עלות וטוקנים (Token & Cost Calculator)
                </h3>
                <p className="text-xs text-slate-500">
                  {title ? `עבור "${title}"` : 'חישוב עלויות צריכת API בזמן אמת'}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-xl hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Quick Metrics Bar */}
          <div className="p-6 bg-slate-50/50 dark:bg-white/5 border-b border-slate-100 dark:border-white/5 grid grid-cols-3 gap-4 text-center">
            <div className="p-3 bg-white dark:bg-[#1a1a1a] rounded-2xl border border-slate-200/80 dark:border-white/10">
              <span className="text-[10px] font-bold text-slate-400 block mb-1">טוקנים משוערים</span>
              <span className="text-xl font-black text-indigo-600 dark:text-indigo-400 font-mono">
                ~{calculation.tokens.toLocaleString()}
              </span>
            </div>
            <div className="p-3 bg-white dark:bg-[#1a1a1a] rounded-2xl border border-slate-200/80 dark:border-white/10">
              <span className="text-[10px] font-bold text-slate-400 block mb-1">מילים בטקסט</span>
              <span className="text-xl font-black text-slate-800 dark:text-slate-200 font-mono">
                {calculation.words.toLocaleString()}
              </span>
            </div>
            <div className="p-3 bg-white dark:bg-[#1a1a1a] rounded-2xl border border-slate-200/80 dark:border-white/10">
              <span className="text-[10px] font-bold text-slate-400 block mb-1">תווים כולל רווחים</span>
              <span className="text-xl font-black text-slate-800 dark:text-slate-200 font-mono">
                {calculation.characters.toLocaleString()}
              </span>
            </div>
          </div>

          {/* Controls: Multiplier & Currency */}
          <div className="px-6 pt-4 pb-2 flex items-center justify-between flex-wrap gap-2 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-slate-500">הערכה עבור:</span>
              {[1, 1000, 10000].map(m => (
                <button
                  key={m}
                  onClick={() => setRunsMultiplier(m)}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                    runsMultiplier === m
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  {m === 1 ? 'הרצה יחידה' : `${m.toLocaleString()} הרצות`}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 bg-slate-100 dark:bg-white/5 p-0.5 rounded-lg border border-slate-200 dark:border-white/10 font-bold">
              <button
                onClick={() => setCurrency('ILS')}
                className={`px-2 py-0.5 rounded-md transition-all ${
                  currency === 'ILS' ? 'bg-white dark:bg-[#222] text-blue-600 shadow-xs' : 'text-slate-400'
                }`}
              >
                ₪ שקלים
              </button>
              <button
                onClick={() => setCurrency('USD')}
                className={`px-2 py-0.5 rounded-md transition-all ${
                  currency === 'USD' ? 'bg-white dark:bg-[#222] text-blue-600 shadow-xs' : 'text-slate-400'
                }`}
              >
                $ דולר
              </button>
            </div>
          </div>

          {/* Model Breakdown List */}
          <div className="p-6 space-y-2.5 overflow-y-auto max-h-[340px]">
            {calculation.modelEstimates.map(({ model, costPerRunUSD }) => {
              const totalCost = costPerRunUSD * runsMultiplier;
              return (
                <div
                  key={model.id}
                  className="p-3.5 rounded-2xl bg-slate-50/70 dark:bg-white/5 border border-slate-200/80 dark:border-white/5 flex items-center justify-between transition-all hover:border-slate-300 dark:hover:border-white/15"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: model.color }} />
                    <div>
                      <div className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                        <span>{model.name}</span>
                        <span className="text-[10px] text-slate-400 font-normal">({model.provider})</span>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        ${model.inputPer1M} ל-1M טוקנים קלט
                      </span>
                    </div>
                  </div>

                  <div className="text-left font-mono">
                    <div className="font-extrabold text-base text-slate-900 dark:text-white">
                      {formatPrice(totalCost)}
                    </div>
                    {runsMultiplier > 1 && (
                      <div className="text-[10px] text-slate-400">
                        ({formatPrice(costPerRunUSD)} לריצה)
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Footer Info */}
          <div className="p-4 border-t border-slate-100 dark:border-white/5 bg-slate-50 dark:bg-[#111] flex items-center justify-between text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              מבוסס על מחירוני הספקים הרשמיים לטוקני קלט (Input Tokens).
            </span>
            <button
              onClick={onClose}
              className="px-4 py-1.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold hover:opacity-90 transition-opacity"
            >
              סגור
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
