"use client";

import React, { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, Send, Sparkles } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  BI_PRESETS,
  PIE_COLORS,
  renderMarkdownLite,
  type BiChartDataPoint,
  type BiResult,
  type NotifyFn,
} from "./types";

interface AdminBiTabProps {
  biResult: BiResult | null;
  setBiResult: React.Dispatch<React.SetStateAction<BiResult | null>>;
  notify: NotifyFn;
}

export function AdminBiTab({ biResult, setBiResult, notify }: AdminBiTabProps) {
  const [biQuestion, setBiQuestion] = useState(BI_PRESETS[0]);
  const [biLoading, setBiLoading] = useState(false);
  const [biError, setBiError] = useState("");
  const biAbortRef = useRef<AbortController | null>(null);

  const runBi = async (q = biQuestion) => {
    biAbortRef.current?.abort();
    const controller = new AbortController();
    biAbortRef.current = controller;
    setBiLoading(true);
    setBiError("");
    try {
      const res = await fetch("/api/ai/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({ tool: "bi", question: q }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = data.error || "Không thể chạy phân tích AI BI lúc này";
        setBiError(msg);
        notify(msg, "error");
        return;
      }
      setBiResult(data);
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") return;
      const msg = "Lỗi kết nối tới AI BI Analyst — vui lòng thử lại.";
      setBiError(msg);
      notify(msg, "error");
    } finally {
      if (biAbortRef.current === controller) {
        setBiLoading(false);
      }
    }
  };

  useEffect(() => {
    if (!biResult && !biError) {
      void runBi(BI_PRESETS[0]);
    }
    return () => {
      biAbortRef.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [biResult]);

  return (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runBi(biQuestion);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={biQuestion}
                onChange={(e) => setBiQuestion(e.target.value)}
                placeholder="Hỏi AI BI bằng tiếng Việt về doanh thu, chi nhánh, top sản phẩm hoặc tồn kho..."
                className="flex-1 h-10 px-4 rounded-xl border border-zinc-300 text-xs sm:text-sm"
              />
              <button
                type="submit"
                disabled={biLoading}
                className="px-5 h-10 rounded-xl cps-cta-gradient text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                {biLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                <span>Phân tích BI</span>
              </button>
            </form>
            <div className="flex flex-wrap gap-1.5 text-[11px]">
              {BI_PRESETS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => {
                    setBiQuestion(q);
                    void runBi(q);
                  }}
                  className="px-2.5 py-1 rounded-full bg-[#f2f2f3] hover:bg-[#fbe6e8] hover:text-[#d70018] font-medium cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {biError && !biLoading && (
            <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center justify-between gap-3">
              <span>{biError}</span>
              <button
                type="button"
                onClick={() => void runBi(biQuestion)}
                className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-bold cursor-pointer shrink-0"
              >
                Thử lại
              </button>
            </div>
          )}

          {biLoading && (
            <div className="py-12 flex justify-center">
              <Loader2 className="w-7 h-7 animate-spin text-[#d70018]" />
            </div>
          )}

          {biResult && !biLoading && (
            biResult.offTopic || !biResult.chart ? (
              <div className="bg-amber-50 border border-amber-300 rounded-2xl p-5 space-y-3 text-xs">
                <div className="flex items-center gap-2 text-amber-900 font-extrabold text-sm">
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                  <span>Câu hỏi ngoài phạm vi Phân tích Kinh doanh (BI)</span>
                </div>
                <div className="text-amber-950 leading-relaxed">{renderMarkdownLite(biResult.answer)}</div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {BI_PRESETS.slice(0, 3).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => {
                        setBiQuestion(q);
                        void runBi(q);
                      }}
                      className="px-3 py-1.5 rounded-full bg-white border border-amber-300 hover:border-[#d70018] hover:text-[#d70018] font-semibold cursor-pointer"
                    >
                      📊 {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Interactive Chart */}
                <div className="lg:col-span-7 min-w-0 bg-white rounded-2xl border border-zinc-200 p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-extrabold text-zinc-900">{biResult.chart.title}</h2>
                    <span className="text-[10.5px] font-bold px-2 py-0.5 rounded bg-[#fbe6e8] text-[#990011] shrink-0">
                      {biResult.aiMode === "gemini-live" ? "Gemini BI Live" : "BI Engine"}
                    </span>
                  </div>
                  {biResult.chart.data.length === 0 ||
                  (biResult.chart.type === "pie" &&
                    biResult.chart.data.every((d) => Number(d.value) <= 0)) ? (
                    <div className="h-[300px] flex items-center justify-center text-xs text-zinc-500">
                      Chưa có đủ dữ liệu dương để hiển thị biểu đồ này.
                    </div>
                  ) : (
                    <div className="h-[320px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        {biResult.chart.type === "line" ? (
                          <LineChart data={biResult.chart.data} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" />
                            <XAxis dataKey="name" fontSize={11} />
                            <YAxis fontSize={11} />
                            <Tooltip
                              formatter={(val) => [
                                `${Number(val).toLocaleString("vi-VN")} ${biResult.chart?.unit || ""}`,
                                biResult.chart?.seriesLabel || "Giá trị",
                              ]}
                            />
                            <Line
                              type="monotone"
                              dataKey="value"
                              name={biResult.chart.seriesLabel || "Doanh thu"}
                              stroke="#d70018"
                              strokeWidth={3}
                              dot={{ r: 4, fill: "#d70018" }}
                            />
                          </LineChart>
                        ) : biResult.chart.type === "pie" ? (
                          <PieChart>
                            <Pie
                              data={biResult.chart.data}
                              dataKey="value"
                              nameKey="name"
                              cx="50%"
                              cy="46%"
                              outerRadius={95}
                              labelLine={false}
                              label={({ percent }) =>
                                (percent ?? 0) >= 0.04 ? `${Math.round((percent ?? 0) * 100)}%` : ""
                              }
                            >
                              {biResult.chart.data.map((_, i) => (
                                <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                              ))}
                            </Pie>
                            <Tooltip
                              formatter={(val, name) => [
                                `${Number(val).toLocaleString("vi-VN")} ${biResult.chart?.unit || ""}`,
                                String(name),
                              ]}
                            />
                            <Legend wrapperStyle={{ fontSize: "11px" }} />
                          </PieChart>
                        ) : (
                          <BarChart
                            data={biResult.chart.data}
                            layout="vertical"
                            margin={{ top: 4, right: 20, left: 8, bottom: 4 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" />
                            <XAxis type="number" fontSize={11} />
                            <YAxis type="category" dataKey="name" width={145} fontSize={11} />
                            <Tooltip
                              labelFormatter={(_, payload) =>
                                String(
                                  (payload?.[0]?.payload as BiChartDataPoint | undefined)?.fullName ||
                                    (payload?.[0]?.payload as BiChartDataPoint | undefined)?.name ||
                                    ""
                                )
                              }
                              formatter={(val) => [
                                `${Number(val).toLocaleString("vi-VN")} ${biResult.chart?.unit || ""}`,
                                biResult.chart?.seriesLabel || "Giá trị",
                              ]}
                            />
                            <Bar
                              dataKey="value"
                              name={biResult.chart.seriesLabel || "Giá trị"}
                              fill="#d70018"
                              radius={[0, 6, 6, 0]}
                            />
                          </BarChart>
                        )}
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                {/* AI Executive Insights */}
                <div className="lg:col-span-5 min-w-0 bg-white rounded-2xl border border-zinc-200 p-5 space-y-4 text-xs">
                  <h3 className="text-sm font-extrabold text-zinc-900 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#d70018]" /> Nhận định từ AI BI Analyst
                  </h3>
                  <div className="text-zinc-700 leading-relaxed bg-[#f7f7f8] p-3.5 rounded-xl border border-zinc-200/70">
                    {renderMarkdownLite(biResult.answer)}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {biResult.keyMetrics.map((m, i) => (
                      <div key={i} className="p-2.5 rounded-xl bg-blue-50/70 border border-blue-100">
                        <div className="text-[10.5px] text-blue-800">{m.label}</div>
                        <div className="text-sm font-black text-zinc-900 mt-0.5">{m.value}</div>
                      </div>
                    ))}
                  </div>

                  <div>
                    <p className="font-extrabold text-zinc-900 mb-1.5">Khuyến nghị hành động:</p>
                    <ul className="space-y-1.5 text-zinc-700">
                      {biResult.recommendations.map((r, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{renderMarkdownLite(r)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )
          )}
        </div>
  );
}
