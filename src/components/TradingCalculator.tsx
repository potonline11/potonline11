import React, { useState, useMemo } from 'react';
import {
  Calculator,
  TrendingUp,
  TrendingDown,
  RotateCcw,
  ArrowLeftRight,
  AlertTriangle,
  Scale,
  Coins,
} from 'lucide-react';

type StopLossUnit = 'pips' | 'points';
type InstrumentKey = 'xauusd' | 'forex_usd' | 'forex_jpy';

const INSTRUMENTS: Record<
  InstrumentKey,
  { label: string; pipValuePerStandardLot: number; unitHint: string }
> = {
  xauusd: {
    label: 'ทองคำ (XAUUSD)',
    pipValuePerStandardLot: 10, // 100 oz * $0.10/pip = $10/pip ($1/point)
    unitHint: '1 Pip = $0.10 · 1 Point = $0.01 (100 oz / Lot)',
  },
  forex_usd: {
    label: 'คู่เงินหลัก (EURUSD, GBPUSD)',
    pipValuePerStandardLot: 10, // 100,000 * 0.0001 = $10/pip ($1/point)
    unitHint: '1 Pip = 0.0001 ($10 / Lot) · 1 Point = $1 / Lot',
  },
  forex_jpy: {
    label: 'คู่เงินเยน (USDJPY)',
    pipValuePerStandardLot: 6.7, // approx at ~149-150 JPY/USD
    unitHint: '1 Pip = 0.01 (~$6.70 / Lot) · อ้างอิงเรทตลาดกลาง',
  },
};

export const TradingCalculator: React.FC = () => {
  // --- 1. Lot Size Calculator State ---
  const [accountBalance, setAccountBalance] = useState<string>('1000');
  const [riskPercent, setRiskPercent] = useState<string>('1.5');
  const [stopLossDistance, setStopLossDistance] = useState<string>('30');
  const [slUnit, setSlUnit] = useState<StopLossUnit>('pips');
  const [instrument, setInstrument] = useState<InstrumentKey>('xauusd');

  // --- 2. XAUUSD Profit / Loss Calculator State ---
  const [direction, setDirection] = useState<'buy' | 'sell'>('buy');
  const [entryPrice, setEntryPrice] = useState<string>('2650.00');
  const [exitPrice, setExitPrice] = useState<string>('2665.00');
  const [goldLotSize, setGoldLotSize] = useState<string>('0.10');

  // --- Lot Size Calculation ---
  const lotCalc = useMemo(() => {
    const balance = Math.max(0, parseFloat(accountBalance) || 0);
    const riskPct = Math.max(0, parseFloat(riskPercent) || 0);
    const slDist = Math.max(0, parseFloat(stopLossDistance) || 0);

    const riskAmountUsd = (balance * riskPct) / 100;
    const pipVal = INSTRUMENTS[instrument].pipValuePerStandardLot;
    // 1 pip = 10 points -> value per point per standard lot = pipVal / 10
    const valuePerUnitPerLot = slUnit === 'pips' ? pipVal : pipVal / 10;

    if (balance <= 0 || riskPct <= 0 || slDist <= 0 || valuePerUnitPerLot <= 0) {
      return {
        valid: false,
        riskAmountUsd,
        recommendedLot: 0,
        miniLots: 0,
        microLots: 0,
        usdPerUnit: 0,
        highRisk: riskPct > 5,
      };
    }

    const rawLot = riskAmountUsd / (slDist * valuePerUnitPerLot);
    const recommendedLot = Math.floor(rawLot * 100) / 100; // floor to broker 0.01 step for safety
    const usdPerUnit = recommendedLot * valuePerUnitPerLot;

    return {
      valid: true,
      riskAmountUsd,
      recommendedLot,
      exactLot: rawLot,
      miniLots: recommendedLot * 10,
      microLots: recommendedLot * 100,
      usdPerUnit,
      highRisk: riskPct > 5,
    };
  }, [accountBalance, riskPercent, stopLossDistance, slUnit, instrument]);

  // --- Gold XAUUSD P/L Calculation (Standard 100 troy oz per 1.00 lot) ---
  const goldCalc = useMemo(() => {
    const entry = parseFloat(entryPrice);
    const exit = parseFloat(exitPrice);
    const lots = Math.max(0, parseFloat(goldLotSize) || 0);

    if (!Number.isFinite(entry) || !Number.isFinite(exit) || entry <= 0 || exit <= 0 || lots <= 0) {
      return {
        valid: false,
        profitUsd: 0,
        priceDiff: 0,
        pointsMoved: 0,
        pipsMoved: 0,
        ounces: 0,
      };
    }

    const signedDiff = direction === 'buy' ? exit - entry : entry - exit;
    const ounces = lots * 100;
    const profitUsd = signedDiff * ounces;
    const absDiff = Math.abs(signedDiff);
    const pointsMoved = Math.round(absDiff * 100);
    const pipsMoved = absDiff * 10;

    return {
      valid: true,
      profitUsd,
      priceDiff: signedDiff,
      pointsMoved,
      pipsMoved,
      ounces,
    };
  }, [direction, entryPrice, exitPrice, goldLotSize]);

  const handleResetLot = () => {
    setAccountBalance('1000');
    setRiskPercent('1.5');
    setStopLossDistance('30');
    setSlUnit('pips');
    setInstrument('xauusd');
  };

  const handleResetGold = () => {
    setDirection('buy');
    setEntryPrice('2650.00');
    setExitPrice('2665.00');
    setGoldLotSize('0.10');
  };

  const handleSwapPrices = () => {
    const prevEntry = entryPrice;
    setEntryPrice(exitPrice);
    setExitPrice(prevEntry);
  };

  return (
    <section
      id="trading-calculator-section"
      aria-label="เครื่องคำนวณการเทรด"
      className="bg-[#0b101c] border border-gray-800 rounded-2xl p-5 sm:p-6 space-y-6"
    >
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-gray-800/80 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-amber-400">
            <Calculator className="w-4 h-4 shrink-0" />
            <span className="text-xs font-semibold tracking-wide">
              เครื่องมือช่วยวางแผนการเทรดแบบเรียลไทม์
            </span>
          </div>
          <h3 className="text-lg sm:text-xl font-bold text-white tracking-tight">
            เครื่องคำนวณการเทรด (Trading Calculator)
          </h3>
          <p className="text-xs text-gray-400 leading-relaxed">
            วางแผนบริหารความเสี่ยงด้วยขนาด Lot ที่เหมาะสม และจำลองกำไร/ขาดทุนทองคำ (XAUUSD) ก่อนเปิดออเดอร์จริง
          </p>
        </div>
        <div className="text-xs text-gray-400 font-mono tabular-nums">
          Standard Contract · 1.00 Lot XAUUSD = 100 oz
        </div>
      </div>

      {/* 2-Column Side-by-Side Interactive Calculators */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* ======================== CALCULATOR 1: LOT SIZE ======================== */}
        <div className="bg-[#070b13] border border-gray-800 rounded-xl p-5 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Scale className="w-4 h-4 text-amber-400 shrink-0" />
                <h4 className="text-sm font-bold text-white">
                  คำนวณขนาด Lot (Lot Size Calculator)
                </h4>
              </div>
              <button
                type="button"
                onClick={handleResetLot}
                className="text-xs text-gray-400 hover:text-white flex items-center gap-1 px-2 py-1 rounded-md hover:bg-gray-800/70 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title="รีเซ็ตค่าเริ่มต้น"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                รีเซ็ต
              </button>
            </div>

            {/* Instrument Selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-gray-300 block">
                สินทรัพย์อ้างอิง
              </label>
              <div className="grid grid-cols-3 gap-1.5 bg-[#0b101c] p-1 rounded-lg border border-gray-800">
                {(Object.keys(INSTRUMENTS) as InstrumentKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setInstrument(key)}
                    className={`px-2 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer truncate ${
                      instrument === key
                        ? 'bg-amber-500 text-black font-semibold'
                        : 'text-gray-400 hover:text-white hover:bg-gray-900'
                    }`}
                  >
                    {key === 'xauusd' ? 'XAUUSD' : key === 'forex_usd' ? 'EUR/GBP' : 'USDJPY'}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-gray-500 font-mono">
                {INSTRUMENTS[instrument].unitHint}
              </p>
            </div>

            {/* Account Balance USD */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="calc-balance" className="text-xs font-medium text-gray-300">
                  ขนาดพอร์ต (USD)
                </label>
                <div className="flex items-center gap-1">
                  {['500', '1000', '5000', '10000'].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAccountBalance(preset)}
                      className={`px-2 py-0.5 rounded text-[11px] font-mono transition-colors cursor-pointer ${
                        accountBalance === preset
                          ? 'bg-amber-500/20 text-amber-400 font-semibold'
                          : 'text-gray-500 hover:text-gray-200 hover:bg-gray-900'
                      }`}
                    >
                      ${Number(preset).toLocaleString()}
                    </button>
                  ))}
                </div>
              </div>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-mono text-gray-500 select-none">
                  $
                </span>
                <input
                  id="calc-balance"
                  type="number"
                  min="0"
                  step="any"
                  value={accountBalance}
                  onChange={(e) => setAccountBalance(e.target.value)}
                  placeholder="1000"
                  className="w-full bg-[#0b101c] border border-gray-800 focus:border-amber-500 rounded-lg py-2.5 pl-8 pr-14 text-sm font-mono tabular-nums text-white outline-none transition-colors"
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[11px] font-mono text-gray-500 select-none">
                  USD
                </span>
              </div>
            </div>

            {/* Risk % and Stop Loss Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Risk Percent */}
              <div className="space-y-1.5">
                <label htmlFor="calc-risk" className="text-xs font-medium text-gray-300 block">
                  ความเสี่ยงต่อไม้ (% Risk)
                </label>
                <div className="relative">
                  <input
                    id="calc-risk"
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={riskPercent}
                    onChange={(e) => setRiskPercent(e.target.value)}
                    placeholder="1.5"
                    className="w-full bg-[#0b101c] border border-gray-800 focus:border-amber-500 rounded-lg py-2.5 pl-3.5 pr-9 text-sm font-mono tabular-nums text-white outline-none transition-colors"
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-mono text-gray-500 select-none">
                    %
                  </span>
                </div>
                <div className="flex items-center gap-1 pt-0.5">
                  {['0.5', '1', '2', '3', '5'].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setRiskPercent(pct)}
                      className={`flex-1 py-1 rounded text-[11px] font-mono transition-colors cursor-pointer ${
                        riskPercent === pct
                          ? 'bg-amber-500/20 text-amber-400 font-semibold'
                          : 'bg-[#0b101c] text-gray-400 hover:text-white'
                      }`}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
              </div>

              {/* Stop Loss Distance */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="calc-sl" className="text-xs font-medium text-gray-300">
                    ระยะ Stop Loss
                  </label>
                  <div className="flex items-center bg-[#0b101c] border border-gray-800 rounded-md p-0.5">
                    <button
                      type="button"
                      onClick={() => setSlUnit('pips')}
                      className={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer transition-colors ${
                        slUnit === 'pips'
                          ? 'bg-amber-500 text-black font-semibold'
                          : 'text-gray-400 hover:text-white'
                      }`}
                    >
                      Pips
                    </button>
                    <button
                      type="button"
                      onClick={() => setSlUnit('points')}
                      className={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer transition-colors ${
                        slUnit === 'points'
                          ? 'bg-amber-500 text-black font-semibold'
                          : 'text-gray-400 hover:text-white'
                      }`}
                    >
                      Points
                    </button>
                  </div>
                </div>
                <div className="relative">
                  <input
                    id="calc-sl"
                    type="number"
                    min="0"
                    step="any"
                    value={stopLossDistance}
                    onChange={(e) => setStopLossDistance(e.target.value)}
                    placeholder={slUnit === 'pips' ? '30' : '300'}
                    className="w-full bg-[#0b101c] border border-gray-800 focus:border-amber-500 rounded-lg py-2.5 pl-3.5 pr-16 text-sm font-mono tabular-nums text-white outline-none transition-colors"
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[11px] font-mono text-gray-500 select-none">
                    {slUnit === 'pips' ? 'Pips' : 'Pts'}
                  </span>
                </div>
                <p className="text-[11px] text-gray-500">
                  {slUnit === 'pips'
                    ? `เทียบเท่า ${((parseFloat(stopLossDistance) || 0) * 10).toLocaleString()} Points`
                    : `เทียบเท่า ${((parseFloat(stopLossDistance) || 0) / 10).toLocaleString()} Pips`}
                </p>
              </div>
            </div>
          </div>

          {/* Lot Size Results Panel */}
          <div className="border-t border-gray-800 pt-4 space-y-3">
            <div className="flex items-baseline justify-between gap-4">
              <div>
                <span className="text-xs text-gray-400 block">ขนาด Lot ที่แนะนำ (Standard)</span>
                <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-amber-400 mt-0.5">
                  {lotCalc.valid ? lotCalc.recommendedLot.toFixed(2) : '0.00'}{' '}
                  <span className="text-sm font-sans font-medium text-gray-400">Lots</span>
                </div>
              </div>
              <div className="text-right">
                <span className="text-xs text-gray-400 block">ยอดเงินที่ยอมเสี่ยง</span>
                <div className="text-lg font-bold font-mono tabular-nums text-white mt-0.5">
                  ${lotCalc.riskAmountUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-400 font-mono tabular-nums pt-2 border-t border-gray-800/60">
              <span>
                มูลค่าต่อ 1 {slUnit === 'pips' ? 'Pip' : 'Point'}:{' '}
                <strong className="text-gray-200">
                  ${lotCalc.usdPerUnit.toFixed(2)}
                </strong>
              </span>
              <span>
                Micro: <strong className="text-gray-200">{lotCalc.microLots.toFixed(0)}</strong> · Mini:{' '}
                <strong className="text-gray-200">{lotCalc.miniLots.toFixed(1)}</strong>
              </span>
            </div>

            {lotCalc.highRisk && (
              <div className="flex items-center gap-2 text-xs text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
                <span>ความเสี่ยงเกิน 5% ต่อออเดอร์ แนะนำควบคุมความเสี่ยงไม่เกิน 1%–2% เพื่อรักษาวินัยพอร์ต</span>
              </div>
            )}
          </div>
        </div>

        {/* ======================== CALCULATOR 2: XAUUSD PROFIT / LOSS ======================== */}
        <div className="bg-[#070b13] border border-gray-800 rounded-xl p-5 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Coins className="w-4 h-4 text-amber-400 shrink-0" />
                <h4 className="text-sm font-bold text-white">
                  คำนวณกำไร / ขาดทุนทองคำ (XAUUSD)
                </h4>
              </div>
              <button
                type="button"
                onClick={handleResetGold}
                className="text-xs text-gray-400 hover:text-white flex items-center gap-1 px-2 py-1 rounded-md hover:bg-gray-800/70 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title="รีเซ็ตค่าเริ่มต้น"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                รีเซ็ต
              </button>
            </div>

            {/* Buy / Sell Direction Toggle */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-gray-300 block">
                ทิศทางคำสั่งซื้อขาย (Order Type)
              </label>
              <div className="grid grid-cols-2 gap-1.5 bg-[#0b101c] p-1 rounded-lg border border-gray-800">
                <button
                  type="button"
                  onClick={() => setDirection('buy')}
                  className={`py-2 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    direction === 'buy'
                      ? 'bg-emerald-500 text-black'
                      : 'text-gray-400 hover:text-white hover:bg-gray-900'
                  }`}
                >
                  <TrendingUp className="w-3.5 h-3.5" />
                  Buy (ฝั่งซื้อ / Long)
                </button>
                <button
                  type="button"
                  onClick={() => setDirection('sell')}
                  className={`py-2 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    direction === 'sell'
                      ? 'bg-rose-500 text-white'
                      : 'text-gray-400 hover:text-white hover:bg-gray-900'
                  }`}
                >
                  <TrendingDown className="w-3.5 h-3.5" />
                  Sell (ฝั่งขาย / Short)
                </button>
              </div>
            </div>

            {/* Entry & Exit Prices */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 relative">
              <div className="space-y-1.5">
                <label htmlFor="gold-entry" className="text-xs font-medium text-gray-300 block">
                  ราคาเข้า (Entry Price)
                </label>
                <div className="relative">
                  <input
                    id="gold-entry"
                    type="number"
                    min="0"
                    step="0.01"
                    value={entryPrice}
                    onChange={(e) => setEntryPrice(e.target.value)}
                    placeholder="2650.00"
                    className="w-full bg-[#0b101c] border border-gray-800 focus:border-amber-500 rounded-lg py-2.5 px-3.5 text-sm font-mono tabular-nums text-white outline-none transition-colors"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="gold-exit" className="text-xs font-medium text-gray-300">
                    ราคาออก (Exit Price)
                  </label>
                  <button
                    type="button"
                    onClick={handleSwapPrices}
                    className="text-[11px] text-amber-400 hover:text-amber-300 flex items-center gap-1 cursor-pointer"
                    title="สลับราคาเข้าและราคาออก"
                  >
                    <ArrowLeftRight className="w-3 h-3" />
                    สลับราคา
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="gold-exit"
                    type="number"
                    min="0"
                    step="0.01"
                    value={exitPrice}
                    onChange={(e) => setExitPrice(e.target.value)}
                    placeholder="2665.00"
                    className="w-full bg-[#0b101c] border border-gray-800 focus:border-amber-500 rounded-lg py-2.5 px-3.5 text-sm font-mono tabular-nums text-white outline-none transition-colors"
                  />
                </div>
              </div>
            </div>

            {/* Gold Lot Size */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="gold-lot" className="text-xs font-medium text-gray-300">
                  จำนวน Lot (Lot Size)
                </label>
                <div className="flex items-center gap-1">
                  {['0.01', '0.05', '0.10', '0.50', '1.00'].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setGoldLotSize(preset)}
                      className={`px-2 py-0.5 rounded text-[11px] font-mono transition-colors cursor-pointer ${
                        goldLotSize === preset
                          ? 'bg-amber-500/20 text-amber-400 font-semibold'
                          : 'text-gray-500 hover:text-gray-200 hover:bg-gray-900'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
              <div className="relative">
                <input
                  id="gold-lot"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={goldLotSize}
                  onChange={(e) => setGoldLotSize(e.target.value)}
                  placeholder="0.10"
                  className="w-full bg-[#0b101c] border border-gray-800 focus:border-amber-500 rounded-lg py-2.5 pl-3.5 pr-14 text-sm font-mono tabular-nums text-white outline-none transition-colors"
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[11px] font-mono text-gray-500 select-none">
                  Lots
                </span>
              </div>
            </div>
          </div>

          {/* XAUUSD Profit / Loss Results Panel */}
          <div className="border-t border-gray-800 pt-4 space-y-3">
            <div className="flex items-baseline justify-between gap-4">
              <div>
                <span className="text-xs text-gray-400 flex items-center gap-1.5">
                  {goldCalc.valid && goldCalc.profitUsd > 0 && (
                    <>
                      <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-400 font-medium">กำไรสุทธิ (Estimated Profit)</span>
                    </>
                  )}
                  {goldCalc.valid && goldCalc.profitUsd < 0 && (
                    <>
                      <TrendingDown className="w-3.5 h-3.5 text-rose-400" />
                      <span className="text-rose-400 font-medium">ขาดทุนสุทธิ (Estimated Loss)</span>
                    </>
                  )}
                  {(!goldCalc.valid || goldCalc.profitUsd === 0) && (
                    <span>ผลต่างกำไร / ขาดทุน (Net P/L)</span>
                  )}
                </span>
                <div
                  className={`text-2xl sm:text-3xl font-bold font-mono tabular-nums mt-0.5 ${
                    !goldCalc.valid || goldCalc.profitUsd === 0
                      ? 'text-gray-200'
                      : goldCalc.profitUsd > 0
                        ? 'text-emerald-400'
                        : 'text-rose-400'
                  }`}
                >
                  {goldCalc.valid && goldCalc.profitUsd > 0 ? '+' : ''}
                  {goldCalc.valid && goldCalc.profitUsd < 0 ? '-' : ''}$
                  {Math.abs(goldCalc.profitUsd).toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}{' '}
                  <span className="text-sm font-sans font-medium text-gray-400">USD</span>
                </div>
              </div>

              <div className="text-right">
                <span className="text-xs text-gray-400 block">ระยะเคลื่อนที่</span>
                <div className="text-lg font-bold font-mono tabular-nums text-white mt-0.5">
                  {goldCalc.valid ? goldCalc.pointsMoved.toLocaleString() : '0'}{' '}
                  <span className="text-xs font-normal text-gray-400">Pts</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-400 font-mono tabular-nums pt-2 border-t border-gray-800/60">
              <span>
                ส่วนต่างราคา:{' '}
                <strong className="text-gray-200">
                  {goldCalc.priceDiff >= 0 ? '+' : ''}${goldCalc.priceDiff.toFixed(2)}/oz
                </strong>{' '}
                ({goldCalc.pipsMoved.toFixed(1)} Pips)
              </span>
              <span>
                ปริมาณสัญญา: <strong className="text-gray-200">{goldCalc.ounces.toFixed(1)} oz</strong>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Educational Formula Guide & FAQ for Trading Risk Management */}
      <div className="border-t border-gray-800/80 pt-5 grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs text-gray-300 leading-relaxed">
        <div className="bg-[#070b13] border border-gray-800 rounded-xl p-4 space-y-2.5">
          <h4 className="text-sm font-bold text-white">สูตรคำนวณและหลักบริหารความเสี่ยงที่ใช้จริง</h4>
          <p className="text-gray-400">
            การกำหนดขนาด Lot ที่เหมาะสมช่วยจำกัดความเสียหายเมื่อราคาเคลื่อนที่ผิดทาง โดยเฉพาะในตลาดทองคำ (XAUUSD) ที่มีความผันผวนสูง:
          </p>
          <ul className="space-y-1.5 text-gray-300 list-disc pl-4">
            <li>
              <strong className="text-amber-400">สูตร Lot Size:</strong> (ขนาดพอร์ต × % ความเสี่ยง) ÷ (ระยะ Stop Loss × มูลค่าต่อหน่วยของ 1 Lot)
            </li>
            <li>
              <strong className="text-amber-400">สูตรกำไร/ขาดทุนทองคำ (XAUUSD):</strong> ส่วนต่างราคาต่อออนซ์ × จำนวน Lot × 100 ออนซ์ (สำหรับบัญชี Standard)
            </li>
            <li>
              <strong className="text-amber-400">การแปลงหน่วย:</strong> สำหรับทองคำทศนิยม 2 ตำแหน่ง 1.00 USD = 10 Pips = 100 Points
            </li>
          </ul>
        </div>

        <div className="bg-[#070b13] border border-gray-800 rounded-xl p-4 space-y-2.5">
          <h4 className="text-sm font-bold text-white">คำถามที่พบบ่อย (FAQ)</h4>
          <div className="space-y-2">
            <div>
              <p className="font-semibold text-gray-200">ควรตั้งความเสี่ยง (% Risk) กี่เปอร์เซ็นต์ต่อออเดอร์?</p>
              <p className="text-gray-400">
                มาตรฐานการบริหารพอร์ตที่ได้รับความนิยมคือ 0.5%–2% ต่อหนึ่งออเดอร์ เพื่อให้พอร์ตสามารถทนต่อช่วงขาดทุนต่อเนื่องได้โดยไม่กระทบสภาพจิตใจ
              </p>
            </div>
            <div>
              <p className="font-semibold text-gray-200">ผลคำนวณรวมค่า Spread และ Swap แล้วหรือยัง?</p>
              <p className="text-gray-400">
                ตัวเลขเป็นการคำนวณจากส่วนต่างราคาสุทธิ ยังไม่รวมค่า Spread, Commission หรือ Swap ของแต่ละโบรกเกอร์ ควรเผื่อต้นทุนดังกล่าวไว้ในการวางแผนเสมอ
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
