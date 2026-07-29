export type SettlementSettings = {
  amplification: number;
  neutralZone: number;
  maxIncreaseRate: number;
  maxDecreaseRate: number;
  maximumFinalRate: number;
  minimumPrice: number;
};

export function calculatePriceSettlement(
  previousPrice: number,
  previousAdjustedScore: number,
  currentAdjustedScore: number,
  eventAdjustmentRate: number,
  settings: SettlementSettings,
) {
  const scoreDelta = currentAdjustedScore - previousAdjustedScore;
  const amplifiedScore =
    Math.abs(scoreDelta) <= settings.neutralZone
      ? 0
      : Math.max(-100, Math.min(100, scoreDelta * settings.amplification));
  const performanceChangeRate =
    amplifiedScore >= 0
      ? (amplifiedScore / 100) * settings.maxIncreaseRate
      : -(Math.abs(amplifiedScore) / 100) * settings.maxDecreaseRate;
  const finalChangeRate = Math.max(
    -settings.maximumFinalRate,
    Math.min(
      settings.maximumFinalRate,
      performanceChangeRate + eventAdjustmentRate,
    ),
  );
  return {
    scoreDelta,
    amplifiedScore,
    performanceChangeRate,
    eventAdjustmentRate,
    finalChangeRate,
    newPrice: Math.max(
      settings.minimumPrice,
      Math.round(previousPrice * (1 + finalChangeRate)),
    ),
  };
}
