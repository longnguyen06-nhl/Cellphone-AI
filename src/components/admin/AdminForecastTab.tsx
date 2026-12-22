"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Loader2, RefreshCw, TrendingUp } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatVnd } from "@/lib/format";
import {
  formatMonthLabel,
  type ForecastFilter,
  type ForecastResult,
} from "./types";

interface AdminForecastTabProps {
  forecastData: ForecastResult | null;
  setForecastData: React.Dispatch<React.SetStateAction<ForecastResult | null>>;
}

export function AdminForecastTab({ forecastData, setForecastData }: AdminForecastTabProps) {
  const [forecastLoading, setForecastLoading] = useState(false);
  const [forecastError, setForecastError] = useState("");
  const [forecastFilter, setForecastFilter] = useState<ForecastFilter>("ALL");
  const forecastAbortRef = useRef<AbortController | null>(null);

  const loadForecast = async (forceRefresh = false) => {
    forecastAbortRef.current?.abort();
    const controller = new AbortController();
    forecastAbortRef.current = controller;
    setForecastLoading(true);
    setForecastError("");
    try {
      const res = await fetch("/api/ai/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({ tool: "forecast", forceRefresh }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setForecastError(data.error || "Không thể tải dự báo nhu cầu lúc này.");
        return;
      }
      setForecastData(data);
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") return;
      setForecastError("Kết nối tạm gián đoạn khi chạy AI Dự báo tồn kho.");
    } finally {
      if (forecastAbortRef.current === controller) {
        setForecastLoading(false);
      }
    }
  };

  useEffect(() => {
    if (!forecastData && !forecastError) {
      void loadForecast();
    }
    return () => {
      forecastAbortRef.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [forecastData]);

  const filteredForecastRows = useMemo(() => {
    if (!forecastData) return [];
    const rows = forecastData.inventoryAlerts;
    if (forecastFilter === "ALL") return rows;
    return rows.filter((r) => r.status === forecastFilter);
  }, [forecastData, forecastFilter]);

  const forecastChartSeries = useMemo(() => {
    if (!forecastData) return [];
    const nextLabel = forecastData.forecastNextMonth.monthIso
      ? `${formatMonthLabel(forecastData.forecastNextMonth.monthIso)} (AI)`
      : `${forecastData.forecastNextMonth.month} (AI)`;
    return [
      ...forecastData.history.map((h) => ({
        month: `${formatMonthLabel(h.month)}${h.isPartial ? " (MTD)" : ""}`,
        value: Number((h.revenue / 1_000_000).toFixed(1)),
        isForecast: false,
      })),
      {
        month: nextLabel,
        value: Number((forecastData.forecastNextMonth.revenue / 1_000_000).toFixed(1)),
        isForecast: true,
      },
    ];
  }, [forecastData]);

  return (
        <div className="space-y-5">
          {forecastError && (
            <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center justify-between gap-3">
              <span>{forecastError}</span>
              <button
                type="button"
                onClick={() => void loadForecast(true)}
                className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-bold cursor-pointer"
              >
                Thử lại
              </button>
            </div>
          )}

          {forecastLoading || !forecastData ? (
            !forecastError && (
              <div className="py-12 flex justify-center">
                <Loader2 className="w-7 h-7 animate-spin text-[#d70018]" />
              </div>
            )
          ) : (
            <>
              {/* Mini Status KPI Strip + Refresh */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-zinc-200 p-4 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      ["ALL", `Tất cả (${forecastData.inventoryAlerts.length})`, "bg-zinc-900 text-white"],
                      [
                        "RESTOCK_URGENT",
                        `Nhập gấp ≤14N (${forecastData.summaryCounts?.urgent ?? 0})`,
                        "bg-red-600 text-white",
                      ],
                      [
                        "WATCH",
                        `Theo dõi 15–30N (${forecastData.summaryCounts?.watch ?? 0})`,
                        "bg-amber-500 text-white",
                      ],
                      [
                        "OVERSTOCK",
                        `Tồn cao ≥90N (${forecastData.summaryCounts?.overstock ?? 0})`,
                        "bg-purple-600 text-white",
                      ],
                      [
                        "HEALTHY",
                        `Khỏe mạnh (${forecastData.summaryCounts?.healthy ?? 0})`,
                        "bg-emerald-600 text-white",
                      ],
                    ] as const
                  ).map(([key, label, activeCls]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setForecastFilter(key)}
                      className={`px-3 py-1.5 rounded-full font-bold cursor-pointer transition ${
                        forecastFilter === key
                          ? activeCls
                          : "bg-[#f2f2f3] text-zinc-700 hover:bg-zinc-200"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => void loadForecast(true)}
                  disabled={forecastLoading}
                  className="px-3 py-1.5 rounded-xl border border-zinc-300 bg-white hover:border-[#d70018] hover:text-[#d70018] font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${forecastLoading ? "animate-spin" : ""}`} />
                  Làm mới dự báo
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 min-w-0 bg-white rounded-2xl border border-zinc-200 p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-extrabold text-zinc-900">
                      Dự báo Doanh thu tháng tới (Triệu VNĐ — WMA + Xu hướng CMGR)
                    </h2>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-blue-50 text-[#2570eb]">
                      {forecastData.forecastNextMonth.growthPercent >= 0 ? "+" : ""}
                      {forecastData.forecastNextMonth.growthPercent}% MoM
                    </span>
                  </div>
                  <div className="h-[270px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={forecastChartSeries}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" />
                        <XAxis dataKey="month" fontSize={11} />
                        <YAxis fontSize={11} />
                        <Tooltip
                          formatter={(val) => [
                            `${Number(val).toLocaleString("vi-VN")} Triệu VNĐ`,
                            "Doanh thu",
                          ]}
                        />
                        <Bar dataKey="value" name="Doanh thu (Tr VNĐ)" radius={[6, 6, 0, 0]}>
                          {forecastChartSeries.map((entry, idx) => (
                            <Cell key={idx} fill={entry.isForecast ? "#2570eb" : "#d70018"} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="lg:col-span-5 min-w-0 bg-white rounded-2xl border border-zinc-200 p-5 space-y-3 text-xs">
                  <h3 className="text-sm font-extrabold text-zinc-900 flex items-center gap-1.5">
                    <TrendingUp className="w-4 h-4 text-[#2570eb]" /> Chiến lược Chuỗi cung ứng AI
                  </h3>
                  <p className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-950 leading-relaxed">
                    {forecastData.narrative.executiveSummary}
                  </p>
                  <div>
                    <p className="font-extrabold text-[#d70018] mb-1">⚠ Ưu tiên nhập hàng:</p>
                    <ul className="space-y-1 text-zinc-700">
                      {forecastData.narrative.restockStrategy.map((s, i) => (
                        <li key={i}>• {s}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-extrabold text-emerald-700 mb-1">💡 Tối ưu hàng tồn:</p>
                    <ul className="space-y-1 text-zinc-700">
                      {forecastData.narrative.clearanceStrategy.map((s, i) => (
                        <li key={i}>• {s}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-zinc-200 overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#f7f7f8] border-b border-zinc-200 text-left">
                      <th className="p-3 font-extrabold">Sản phẩm</th>
                      <th className="p-3 font-extrabold">Tồn kho</th>
                      <th className="p-3 font-extrabold">Bán 30 ngày</th>
                      <th className="p-3 font-extrabold">Dự báo cầu 30N</th>
                      <th className="p-3 font-extrabold">Đủ bán (Ngày)</th>
                      <th className="p-3 font-extrabold">Trạng thái AI</th>
                      <th className="p-3 font-extrabold">Đề xuất nhập</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredForecastRows.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="p-6 text-center text-zinc-500">
                          Không có SKU nào thuộc trạng thái này.
                        </td>
                      </tr>
                    ) : (
                      filteredForecastRows.map((row) => (
                        <tr key={row.productId} className="border-b border-zinc-100">
                          <td className="p-3 font-bold text-zinc-900">
                            <div>{row.name}</div>
                            <span className="text-[10.5px] text-zinc-400 font-normal">
                              {row.categoryName}
                            </span>
                          </td>
                          <td className="p-3 font-bold">{row.stockTotal} sp</td>
                          <td className="p-3">{row.sold30d} sp</td>
                          <td className="p-3 font-semibold text-[#2570eb]">{row.projected30dDemand} sp</td>
                          <td className="p-3 font-bold">
                            {row.daysOfCover >= 999 ? "999+ ngày" : `${row.daysOfCover} ngày`}
                          </td>
                          <td className="p-3">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold ${
                                row.status === "RESTOCK_URGENT"
                                  ? "bg-red-100 text-red-700"
                                  : row.status === "WATCH"
                                  ? "bg-amber-100 text-amber-800"
                                  : row.status === "OVERSTOCK"
                                  ? "bg-purple-100 text-purple-800"
                                  : "bg-emerald-100 text-emerald-700"
                              }`}
                            >
                              {row.status === "RESTOCK_URGENT"
                                ? "Nhập gấp"
                                : row.status === "WATCH"
                                ? "Theo dõi"
                                : row.status === "OVERSTOCK"
                                ? "Tồn cao (Nên sale)"
                                : "Khỏe mạnh"}
                            </span>
                          </td>
                          <td className="p-3 font-black text-[#d70018]">
                            {row.recommendedRestock > 0 ? `+${row.recommendedRestock} sp` : "—"}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
  );
}
