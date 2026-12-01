import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Lightbulb,
  AlertTriangle,
  TrendingUp,
  Sparkles,
  ArrowRight,
  ShieldAlert,
  Coins,
  CheckCircle2,
  Calendar,
  Layers,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatINR } from '../../engine/currency';
import { generatePersonalizedRecommendations } from '../../engine/recommendationEngine';
import { SavingsRecommendation } from '../../types';
import { Card, CardHeader, CardTitle, CardContent } from '../../ui/Card';
import { Badge } from '../../ui/Badge';

export const PersonalizedRecommendationsCard: React.FC = () => {
  const { t } = useTranslation();
  const { transactions, envelopes, reminders, goals, profile } = useApp();

  const monthlyIncome = profile?.monthlyIncome || 38000;

  const recommendations = useMemo(() => {
    return generatePersonalizedRecommendations(
      transactions,
      envelopes,
      reminders,
      goals,
      monthlyIncome,
      new Date().toISOString().substring(0, 7)
    );
  }, [transactions, envelopes, reminders, goals, monthlyIncome]);

  const getPriorityBadge = (priority: SavingsRecommendation['priority']) => {
    switch (priority) {
      case 'high':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-accent/15 text-accent border border-accent/30">
            High Priority
          </span>
        );
      case 'medium':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-amber-100 text-amber-800 border border-amber-300">
            Optimization
          </span>
        );
      case 'low':
      default:
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-300">
            Good Habit
          </span>
        );
    }
  };

  return (
    <Card className="shadow-xs border-ink/20">
      <CardHeader className="pb-3 border-b border-ink/10">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-ink text-paper flex items-center justify-center shadow-2xs">
              <Sparkles className="w-4 h-4 text-sky" />
            </div>
            <div>
              <CardTitle className="text-base font-bold text-ink">
                Personalized Financial Recommendations
              </CardTitle>
              <p className="text-xs text-ink/65 mt-0.5">
                Grounded in your actual transactions, upcoming dues, and envelope limits.
              </p>
            </div>
          </div>

          <Badge variant="awning" size="sm" className="self-start sm:self-auto">
            Prioritized by Engine
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="pt-4 space-y-4">
        {recommendations.length === 0 ? (
          <div className="text-center py-6 text-xs text-ink/60">
            No critical recommendations at this time. Your cash flows and budget envelopes are well balanced.
          </div>
        ) : (
          <div className="space-y-3.5">
            {recommendations.map((rec) => (
              <div
                key={rec.id}
                className="p-4 rounded-card bg-paper border border-ink/15 hover:border-ink/40 transition-all space-y-3 shadow-2xs"
              >
                {/* Header: Priority + Score + Title */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
                  <div className="flex items-center gap-2">
                    {getPriorityBadge(rec.priority)}
                    <h4 className="font-fraunces text-sm font-bold text-ink">
                      {rec.title}
                    </h4>
                  </div>
                  {rec.expectedSaving > 0 && (
                    <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded self-start sm:self-auto">
                      Potential Saving: ~{formatINR(rec.expectedSaving)}/mo
                    </span>
                  )}
                </div>

                {/* Structured Breakdown: Observation -> Why It Matters -> Suggested Action */}
                <div className="space-y-2 text-xs">
                  <div>
                    <span className="text-[11px] font-bold text-ink/60 uppercase tracking-wider block">
                      The Observation:
                    </span>
                    <p className="text-ink font-medium mt-0.5 leading-relaxed">
                      {rec.observation}
                    </p>
                  </div>

                  <div>
                    <span className="text-[11px] font-bold text-ink/60 uppercase tracking-wider block">
                      Why It Matters:
                    </span>
                    <p className="text-ink/80 mt-0.5 leading-relaxed">
                      {rec.whyItMatters}
                    </p>
                  </div>

                  <div className="p-2.5 rounded-lg bg-sand/15 border border-ink/10">
                    <span className="text-[11px] font-bold text-accent uppercase tracking-wider block">
                      Suggested Action:
                    </span>
                    <p className="text-ink font-semibold mt-0.5 leading-relaxed">
                      {rec.suggestedAction}
                    </p>
                  </div>
                </div>

                {/* Supporting Data & Disclaimer */}
                <div className="pt-2 border-t border-ink/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-[10px] text-ink/60">
                  <span>
                    <strong>Data used:</strong> {rec.supportingData}
                  </span>
                  <span className="italic">
                    {rec.disclaimer}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="pt-2 text-[11px] text-ink/60 text-center italic">
          Disclaimer: PennyPath recommendations are mathematical observations based on your ledger. They do not constitute SEBI-registered investment advice or guaranteed return forecasts.
        </div>
      </CardContent>
    </Card>
  );
};
