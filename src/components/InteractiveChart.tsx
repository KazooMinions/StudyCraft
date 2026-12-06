/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { BarChart3, LineChart, PieChart, Activity, HelpCircle } from "lucide-react";

interface ChartDataItem {
  label: string;
  value: number;
  color?: string;
  secondary?: string | number;
}

interface InteractiveChartProps {
  type?: "bar" | "line" | "pie" | "donut" | "area" | "radar" | "gauge";
  title?: string;
  xAxisLabel?: string;
  yAxisLabel?: string;
  data: ChartDataItem[];
  siteTheme?: "minimalist" | "mac" | "minecraft" | "minecraft_nether" | "minecraft_end";
}

export const InteractiveChart: React.FC<InteractiveChartProps> = ({
  type = "bar",
  title,
  xAxisLabel,
  yAxisLabel,
  data = [],
  siteTheme = "minimalist"
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const isMinecraft = siteTheme === 'minecraft' || siteTheme === 'minecraft_nether' || siteTheme === 'minecraft_end';

  if (!data || data.length === 0) {
    return (
      <div className="p-4 border rounded-2xl bg-slate-50 dark:bg-slate-900/50 flex flex-col items-center justify-center text-slate-400">
        <HelpCircle size={24} className="mb-1" />
        <span className="text-xs font-semibold">No chart data provided</span>
      </div>
    );
  }

  // Find boundaries
  const values = data.map(d => d.value);
  const maxValue = Math.max(...values, 1);
  const minValue = Math.min(...values, 0);

  // Default color generator if none provided
  const getColor = (item: ChartDataItem, index: number) => {
    if (item.color) return item.color;
    const colors = [
      "#10b981", // emerald
      "#3b82f6", // blue
      "#f59e0b", // amber
      "#8b5cf6", // violet
      "#ec4899", // pink
      "#ef4444", // red
      "#06b6d4"  // cyan
    ];
    return colors[index % colors.length];
  };

  // Dimensions
  const width = 450;
  const height = 240;
  const paddingLeft = 50;
  const paddingRight = 20;
  const paddingTop = 30;
  const paddingBottom = 40;

  const chartWidth = width - paddingLeft - paddingRight;
  const chartHeight = height - paddingTop - paddingBottom;

  // Render vertical Grid lines & scale
  const gridSteps = 4;
  const gridLines = [];
  for (let i = 0; i <= gridSteps; i++) {
    const val = minValue + (maxValue - minValue) * (i / gridSteps);
    const y = paddingTop + chartHeight - (i / gridSteps) * chartHeight;
    gridLines.push({ value: val.toFixed(1), y });
  }

  // Interactive rendering functions
  const renderBarChart = () => {
    const barWidth = (chartWidth / data.length) * 0.65;
    const spacing = (chartWidth / data.length) * 0.35;

    return (
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
        {/* Grid lines */}
        {gridLines.map((line, idx) => (
          <g key={idx}>
            <line
              x1={paddingLeft}
              y1={line.y}
              x2={width - paddingRight}
              y2={line.y}
              className="stroke-slate-100 dark:stroke-slate-800/60"
              strokeDasharray="3 3"
            />
            <text
              x={paddingLeft - 8}
              y={line.y + 4}
              textAnchor="end"
              className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono font-medium"
            >
              {line.value}
            </text>
          </g>
        ))}

        {/* Axis labels */}
        {xAxisLabel && (
          <text
            x={paddingLeft + chartWidth / 2}
            y={height - 5}
            textAnchor="middle"
            className="fill-slate-400 dark:fill-slate-500 text-[10px] font-semibold"
          >
            {xAxisLabel}
          </text>
        )}

        {/* Bars */}
        {data.map((item, idx) => {
          const ratio = (item.value - minValue) / (maxValue - minValue);
          const barHeight = Math.max(ratio * chartHeight, 4); // minimum height to show up
          const x = paddingLeft + idx * (chartWidth / data.length) + spacing / 2;
          const y = paddingTop + chartHeight - barHeight;
          const color = getColor(item, idx);
          const isHovered = hoveredIdx === idx;

          return (
            <g
              key={idx}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer"
            >
              {/* Actual bar */}
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={barHeight}
                rx={isMinecraft ? 0 : 6}
                fill={color}
                className="transition-all duration-250 hover:brightness-110"
                opacity={hoveredIdx !== null && !isHovered ? 0.6 : 1}
              />

              {/* Hover highlight overlay */}
              {isHovered && (
                <rect
                  x={x - 3}
                  y={y - 3}
                  width={barWidth + 6}
                  height={barHeight + 3}
                  rx={isMinecraft ? 0 : 8}
                  fill="none"
                  stroke={color}
                  strokeWidth="1.5"
                  className="animate-pulse"
                />
              )}

              {/* Label underneath */}
              <text
                x={x + barWidth / 2}
                y={paddingTop + chartHeight + 14}
                textAnchor="middle"
                className="fill-slate-500 dark:fill-slate-400 text-[10px] font-semibold truncate"
                style={{ maxWidth: barWidth + spacing }}
              >
                {item.label.length > 8 ? `${item.label.substring(0, 6)}..` : item.label}
              </text>
            </g>
          );
        })}
      </svg>
    );
  };

  const renderLineChart = (isArea: boolean = false) => {
    const points = data.map((item, idx) => {
      const ratio = (item.value - minValue) / (maxValue - minValue);
      const x = paddingLeft + (idx / Math.max(data.length - 1, 1)) * chartWidth;
      const y = paddingTop + chartHeight - ratio * chartHeight;
      return { x, y, ...item };
    });

    let pathD = "";
    let areaD = "";

    if (points.length > 0) {
      pathD = `M ${points[0].x} ${points[0].y}`;
      for (let i = 1; i < points.length; i++) {
        // bezier smooth connectors
        const prev = points[i - 1];
        const curr = points[i];
        const cpX1 = prev.x + (curr.x - prev.x) / 2;
        const cpY1 = prev.y;
        const cpX2 = prev.x + (curr.x - prev.x) / 2;
        const cpY2 = curr.y;
        pathD += ` C ${cpX1} ${cpY1}, ${cpX2} ${cpY2}, ${curr.x} ${curr.y}`;
      }

      if (isArea) {
        areaD = `${pathD} L ${points[points.length - 1].x} ${paddingTop + chartHeight} L ${points[0].x} ${paddingTop + chartHeight} Z`;
      }
    }

    const primaryColor = data[0]?.color || "#3b82f6";

    return (
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
        {/* Grid lines */}
        {gridLines.map((line, idx) => (
          <g key={idx}>
            <line
              x1={paddingLeft}
              y1={line.y}
              x2={width - paddingRight}
              y2={line.y}
              className="stroke-slate-100 dark:stroke-slate-800/60"
              strokeDasharray="3 3"
            />
            <text
              x={paddingLeft - 8}
              y={line.y + 4}
              textAnchor="end"
              className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono font-medium"
            >
              {line.value}
            </text>
          </g>
        ))}

        {/* Gradient fill for Area chart */}
        {isArea && (
          <defs>
            <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={primaryColor} stopOpacity="0.4" />
              <stop offset="100%" stopColor={primaryColor} stopOpacity="0.01" />
            </linearGradient>
          </defs>
        )}

        {/* Draw Area */}
        {isArea && areaD && (
          <path d={areaD} fill="url(#chartGradient)" />
        )}

        {/* Draw Line */}
        <path
          d={pathD}
          fill="none"
          stroke={primaryColor}
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Points & Labels */}
        {points.map((pt, idx) => {
          const isHovered = hoveredIdx === idx;
          const pointColor = pt.color || primaryColor;

          return (
            <g
              key={idx}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer"
            >
              {/* Guide vertical tracker line */}
              {isHovered && (
                <line
                  x1={pt.x}
                  y1={paddingTop}
                  x2={pt.x}
                  y2={paddingTop + chartHeight}
                  className="stroke-slate-300 dark:stroke-slate-700"
                  strokeWidth="1"
                  strokeDasharray="2 2"
                />
              )}

              {/* Data circle outer highlight */}
              {isHovered && (
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r="7"
                  fill="none"
                  stroke={pointColor}
                  strokeWidth="2"
                  className="animate-ping"
                />
              )}

              {/* Data circle */}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isHovered ? 5.5 : 4}
                fill={pointColor}
                stroke="#ffffff"
                strokeWidth="1.5"
                className="transition-all duration-200"
              />

              {/* X axis Label */}
              <text
                x={pt.x}
                y={paddingTop + chartHeight + 14}
                textAnchor="middle"
                className="fill-slate-500 dark:fill-slate-400 text-[10px] font-semibold"
              >
                {pt.label}
              </text>
            </g>
          );
        })}
      </svg>
    );
  };

  const renderPieChart = (isDonut: boolean = false) => {
    const cx = width / 2;
    const cy = height / 2;
    const radius = 75;

    const total = values.reduce((sum, v) => sum + v, 0);

    let cumulativePercent = 0;

    const degToRad = (degrees: number) => (degrees * Math.PI) / 180;

    const getPoint = (angle: number) => {
      return {
        x: cx + radius * Math.cos(degToRad(angle)),
        y: cy + radius * Math.sin(degToRad(angle))
      };
    };

    return (
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
        {total === 0 ? (
          <circle cx={cx} cy={cy} r={radius} fill="#e2e8f0" />
        ) : (
          data.map((item, idx) => {
            const percent = item.value / total;
            const startAngle = (cumulativePercent * 360) - 90;
            cumulativePercent += percent;
            const endAngle = (cumulativePercent * 360) - 90;

            const start = getPoint(startAngle);
            const end = getPoint(endAngle);

            const largeArcFlag = percent > 0.5 ? 1 : 0;
            const color = getColor(item, idx);
            const isHovered = hoveredIdx === idx;

            // Handle 100% case perfectly
            if (percent >= 0.999) {
              return (
                <circle
                  key={idx}
                  cx={cx}
                  cy={cy}
                  r={radius}
                  fill={color}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="cursor-pointer transition-transform duration-200 origin-center hover:scale-[1.03]"
                />
              );
            }

            const pathData = `M ${cx} ${cy} L ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${end.x} ${end.y} Z`;

            return (
              <g
                key={idx}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <path
                  d={pathData}
                  fill={color}
                  className="transition-all duration-200 origin-center hover:scale-[1.03]"
                  opacity={hoveredIdx !== null && !isHovered ? 0.75 : 1}
                  stroke={isMinecraft ? "#000" : "#ffffff"}
                  strokeWidth={isMinecraft ? 2 : 1}
                />
              </g>
            );
          })
        )}

        {/* Overlay inner donut hole */}
        {isDonut && (
          <g>
            <circle
              cx={cx}
              cy={cy}
              r={radius * 0.6}
              className="fill-white dark:fill-slate-950"
            />
            <text
              x={cx}
              y={cy - 4}
              textAnchor="middle"
              className="fill-slate-400 dark:fill-slate-500 text-[8px] uppercase tracking-wider font-bold"
            >
              Total Sum
            </text>
            <text
              x={cx}
              y={cy + 10}
              textAnchor="middle"
              className="fill-slate-800 dark:fill-slate-100 text-xs font-bold font-mono"
            >
              {total.toLocaleString()}
            </text>
          </g>
        )}

        {/* Legend listing on the right column */}
        <g transform={`translate(${width - 120}, ${25})`}>
          {data.slice(0, 7).map((item, idx) => {
            const color = getColor(item, idx);
            const isHovered = hoveredIdx === idx;
            const percent = total > 0 ? ((item.value / total) * 100).toFixed(0) : "0";

            return (
              <g
                key={idx}
                transform={`translate(0, ${idx * 24})`}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <rect
                  width="10"
                  height="10"
                  fill={color}
                  rx={isMinecraft ? 0 : 2}
                  className="transition-all"
                  opacity={isHovered ? 1 : 0.85}
                />
                <text
                  x="16"
                  y="9"
                  className={`text-[10px] font-semibold truncate ${
                    isHovered
                      ? "fill-slate-900 dark:fill-white font-bold"
                      : "fill-slate-500 dark:fill-slate-400"
                  }`}
                  style={{ maxWidth: "100px" }}
                >
                  {item.label.length > 10 ? `${item.label.substring(0, 8)}..` : item.label} ({percent}%)
                </text>
              </g>
            );
          })}
        </g>
      </svg>
    );
  };

  const renderGaugeChart = () => {
    // Single value gauge (uses the first item in array)
    const activeItem = data[0] || { label: "Progress", value: 50 };
    const percentage = Math.min(Math.max(activeItem.value, 0), 100);
    
    const cx = width / 2;
    const cy = height - 50;
    const r = 85;

    // Semi circle path parameters
    const startAngle = 180;
    const endAngle = 0;
    
    // Draw background arc
    const arcLength = Math.PI * r;
    const strokeDasharray = `${arcLength} ${arcLength}`;
    
    // Progress dashoffset: (1 - percentage/100) * arcLength
    const strokeDashoffset = (1 - percentage / 100) * arcLength;
    const color = activeItem.color || "#10b981";

    return (
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
        {/* Background track */}
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          className="stroke-slate-100 dark:stroke-slate-800"
          strokeWidth="16"
          strokeDasharray={strokeDasharray}
          transform={`rotate(-180, ${cx}, ${cy})`}
          strokeLinecap="round"
        />

        {/* Foreground dynamic arc */}
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="16"
          strokeDasharray={strokeDasharray}
          strokeDashoffset={strokeDashoffset}
          transform={`rotate(-180, ${cx}, ${cy})`}
          strokeLinecap="round"
          className="transition-all duration-700 ease-out"
        />

        {/* Legend texts inside */}
        <text
          x={cx}
          y={cy - 25}
          textAnchor="middle"
          className="fill-slate-800 dark:fill-white text-2xl font-bold font-mono"
        >
          {percentage}%
        </text>

        <text
          x={cx}
          y={cy - 5}
          textAnchor="middle"
          className="fill-slate-400 dark:fill-slate-500 text-[10px] font-bold uppercase tracking-wider"
        >
          {activeItem.label}
        </text>

        {/* Bottom scale extremes */}
        <text
          x={cx - r}
          y={cy + 18}
          textAnchor="middle"
          className="fill-slate-400 text-[10px] font-bold"
        >
          0%
        </text>
        <text
          x={cx + r}
          y={cy + 18}
          textAnchor="middle"
          className="fill-slate-400 text-[10px] font-bold"
        >
          100%
        </text>
      </svg>
    );
  };

  return (
    <div className={`my-3 p-4 rounded-2xl relative overflow-hidden transition-all text-left ${
      isMinecraft
        ? "mc-card text-black dark:text-[#dfdfdf]"
        : "bg-white dark:bg-slate-950 border border-slate-150/50 dark:border-slate-850/40 shadow-xs"
    }`}>
      {/* Header section with Title */}
      <div className="flex items-center justify-between mb-3.5">
        <div className="flex items-center gap-2">
          {type === "bar" && <BarChart3 className="text-emerald-500 shrink-0" size={15} />}
          {type === "line" && <LineChart className="text-blue-500 shrink-0" size={15} />}
          {(type === "pie" || type === "donut") && <PieChart className="text-amber-500 shrink-0" size={15} />}
          {type === "area" && <Activity className="text-indigo-500 shrink-0" size={15} />}
          {type === "gauge" && <Activity className="text-teal-500 shrink-0" size={15} />}
          <span className="text-[11px] font-bold tracking-tight uppercase text-slate-700 dark:text-slate-300">
            {title || "Dynamic Diagnostic Chart"}
          </span>
        </div>
        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-50 dark:bg-slate-900 text-slate-400 dark:text-slate-500 tracking-wide uppercase">
          {type}
        </span>
      </div>

      {/* Render Chart Panel */}
      <div className="relative">
        {type === "bar" && renderBarChart()}
        {type === "line" && renderLineChart(false)}
        {type === "area" && renderLineChart(true)}
        {type === "pie" && renderPieChart(false)}
        {type === "donut" && renderPieChart(true)}
        {type === "gauge" && renderGaugeChart()}

        {/* Hover / Tooltip Card */}
        {hoveredIdx !== null && data[hoveredIdx] && (
          <div className="absolute top-2 left-2 z-20 pointer-events-none p-2 rounded-xl bg-slate-900/95 dark:bg-slate-900/95 border border-slate-700/50 shadow-md backdrop-blur-xs flex flex-col text-left">
            <span className="text-[9px] text-slate-400 font-semibold tracking-wide uppercase">
              {data[hoveredIdx].label}
            </span>
            <span className="text-xs font-bold text-white font-mono mt-0.5">
              Value: {data[hoveredIdx].value.toLocaleString()}
            </span>
            {data[hoveredIdx].secondary !== undefined && (
              <span className="text-[9px] text-emerald-400 font-semibold mt-0.5">
                {String(data[hoveredIdx].secondary)}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
