import { cn } from "@/lib/utils";
import { HayaaCard } from "./HayaaCard";
import { HayaaIcon, type HayaaIconName } from "./HayaaIcon";
import type { HayaaTone } from "./HayaaControls";

export function HayaaDataCard({
  label,
  value,
  detail,
  icon,
  tone = "teal",
  className,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  detail?: React.ReactNode;
  icon?: HayaaIconName;
  tone?: HayaaTone;
  className?: string;
}) {
  return (
    <HayaaCard padding="20" className={cn("data-card", className)}>
      <div className="row between top">
        <div className="col g6">
          <span className="t12 w6 muted">{label}</span>
          <strong className="stat-n">{value}</strong>
        </div>
        {icon && <span className={cn("ibox", `tone-${tone}`)}><HayaaIcon name={icon} /></span>}
      </div>
      {detail && <div className="t12 muted data-card-detail">{detail}</div>}
    </HayaaCard>
  );
}

export function HayaaTable({
  className,
  ...props
}: React.ComponentProps<"table">) {
  return (
    <div className="table-wrap">
      <table className={cn("tbl", className)} {...props} />
    </div>
  );
}

export type HayaaActivityStatus = "ok" | "mid" | "no" | "empty";

export function HayaaActivityMatrix({
  columns,
  rows,
  label,
  className,
}: {
  columns: string[];
  rows: Array<{ label: React.ReactNode; values: HayaaActivityStatus[] }>;
  label?: string;
  className?: string;
}) {
  const statusLabels: Record<HayaaActivityStatus, string> = {
    ok: "Selesai",
    mid: "Sebagian",
    no: "Belum",
    empty: "Tidak ada data",
  };

  return (
    <div className={cn("table-wrap", className)}>
      <table className="tbl matrix" aria-label={label}>
        <thead>
          <tr>
            <th>Kegiatan</th>
            {columns.map((column) => <th key={column}>{column}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              <td>{row.label}</td>
              {row.values.map((status, columnIndex) => (
                <td key={columnIndex} className="ta-c">
                  <span
                    className={cn("dot-m", status !== "empty" && status)}
                    aria-label={statusLabels[status]}
                    title={statusLabels[status]}
                  >
                    {status === "ok" && <HayaaIcon name="check" />}
                    {status === "mid" && <span aria-hidden="true">•</span>}
                    {status === "no" && <HayaaIcon name="x" />}
                  </span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
