"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export type ChartDatum = { name: string; value: number; fill?: string };

export function BarReport({ data, dataKey = "value", label = "Jumlah", maxValue }: {
  data: ChartDatum[];
  dataKey?: "value";
  label?: string;
  maxValue?: number;
}) {
  return (
    <div className="h-72 w-full" aria-label={`Grafik ${label}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 12, right: 4, left: -18, bottom: 24 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
          <XAxis dataKey="name" tick={{ fontSize: 11, fill: "currentColor" }} interval={0} angle={-18} textAnchor="end" />
          <YAxis tick={{ fontSize: 11, fill: "currentColor" }} allowDecimals={false} domain={maxValue ? [0, maxValue] : undefined} />
          <Tooltip cursor={{ fill: "rgba(15,118,110,.08)" }} />
          <Legend />
          <Bar dataKey={dataKey} name={label} fill="#0f766e" radius={[8, 8, 2, 2]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function PieReport({ data, centerValue, centerLabel }: {
  data: ChartDatum[];
  centerValue?: string | number;
  centerLabel?: string;
}) {
  return (
    <div className="h-64 w-full" aria-label="Grafik komposisi kehadiran">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={58} outerRadius={92} paddingAngle={3}>
            {data.map((item) => <Cell key={item.name} fill={item.fill ?? "#0f766e"} />)}
          </Pie>
          {centerValue !== undefined && (
            <text x="50%" y="48%" textAnchor="middle" dominantBaseline="middle" className="fill-foreground">
              <tspan className="text-xl font-extrabold">{centerValue}</tspan>
              {centerLabel && <tspan x="50%" dy="1.5em" className="fill-muted-foreground text-[10px]">{centerLabel}</tspan>}
            </text>
          )}
          <Tooltip />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
